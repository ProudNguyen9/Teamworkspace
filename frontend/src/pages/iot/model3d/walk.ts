// Đi lại trong mô hình ở góc nhìn thứ nhất: vật cản, bước bậc, chỗ đứng. Thuần logic (không Three.js).
import { defOf, solidsOf } from './catalog'
import { aabbOf, unionAabb, type ModelBase, type ModelItem, type V3 } from './modelDoc'

/** Hộp cản xoay quanh trục đứng: tâm (x, z), nửa rộng/sâu, khoảng cao y0..y1. */
export interface Col { id: string; type: string; x: number; z: number; c: number; s: number; hw: number; hd: number; y0: number; y1: number }
/** Vật đi xuyên qua được. */
const SOFT = new Set(['fire', 'flower', 'part', 'iot-hub', 'label'])
const RAD = Math.PI / 180

export function colliders(items: ModelItem[], frac: (it: ModelItem) => number, level: (it: ModelItem) => number): Col[] {
  const out: Col[] = []
  for (const it of items) {
    if (it.hidden || SOFT.has(it.type) || !defOf(it)) continue
    if (Math.abs(it.r[0] % 360) > 1 || Math.abs(it.r[2] % 360) > 1) {
      const b = aabbOf(it)
      out.push({ id: it.id, type: it.type, x: (b.min[0] + b.max[0]) / 2, z: (b.min[2] + b.max[2]) / 2, c: 1, s: 0, hw: (b.max[0] - b.min[0]) / 2, hd: (b.max[2] - b.min[2]) / 2, y0: b.min[1], y1: b.max[1] })
      continue
    }
    const c = Math.cos(it.r[1] * RAD), s = Math.sin(it.r[1] * RAD), [w, h, d] = it.s
    const put = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
      out.push({ id: it.id, type: it.type, x: it.p[0] + cx * c + cz * s, z: it.p[2] - cx * s + cz * c, c, s, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, y0: it.p[1] + y0, y1: it.p[1] + y1 })
    }
    if (it.type === 'stairs') {   // từng bậc một, khớp với hình
      const n = Math.max(3, Math.min(20, Math.round(h)))
      for (let i = 0; i < n; i++) put(-w / 2, w / 2, 0, (i + 1) * h / n, d / 2 - (i + 1) * d / n, d / 2 - i * d / n)
      continue
    }
    for (const b of solidsOf(it, { frac: frac(it), level: level(it) })) put(b.min[0], b.max[0], b.min[1], b.max[1], b.min[2], b.max[2])
  }
  return out
}
/** Độ lấn của hình tròn bán kính r vào hộp (≤ 0 = chưa chạm). */
export function bite(q: Col, x: number, z: number, r: number): number {
  const dx = x - q.x, dz = z - q.z, lx = Math.abs(dx * q.c - dz * q.s) - q.hw, lz = Math.abs(dx * q.s + dz * q.c) - q.hd
  return lx <= 0 && lz <= 0 ? r - Math.max(lx, lz) : r - Math.hypot(Math.max(lx, 0), Math.max(lz, 0))
}

export interface Body { p: V3; v: number }
/** Vóc người đi trong mô hình (cm mô hình). `m` = số mét thật ứng với 1 cm. */
export interface Size { eye: number; r: number; h: number; step: number; m: number }
/** Lấy theo người có sẵn trong mô hình, không có thì theo chiều cao tường. */
export function bodySize(items: ModelItem[]): Size {
  const men = items.filter(i => i.type === 'person' && !i.hidden).map(i => i.s[1]).sort((a, b) => a - b)
  const walls = items.filter(i => /^wall/.test(i.type) && !i.hidden).map(i => i.s[1]).sort((a, b) => a - b)
  const h = Math.max(5, Math.min(18, men.length ? men[men.length >> 1] : walls.length ? walls[walls.length >> 1] * 0.74 : 9))
  return { h, eye: h * 0.92, r: h * 0.12, step: h * 0.15, m: 1.7 / h }
}
const stops = (q: Col, y: number, z: Size) => q.y1 > y + z.step && q.y0 < y + z.h
export function groundAt(cols: Col[], x: number, z: number, y: number, size: Size): number {
  let g = 0
  for (const q of cols) if (q.y1 <= y + size.step && q.y1 > g && bite(q, x, z, size.r * 0.5) > 0) g = q.y1
  return g
}
export const freeAt = (cols: Col[], x: number, z: number, y: number, size: Size, r = size.r) => cols.every(q => !stops(q, y, size) || bite(q, x, z, r) <= 0)

/** Một nhịp đi: trượt dọc tường, bước lên bậc thấp, rơi xuống khi hụt chân. Trả về true nếu có dịch chuyển. */
export function stepBody(b: Body, vx: number, vz: number, dt: number, cols: Col[], base: ModelBase, size: Size): boolean {
  const from = [...b.p], n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / (size.r * 0.5)))
  const near = cols.filter(q => bite(q, b.p[0], b.p[2], size.r + Math.hypot(vx, vz) * dt + 1) > 0)
  const ok = (x: number, z: number) => near.every(q => {
    if (!stops(q, b.p[1], size)) return true
    const d = bite(q, x, z, size.r)
    return d <= 0 || d < bite(q, b.p[0], b.p[2], size.r) - 1e-6   // lỡ bị kẹt (cửa đóng vào người) thì vẫn lùi ra được
  })
  const W = base.w / 2 - size.r, D = base.d / 2 - size.r
  for (let i = 0; i < n; i++) {
    const x = Math.max(-W, Math.min(W, b.p[0] + vx * dt / n)), z = Math.max(-D, Math.min(D, b.p[2] + vz * dt / n))
    if (ok(x, b.p[2])) b.p[0] = x
    if (ok(b.p[0], z)) b.p[2] = z
  }
  const g = groundAt(near, b.p[0], b.p[2], b.p[1], size)
  if (b.p[1] > g + 0.01) { b.v += 200 * dt; b.p[1] = Math.max(g, b.p[1] - b.v * dt) } else { b.v = 0; b.p[1] = Math.min(g, b.p[1] + size.h * 2.5 * dt) }
  return Math.hypot(b.p[0] - from[0], b.p[1] - from[1], b.p[2] - from[2]) > 1e-4
}

/** Chỗ đứng trống: gần điểm chỉ định, không thì giữa sàn nhà, không có nhà thì mép trước bàn. */
export function standAt(items: ModelItem[], cols: Col[], base: ModelBase, size: Size, at?: V3): V3 {
  const floors = items.filter(i => i.type === 'floor' && !i.hidden).sort((a, b) => b.s[0] * b.s[2] - a.s[0] * a.s[2])
  const f = floors[0], c: V3 = at ?? (f ? [f.p[0], f.p[1] + f.s[1], f.p[2] + f.s[2] * 0.15] : [0, 0, base.d / 2 - size.r * 3])
  for (let r = 0; r < Math.max(base.w, base.d); r += size.r)
    for (let k = 0, n = r ? 16 : 1; k < n; k++) {
      const x = c[0] + Math.sin(k / n * 6.2832) * r, z = c[2] + Math.cos(k / n * 6.2832) * r
      if (Math.abs(x) > base.w / 2 - size.r || Math.abs(z) > base.d / 2 - size.r) continue
      const y = groundAt(cols, x, z, c[1], size)
      if (freeAt(cols, x, z, y, size, size.r * 1.6)) return [x, y, z]
    }
  return [c[0], c[1], c[2]]
}
/** Khoảng cao của cả mô hình, để đặt thước mặt cắt. */
export const spanOf = (items: ModelItem[]) => { const v = items.filter(i => !i.hidden); return v.length ? unionAabb(v) : { min: [-10, 0, -10] as V3, max: [10, 10, 10] as V3 } }
