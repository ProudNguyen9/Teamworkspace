// Vật liệu tạo bằng code: màu, gờ nổi (normal) và độ nhám tính theo từng điểm ảnh — không dùng ảnh ngoài.
// Hoa văn lặp theo cm nên cắt to nhỏ đều đúng tỉ lệ; màu vật nhân lên trên nên đổi màu vẫn giữ vân.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/** Một điểm bề mặt: màu nhân (r,g,b), cao độ 0..1, độ nhám nhân. */
type Px = [r: number, g: number, b: number, h: number, rough: number]
export interface MatDef {
  name: string; rough: number; metal?: number; opacity?: number
  /** số cm của một chu kỳ hoa văn */
  tile?: number
  px?: (u: number, v: number) => Px
  size?: number
  /** độ sâu gờ nổi */
  bump?: number
  clear?: number
}
const hash = (x: number, y: number, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s) }
/** Bảng ngẫu nhiên cho nhiễu: tra bảng thay vì tính sin hàng triệu lần. */
const TAB = Float32Array.from({ length: 4096 }, (_, i) => hash(i, 3.7)), tab = (x: number, y: number, k: number) => TAB[(x * 1597 + y * 3571 + k * 911 + ((x * y) & 255) * 37) & 4095]
const sm = (t: number) => t * t * (3 - 2 * t)
const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const step = (a: number, b: number, v: number) => sm(cl((v - a) / (b - a)))
/** Nhiễu lặp liền mạch với chu kỳ `fx`×`fy` ô trên [0,1). */
function noise(u: number, v: number, fx: number, fy = fx, k = 0) {
  const x = u * fx, y = v * fy, x0 = Math.floor(x), y0 = Math.floor(y), a = sm(x - x0), b = sm(y - y0)
  const at = (i: number, j: number) => tab(((x0 + i) % fx + fx) % fx, ((y0 + j) % fy + fy) % fy, k)
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b
}
function fbm(u: number, v: number, f: number, oct = 4, k = 0) {
  let s = 0, a = 0.5, n = 0
  for (let i = 0; i < oct; i++) { s += noise(u, v, f << i, f << i, k + i) * a; n += a; a *= 0.5 }
  return s / n
}
/** Ô đá ngẫu nhiên: [khoảng cách tới mạch, mã ô]. */
function cells(u: number, v: number, n: number): [number, number] {
  let d1 = 9, d2 = 9, id = 0
  const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y)
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const a = ((x0 + i) % n + n) % n, b = ((y0 + j) % n + n) % n
    const d = Math.hypot(x0 + i + 0.15 + hash(a, b, 1) * 0.7 - x, y0 + j + 0.15 + hash(a, b, 2) * 0.7 - y)
    if (d < d1) { d2 = d1; d1 = d; id = hash(a, b, 3) } else if (d < d2) d2 = d
  }
  return [d2 - d1, id]
}
const g = (c: number, h: number, r = 1): Px => [c, c, c, h, r]
/** Gạch/ngói xếp hàng: [mép 0..1, mã viên, x trong viên, y trong viên]. */
function bricks(u: number, v: number, nx: number, ny: number, off: number, gap: number): [number, number, number, number] {
  const r = Math.floor(v * ny), x = u * nx + (r % 2) * off, c = Math.floor(x), fx = x - c, fy = v * ny - r
  const e = Math.min(Math.min(fx, 1 - fx) / nx * ny, Math.min(fy, 1 - fy))
  return [step(gap * 0.4, gap, e), hash(((c % nx) + nx) % nx, r, 5), fx, fy]
}

export const MATS: Record<string, MatDef> = {
  fomex: { name: 'Fomex', rough: 0.72, tile: 6, bump: 0.25, size: 256, px: (u, v) => { const n = fbm(u, v, 32, 3); return g(0.97 + n * 0.03, n) } },
  plaster: { name: 'Tường sơn', rough: 0.92, tile: 9, bump: 0.22, px: (u, v) => { const n = fbm(u, v, 48, 3), b = fbm(u, v, 3, 3, 9); return g(0.9 + b * 0.1, n * 0.8 + b * 0.2) } },
  carton: { name: 'Bìa carton', rough: 0.95, tile: 5, bump: 0.5, size: 256, px: (u, v) => { const w = 0.5 + 0.5 * Math.sin(u * Math.PI * 64), n = fbm(u, v, 16, 3); return [0.86 + w * 0.06 + n * 0.08, 0.84 + w * 0.06 + n * 0.08, 0.8 + w * 0.06 + n * 0.08, w * 0.6 + n * 0.4, 1] } },
  wood: { name: 'Gỗ', rough: 0.58, tile: 8, bump: 0.3, px: (u, v) => {
    const w = noise(u, v, 2, 7) * 0.34 + noise(u, v, 4, 16, 3) * 0.08, ring = 0.5 + 0.5 * Math.sin((v + w) * Math.PI * 14), fine = noise(u, v, 10, 180, 5), b = fbm(u, v, 3, 3, 8)
    const c = 0.8 + ring * 0.09 + fine * 0.09 + b * 0.04
    return [c, c * (0.95 + ring * 0.03), c * (0.9 + ring * 0.05), fine * 0.6 + ring * 0.3, 0.9 + fine * 0.3]
  } },
  planks: { name: 'Sàn gỗ ván', rough: 0.62, tile: 9, bump: 0.7, px: (u, v) => {
    const [e, id, , fy] = bricks(u, v, 2, 6, 0.5 + 0.37, 0.035), k = Math.floor(id * 90)
    const w = noise(u, v, 4, 24, k) * 0.09, grain = 0.5 + 0.5 * Math.sin((fy + w * 5 + noise(u, v, 2, 6, k) * 0.6) * 30), fine = noise(u, v, 12, 160, 3)
    const c = (0.72 + id * 0.24) * (0.84 + grain * 0.12 + fine * 0.1) * (0.5 + e * 0.5)
    return [c, c * (0.95 + id * 0.04), c * (0.88 + id * 0.08), e * 0.75 + fine * 0.14 + grain * 0.08, 0.9 + fine * 0.3]
  } },
  bark: { name: 'Vỏ cây', rough: 1, tile: 3, bump: 2.4, size: 256, px: (u, v) => { const n = Math.abs(noise(u, v, 12, 3) - 0.5) * 2, f = fbm(u, v, 16, 3); return g(0.5 + n * 0.35 + f * 0.2, n * 0.8 + f * 0.2) } },
  acrylic: { name: 'Mica / kính trong', rough: 0.04, opacity: 0.24 },
  plastic: { name: 'Nhựa', rough: 0.42, tile: 4, bump: 0.12, size: 256, px: (u, v) => { const n = noise(u, v, 64); return g(1, n, 0.92 + n * 0.16) } },
  porcelain: { name: 'Sứ men bóng', rough: 0.12, clear: 1 },
  mirror: { name: 'Gương', rough: 0.03, metal: 1 },
  paint: { name: 'Sơn bóng', rough: 0.34, metal: 0.25, clear: 1 },
  metal: { name: 'Kim loại', rough: 0.36, metal: 0.86, tile: 6, bump: 0.12, size: 256, px: (u, v) => { const n = noise(u, v, 4, 128), b = fbm(u, v, 4, 3, 4); return g(0.93 + n * 0.04 + b * 0.03, n * 0.6, 0.8 + n * 0.18 + b * 0.3) } },
  foam: { name: 'Xốp', rough: 1, tile: 3, bump: 1, size: 256, px: (u, v) => { const [d] = cells(u, v, 18), h = step(0, 0.5, d); return g(0.86 + h * 0.14, h) } },
  fabric: { name: 'Vải', rough: 1, tile: 1.6, bump: 0.9, size: 256, px: (u, v) => {
    const a = Math.floor(u * 24), b = Math.floor(v * 24), over = (a + b) % 2, w = over ? Math.sin((u * 24 % 1) * Math.PI) : Math.sin((v * 24 % 1) * Math.PI)
    return g(0.76 + w * 0.2 + hash(a, b) * 0.06, w)
  } },
  concrete: { name: 'Bê tông', rough: 0.93, tile: 12, bump: 0.7, px: (u, v) => { const b = fbm(u, v, 3, 4), n = fbm(u, v, 48, 3, 7), p = noise(u, v, 40, 40, 2) > 0.93 ? 0.8 : 1; return g((0.8 + b * 0.18 + n * 0.06) * p, n * 0.7 * p + b * 0.3) } },
  brick: { name: 'Gạch', rough: 0.95, tile: 5, bump: 2.2, px: (u, v) => {
    const [e, id] = bricks(u, v, 4, 12, 0.5, 0.13), n = fbm(u, v, 32, 3), c = (0.62 + id * 0.38) * (0.82 + n * 0.25)
    return e > 0.4 ? [c, c * (0.88 + id * 0.14), c * (0.86 + id * 0.12), 0.45 + e * 0.35 + n * 0.2, 1] : [0.95, 0.99, 1, n * 0.22, 1]
  } },
  tile: { name: 'Ngói', rough: 0.72, tile: 4, bump: 2.6, px: (u, v) => {
    const [, id, x, y] = bricks(u, v, 4, 4, 0.5, 0.05), n = fbm(u, v, 24, 3), arc = Math.sin(x * Math.PI), c = (0.68 + id * 0.3) * (0.8 + n * 0.22) * (0.5 + 0.5 * step(0, 0.18, y))
    return [c, c * (0.92 + id * 0.08), c * 0.95, arc * 0.45 + y * 0.45 + n * 0.08, 1]
  } },
  clay: { name: 'Đất nung', rough: 0.78, tile: 5, bump: 0.7, px: (u, v) => { const b = fbm(u, v, 4, 3), n = fbm(u, v, 32, 3, 5), c = 0.76 + b * 0.2 + n * 0.08; return [c, c * (0.94 + b * 0.06), c * (0.9 + b * 0.1), n, 1] } },
  paving: { name: 'Gạch lát sân', rough: 0.86, tile: 12, bump: 1.5, px: (u, v) => { const [e, id] = bricks(u, v, 4, 4, 0.5, 0.045), n = fbm(u, v, 32, 3), b = fbm(u, v, 5, 3, 4), c = (0.78 + id * 0.16 + n * 0.08) * (0.88 + b * 0.12) * (0.66 + e * 0.34); return [c, c * 0.985, c * 0.95, e * 0.8 + n * 0.18, 1] } },
  stone: { name: 'Đá ốp', rough: 0.9, tile: 8, bump: 2.4, px: (u, v) => { const [d, id] = cells(u, v, 6), e = step(0.03, 0.16, d), n = fbm(u, v, 20, 4), c = (0.6 + id * 0.36) * (0.78 + n * 0.3) * (0.42 + e * 0.58); return [c, c * (0.96 + id * 0.04), c * (0.9 + id * 0.1), e * 0.7 + n * 0.3, 1] } },
  ceramic: { name: 'Gạch men', rough: 0.2, tile: 6, bump: 0.8, size: 256, px: (u, v) => { const [e, id] = bricks(u, v, 3, 3, 0, 0.03), c = (0.93 + id * 0.06) * (0.72 + e * 0.28); return g(c, e, e > 0.5 ? 1 : 4) } },
  asphalt: { name: 'Nhựa đường', rough: 0.96, tile: 8, bump: 1.5, px: (u, v) => { const n = noise(u, v, 96), m = noise(u, v, 180, 180, 4), b = fbm(u, v, 3, 3, 8); return g(0.66 + n * 0.16 + (m > 0.8 ? 0.22 : 0) + b * 0.14, n * 0.6 + m * 0.4) } },
  grass: { name: 'Cỏ', rough: 1, tile: 14, bump: 1.6, px: (u, v) => { const n = noise(u, v, 140, 140), b = fbm(u, v, 4, 4, 2), c = 0.5 + n * 0.32 + b * 0.18; return [c * (0.86 + b * 0.24), c, c * 0.8, n, 1] } },
  soil: { name: 'Đất', rough: 1, tile: 5, bump: 2.6, px: (u, v) => { const n = fbm(u, v, 14, 4), [d, id] = cells(u, v, 14), h = step(0, 0.4, d) * id; return g(0.55 + n * 0.32 + h * 0.18, n * 0.6 + h * 0.4) } },
  sand: { name: 'Cát / sỏi', rough: 1, tile: 5, bump: 1.6, px: (u, v) => { const [d, id] = cells(u, v, 26), h = step(0, 0.45, d); return g(0.66 + id * 0.26 + h * 0.1, h * (0.5 + id * 0.5)) } },
}
export const matOf = (id: string | undefined): MatDef => MATS[id ?? ''] ?? MATS.fomex

export interface Surface { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture; bump: number }
const surfaces = new Map<string, Surface>()
/** Bộ hoa văn của vật liệu (tính một lần rồi dùng chung cho mọi vật). */
export function surfaceOf(id: string | undefined): Surface | null {
  const key = MATS[id ?? ''] ? id! : 'fomex', m = MATS[key]
  if (!m.px) return null
  const hit = surfaces.get(key)
  if (hit) return hit
  const n = Math.min(256, m.size ?? 256), col = new Uint8ClampedArray(n * n * 4), nor = new Uint8ClampedArray(n * n * 4), rgh = new Uint8ClampedArray(n * n * 4), H = new Float32Array(n * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [r, gg, b, h, q] = m.px((x + 0.5) / n, (y + 0.5) / n), i = y * n + x
    H[i] = h
    // canvas lưu sRGB; giá trị tính theo sáng tối mắt nhìn nên ghi thẳng
    col[i * 4] = r * 255; col[i * 4 + 1] = gg * 255; col[i * 4 + 2] = b * 255; col[i * 4 + 3] = 255
    rgh[i * 4] = 0; rgh[i * 4 + 1] = Math.min(1, m.rough * q) * 255; rgh[i * 4 + 2] = 255; rgh[i * 4 + 3] = 255
  }
  const at = (x: number, y: number) => H[((y + n) % n) * n + (x + n) % n], k = n / 128
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4
    nor[i] = (dx / l * 0.5 + 0.5) * 255; nor[i + 1] = (dy / l * 0.5 + 0.5) * 255; nor[i + 2] = (1 / l * 0.5 + 0.5) * 255; nor[i + 3] = 255
  }
  const tex = (d: Uint8ClampedArray, srgb: boolean) => {
    const cv = document.createElement('canvas')
    cv.width = cv.height = n
    cv.getContext('2d')!.putImageData(new ImageData(d as Uint8ClampedArray<ArrayBuffer>, n, n), 0, 0)
    const t = new THREE.CanvasTexture(cv)
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const s = { map: tex(col, true), normalMap: tex(nor, false), roughnessMap: tex(rgh, false), bump: m.bump ?? 1 }
  surfaces.set(key, s)
  return s
}

/** Lá, cỏ, hoa: ảnh có nền trong suốt vẽ bằng nét cong. */
export type LeafKind = 'leaf' | 'needle' | 'blade' | 'frond' | 'petal'
const leafCache = new Map<LeafKind, THREE.Texture>()
export function leafTexture(kind: LeafKind): THREE.Texture {
  const hit = leafCache.get(kind)
  if (hit) return hit
  const n = 256, cv = document.createElement('canvas')
  cv.width = cv.height = n
  const c = cv.getContext('2d')!
  const leaf = (x: number, y: number, a: number, L: number, W: number, k: number) => {
    c.save(); c.translate(x, y); c.rotate(a)
    const gr = c.createLinearGradient(0, -W, 0, W)
    gr.addColorStop(0, `hsl(0 0% ${k * 100}%)`); gr.addColorStop(0.5, `hsl(0 0% ${k * 88}%)`); gr.addColorStop(1, `hsl(0 0% ${k * 70}%)`)
    c.fillStyle = gr
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * 0.25, -W, L * 0.7, -W * 0.8, L, 0); c.bezierCurveTo(L * 0.7, W * 0.8, L * 0.25, W, 0, 0); c.fill()
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, 0); c.lineTo(L * 0.9, 0); c.stroke()
    c.restore()
  }
  if (kind === 'leaf') for (let i = 0; i < 26; i++) { const r = Math.sqrt(hash(i, 1)) * 78, a = hash(i, 2) * 6.283; leaf(128 + Math.cos(a) * r - 14, 128 + Math.sin(a) * r, a + (hash(i, 3) - 0.5) * 2, 44 + hash(i, 4) * 22, 13 + hash(i, 5) * 6, 0.66 + hash(i, 6) * 0.34) }
  if (kind === 'needle') for (let i = 0; i < 90; i++) { const t = i / 90, x = 14 + t * 220, s = i % 2 ? 1 : -1; leaf(x, 128, s * (0.75 - t * 0.25) + (hash(i, 1) - 0.5) * 0.3, 74 * (1 - t * 0.55), 3.4, 0.6 + hash(i, 2) * 0.4) }
  if (kind === 'blade') for (let i = 0; i < 17; i++) {
    const x = 22 + hash(i, 1) * 212, top = 20 + hash(i, 2) * 120, lean = (hash(i, 3) - 0.5) * 90, w = 5 + hash(i, 4) * 4, gr = c.createLinearGradient(0, 256, 0, top)
    gr.addColorStop(0, '#6f6f6f'); gr.addColorStop(1, '#ffffff'); c.fillStyle = gr
    c.beginPath(); c.moveTo(x - w, 256); c.quadraticCurveTo(x - w * 0.6, (256 + top) / 2, x + lean, top); c.quadraticCurveTo(x + w * 0.9, (256 + top) / 2, x + w, 256); c.fill()
  }
  if (kind === 'frond') { for (let i = 0; i < 74; i++) { const t = i / 74, s = i % 2 ? 1 : -1; leaf(6 + t * 226, 128, s * (1.12 - t * 0.7 + (hash(i, 3) - 0.5) * 0.12), 34 + 96 * Math.sin(Math.PI * (0.14 + t * 0.8)), 3.9, 0.72 + hash(i, 2) * 0.28) } c.fillStyle = '#c9c9a0'; c.fillRect(0, 125, 240, 6) }
  if (kind === 'petal') { for (let i = 0; i < 9; i++) leaf(128, 128, i * 0.698, 116, 34, 0.86 + (i % 3) * 0.07); c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(128, 128, 27, 0, 7); c.fill() }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  leafCache.set(kind, t)
  return t
}
let sea: { normal: THREE.Texture; light: THREE.Texture } | null = null
/** Mặt nước: gợn sóng lăn tăn và mạng sáng dưới đáy. */
export function waterTexture() {
  if (sea) return sea
  const n = 256, H = new Float32Array(n * n), web = new Uint8ClampedArray(n * n * 4), nor = new Uint8ClampedArray(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, a = fbm(u, v, 4, 3, 2) * 0.09, b = fbm(u, v, 4, 3, 5) * 0.09, i = y * n + x
    H[i] = noise(u + a, v + b, 7, 9) * 0.6 + noise(u + b, v - a, 17, 13, 3) * 0.3 + noise(u, v, 34, 30, 6) * 0.1
    const [d] = cells((u + a * 1.4) % 1, (v + b * 1.4) % 1, 9), l = (1 - step(0, 0.13, d)) ** 2 * (0.35 + fbm(u, v, 5, 2, 7) * 0.9)
    web[i * 4] = web[i * 4 + 1] = web[i * 4 + 2] = 255; web[i * 4 + 3] = l * 255
  }
  const at = (x: number, y: number) => H[((y + n) % n) * n + (x + n) % n]
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * 6, dy = (at(x, y + 1) - at(x, y - 1)) * 6, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4
    nor[i] = (dx / l * 0.5 + 0.5) * 255; nor[i + 1] = (dy / l * 0.5 + 0.5) * 255; nor[i + 2] = (1 / l * 0.5 + 0.5) * 255; nor[i + 3] = 255
  }
  const tex = (d: Uint8ClampedArray) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = n
    cv.getContext('2d')!.putImageData(new ImageData(d as Uint8ClampedArray<ArrayBuffer>, n, n), 0, 0)
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
    return t
  }
  return sea = { normal: tex(nor), light: tex(web) }
}
let blob: THREE.Texture | null = null
/** Bóng tiếp xúc mờ dưới chân vật. */
export function contactTexture(): THREE.Texture {
  if (blob) return blob
  const n = 64, cv = document.createElement('canvas')
  cv.width = cv.height = n
  const c = cv.getContext('2d')!, im = c.createImageData(n, n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = Math.abs(x / (n - 1) * 2 - 1), v = Math.abs(y / (n - 1) * 2 - 1), d = Math.pow(u ** 4 + v ** 4, 0.25)
    im.data[(y * n + x) * 4 + 3] = (1 - step(0.45, 1, d)) * 150
  }
  c.putImageData(im, 0, 0)
  blob = new THREE.CanvasTexture(cv)
  return blob
}

/** Bầu trời HDR nhỏ để kính, sơn, kim loại có cái mà phản chiếu. */
export function skyEnv(gl: THREE.WebGLRenderer, sun: THREE.Vector3): THREE.Texture {
  const w = 256, h = 128, d = new Uint16Array(w * h * 4), v = new THREE.Vector3(), s = sun.clone().normalize(), F = THREE.DataUtils.toHalfFloat
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const el = (y + 0.5) / h * Math.PI - Math.PI / 2, az = (x + 0.5) / w * Math.PI * 2 - Math.PI
    v.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az))
    const up = v.y, i = (y * w + x) * 4, cloud = up > 0 ? step(0.5, 0.78, fbm(x / w, y / h, 6, 4)) * step(0.02, 0.35, up) : 0, k = Math.max(0, v.dot(s)), glow = k ** 300 * 34 + k ** 12 * 1.1
    const t = step(0, 0.8, up), sky = [1.12 - t * 0.72, 1.14 - t * 0.5, 1.16 - t * 0.12], gnd = 0.32 + 0.3 * step(-0.35, 0, up)
    const c = up > 0 ? sky.map(q => q + (1.7 - q) * cloud * 0.8) : [gnd * 1.06, gnd, gnd * 0.9]
    d[i] = F(c[0] + glow); d[i + 1] = F(c[1] + glow * 0.93); d[i + 2] = F(c[2] + glow * 0.8); d[i + 3] = F(1)
  }
  const tex = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType)
  tex.mapping = THREE.EquirectangularReflectionMapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true
  const pm = new THREE.PMREMGenerator(gl), out = pm.fromEquirectangular(tex).texture
  pm.dispose(); tex.dispose()
  return out
}

const labelCache = new Map<string, THREE.Texture>()
/** Chữ trên biển/nhãn linh kiện. */
export function labelTexture(text: string, fg: string, bg: string, ratio: number): THREE.Texture {
  const key = `${text}|${fg}|${bg}|${ratio.toFixed(1)}`
  const hit = labelCache.get(key)
  if (hit) return hit
  const cv = document.createElement('canvas')
  cv.height = 128; cv.width = Math.round(Math.min(1024, Math.max(64, 128 * ratio)))
  const c = cv.getContext('2d')!
  if (bg !== 'none') { c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height) }
  let size = 92
  do { c.font = `700 ${size}px "Be Vietnam Pro", system-ui, sans-serif`; size -= 4 } while (size > 14 && c.measureText(text).width > cv.width * 0.9)
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText(text, cv.width / 2, cv.height / 2 + 4)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  if (labelCache.size > 200) labelCache.clear()
  labelCache.set(key, t)
  return t
}

// ---------- khối hình ----------
const geos = new Map<string, THREE.BufferGeometry>()
/** Hình dùng chung theo khoá; quá nhiều thì bỏ bớt hình cũ (three tự nạp lại nếu còn dùng). */
export function geoOf(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let q = geos.get(key)
  if (q) return q
  q = make()
  geos.set(key, q)
  if (geos.size > 1500) { const [k, old] = geos.entries().next().value!; geos.delete(k); old.dispose() }
  return q
}
/** Trải hoa văn theo cm: mỗi tam giác chiếu theo trục pháp tuyến lớn nhất. */
function cmUV(src: THREE.BufferGeometry, tile: number): THREE.BufferGeometry {
  const q = src.index ? src.toNonIndexed() : src, p = q.attributes.position, n = q.attributes.normal, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i += 3) {
    const s = (f: (k: number) => number) => Math.abs(f(i) + f(i + 1) + f(i + 2)), x = s(k => n.getX(k)), y = s(k => n.getY(k)), z = s(k => n.getZ(k))
    for (let k = i; k < i + 3; k++) {
      const [a, b] = y >= x && y >= z ? [p.getX(k), p.getZ(k)] : x >= z ? [p.getZ(k), p.getY(k)] : [p.getX(k), p.getY(k)]
      uv[k * 2] = a / tile; uv[k * 2 + 1] = b / tile
    }
  }
  q.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return q
}
const f3 = (v: number) => v.toFixed(3)
/** Hộp cạnh bo nhẹ: cạnh bắt sáng như vật thật. `r` = bán kính bo. */
export function cmBox(w: number, h: number, d: number, tile: number, r?: number): THREE.BufferGeometry {
  const m = Math.min(w, h, d), q = Math.min(m * 0.49, r ?? Math.min(0.14, m * 0.18))
  // thớ gỗ, vân chạy dọc cạnh dài nhất
  return geoOf(`b${f3(w)},${f3(h)},${f3(d)},${tile},${f3(q)}`, () => {
    const o = q < 0.02 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, r && r > 0.25 ? 3 : 1, q)
    const out = cmUV(o, tile || 5), uv = out.attributes.uv
    if (h > w * 1.6 && h > d * 1.6) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i))
    return out
  })
}
/** Khối đa giác đùn theo trục Z, đặt giữa gốc; `bevel` = vát cạnh. */
export function cmPrism(pts: [number, number][], depth: number, tile: number, bevel = 0): THREE.BufferGeometry {
  return geoOf(`p${JSON.stringify(pts)},${f3(depth)},${tile},${bevel}`, () => {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), b = Math.min(bevel, depth * 0.45)
    const q = new THREE.ExtrudeGeometry(s, b ? { depth: depth - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 } : { depth, bevelEnabled: false })
    q.translate(0, 0, -depth / 2 + b)
    return cmUV(q, tile)
  })
}
export function cmCyl(r: number, r2: number, h: number, seg: number, open: boolean, tile: number): THREE.BufferGeometry {
  return geoOf(`c${f3(r)},${f3(r2)},${f3(h)},${seg},${open},${tile}`, () => {
    const q = new THREE.CylinderGeometry(r2, r, h, seg, 1, open), uv = q.attributes.uv, side = (seg + 1) * 2, t = tile || 5
    const nu = Math.max(1, Math.round(Math.PI * 2 * Math.max(r, r2) / t)), R = Math.max(r, r2) * 2 / t
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (i < side ? nu : R), uv.getY(i) * (i < side ? h / t : R))
    return q
  })
}
/** Thân trơn nối qua các mặt cắt dọc trục Z (vỏ xe, thân người…). `e` càng lớn mặt cắt càng vuông. */
export interface Cut { z: number; x?: number; y0: number; y1: number; w: number; e?: number }
export function loft(key: string, cuts: Cut[], ring = 28): THREE.BufferGeometry {
  return geoOf(`l${key}${ring}${JSON.stringify(cuts)}`, () => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], pw = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k
    for (const c of cuts) for (let i = 0; i < ring; i++) {
      const a = i / ring * Math.PI * 2, k = 2 / (c.e ?? 4)
      pos.push((c.x ?? 0) + c.w * pw(Math.cos(a), k), (c.y0 + c.y1) / 2 + (c.y1 - c.y0) / 2 * pw(Math.sin(a), k), c.z)
      uv.push(Math.abs(i / ring * 2 - 1) * c.w * 1.5, c.z / 2)
    }
    for (let j = 0; j < cuts.length - 1; j++) for (let i = 0; i < ring; i++) {
      const a = j * ring + i, b = j * ring + (i + 1) % ring
      idx.push(a, b, a + ring, b, b + ring, a + ring)
    }
    for (const j of [0, cuts.length - 1]) {
      const m = pos.length / 3, c = cuts[j]
      pos.push(c.x ?? 0, (c.y0 + c.y1) / 2, c.z); uv.push(0, c.z / 2 + 0.3)
      for (let i = 0; i < ring; i++) { const a = j * ring + i, b = j * ring + (i + 1) % ring; idx.push(...(j ? [m, a, b] : [m, b, a])) }
    }
    const q = new THREE.BufferGeometry()
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    q.setIndex(idx); q.computeVertexNormals()
    return q
  })
}
/** Một mái dốc lợp ngói âm dương: nằm trong mặt XZ, z = 0 ở nóc → z = `L` ở diềm; `top`/`bottom` = nửa bề rộng. */
export function roofTiles(top: number, bottom: number, L: number): THREE.BufferGeometry {
  return geoOf(`r${f3(top)},${f3(bottom)},${f3(L)}`, () => {
    const tw = 1.5, rows = Math.max(3, Math.round(L / 1.9)), sx = Math.min(420, Math.ceil(Math.max(top, bottom) * 2 / tw * 8)), pos: number[] = [], uv: number[] = [], idx: number[] = []
    const zs: [number, number][] = []
    for (let r = 0; r < rows; r++) zs.push([r / rows, 0.02], [(r + 0.94) / rows, 0.3], [(r + 0.999) / rows, 0.3])
    zs.push([1, 0.02])
    zs.forEach(([t, lift]) => {
      const half = top + (bottom - top) * t
      for (let i = 0; i <= sx; i++) {
        const x = (i / sx * 2 - 1) * half, w = Math.sin(x / tw * Math.PI)
        pos.push(x, lift + Math.abs(w) ** 0.8 * 0.36, t * L); uv.push(x / 5, t * L / 5)
      }
    })
    const n = sx + 1
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < sx; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
    const q = new THREE.BufferGeometry()
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    q.setIndex(idx); q.computeVertexNormals()
    return q
  })
}
