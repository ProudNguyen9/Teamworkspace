// Breadboard (bảng cắm mạch) cỡ half+ — 50 hàng × 10 lỗ + 4 đường nguồn × 40 lỗ, bước chân 2.54 mm = 9.6 đơn vị
// (cùng thước với artwork @wokwi/elements nên chân linh kiện rơi đúng vào lỗ).
// Hướng đứng: mỗi "hàng" nối 5 lỗ nằm ngang (a–e | f–j), hai đường nguồn chạy dọc hai bên.
import type { PartDef, PinDef } from './iotModel'

export const BB_P = 9.6
export const BB_STRIPS = 50
const Y0 = 1.5 * BB_P
const RAIL_ROWS = 48
const LETTERS = 'abcdefghij'
const letterX = (i: number) => (i < 5 ? 4.2 + i : 11.2 + (i - 5)) * BB_P
const RAIL_X: Record<string, number> = { A: 1.2 * BB_P, B: 2.2 * BB_P, C: 17.2 * BB_P, D: 18.2 * BB_P }
export const BB_W = Math.round(19.4 * BB_P * 10) / 10
export const BB_H = Math.round((Y0 * 2 + (BB_STRIPS - 1) * BB_P) * 10) / 10
const r1 = (n: number) => Math.round(n * 10) / 10

export interface BbHole { id: string; x: number; y: number }

/** Chỉ số hàng nguồn m (0..47, bỏ khe sau mỗi 5 lỗ) → số thứ tự lỗ 1..40, hoặc -1 nếu là khe. */
const railNo = (m: number) => (m < 0 || m >= RAIL_ROWS || m % 6 === 5 ? -1 : Math.floor(m / 6) * 5 + (m % 6) + 1)
const railM = (n: number) => Math.floor((n - 1) / 5) * 6 + ((n - 1) % 5)

export function bbHoleXY(id: string): { x: number; y: number } | null {
  const c = id[0], n = parseInt(id.slice(1), 10)
  if (!Number.isFinite(n)) return null
  const li = LETTERS.indexOf(c)
  if (li >= 0) return n >= 1 && n <= BB_STRIPS ? { x: r1(letterX(li)), y: r1(Y0 + (n - 1) * BB_P) } : null
  if (c in RAIL_X) return n >= 1 && n <= 40 ? { x: r1(RAIL_X[c]), y: r1(Y0 + railM(n) * BB_P) } : null
  return null
}

/** Lỗ gần nhất với toạ độ cục bộ (lx, ly) trong bán kính tol. */
export function bbHoleAt(lx: number, ly: number, tol: number): BbHole | null {
  const row = Math.round((ly - Y0) / BB_P)
  if (Math.abs(ly - (Y0 + row * BB_P)) > tol) return null
  let best: BbHole | null = null, bd = tol
  const consider = (id: string, x: number, y: number) => {
    const d = Math.hypot(lx - x, ly - y)
    if (d <= bd) { bd = d; best = { id, x: r1(x), y: r1(y) } }
  }
  if (row >= 0 && row < BB_STRIPS) for (let i = 0; i < 10; i++) consider(LETTERS[i] + (row + 1), letterX(i), Y0 + row * BB_P)
  const rn = railNo(row)
  if (rn > 0) for (const k of Object.keys(RAIL_X)) consider(k + rn, RAIL_X[k], Y0 + row * BB_P)
  return best
}

/** Nhóm dẫn điện của lỗ: nửa hàng (a–e / f–j) hoặc cả đường nguồn. */
export function bbGroup(pinId: string): string | null {
  const c = pinId[0], n = parseInt(pinId.slice(1), 10)
  if (!Number.isFinite(n) || String(n) !== pinId.slice(1)) return null
  const li = LETTERS.indexOf(c)
  if (li >= 0) return n >= 1 && n <= BB_STRIPS ? `S${n}${li < 5 ? 'L' : 'R'}` : null
  return c in RAIL_X && n >= 1 && n <= 40 ? `R${c}` : null
}

export const RAIL_COLS = Object.entries(RAIL_X).map(([k, x]) => ({ k, x }))
export { LETTERS as BB_LETTERS, letterX as bbLetterX, Y0 as BB_Y0, railNo as bbRailNo }

const pins: PinDef[] = []
for (let n = 1; n <= BB_STRIPS; n++)
  for (let i = 0; i < 10; i++) {
    const id = LETTERS[i] + n, p = bbHoleXY(id)!
    pins.push({ id, label: id, dx: p.x, dy: p.y })
  }
for (const k of Object.keys(RAIL_X))
  for (let n = 1; n <= 40; n++) {
    const id = k + n, p = bbHoleXY(id)!
    pins.push({ id, label: `${k === 'A' || k === 'D' ? '+' : '−'} ${id}`, dx: p.x, dy: p.y })
  }

export const BREADBOARD_DEF: PartDef = {
  type: 'breadboard', name: 'Breadboard 400', w: BB_W, h: BB_H, pins, fidelity: 'real',
}
