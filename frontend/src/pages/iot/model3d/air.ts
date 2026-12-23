// Không khí trên mô hình: khói và khí ga lan trong lưới ô 3D. Tường, mái, cửa đóng chặn dòng khí; cửa mở, lỗ khoét thì thoát.
// Thuần logic (không Three.js) để kiểm thử được.
import { rayBox, rotMat, mulV, mulT, sub, unionAabb, type ModelDoc, type ModelItem, type V3 } from './modelDoc'
import { defOf, solidsOf } from './catalog'

/** Vật không cản khí: người, xe, cây, cỏ… (tán lá thưa, vật nhỏ khí luồn qua được). */
const LOOSE = new Set('tree pine palm bush flower hedge grass crop person dog car truck motorbike parcel fire gas-tank part fence railing clothesline sprinkler faucet ceiling-lamp desk-lamp ceiling-fan stand-fan siren exhaust-fan table chair label'.split(' '))
export interface Source { p: V3; smoke: number; gas: number }
export interface Blower { it: ModelItem; k: number }
const MAX_CELLS = 16000
export class Air {
  h = 2; n: V3 = [1, 1, 1]; o: V3 = [0, 0, 0]
  smoke = new Float32Array(0); gas = new Float32Array(0)
  /** mặt bị chắn về phía +x, +y, +z của mỗi ô */
  private wall = new Uint8Array(0); private sky = new Uint8Array(0); private vel: Float32Array | null = null
  private tmp = new Float32Array(0); private key = ''; private blowKey = ''
  /** lượng khí còn lại — 0 thì ngừng tính */
  total = 0

  /** Dựng lưới và vật chắn; chỉ làm lại khi tường/cửa đổi. */
  fit(model: ModelDoc, items: ModelItem[], open: (it: ModelItem) => number) {
    const hard = items.filter(i => !i.hidden && !LOOSE.has(i.type) && !defOf(i)?.loose && !defOf(i)?.mobile), key = hard.map(i => `${i.id}${i.p}${i.r}${i.s}${open(i) > 0.12 ? 1 : 0}`).join('|')
    if (key === this.key) return
    const box = items.length ? unionAabb(items) : { min: [0, 0, 0], max: [0, 0, 0] }, M = 5
    const lo: V3 = [Math.min(-model.base.w / 2, box.min[0]) - M, 0, Math.min(-model.base.d / 2, box.min[2]) - M]
    const hi: V3 = [Math.max(model.base.w / 2, box.max[0]) + M, Math.max(20, box.max[1] + 10), Math.max(model.base.d / 2, box.max[2]) + M]
    const vol = (hi[0] - lo[0]) * hi[1] * (hi[2] - lo[2]), h = Math.max(1.6, Math.cbrt(vol / MAX_CELLS)), n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h)) as V3, N = n[0] * n[1] * n[2]
    if (n.join() !== this.n.join() || lo.join() !== this.o.join() || this.smoke.length !== N) {
      this.h = h; this.n = n; this.o = lo; this.smoke = new Float32Array(N); this.gas = new Float32Array(N); this.tmp = new Float32Array(N)
    }
    this.key = key; this.blowKey = ''
    const w = this.wall = new Uint8Array(N * 3), D: V3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], back: V3[] = [[-1, 0, 0], [0, -1, 0], [0, 0, -1]], inside = new Uint8Array(N)
    for (const it of hard) for (const b of solidsOf(it, { frac: open(it) > 0.12 ? 1 : 0, level: 100 })) {
      // vùng ô mà hộp chạm tới
      const m = rotMat(it.r), c: V3[] = [0, 1, 2, 3, 4, 5, 6, 7].map(k => mulV(m, [k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]]))
      const a = [0, 1, 2].map(i => Math.max(0, Math.floor((Math.min(...c.map(q => q[i])) + it.p[i] - lo[i]) / h) - 1)), z = [0, 1, 2].map(i => Math.min(n[i] - 1, Math.floor((Math.max(...c.map(q => q[i])) + it.p[i] - lo[i]) / h) + 1))
      for (let y = a[1]; y <= z[1]; y++) for (let zz = a[2]; zz <= z[2]; zz++) for (let x = a[0]; x <= z[0]; x++) {
        const i = this.at(x, y, zz), p = this.center(x, y, zz), l = mulT(m, sub(p, it.p))
        if (l.every((v, k) => v >= b.min[k] && v <= b.max[k])) inside[i] = 1
        for (let k = 0; k < 3; k++) {
          if (w[i * 3 + k]) continue
          const q: V3 = [p[0] + D[k][0] * h, p[1] + D[k][1] * h, p[2] + D[k][2] * h], t = rayBox(it, b, p, D[k]), u = rayBox(it, b, q, back[k])
          if ((t != null && t <= h) || (u != null && u <= h)) w[i * 3 + k] = 1
        }
      }
    }
    // vật đặc: bịt mọi mặt, khí đang ở trong ô đó bị đẩy ra ngoài
    for (let y = 0; y < n[1]; y++) for (let z = 0; z < n[2]; z++) for (let x = 0; x < n[0]; x++) {
      const i = this.at(x, y, z)
      if (!inside[i]) continue
      w[i * 3] = w[i * 3 + 1] = w[i * 3 + 2] = 1; this.smoke[i] = this.gas[i] = 0
      if (x) w[this.at(x - 1, y, z) * 3] = 1
      if (y) w[this.at(x, y - 1, z) * 3 + 1] = 1
      if (z) w[this.at(x, y, z - 1) * 3 + 2] = 1
    }
    // ô thông thẳng lên trời: gió ngoài trời làm loãng
    this.sky = new Uint8Array(N)
    for (let z = 0; z < n[2]; z++) for (let x = 0; x < n[0]; x++) for (let y = n[1] - 1; y >= 0; y--) { const i = this.at(x, y, z); if (y < n[1] - 1 && w[i * 3 + 1]) break; this.sky[i] = 1 }
  }
  at(x: number, y: number, z: number) { return (y * this.n[2] + z) * this.n[0] + x }
  center(x: number, y: number, z: number): V3 { return [this.o[0] + (x + 0.5) * this.h, this.o[1] + (y + 0.5) * this.h, this.o[2] + (z + 0.5) * this.h] }
  cell(p: V3): V3 | null { const c = p.map((v, i) => Math.floor((v - this.o[i]) / this.h)) as V3; return c.every((v, i) => v >= 0 && v < this.n[i]) ? c : null }
  /** Bước từ ô `c` theo trục `k` chiều `s` có bị chắn không. */
  blocked(c: V3, k: number, s: number) { const q = [...c] as V3; if (s < 0) q[k]--; return q[k] < 0 || this.wall[this.at(...q) * 3 + k] === 1 }
  open(p: V3) { const c = this.cell(p); return !!c && this.sky[this.at(...c)] === 1 }
  /** Nồng độ 0..1 tại một điểm. */
  sample(p: V3): { smoke: number; gas: number } {
    const c = this.cell(p)
    if (!c) return { smoke: 0, gas: 0 }
    const i = this.at(...c)
    return { smoke: Math.min(1, this.smoke[i]), gas: Math.min(1, this.gas[i]) }
  }
  private blow(list: Blower[]) {
    const key = list.map(b => `${b.it.id}${b.k.toFixed(1)}`).join()
    if (key === this.blowKey) return
    this.blowKey = key
    if (!list.length) { this.vel = null; return }
    const [nx, ny, nz] = this.n, v = this.vel = new Float32Array(nx * ny * nz * 3)
    for (const { it, k } of list) {
      const m = rotMat(it.r), R = 24
      for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
        const l = mulT(m, sub(this.center(x, y, z), it.p)); l[1] -= it.s[1] / 2
        const r = Math.hypot(...l), i = this.at(x, y, z) * 3, near = Math.hypot(l[0], l[1]) < it.s[0] * 0.6
        if (r > R) continue
        // phía sau quạt: hút về; ngay trong lòng quạt và phía trước: thổi thẳng ra
        const sp = Math.min(26, 700 / (r * r + 8)) * k, d = l[2] > -this.h && near ? mulV(m, [0, 0, 26 * k]) : l[2] < 0 ? mulV(m, [-l[0] / r * sp, -l[1] / r * sp, -l[2] / r * sp]) : [0, 0, 0]
        for (let q = 0; q < 3; q++) v[i + q] += d[q]
      }
      // lòng quạt xuyên qua tường
      for (let s = -it.s[2] - this.h; s <= it.s[2] + this.h; s += this.h * 0.4) for (const a of [-0.25, 0, 0.25]) for (const b of [0.25, 0.5, 0.75]) {
        const g = it.p, q = mulV(m, [a * it.s[0], b * it.s[1], s]), c = this.cell([g[0] + q[0], g[1] + q[1], g[2] + q[2]]), dir = mulV(m, [0, 0, 1]), ax = Math.abs(dir[0]) > Math.abs(dir[2]) ? 0 : 2
        if (c) { this.wall[this.at(...c) * 3 + ax] = 0; if (c[ax] > 0) { const e = [...c] as V3; e[ax]--; this.wall[this.at(...e) * 3 + ax] = 0 } }
      }
    }
  }
  /** Tiến `dt` giây. Tốc độ nguồn tính bằng cm³ khí đậm đặc mỗi giây. */
  step(dt: number, src: Source[], fans: Blower[]) {
    this.blow(fans)
    if (!src.length && this.total < 0.5) { if (this.total) { this.smoke.fill(0); this.gas.fill(0); this.total = 0 } return }
    const h = this.h, D = 16, top = 15 + (fans.length ? 60 : 0), sub = Math.max(1, Math.ceil(dt * (14 * D / (h * h) + top / h) * 1.15)), t = dt / sub, V = h ** 3
    for (let s = 0; s < sub; s++) {
      for (const q of src) {
        const c = this.cell(q.p)
        if (!c) continue
        const i = this.at(...c)
        this.smoke[i] += q.smoke * t / V; this.gas[i] += q.gas * t / V
      }
      this.flow(this.smoke, t, D, 14); this.flow(this.gas, t, D, -4)
    }
    let sum = 0
    const out = Math.exp(-dt * 0.55), leak = Math.exp(-dt * 0.004)
    for (let i = 0; i < this.smoke.length; i++) { const k = this.sky[i] ? out : leak; sum += (this.smoke[i] *= k) + (this.gas[i] *= k) }
    this.total = sum
  }
  private flow(c: Float32Array, t: number, D: number, rise: number) {
    const [nx, ny, nz] = this.n, o = this.tmp, w = this.wall, v = this.vel, a = D * t / (this.h * this.h), b = t / this.h, st = [1, nx * nz, nx]
    o.set(c)
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const i = this.at(x, y, z), ci = o[i]
      for (let k = 0; k < 3; k++) {
        const last = k === 0 ? x === nx - 1 : k === 1 ? y === ny - 1 : z === nz - 1
        if (last || w[i * 3 + k]) { if (last && ci) c[i] -= ci * a; continue }
        const j = i + st[k], cj = o[j]
        if (!ci && !cj) continue
        const u = (k === 1 ? rise : 0) + (v ? (v[i * 3 + k] + v[j * 3 + k]) / 2 : 0), dense = Math.max(ci, cj), push = k === 1 ? 1 : 1 + 2 * Math.min(1, dense), f = (ci - cj) * a * push + (u > 0 ? u * ci * Math.max(0, 1 - cj) : u * cj * Math.max(0, 1 - ci)) * b
        c[i] -= f; c[j] += f
      }
      if ((x === 0 || z === 0) && ci) c[i] -= ci * a
    }
    for (let i = 0; i < c.length; i++) if (c[i] < 1e-5) c[i] = 0
  }
}
