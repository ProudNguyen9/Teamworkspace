// Tài liệu mô hình 3D của IoT Lab — lưu chung trong circuitJson (trường `model`).
// Đơn vị: cm, tỉ lệ 1:1 với mô hình thật trên bàn. Gốc toạ độ của mỗi vật = tâm mặt đáy.
// Góc xoay (độ) theo thứ tự YXZ: xoay quanh trục đứng luôn được áp dụng sau cùng.

export type V3 = [number, number, number]
export interface ModelItem {
  id: string
  /** loại vật dụng trong catalog, hoặc 'part' = linh kiện của mạch */
  type: string
  name?: string
  p: V3
  r: V3
  s: V3
  color?: string
  mat?: string
  /** type 'part': id linh kiện trong mạch */
  part?: string
  /** khe điều khiển → id linh kiện chấp hành trong mạch */
  links?: Record<string, string>
  params?: Record<string, number | string | boolean>
  /** các vật được dán chung một khối */
  group?: string
  hidden?: boolean
  locked?: boolean
}
export interface ModelKit { id: string; name: string; items: ModelItem[] }
export interface ModelBase { w: number; d: number; mat: string }
export interface ModelDoc { version: 1; base: ModelBase; items: ModelItem[]; kits?: ModelKit[] }

export const MAX_ITEMS = 600
export const emptyModel = (): ModelDoc => ({ version: 1, base: { w: 60, d: 40, mat: 'fomex' }, items: [] })

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const fin = (v: unknown, d: number, lo: number, hi: number) => {
  const n = typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d
}
const vec = (v: unknown, d: V3, lo: number, hi: number): V3 => {
  const a = Array.isArray(v) ? v : []
  return [fin(a[0], d[0], lo, hi), fin(a[1], d[1], lo, hi), fin(a[2], d[2], lo, hi)]
}
const str = (v: unknown, max = 80) => (typeof v === 'string' && v ? v.slice(0, max) : undefined)
const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined)

function cleanItem(v: unknown): ModelItem | null {
  if (!isObj(v) || !str(v.id) || !str(v.type)) return null
  const links: Record<string, string> = {}, params: Record<string, number | string | boolean> = {}
  if (isObj(v.links)) for (const [k, x] of Object.entries(v.links)) if (typeof x === 'string') links[k] = x
  if (isObj(v.params)) for (const [k, x] of Object.entries(v.params))
    if (typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x))) params[k] = x
    else if (typeof x === 'string') params[k] = x.slice(0, 120)
  const it: ModelItem = {
    id: str(v.id)!, type: str(v.type)!,
    p: vec(v.p, [0, 0, 0], -500, 500), r: vec(v.r, [0, 0, 0], -3600, 3600), s: vec(v.s, [5, 5, 5], 0.05, 300),
  }
  if (str(v.name)) it.name = str(v.name)
  if (hex(v.color)) it.color = hex(v.color)
  if (str(v.mat)) it.mat = str(v.mat)
  if (str(v.part)) it.part = str(v.part)
  if (str(v.group)) it.group = str(v.group)
  if (Object.keys(links).length) it.links = links
  if (Object.keys(params).length) it.params = params
  if (v.hidden === true) it.hidden = true
  if (v.locked === true) it.locked = true
  return it
}
const cleanItems = (v: unknown): ModelItem[] => {
  const seen = new Set<string>(), out: ModelItem[] = []
  for (const x of Array.isArray(v) ? v.slice(0, MAX_ITEMS) : []) {
    const it = cleanItem(x)
    if (it && !seen.has(it.id)) { seen.add(it.id); out.push(it) }
  }
  return out
}

/** Làm sạch dữ liệu ngoài (circuit.json sửa tay, file nhập, link share) → null nếu không phải mô hình. */
export function normalizeModel(v: unknown): ModelDoc | null {
  if (!isObj(v) || !Array.isArray(v.items)) return null
  const b = isObj(v.base) ? v.base : {}
  const doc: ModelDoc = {
    version: 1,
    base: { w: fin(b.w, 60, 10, 200), d: fin(b.d, 40, 10, 200), mat: str(b.mat) ?? 'fomex' },
    items: cleanItems(v.items),
  }
  const kits = (Array.isArray(v.kits) ? v.kits.slice(0, 40) : [])
    .flatMap(k => isObj(k) && str(k.id) && str(k.name) ? [{ id: str(k.id)!, name: str(k.name)!, items: cleanItems(k.items) }] : [])
    .filter(k => k.items.length)
  if (kits.length) doc.kits = kits
  return doc
}

/** Gỡ linh kiện đã bị xoá khỏi mạch; giữ nguyên tham chiếu nếu không có gì đổi. */
export function pruneModel(model: ModelDoc, partIds: Set<string>): ModelDoc {
  let changed = false
  const items = model.items.flatMap(it => {
    if (it.type === 'part' && !(it.part && partIds.has(it.part))) { changed = true; return [] }
    const bad = Object.entries(it.links ?? {}).filter(([, id]) => !partIds.has(id))
    if (!bad.length) return [it]
    changed = true
    const links = { ...it.links }
    for (const [k] of bad) delete links[k]
    return [{ ...it, links }]
  })
  return changed ? { ...model, items } : model
}

// ---------- hình học ----------
const RAD = Math.PI / 180
/** Ma trận xoay 3×3 (hàng) của R = Ry·Rx·Rz. */
export function rotMat(r: V3): number[] {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(r[0] * RAD), Math.sin(r[0] * RAD), Math.cos(r[1] * RAD), Math.sin(r[1] * RAD), Math.cos(r[2] * RAD), Math.sin(r[2] * RAD)]
  return [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
  ]
}
export const mulV = (m: number[], v: V3): V3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]
/** Nhân với ma trận chuyển vị (= nghịch đảo của phép xoay). */
export const mulT = (m: number[], v: V3): V3 => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const toWorld = (it: Pick<ModelItem, 'p' | 'r'>, v: V3): V3 => add(it.p, mulV(rotMat(it.r), v))
export const toLocal = (it: Pick<ModelItem, 'p' | 'r'>, v: V3): V3 => mulT(rotMat(it.r), sub(v, it.p))
/** Hướng "nhìn" của cảm biến / pháp tuyến mặt gắn = trục +Y riêng của vật. */
export const facing = (it: Pick<ModelItem, 'r'>): V3 => mulV(rotMat(it.r), [0, 1, 0])
/** Góc xoay để trục +Y của vật trùng pháp tuyến `n` (chữ trên tường vẫn đứng thẳng). */
export function alignTo(n: V3, yaw = 0): V3 {
  const a = Math.acos(Math.max(-1, Math.min(1, n[1]))) / RAD
  if (a < 1) return [0, yaw, 0]
  if (a > 179) return [180, yaw, 0]
  return [round(a, 1), round(Math.atan2(n[0], n[2]) / RAD, 1), 0]
}
export const round = (v: number, d = 2) => { const k = 10 ** d; return Math.round(v * k) / k || 0 }
export const snap = (v: number, step: number) => round(Math.round(v / step) * step, 3)

export interface Aabb { min: V3; max: V3 }
export function aabbOf(it: Pick<ModelItem, 'p' | 'r' | 's'>): Aabb {
  const m = rotMat(it.r), [w, h, d] = it.s
  const c = add(it.p, mulV(m, [0, h / 2, 0]))
  const e: V3 = [0, 1, 2].map(i => Math.abs(m[i * 3]) * w / 2 + Math.abs(m[i * 3 + 1]) * h / 2 + Math.abs(m[i * 3 + 2]) * d / 2) as V3
  return { min: sub(c, e), max: add(c, e) }
}
export function unionAabb(items: Pick<ModelItem, 'p' | 'r' | 's'>[]): Aabb {
  const out: Aabb = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
  for (const it of items) {
    const b = aabbOf(it)
    for (let i = 0; i < 3; i++) { out.min[i] = Math.min(out.min[i], b.min[i]); out.max[i] = Math.max(out.max[i], b.max[i]) }
  }
  return out
}
export const overlapXZ = (a: Aabb, b: Aabb, slack = 0.3) =>
  a.min[0] < b.max[0] - slack && b.min[0] < a.max[0] - slack && a.min[2] < b.max[2] - slack && b.min[2] < a.max[2] - slack

/** Độ cao mặt đỡ bên dưới một khối: vật thấp (sàn, đường) luôn đỡ; `over` = nằm trên mọi thứ (mái nhà). */
export function supportHeight(box: Aabb, others: ModelItem[], over: boolean): number {
  let y = 0
  for (const o of others) {
    if (o.hidden) continue
    const b = aabbOf(o)
    if (overlapXZ(box, b) && (over || b.max[1] <= 1.05)) y = Math.max(y, b.max[1])
  }
  return y
}
/** Hạ/nâng nhóm vật để điểm thấp nhất chạm độ cao y. */
export function restOn(items: ModelItem[], y: number): ModelItem[] {
  const dy = y - unionAabb(items).min[1]
  return items.map(it => ({ ...it, p: [it.p[0], round(it.p[1] + dy, 3), it.p[2]] as V3 }))
}
/** Xoay cả nhóm quanh trục đứng qua tâm nhóm. */
export function yawItems(items: ModelItem[], deg: number): ModelItem[] {
  const b = unionAabb(items), one = items.length === 1
  const cx = one ? items[0].p[0] : (b.min[0] + b.max[0]) / 2, cz = one ? items[0].p[2] : (b.min[2] + b.max[2]) / 2
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD)
  return items.map(it => {
    const x = it.p[0] - cx, z = it.p[2] - cz
    return { ...it, p: [round(cx + x * c + z * s, 3), it.p[1], round(cz - x * s + z * c, 3)] as V3, r: [it.r[0], round((it.r[1] + deg) % 360, 2), it.r[2]] as V3 }
  })
}
/** Nhân bản với id và nhóm mới. */
export function cloneItems(items: ModelItem[], newId: () => string, off: V3 = [0, 0, 0]): ModelItem[] {
  const groups = new Map<string, string>()
  return items.map(it => {
    const c: ModelItem = { ...structuredClone(it), id: newId(), p: add(it.p, off) }
    if (it.group) { if (!groups.has(it.group)) groups.set(it.group, newId()); c.group = groups.get(it.group) }
    return c
  })
}
/** Vị trí trống gần tâm bàn nhất cho một khối. */
export function freePlace(box: Aabb, others: ModelItem[], base: ModelBase): [number, number] {
  const w = box.max[0] - box.min[0], d = box.max[2] - box.min[2]
  const boxes = others.map(aabbOf).filter(b => b.max[1] > 1.05)
  const at = (x: number, z: number): Aabb => ({ min: [x - w / 2, 0, z - d / 2], max: [x + w / 2, 1, z + d / 2] })
  for (let r = 0; r <= Math.max(base.w, base.d); r += 2)
    for (let k = 0, n = r ? 16 : 1; k < n; k++) {
      const x = snap(Math.cos((k / n) * 2 * Math.PI) * r, 0.5), z = snap(Math.sin((k / n) * 2 * Math.PI) * r, 0.5)
      if (r && (Math.abs(x) + w / 2 > base.w / 2 || Math.abs(z) + d / 2 > base.d / 2)) continue
      const b = at(x, z)
      if (boxes.every(o => !overlapXZ(b, o, 0))) return [x, z]
    }
  return [0, 0]
}

// ---------- chiếu tia (cảm biến khoảng cách) ----------
export interface LBox { min: V3; max: V3 }
/** Khoảng cách từ `o` theo hướng đơn vị `d` tới hộp riêng của vật; null nếu trượt hoặc đang ở trong hộp. */
export function rayBox(it: Pick<ModelItem, 'p' | 'r'>, box: LBox, o: V3, d: V3): number | null {
  const m = rotMat(it.r), lo = mulT(m, sub(o, it.p)), ld = mulT(m, d)
  let t0 = -Infinity, t1 = Infinity
  for (let i = 0; i < 3; i++) {
    if (Math.abs(ld[i]) < 1e-9) { if (lo[i] < box.min[i] || lo[i] > box.max[i]) return null; continue }
    const a = (box.min[i] - lo[i]) / ld[i], b = (box.max[i] - lo[i]) / ld[i]
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b))
  }
  return t0 <= t1 && t0 >= 0 ? t0 : null
}
