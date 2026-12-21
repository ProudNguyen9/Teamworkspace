// Mô phỏng điện tối thiểu cho mạch DC: giải áp trên từng net bằng Gauss-Seidel,
// suy ra dòng qua từng phần tử. Nguồn: GND=0, 3V3=3.3, VIN=5, GPIO HIGH=3.3/LOW=0.
// Linh kiện = cạnh dẫn giữa 2 net (điện trở, LED, diode, NTC/LDR rời, biến trở,
// transistor S8050/S8550 làm công tắc). Tụ = hở mạch DC. Mức "thật" ở phạm vi
// định luật Ohm — không phải SPICE đầy đủ (analog phức tạp để phase sau).

import { buildNets, netOf, partDef as partDef0, type CircuitDoc, type CircuitPart, type CircuitPin, type Net } from './iotModel'

export interface ElemEdge {
  part: string
  a: string            // key net A
  b: string            // key net B
  g: number            // điện dẫn (S) — 0 = hở
  kind: 'r' | 'led' | 'diode' | 'pot' | 'sw' | 'ntc' | 'ldr'
  vf?: number          // sụt áp danh định (LED/diode) để tính dòng hiển thị
  ron?: number         // nội trở động của cạnh vf — mặc định RON_LED
}
export interface ElecResult {
  netV: Map<string, number>
  elemI: Map<string, number>      // dòng mA qua phần tử chính (key = partId hoặc partId:sub)
  ledState: Map<string, 'off' | 'dim' | 'ok' | 'burn'>
  transistorOn: Map<string, boolean>
  warnings: string[]
}

const RON_LED = 20        // nội trở động LED
const VF_LED = 2.0
const VF_DIODE = 0.7
const I_BURN = 0.03       // 30 mA → cháy
const I_OK = 0.003        // >3 mA → sáng bình thường

function num(p: CircuitPart, k: string, d: number): number {
  const v = Number(p.props?.[k])
  return Number.isFinite(v) && v > 0 ? v : d
}

/** Tập cạnh dẫn từ linh kiện — trả về [edge...] với a,b là netKey. */
export function buildEdges(doc: CircuitDoc, nets: Map<string, Net>, pinStates: Record<number, number> = {}): ElemEdge[] {
  const nk = (ref: CircuitPin) => netOf(nets, ref)?.key ?? `${ref.part}:${ref.pin}`
  const coilOn = (ref: CircuitPin) => {
    const g = netOf(nets, ref)?.gpios?.[0]
    return g != null && pinStates[g] === 1
  }
  const sw = (part: string, a: string, b: string, on: boolean) => out.push({ part, a, b, g: on ? 1 / 0.05 : 0, kind: 'sw' })
  const out: ElemEdge[] = []
  for (const p of doc.parts) {
    switch (p.type) {
      case 'resistor': {
        const r = num(p, 'ohms', 330)
        out.push({ part: p.id, a: nk({ part: p.id, pin: '1' }), b: nk({ part: p.id, pin: '2' }), g: 1 / r, kind: 'r' })
        break
      }
      case 'led': case 'rgb-led': {
        const legs = p.type === 'led' ? [['A', 'K'] as const]
          : [['R', 'C'] as const, ['G', 'C'] as const, ['B', 'C'] as const]
        for (const [an, ca] of legs)
          out.push({ part: `${p.id}:${an}`, a: nk({ part: p.id, pin: an }), b: nk({ part: p.id, pin: ca }), g: 1 / RON_LED, kind: 'led', vf: VF_LED })
        break
      }
      case 'diode':
        out.push({ part: p.id, a: nk({ part: p.id, pin: 'A' }), b: nk({ part: p.id, pin: 'K' }), g: 1 / RON_LED, kind: 'diode', vf: VF_DIODE })
        break
      case 'ntc': {
        // NTC 10k: R = R25 * exp(B(1/T - 1/298.15)) — T từ props (°C)
        const t = num(p, 'temp', 25), r25 = num(p, 'r25', 10000), b = num(p, 'beta', 3950)
        const r = r25 * Math.exp(b * (1 / (t + 273.15) - 1 / 298.15))
        out.push({ part: p.id, a: nk({ part: p.id, pin: '1' }), b: nk({ part: p.id, pin: '2' }), g: 1 / r, kind: 'ntc' })
        break
      }
      case 'ldr': {
        // LDR: R ≈ 10kΩ/(lux^0.7) — lux từ props
        const lux = Math.max(1, num(p, 'lux', 300))
        const r = 10000 / Math.pow(lux, 0.7)
        out.push({ part: p.id, a: nk({ part: p.id, pin: '1' }), b: nk({ part: p.id, pin: '2' }), g: 1 / Math.max(50, r), kind: 'ldr' })
        break
      }
      case 'pot': {
        // Biến trở = 2 trở quanh chạy giữa W: pos ∈ [0,1]
        const r = num(p, 'ohms', 10000), pos = Math.min(0.98, Math.max(0.02, Number(p.props?.pos ?? 0.5)))
        const w = nk({ part: p.id, pin: 'W' })
        out.push({ part: `${p.id}:a`, a: nk({ part: p.id, pin: '1' }), b: w, g: 1 / (r * pos), kind: 'pot' })
        out.push({ part: `${p.id}:b`, a: w, b: nk({ part: p.id, pin: '3' }), g: 1 / (r * (1 - pos)), kind: 'pot' })
        break
      }
      case 'capacitor':
        break // DC hở mạch
      case 'slide-pot': {
        // giống pot: prop value 0-100
        const r = num(p, 'ohms', 10000), pos = Math.min(0.98, Math.max(0.02, Number(p.props?.value ?? 50) / 100))
        const w = nk({ part: p.id, pin: 'W' })
        out.push({ part: `${p.id}:a`, a: nk({ part: p.id, pin: '1' }), b: w, g: 1 / (r * pos), kind: 'pot' })
        out.push({ part: `${p.id}:b`, a: w, b: nk({ part: p.id, pin: '3' }), g: 1 / (r * (1 - pos)), kind: 'pot' })
        break
      }
      case 'slide-switch': {
        const pos = Number(p.props?.pos ?? 0) // 0=C-L, 1=hở, 2=C-R
        if (pos !== 1) sw(p.id, nk({ part: p.id, pin: 'C' }), nk({ part: p.id, pin: pos === 0 ? 'L' : 'R' }), true)
        break
      }
      case 'dip4': case 'dip8': {
        const n = p.type === 'dip4' ? 4 : 8, mask = Number(p.props?.sw ?? 0)
        for (let i = 0; i < n; i++)
          sw(`${p.id}:${i + 1}`, nk({ part: p.id, pin: `${i + 1}A` }), nk({ part: p.id, pin: `${i + 1}B` }), !!((mask >> i) & 1))
        break
      }
      case 'reed':
        sw(p.id, nk({ part: p.id, pin: '1' }), nk({ part: p.id, pin: '2' }), !!p.props?.on)
        break
      case 'ir-led':
        out.push({ part: p.id, a: nk({ part: p.id, pin: 'A' }), b: nk({ part: p.id, pin: 'K' }), g: 1 / RON_LED, kind: 'led', vf: 1.3 })
        break
      case 'led-bar':
        for (let i = 1; i <= 10; i++)
          out.push({ part: `${p.id}:${i}`, a: nk({ part: p.id, pin: `A${i}` }), b: nk({ part: p.id, pin: `K${i}` }), g: 1 / RON_LED, kind: 'led', vf: VF_LED })
        break
      case 'flex': { // trở uốn ~10k phẳng → ~30k uốn hết
        const r = 10000 * (1 + Math.min(100, Math.max(0, Number(p.props?.bend ?? 0))) / 50)
        out.push({ part: p.id, a: nk({ part: p.id, pin: '1' }), b: nk({ part: p.id, pin: 'SIG' }), g: 1 / r, kind: 'r' })
        break
      }
      case 'force': { // FSR: không lực ~1MΩ, lực mạnh ~vài trăm Ω
        const r = Math.max(600, 1e6 / (1 + Math.max(0, Number(p.props?.force ?? 0)) * 20))
        out.push({ part: p.id, a: nk({ part: p.id, pin: '1' }), b: nk({ part: p.id, pin: 'SIG' }), g: 1 / r, kind: 'r' })
        break
      }
      case 'fan': case 'pump': case 'vibro': case 'solenoid': case 'speaker': {
        const r = p.type === 'fan' ? 33 : p.type === 'pump' ? 30 : p.type === 'vibro' ? 60 : p.type === 'solenoid' ? 15 : 8
        out.push({ part: p.id, a: nk({ part: p.id, pin: '+' }), b: nk({ part: p.id, pin: '−' }), g: 1 / r, kind: 'r' })
        break
      }
      case 'dc-motor':
        out.push({ part: p.id, a: nk({ part: p.id, pin: 'IN1' }), b: nk({ part: p.id, pin: 'IN2' }), g: 1 / 10, kind: 'r' })
        break
      case 'nema17':
        out.push({ part: `${p.id}:A`, a: nk({ part: p.id, pin: 'AP' }), b: nk({ part: p.id, pin: 'AM' }), g: 1 / 40, kind: 'r' })
        out.push({ part: `${p.id}:B`, a: nk({ part: p.id, pin: 'BP' }), b: nk({ part: p.id, pin: 'BM' }), g: 1 / 40, kind: 'r' })
        break
      case 'relay': {
        const on = coilOn({ part: p.id, pin: 'IN' })
        const c = nk({ part: p.id, pin: 'COM' })
        sw(`${p.id}:no`, c, nk({ part: p.id, pin: 'NO' }), on)
        sw(`${p.id}:nc`, c, nk({ part: p.id, pin: 'NC' }), !on)
        break
      }
      case 'relay-2': case 'relay-4': {
        const n = p.type === 'relay-2' ? 2 : 4
        for (let i = 1; i <= n; i++) {
          const on = coilOn({ part: p.id, pin: `IN${i}` })
          const c = nk({ part: p.id, pin: `C${i}` })
          sw(`${p.id}:no${i}`, c, nk({ part: p.id, pin: `NO${i}` }), on)
          sw(`${p.id}:nc${i}`, c, nk({ part: p.id, pin: `NC${i}` }), !on)
        }
        break
      }
      // Module giao thức: tải quiescent VCC→GND (vài mA) để solver thấy dòng nuôi.
      case 'ws2812': case 'led-ring': case 'led-matrix-ws': {
        const n = p.type === 'led-ring' ? 12 : p.type === 'led-matrix-ws' ? 64 : Math.max(1, Number(p.props?.leds ?? 8))
        const r = Math.max(20, 5 / (0.001 + n * 0.02)) // ~1mA nền + 20mA/LED giả định
        out.push({ part: p.id, a: nk({ part: p.id, pin: 'VCC' }), b: nk({ part: p.id, pin: 'GND' }), g: 1 / r, kind: 'r' })
        break
      }
      case 'tm1637': case 'hx711': case 'nokia5110': case 'st7735': case 'ili9341':
      case 'ds1302': case 'gps-neo6m': case 'hc05': case 'microsd': {
        const r = p.type === 'nokia5110' ? 1000 : p.type === 'st7735' ? 160 : p.type === 'ili9341' ? 130
          : p.type === 'tm1637' ? 120 : p.type === 'gps-neo6m' ? 110 : p.type === 'hc05' ? 125
          : p.type === 'microsd' ? 100 : p.type === 'ds1302' ? 4000 : 5000
        out.push({ part: p.id, a: nk({ part: p.id, pin: 'VCC' }), b: nk({ part: p.id, pin: 'GND' }), g: 1 / r, kind: 'r' })
        break
      }
      case 'ds18b20': {
        out.push({ part: p.id, a: nk({ part: p.id, pin: 'VDD' }), b: nk({ part: p.id, pin: 'GND' }), g: 1 / 3300, kind: 'r' })
        // trở kéo lên 4.7k VDD→DQ (datasheet) — giả lập trong solver để thấy dòng bus
        out.push({ part: `${p.id}:pu`, a: nk({ part: p.id, pin: 'VDD' }), b: nk({ part: p.id, pin: 'DAT' }), g: 1 / 4700, kind: 'r' })
        break
      }
      case 'transistor-npn': case 'transistor-pnp': {
        // C-E là công tắc — trạng thái quyết định ở pass 2 (xem dưới)
        const ceG = 0 // ban đầu tắt
        out.push({ part: `${p.id}:ce`, a: nk({ part: p.id, pin: 'C' }), b: nk({ part: p.id, pin: 'E' }), g: ceG, kind: 'sw' })
        // B-E: diode base (~0.7V) qua nội trở — để có sụt áp base thật
        const beA = p.type === 'transistor-npn' ? 'B' : 'E'
        const beB = p.type === 'transistor-npn' ? 'E' : 'B'
        out.push({ part: `${p.id}:be`, a: nk({ part: p.id, pin: beA }), b: nk({ part: p.id, pin: beB }), g: 1 / 200, kind: 'diode', vf: VF_DIODE, ron: 200 })
        break
      }
    }
  }
  return out
}

interface SrcMap { [netKey: string]: number }

const BOARD_TYPES = new Set(['esp32-devkit', 'arduino-uno', 'arduino-nano'])
/** Áp nguồn rời theo loại linh kiện — pin '+' của pin/khay/pin mặt trời/buck. */
const SRC_PIN_V: Record<string, (p: CircuitPart, pinId: string) => number | null> = {
  'bat9v': (_p, id) => id === 'VP' ? 9 : null,
  'holder-aa': (_p, id) => id === 'VP' ? 6 : null,
  'solar': (_p, id) => id === 'VP' ? 5 : null,
  'buck2596': (p, id) => id === 'OUTP' ? num(p, 'vout', 5) : null,
}

function sources(doc: CircuitDoc, nets: Map<string, Net>, pinStates: Record<number, number>): SrcMap {
  const src: SrcMap = {}
  for (const net of nets.values()) {
    if (net.gnd) src[net.key] = 0
    for (const pinRef of net.pins) {
      const part = doc.parts.find(p => p.id === pinRef.part)
      if (!part) continue
      if (BOARD_TYPES.has(part.type)) {
        if (pinRef.pin === '3V3') src[net.key] = 3.3
        else if (pinRef.pin === 'VIN' || pinRef.pin === '5V') src[net.key] = 5
        else {
          const gpio = partDef0(part).pins.find(q => q.id === pinRef.pin)?.gpio
          if (gpio != null && pinStates[gpio] != null)
            src[net.key] = pinStates[gpio] ? (part.type === 'esp32-devkit' ? 3.3 : 5) : 0
        }
        continue
      }
      const sv = SRC_PIN_V[part.type]?.(part, pinRef.pin)
      if (sv != null) src[net.key] = sv
    }
  }
  return src
}
/** Giải áp các net: fixed = nguồn; Gauss-Seidel. Cạnh có vf = dẫn qua Ron + bơm dòng g*vf (điốt tuyến tính hoá). */
function solveNets(edges: ElemEdge[], src: SrcMap, maxIter = 120): Map<string, number> {
  const v = new Map<string, number>()
  for (const k of Object.keys(src)) v.set(k, src[k])
  const all = new Set<string>()
  for (const e of edges) if (e.g > 0) { all.add(e.a); all.add(e.b) }
  for (const k of all) if (!v.has(k)) v.set(k, 0)
  for (let it = 0; it < maxIter; it++) {
    // trạng thái dẫn của cạnh vf theo áp vòng trước
    const vfOn = edges.map(e => !e.vf || (v.get(e.a) ?? 0) - (v.get(e.b) ?? 0) > e.vf)
    const next = new Map(v)
    for (const k of all) {
      if (k in src) continue
      let num = 0, den = 0
      edges.forEach((e, ei) => {
        if (e.g <= 0 || !vfOn[ei]) return
        const isA = e.a === k
        const other = isA ? e.b : e.b === k ? e.a : null
        if (!other) return
        num += e.g * ((v.get(other) ?? 0) + (e.vf ? (isA ? e.vf : -e.vf) : 0))
        den += e.g
      })
      if (den > 0) next.set(k, num / den)
    }
    v.clear()
    for (const [k, val] of next) v.set(k, val)
  }
  return v
}

/** Pass 2: transistor nào mở? NPN: Vb−Ve > ~0.7V; PNP: Ve−Vb > ~0.7V. */
function transistorStates(doc: CircuitDoc, nets: Map<string, Net>, v: Map<string, number>): Map<string, boolean> {
  const on = new Map<string, boolean>()
  const nv = (ref: CircuitPin) => v.get(netOf(nets, ref)?.key ?? '') ?? 0
  for (const p of doc.parts) {
    if (p.type !== 'transistor-npn' && p.type !== 'transistor-pnp') continue
    const vb = nv({ part: p.id, pin: 'B' }), ve = nv({ part: p.id, pin: 'E' })
    on.set(p.id, p.type === 'transistor-npn' ? vb - ve > 0.65 : ve - vb > 0.65)
  }
  return on
}

export function solveCircuit(doc: CircuitDoc, pinStates: Record<number, number>, extraSrc?: Map<string, number>): ElecResult {
  const nets = buildNets(doc)
  const src = sources(doc, nets, pinStates)
  if (extraSrc) for (const [k, val] of extraSrc) src[k] = val
  let edges = buildEdges(doc, nets, pinStates)

  // pass 1 (transistor tắt) → transistor nào mở → pass 2
  const on = transistorStates(doc, nets, solveNets(edges, src))
  edges = edges.map(e => e.kind === 'sw' && on.get(e.part.slice(0, -3)) ? { ...e, g: 1 / 0.5 } : e)
  const v = solveNets(edges, src)

  // dòng qua từng phần tử
  const elemI = new Map<string, number>()
  const ledState = new Map<string, 'off' | 'dim' | 'ok' | 'burn'>()
  const warnings: string[] = []
  for (const e of edges) {
    if (e.g <= 0) { elemI.set(e.part, 0); continue }
    let dv = (v.get(e.a) ?? 0) - (v.get(e.b) ?? 0)
    if (e.vf) dv = Math.max(0, dv - e.vf)
    const i = Math.abs(dv) * (e.vf ? 1 / (e.ron ?? RON_LED) : e.g)
    elemI.set(e.part, i * 1000) // mA
    if (e.kind === 'led') {
      const st = i <= 0.0002 ? 'off' : i > I_BURN ? 'burn' : i < I_OK ? 'dim' : 'ok'
      ledState.set(e.part, st)
      if (st === 'burn') warnings.push(`LED ${e.part.split(':')[0]} quá dòng ${(i * 1000).toFixed(0)}mA — cần trở hạn dòng`)
    }
  }
  // chập nguồn: net chứa cả pwr & gnd? (gnd & vcc cùng net → short)
  for (const n of nets.values())
    if (n.gnd && n.vcc) warnings.push('Chập nguồn: net nối thẳng VCC vào GND')
  return { netV: v, elemI, ledState, transistorOn: on, warnings }
}
