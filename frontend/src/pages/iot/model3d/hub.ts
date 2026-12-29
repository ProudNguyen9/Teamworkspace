// Hộp điều khiển IoT: gom board, relay, nguồn vào một hộp; bê hộp đi đâu dây tín hiệu tự đi men tường theo tới đó.
// Thuần logic (không Three.js) để kiểm thử được.
import { ANALOG_FEEDS, isBoardPart, partDef, type CircuitDoc, type CircuitPart, type CircuitWire, type PinDef } from '../iotModel'
import { newId } from '../iotModel'
import { add, aabbOf, facing, mulV, rotMat, round, toWorld, type ModelDoc, type ModelItem, type V3 } from './modelDoc'
import { defOf } from './catalog'
import { partItem, partSize } from './partSize'
import { bite, bodySize, colliders, type Col } from './walk'

export const HUB = 'iot-hub'
/** Cỡ linh kiện khi đặt vào nhà thu nhỏ: đúng tỉ lệ thì bé quá không bấm được, nên để nhỉnh hơn một chút. */
export const HUB_K = 0.26, SENSOR_K = 0.45
/** Tỉ lệ hiển thị của một linh kiện so với cỡ thật. */
export const partK = (it: ModelItem) => Math.max(0.1, Math.min(1, Number(it.params?.k ?? 100) / 100))
export const scalePart = (it: ModelItem, k: number): ModelItem => {
  const q = k / partK(it)
  return { ...it, s: it.s.map(v => round(v * q, 3)) as V3, params: { ...it.params, k: Math.round(k * 100) } }
}

// ---------- tư thế ----------
const DEG = 180 / Math.PI
const mulM = (a: number[], b: number[]) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]))
const flipM = (m: number[]) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]
/** Góc YXZ (độ) từ ma trận xoay. */
export function eulerOf(m: number[]): V3 {
  const x = Math.asin(Math.max(-1, Math.min(1, -m[5])))
  const [y, z] = Math.abs(m[5]) < 0.99999 ? [Math.atan2(m[2], m[8]), Math.atan2(m[3], m[4])] : [Math.atan2(-m[6], m[0]), 0]
  return [round(x * DEG, 2), round(y * DEG, 2), round(z * DEG, 2)]
}
/** Xoay thêm quanh trục +Y riêng của vật. */
export const spun = (r: V3, deg: number): V3 => deg ? eulerOf(mulM(rotMat(r), rotMat([0, deg, 0]))) : r
/** Dời cả khối cứng sao cho vật `lead` về tư thế mới. */
export function reseat(items: ModelItem[], lead: ModelItem, p: V3, r: V3): ModelItem[] {
  const a = rotMat(lead.r), d = mulM(rotMat(r), flipM(a))
  return items.map(i => i.id === lead.id ? { ...i, p, r } : {
    ...i, r: eulerOf(mulM(d, rotMat(i.r))),
    p: add(p, mulV(d, [i.p[0] - lead.p[0], i.p[1] - lead.p[1], i.p[2] - lead.p[2]])).map(v => round(v, 3)) as V3,
  })
}

// ---------- gom mạch vào hộp ----------
const INNER = new Set(['resistor', 'capacitor', 'transistor-npn', 'transistor-pnp', 'diode', 'hc595', 'hc165', 'l293d', 'l298n', 'uln2003', 'a4988', 'eeprom', 'relay', 'relay-2', 'relay-4', 'rtc', 'ds3231', 'ds1302', 'pcf8563',
  'ads1115', 'mcp23017', 'ina219', 'ina226', 'acs712', 'volt-div', 'bat9v', 'holder-aa', 'buck2596', 'microsd', 'hc05'])
/** Linh kiện thuộc phần mạch, nằm trong hộp chứ không gắn ngoài hiện trường. */
export const isInner = (type: string) => isBoardPart(type) || INNER.has(type)
/** Xếp linh kiện thành hàng trên đế hộp. `at` tính từ tâm đế (x, z). */
export function packHub(parts: { id: string; s: V3 }[]): { size: V3; at: Record<string, [number, number]> } {
  const gap = 0.24, list = [...parts].sort((a, b) => b.s[2] * b.s[0] - a.s[2] * a.s[0])
  const area = list.reduce((s, i) => s + (i.s[0] + gap) * (i.s[2] + gap), 0), W = Math.max(...list.map(i => i.s[0]), Math.sqrt(area * 1.7))
  const rows: { x: number; d: number; ids: [string, number][] }[] = []
  for (const i of list) {
    let row = rows.find(q => q.x + i.s[0] <= W + 0.01 && q.d >= i.s[2])
    if (!row) rows.push(row = { x: 0, d: i.s[2], ids: [] })
    row.ids.push([i.id, row.x + i.s[0] / 2]); row.x += i.s[0] + gap
  }
  const w = Math.max(...rows.map(q => q.x - gap)), d = rows.reduce((s, q) => s + q.d + gap, -gap), at: Record<string, [number, number]> = {}
  let z = -d / 2
  for (const q of rows) { for (const [id, x] of q.ids) at[id] = [round(x - (q.x - gap) / 2, 3), round(z + q.d / 2, 3)]; z += q.d + gap }
  return { size: [round(w + 0.9), round(Math.max(...list.map(i => i.s[1])) + 0.55), round(d + 1.3)], at }
}
/** Dựng hộp cùng linh kiện bên trong ở một tư thế cho trước. */
export function makeHub(id: string, group: string, parts: { it: ModelItem }[], p: V3, r: V3): ModelItem[] {
  const { size, at } = packHub(parts.map(q => ({ id: q.it.id, s: q.it.s }))), hub: ModelItem = { id, type: HUB, p, r, s: size, group }
  return [hub, ...parts.map(({ it }) => ({ ...it, group, r, p: toWorld(hub, [at[it.id][0], 0.16, at[it.id][1] - 0.15]).map(v => round(v, 3)) as V3 }))]
}
/** Tư thế treo hộp đẹp nhất: mặt tường trong nhà, ngang tầm tay, không đè lên đồ khác. */
function hangSpot(items: ModelItem[], size: V3, h: number): { p: V3; r: V3 } | null {
  const floors = items.filter(i => i.type === 'floor' && !i.hidden).map(aabbOf), main = floors[0]
  const inside = (x: number, z: number) => floors.some(f => x > f.min[0] + 0.5 && x < f.max[0] - 0.5 && z > f.min[2] + 0.5 && z < f.max[2] - 0.5)
  let best: { p: V3; r: V3 } | null = null, score = Infinity
  for (const w of items) {
    if (!/^(wall|wall-brick|wall-door|wall-window|sheet)$/.test(w.type) || w.hidden || Math.abs(w.r[0]) > 1 || w.s[1] < size[2] + 2 || w.s[2] > 2) continue
    const y = Math.max(size[2] / 2 + 0.6, Math.min(w.s[1] - size[2] / 2 - 0.5, h * 0.72))
    for (const s of [1, -1]) for (let x = -w.s[0] / 2 + size[0] / 2 + 0.6; x <= w.s[0] / 2 - size[0] / 2 - 0.6; x += 1) {
      const n = mulV(rotMat(w.r), [0, 0, s]), p = toWorld(w, [x, y, s * (w.s[2] / 2 + 0.01)])
      const front: V3 = [p[0] + n[0] * h * 0.3, p[1], p[2] + n[2] * h * 0.3]
      if (floors.length && !inside(front[0], front[2])) continue
      const box = { p, r: [90, round(Math.atan2(n[0], n[2]) * DEG, 1), 0] as V3, s: size }, a = aabbOf(box)
      const clash = items.some(o => { if (o.id === w.id || o.hidden || o.type === 'floor') return false; const b = aabbOf(o); return [0, 1, 2].every(k => a.min[k] < b.max[k] - 0.05 && a.max[k] > b.min[k] + 0.05) })
      const hole = /door|window/.test(w.type) && Math.abs(x) < Number(w.params?.dw ?? 7) / 2 + size[0] / 2 + 0.6
      if (clash || hole) continue
      const d = main ? Math.hypot(p[0] - (main.min[0] + main.max[0]) / 2, p[2] - (main.min[2] + main.max[2]) / 2) : Math.hypot(p[0], p[2])
      if (d < score) { score = d; best = { p: p.map(v => round(v, 3)) as V3, r: box.r } }
    }
  }
  return best
}
export const hubOf = (model: ModelDoc | undefined) => model?.items.find(i => i.type === HUB && !i.hidden)
export const insideOf = (items: ModelItem[], hub: ModelItem) => hub.group ? items.filter(i => i.type === 'part' && i.group === hub.group) : []
/** Đưa board, relay, điện trở, nguồn… vào một hộp treo tường; cảm biến ngoài hiện trường thu về đúng tỉ lệ ngôi nhà. */
export function gatherHub(model: ModelDoc, circuit: CircuitDoc, mid: () => string): ModelDoc | null {
  const inner = circuit.parts.filter(p => isInner(p.type))
  if (!inner.some(p => isBoardPart(p.type)) || hubOf(model)) return null
  const house = model.items.some(i => /^wall|^floor$|^person$/.test(i.type)), size = bodySize(model.items), k = house ? HUB_K * size.h / 9 : 1
  const ids = new Set(inner.map(p => p.id)), rest = model.items.filter(i => !(i.type === 'part' && ids.has(i.part ?? '')))
  const parts = inner.map(p => { const old = model.items.find(i => i.part === p.id), it = partItem(old?.id ?? mid(), p); return { it: scalePart({ ...it, s: [...partSize(p.type)] }, k) } })
  const probe = packHub(parts.map(q => ({ id: q.it.id, s: q.it.s }))).size
  const spot = hangSpot(rest, probe, size.h) ?? { p: [round(model.base.w / 2 - probe[0] / 2 - 1), 0.1, round(model.base.d / 2 - probe[2] / 2 - 1)] as V3, r: [0, 0, 0] as V3 }
  // que đo cắm trong đất, nước giữ nguyên cỡ để vẫn chạm tới chỗ cần đo
  const field = rest.map(i => { const t = i.type === 'part' ? circuit.parts.find(p => p.id === i.part)?.type : undefined; return t && house && partK(i) === 1 && !/^(soil|soil-cap|water)$/.test(t) ? scalePart(i, SENSOR_K) : i })
  return { ...model, items: [...field, ...makeHub(mid(), mid(), parts, spot.p, spot.r)] }
}
/** Gom mới hoặc XẾP LẠI hộp điều khiển iot-hub sẵn có để cập nhật đủ board/relay/điện trở/nguồn theo mạch 2D mới,
 *  giữ nguyên đúng vị trí & góc xoay gắn tường đẹp như cũ (tự thu nhỏ cảm biến mới nếu còn đang ở cỡ 100%). */
export function repackHub(model: ModelDoc, circuit: CircuitDoc, mid: () => string): ModelDoc | null {
  const inner = circuit.parts.filter(p => isInner(p.type))
  if (!inner.some(p => isBoardPart(p.type))) return null
  const oldHub = hubOf(model)
  if (!oldHub) return gatherHub(model, circuit, mid)
  const house = model.items.some(i => /^wall|^floor$|^person$/.test(i.type)), size = bodySize(model.items)
  const prevInside = insideOf(model.items, oldHub)
  const k = prevInside.length ? partK(prevInside[0]) : (house ? HUB_K * size.h / 9 : 1)
  const innerIds = new Set(inner.map(p => p.id))
  const group = oldHub.group ?? mid()
  const rest = model.items.filter(i => i.id !== oldHub.id && !(i.type === 'part' && (i.group === oldHub.group || innerIds.has(i.part ?? ''))))
  const parts = inner.map(p => {
    const old = model.items.find(i => i.part === p.id)
    const it = partItem(old?.id ?? mid(), p)
    return { it: scalePart({ ...it, s: [...partSize(p.type)] }, k) }
  })
  const field = rest.map(i => {
    const t = i.type === 'part' ? circuit.parts.find(p => p.id === i.part)?.type : undefined
    return t && house && partK(i) === 1 && !/^(soil|soil-cap|water)$/.test(t) ? scalePart(i, SENSOR_K) : i
  })
  return { ...model, items: [...field, ...makeHub(oldHub.id, group, parts, oldHub.p, oldHub.r)] }
}

// ---------- đi dây ----------
export interface Cable { part: string; hub: string; pts: V3[]; cm: number; cores: { color: string; from: V3; to: V3 }[] }
/** Vị trí một chân linh kiện trong không gian mô hình. */
export function pinAt(it: ModelItem, part: CircuitPart, pin: string): V3 | null {
  const d = partDef(part), p = d.pins.find(x => x.id === pin)
  return p ? toWorld(it, [(p.dx / d.w - 0.5) * it.s[0] * 0.94, 0.3 * partK(it), (p.dy / d.h - 0.5) * it.s[2] * 0.94]) : null
}
const STRUCT = /^(wall|wall-door|wall-window|wall-brick|glass-wall|pillar|sheet|sheet-hole)$/
interface Grid { c: number; nx: number; nz: number; x0: number; z0: number; cost: Uint8Array; y: Float32Array; wall: Uint8Array }
function gridOf(model: ModelDoc, cols: Col[]): Grid {
  const c = Math.max(model.base.w, model.base.d) > 120 ? 1 : 0.5, nx = Math.ceil(model.base.w / c), nz = Math.ceil(model.base.d / c), N = nx * nz
  const g: Grid = { c, nx, nz, x0: -model.base.w / 2, z0: -model.base.d / 2, cost: new Uint8Array(N), y: new Float32Array(N), wall: new Uint8Array(N) }, inside = new Uint8Array(N), stuff = new Uint8Array(N)
  for (const q of cols) {
    const low = q.y1 <= 1.4, wall = STRUCT.test(q.type) && q.y0 < 2 && q.y1 > 3, solid = !low && q.y0 < 1.6
    if (!low && !wall && !solid) continue
    const pad = wall ? c * 0.55 : 0, R = Math.hypot(q.hw, q.hd) + 1
    for (let j = Math.max(0, Math.floor((q.z - R - g.z0) / c)); j < Math.min(nz, (q.z + R - g.z0) / c); j++)
      for (let i = Math.max(0, Math.floor((q.x - R - g.x0) / c)); i < Math.min(nx, (q.x + R - g.x0) / c); i++) {
        if (bite(q, g.x0 + (i + 0.5) * c, g.z0 + (j + 0.5) * c, pad) < 0) continue
        const n = j * nx + i
        if (low) { g.y[n] = Math.max(g.y[n], q.y1); if (q.type === 'floor') inside[n] = 1 } else if (wall) g.wall[n] = 1; else stuff[n] = 1
      }
  }
  for (let n = 0; n < N; n++) {
    const i = n % nx, by = g.wall[n - 1] && i || (g.wall[n + 1] && i < nx - 1) || g.wall[n - nx] || g.wall[n + nx]
    // men chân tường là rẻ nhất; băng giữa phòng, chui dưới đồ đạc hay khoan tường thì đắt
    g.cost[n] = g.wall[n] ? 34 : stuff[n] ? 16 : by ? 2 : inside[n] ? 9 : 4
  }
  return g
}
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], TURN = 7
/** Đường đi rẻ nhất từ một ô tới mọi ô (có phạt mỗi lần rẽ để dây đi thẳng). */
function flood(g: Grid, from: number): { best: Int32Array; prev: Int32Array } {
  const N = g.nx * g.nz * 4, best = new Int32Array(N).fill(1 << 29), prev = new Int32Array(N).fill(-1), todo: number[][] = []
  const push = (s: number, v: number, p: number) => { if (v < best[s]) { best[s] = v; prev[s] = p; (todo[v] ??= []).push(s) } }
  for (let d = 0; d < 4; d++) push(from * 4 + d, 0, -1)
  for (let v = 0; v < todo.length; v++) for (const s of todo[v] ?? []) {
    if (best[s] !== v) continue
    const n = s >> 2, i = n % g.nx, j = (n - i) / g.nx
    for (let d = 0; d < 4; d++) {
      const a = i + DIRS[d][0], b = j + DIRS[d][1]
      if (a < 0 || b < 0 || a >= g.nx || b >= g.nz) continue
      const m = b * g.nx + a
      push(m * 4 + d, v + g.cost[m] + (d === (s & 3) ? 0 : TURN), s)
    }
  }
  return { best, prev }
}
/** Dây không thả ngang ô cửa: lệch sang mép khung gần hơn rồi mới xuống. */
function dodge(items: ModelItem[], p: V3): V3[] {
  for (const it of items) {
    if (!/^(door|window|sliding-door)$/.test(it.type) || it.p[1] > p[1]) continue
    const a = it.r[1] * Math.PI / 180, dx = p[0] - it.p[0], dz = p[2] - it.p[2], x = dx * Math.cos(a) - dz * Math.sin(a), z = dx * Math.sin(a) + dz * Math.cos(a)
    if (Math.abs(x) > it.s[0] / 2 + 0.3 || Math.abs(z) > it.s[2] / 2 + 1) continue
    const m = (x < 0 ? -1 : 1) * (it.s[0] / 2 + 0.5) - x
    return [[p[0] + m * Math.cos(a), p[1], p[2] - m * Math.sin(a)]]
  }
  return []
}
/** Từ thiết bị xuống sàn: gắn tường thì thả thẳng, treo trần thì đi ngang tới tường gần nhất rồi mới xuống. */
function drop(g: Grid, it: ModelItem, at: V3): V3[] {
  const n = facing(it), out: V3 = [at[0] + n[0] * 0.12, at[1], at[2] + n[2] * 0.12]
  if (n[1] > -0.6) return [out]
  let best: V3 | null = null, len = Infinity
  for (const [dx, dz] of DIRS) for (let k = 1; k * g.c < Math.min(len, 60); k++) {
    const i = Math.floor((out[0] - g.x0) / g.c) + dx * k, j = Math.floor((out[2] - g.z0) / g.c) + dz * k
    if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) break
    if (g.wall[j * g.nx + i]) { len = k * g.c; best = [out[0] + dx * (len - g.c), at[1], out[2] + dz * (len - g.c)]; break }
  }
  return best ? [out, best] : [out]
}
const cell = (g: Grid, p: V3) => Math.max(0, Math.min(g.nz - 1, Math.floor((p[2] - g.z0) / g.c))) * g.nx + Math.max(0, Math.min(g.nx - 1, Math.floor((p[0] - g.x0) / g.c)))
/** Bỏ điểm thừa nằm giữa đoạn thẳng. */
function tidy(p: V3[]): V3[] {
  const q = p.filter((v, i) => !i || Math.hypot(...v.map((x, k) => x - p[i - 1][k])) > 1e-3)
  return q.filter((v, i) => {
    if (!i || i === q.length - 1) return true
    const a = q[i - 1], b = q[i + 1], u = v.map((x, k) => x - a[k]), w = b.map((x, k) => x - v[k])
    return u[0] * w[0] + u[1] * w[1] + u[2] * w[2] < 0.99999 * Math.hypot(...u) * Math.hypot(...w)
  })
}
/** Dây từ mỗi hộp ra từng thiết bị ngoài hộp, đi theo chân tường và mặt đất. */
export function cablesOf(model: ModelDoc, circuit: CircuitDoc): Cable[] {
  const items = model.items.filter(i => !i.hidden), hubs = items.filter(i => i.type === HUB), out: Cable[] = []
  if (!hubs.length) return out
  const at = new Map(items.filter(i => i.part).map(i => [i.part!, i])), kind = new Map(circuit.parts.map(p => [p.id, p]))
  let g: Grid | null = null
  for (const hub of hubs) {
    const own = new Set(insideOf(items, hub).map(i => i.part!)), ends = new Map<string, CircuitWire[]>()
    for (const w of circuit.wires) {
      const a = own.has(w.a.part), b = own.has(w.b.part), far = a ? w.b.part : w.a.part
      if (a !== b && at.has(far)) ends.set(far, [...(ends.get(far) ?? []), w])
    }
    if (!ends.size) continue
    g ??= gridOf(model, colliders(items.filter(i => !defOf(i)?.mobile), () => 0, () => 100))
    const gland = toWorld(hub, [0, hub.s[1] * 0.4, hub.s[2] / 2 + 0.12]), start = cell(g, gland), { best, prev } = flood(g, start), G = g
    const list = [...ends]
    list.forEach(([id, wires], n) => {
      const it = at.get(id)!, o = (n - (list.length - 1) / 2) * Math.min(0.16, hub.s[0] * 0.8 / list.length)
      const mouth = toWorld(hub, [o, hub.s[1] * 0.4, hub.s[2] / 2 + 0.12])
      const pins = wires.map(w => { const far = own.has(w.a.part) ? w.b : w.a, near = far === w.a ? w.b : w.a; return { w, near: pinAt(at.get(near.part)!, kind.get(near.part)!, near.pin), far: pinAt(it, kind.get(id)!, far.pin) } }).filter(q => q.near && q.far)
      if (!pins.length) return
      const tail = [0, 1, 2].map(k => pins.reduce((s, q) => s + q.far![k], 0) / pins.length) as V3, down = drop(G, it, tail).flatMap((p, i, l) => i === l.length - 1 ? [p, ...dodge(items, p)] : [p]), foot = down[down.length - 1], end = cell(G, foot)
      let s = [0, 1, 2, 3].reduce((a, d) => best[end * 4 + d] < best[a] ? end * 4 + d : a, end * 4)
      const mid: V3[] = []
      for (let last = -1; s >= 0; s = prev[s]) {
        const c = s >> 2, i = c % G.nx, j = (c - i) / G.nx, y = G.y[c] + 0.09, x = G.x0 + (i + 0.5) * G.c, z = G.z0 + (j + 0.5) * G.c
        if (last >= 0 && Math.abs(G.y[last] - G.y[c]) > 0.05) mid.push([x, G.y[last] + 0.09, z])
        mid.push([x, y, z]); last = c
      }
      const lay = (p: V3): V3 => [p[0] + o * 0.8, p[1] + Math.abs(o) * 0.5, p[2] + o * 0.8], e = lay(mid[0]), b = lay(mid[mid.length - 1])
      const pts = tidy([...down, [foot[0], e[1], foot[2]], [e[0], e[1], foot[2]], ...mid.map(lay), [b[0], b[1], mouth[2]], [mouth[0], b[1], mouth[2]], mouth]), cm = pts.reduce((l, p, i) => i ? l + Math.hypot(...p.map((v, k) => v - pts[i - 1][k])) : 0, 0)
      out.push({ part: id, hub: hub.id, pts, cm, cores: pins.flatMap(q => { const color = q.w.color ?? '#5d9cec'; return [{ color, from: q.near!, to: mouth }, { color, from: down[0], to: q.far! }] }) })
    })
  }
  return out
}

// ---------- nối chân ----------
const I2C = /^(SDA|SCL)$/, FIVE = /^(servo|servo-mg996|relay|relay-2|relay-4|mq\d+|stepper|l298n|uln2003|ws2812|led-ring|led-matrix-ws)$/
const OUT_ORDER = [26, 27, 25, 33, 32, 13, 14, 16, 17, 18, 19, 23, 4, 5], IN_ONLY = new Set([34, 35, 36, 39])
export interface PinPick { pin: PinDef; now: string; pick: string }
const isGnd = (p: PinDef) => p.role === 'gnd' || /^(GND\d?|−|K|VM)$/.test(p.id)
/** Chân board nên dùng cho từng chân linh kiện; `now` = chân đang nối (rỗng nếu chưa). */
export function suggestPins(circuit: CircuitDoc, part: CircuitPart, board: CircuitPart): PinPick[] {
  const bp = partDef(board).pins, used = new Set(circuit.wires.flatMap(w => [w.a, w.b]).filter(q => q.part === board.id).map(q => q.pin)), esp = board.type === 'esp32-devkit'
  const linked = (pin: string) => circuit.wires.flatMap(w => w.a.part === part.id && w.a.pin === pin ? [w.b] : w.b.part === part.id && w.b.pin === pin ? [w.a] : [])
  const take = (ok: (p: PinDef) => boolean) => { const q = bp.find(p => p.gpio != null && !used.has(p.id) && ok(p)); if (q) used.add(q.id); return q?.id ?? '' }
  const digital = () => {
    if (!esp) return take(p => (p.gpio ?? 0) >= 2 && (p.gpio ?? 0) <= 13)
    for (const g of OUT_ORDER) { const id = take(p => p.gpio === g); if (id) return id }
    return ''
  }
  return partDef(part).pins.map(pin => {
    const to = linked(pin.id), now = to.find(q => q.part === board.id)?.pin ?? ''
    if (now || to.length) return { pin, now, pick: now }   // đã nối (kể cả qua điện trở) thì không tự đổi
    let pick = ''
    if (isGnd(pin)) pick = bp.find(p => p.role === 'gnd')?.id ?? ''
    else if (pin.role === 'pwr' && !/^\+$/.test(pin.id)) pick = (FIVE.test(part.type) ? bp.find(p => /^(VIN|5V)$/.test(p.id)) : bp.find(p => /^(3V3|5V)$/.test(p.id)))?.id ?? ''
    else if (ANALOG_FEEDS[part.type]?.pin === pin.id) pick = take(p => esp ? IN_ONLY.has(p.gpio!) : (p.gpio ?? 0) >= 14) || take(p => esp && [32, 33].includes(p.gpio!))
    else if (I2C.test(pin.id)) pick = bp.find(p => esp ? p.gpio === (pin.id === 'SDA' ? 21 : 22) : p.id.endsWith(pin.id))?.id ?? ''
    else if (/^(ldr|ntc)$/.test(part.type)) pick = bp.find(p => /^(3V3|5V)$/.test(p.id))?.id ?? ''
    else if (/^button/.test(part.type) && pin.id === '2') pick = bp.find(p => p.role === 'gnd')?.id ?? ''
    // module có cả ngõ analog lẫn digital: chỉ cần dùng ngõ analog
    else if (!(pin.id === 'D0' && ANALOG_FEEDS[part.type]) && !/^(NO|NC|COM|ADDR|SDO)$/.test(pin.id)) pick = digital()
    return { pin, now, pick }
  })
}
/** Ghi lựa chọn chân thành dây nối thật trong mạch. */
export function rewire(circuit: CircuitDoc, part: CircuitPart, board: CircuitPart, picks: Record<string, string>): CircuitDoc {
  const between = (w: CircuitWire) => (w.a.part === part.id && w.b.part === board.id) || (w.b.part === part.id && w.a.part === board.id)
  const far = (w: CircuitWire) => w.a.part === part.id ? [w.a.pin, w.b.pin] : [w.b.pin, w.a.pin]
  const keep = circuit.wires.filter(w => !between(w) || picks[far(w)[0]] === far(w)[1]), have = new Set(keep.filter(between).map(w => far(w)[0]))
  const SIG = ['#f5a524', '#5d9cec', '#22c55e', '#a855f7', '#0ea5a4']
  const fresh = Object.entries(picks).filter(([pin, to]) => to && !have.has(pin)).map(([pin, to], i): CircuitWire => {
    const role = partDef(board).pins.find(p => p.id === to)?.role
    return { id: newId('w'), a: { part: part.id, pin }, b: { part: board.id, pin: to }, color: role === 'gnd' ? '#24262b' : role === 'pwr' ? '#e5484d' : SIG[i % SIG.length] }
  })
  return { ...circuit, wires: [...keep, ...fresh] }
}
/** Chân chỉ đọc được của ESP32: dùng để nhắc khi nối ngõ ra vào đó. */
export const inputOnly = (board: CircuitPart, pin: string) => board.type === 'esp32-devkit' && IN_ONLY.has(partDef(board).pins.find(p => p.id === pin)?.gpio ?? -1)
