// Thao tác trên bản thiết kế mô hình: thêm, xếp chỗ, cắm cảm biến vào bình/đất.
import { newId, type CircuitPart } from '../iotModel'
import { defOf, isSoil, isTank, tankCavity } from './catalog'
import { partItem } from './partSize'
import { aabbOf, add, cloneItems, emptyModel, freePlace, MAX_ITEMS, restOn, supportHeight, unionAabb, type ModelDoc, type ModelItem, type V3 } from './modelDoc'

export const mid = () => newId('m')
export const newItem = (type: string): ModelItem | null => {
  const d = defOf({ type })
  return d ? { id: mid(), type, p: [0, 0, 0], r: [0, 0, 0], s: [...d.size] } : null
}
const WALLS = new Set(['wall', 'wall-door', 'wall-window', 'wall-brick', 'pillar', 'greenhouse'])

/** Thêm một nhóm vật: mái đặt lên đỉnh tường, còn lại tìm chỗ trống gần giữa bàn. null = vượt giới hạn. */
export function placeNew(model: ModelDoc | undefined, fresh: ModelItem[]): { model: ModelDoc; ids: string[] } | null {
  const m = model ?? emptyModel()
  if (!fresh.length || m.items.length + fresh.length > MAX_ITEMS) return null
  const box = unionAabb(fresh), over = fresh.length === 1 && !!defOf(fresh[0])?.over
  const walls = over ? m.items.filter(i => WALLS.has(i.type)) : []
  let x: number, z: number
  if (walls.length) { const b = unionAabb(walls); x = (b.min[0] + b.max[0]) / 2; z = (b.min[2] + b.max[2]) / 2 }
  else [x, z] = freePlace(box, m.items, m.base)
  const dx = x - (box.min[0] + box.max[0]) / 2, dz = z - (box.min[2] + box.max[2]) / 2
  const moved = fresh.map(i => ({ ...i, p: add(i.p, [dx, 0, dz]) }))
  const items = restOn(moved, supportHeight(unionAabb(moved), m.items, over))
  return { model: { ...m, items: [...m.items, ...items] }, ids: items.map(i => i.id) }
}
export const placeKit = (model: ModelDoc | undefined, items: ModelItem[]) => placeNew(model, cloneItems(items, mid))

const PROBES = new Set(['water', 'soil', 'soil-cap'])
/** Cảm biến thả vào vật chứa: que đo cắm xuống nước/đất, siêu âm treo úp trên miệng bình. */
export function insertInto(part: ModelItem, partType: string, box: ModelItem, at: V3): ModelItem | null {
  const b = aabbOf(box), [w, , d] = part.s
  const cl = (v: number, i: 0 | 2, half: number) => {
    const lo = b.min[i] + half + 0.4, hi = b.max[i] - half - 0.4
    return lo > hi ? (b.min[i] + b.max[i]) / 2 : Math.max(lo, Math.min(hi, v))
  }
  const p: V3 = [cl(at[0], 0, w / 2), 0, cl(at[2], 2, 0.5)]
  if (partType === 'water' ? isTank(box.type) : PROBES.has(partType) && isSoil(box.type)) {
    const lo = partType === 'water' ? box.p[1] + tankCavity(box)[0] + 0.1 : Math.max(box.p[1] + 0.1, b.max[1] - d * 0.62)
    return restOn([{ ...part, p, r: [90, 0, 0] }], lo)[0]
  }
  if ((partType === 'ultrasonic' || partType === 'vl53l0x') && isTank(box.type))
    return { ...part, p: [(b.min[0] + b.max[0]) / 2, b.max[1] + part.s[1] + 0.6, (b.min[2] + b.max[2]) / 2], r: [180, 0, 0] }
  return null
}

/** Gắn linh kiện của mạch lên mô hình (đứng riêng trên bàn, rồi kéo dán vào chỗ cần). */
export function mountPart(model: ModelDoc | undefined, part: CircuitPart) {
  if (model?.items.some(i => i.part === part.id)) return null
  return placeNew(model, [partItem(mid(), part)])
}
/** Hút mép: kéo tới gần thì mặt bên khít với vật cạnh nó. Trả về độ lệch [x, z] cần cộng thêm. */
export function magnet(moving: ModelItem[], rest: ModelItem[], reach = 0.7): [number, number] {
  const a = unionAabb(moving), best: [number, number] = [0, 0], gap = [reach, reach]
  for (const it of rest) {
    if (it.hidden || it.type === 'part' || defOf(it)?.mobile || it.r.some(v => Math.abs(v % 90) > 0.5)) continue
    const b = aabbOf(it)
    if (a.min[1] > b.max[1] + 0.3 || a.max[1] < b.min[1] - 0.3) continue
    for (const [k, i, o] of [[0, 0, 2], [1, 2, 0]] as const) {
      if (a.min[o] > b.max[o] + reach || a.max[o] < b.min[o] - reach) continue
      // khít mặt đối mặt, hoặc thẳng hàng mép
      for (const d of [b.min[i] - a.max[i], b.max[i] - a.min[i], b.min[i] - a.min[i], b.max[i] - a.max[i]])
        if (Math.abs(d) < gap[k]) { gap[k] = Math.abs(d); best[k] = d }
    }
  }
  return best
}
/** Mọi mảnh chạm nhau dây chuyền từ `ids` (tường–mái–cửa…); nền phẳng và vật di động không kéo theo. */
export function touching(items: ModelItem[], ids: string[], tol = 0.35): string[] {
  const flat = (i: ModelItem) => aabbOf(i).max[1] < 1.2, pool = items.filter(i => !i.hidden && !defOf(i)?.mobile && (ids.includes(i.id) || !flat(i))), out = new Set(ids), queue = [...ids]
  while (queue.length) {
    const it = pool.find(i => i.id === queue[0]); queue.shift()
    if (!it) continue
    const a = aabbOf(it)
    for (const q of pool) {
      if (out.has(q.id)) continue
      const b = aabbOf(q)
      if ([0, 1, 2].every(k => a.min[k] <= b.max[k] + tol && a.max[k] >= b.min[k] - tol)) for (const i of groupIds(items, q.id)) if (!out.has(i)) { out.add(i); queue.push(i) }
    }
  }
  return [...out]
}
/** Các vật cùng khối dán với `id`. */
export const groupIds = (items: ModelItem[], id: string): string[] => {
  const g = items.find(i => i.id === id)?.group
  return g ? items.filter(i => i.group === g).map(i => i.id) : [id]
}
