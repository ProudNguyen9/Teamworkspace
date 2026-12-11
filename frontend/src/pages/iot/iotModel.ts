// Mô hình mạch IoT Lab: linh kiện, chân, dây nối, nets.
// JSON circuit: { version, parts: [{id,type,x,y,props}], wires: [{id,a:{part,pin},b:{part,pin},color}] }

export interface CircuitPin { part: string; pin: string }
export interface CircuitPart { id: string; type: string; x: number; y: number; props: Record<string, unknown> }
export interface CircuitWire { id: string; a: CircuitPin; b: CircuitPin; color?: string }
/** Widget dashboard IoT: gauge (số), switch (publish on/off), chart (đồ thị), text (payload thô). */
export interface DashWidget { id: string; type: 'gauge' | 'switch' | 'chart' | 'text'; topic: string; label: string; min?: number; max?: number }
export interface CircuitDoc { version: number; parts: CircuitPart[]; wires: CircuitWire[]; dashboard?: DashWidget[] }

export function parseCircuit(json: string): CircuitDoc {
  try {
    const d = JSON.parse(json) as CircuitDoc
    if (Array.isArray(d?.parts) && Array.isArray(d?.wires)) return d
  } catch { /* ignore */ }
  return { version: 1, parts: [], wires: [] }
}

/** Định nghĩa một chân linh kiện: vị trí tương đối so với part.x/part.y. */
export interface PinDef { id: string; label: string; dx: number; dy: number; side?: 'l' | 'r' | 't' | 'b'; gpio?: number; role?: 'pwr' | 'gnd' | 'io' }
export interface PartDef {
  type: string
  name: string
  w: number
  h: number
  pins: PinDef[]
  /** mức "thật" hay "hành vi" để hiển thị badge */
  fidelity: 'real' | 'behavior'
}

// ---- ESP32 DevKit 30-pin: cột trái & phải, cách 22px, khởi đầu y=54 ----
const ROW = 22
const BW = 176
const rowY = (i: number) => 64 + i * ROW

const leftIds: [string, number | null, PinDef['role']][] = [
  ['EN', null, 'io'], ['VP', 36, 'io'], ['VN', 39, 'io'], ['GPIO34', 34, 'io'], ['GPIO35', 35, 'io'],
  ['GPIO32', 32, 'io'], ['GPIO33', 33, 'io'], ['GPIO25', 25, 'io'], ['GPIO26', 26, 'io'], ['GPIO27', 27, 'io'],
  ['GPIO14', 14, 'io'], ['GPIO12', 12, 'io'], ['GPIO13', 13, 'io'], ['GND2', null, 'gnd'], ['VIN', null, 'pwr'],
]
const rightIds: [string, number | null, PinDef['role']][] = [
  ['GPIO23', 23, 'io'], ['GPIO22', 22, 'io'], ['TX0', 1, 'io'], ['RX0', 3, 'io'], ['GPIO21', 21, 'io'],
  ['GPIO19', 19, 'io'], ['GPIO18', 18, 'io'], ['GPIO5', 5, 'io'], ['GPIO17', 17, 'io'], ['GPIO16', 16, 'io'],
  ['GPIO4', 4, 'io'], ['GPIO2', 2, 'io'], ['GPIO15', 15, 'io'], ['GND3', null, 'gnd'], ['3V3', null, 'pwr'],
]

const esp32Pins: PinDef[] = [
  ...leftIds.map(([id, gpio, role], i): PinDef => ({ id, label: id, dx: 0, dy: rowY(i), side: 'l', gpio: gpio ?? undefined, role })),
  ...rightIds.map(([id, gpio, role], i): PinDef => ({ id, label: id, dx: BW, dy: rowY(i), side: 'r', gpio: gpio ?? undefined, role })),
]

export const PART_DEFS: Record<string, PartDef> = {
  'esp32-devkit': {
    type: 'esp32-devkit', name: 'ESP32 DevKit', w: BW, h: rowY(14) + 24, pins: esp32Pins, fidelity: 'real',
  },
  led: {
    type: 'led', name: 'LED', w: 44, h: 66, fidelity: 'real',
    pins: [
      { id: 'A', label: '+', dx: 12, dy: 64, side: 'b', role: 'io' },
      { id: 'K', label: '−', dx: 32, dy: 64, side: 'b', role: 'io' },
    ],
  },
  button: {
    type: 'button', name: 'Nút bấm', w: 52, h: 52, fidelity: 'real',
    pins: [
      { id: '1', label: '1', dx: 0, dy: 26, side: 'l' },
      { id: '2', label: '2', dx: 52, dy: 26, side: 'r' },
    ],
  },
  buzzer: {
    type: 'buzzer', name: 'Còi buzzer', w: 64, h: 60, fidelity: 'behavior',
    pins: [
      { id: '+', label: '+', dx: 22, dy: 58, side: 'b' },
      { id: '−', label: '−', dx: 42, dy: 58, side: 'b' },
    ],
  },
  servo: {
    type: 'servo', name: 'Servo SG90', w: 96, h: 74, fidelity: 'behavior',
    pins: [
      { id: 'GND', label: 'GND', dx: 24, dy: 72, side: 'b', role: 'gnd' },
      { id: 'VCC', label: 'VCC', dx: 48, dy: 72, side: 'b', role: 'pwr' },
      { id: 'SIG', label: 'SIG', dx: 72, dy: 72, side: 'b', role: 'io' },
    ],
  },
  keypad: {
    type: 'keypad', name: 'Keypad 4×4', w: 168, h: 190, fidelity: 'behavior',
    pins: [
      { id: 'R1', label: 'R1', dx: 0, dy: 30, side: 'l' }, { id: 'R2', label: 'R2', dx: 0, dy: 55, side: 'l' },
      { id: 'R3', label: 'R3', dx: 0, dy: 80, side: 'l' }, { id: 'R4', label: 'R4', dx: 0, dy: 105, side: 'l' },
      { id: 'C1', label: 'C1', dx: 168, dy: 30, side: 'r' }, { id: 'C2', label: 'C2', dx: 168, dy: 55, side: 'r' },
      { id: 'C3', label: 'C3', dx: 168, dy: 80, side: 'r' }, { id: 'C4', label: 'C4', dx: 168, dy: 105, side: 'r' },
    ],
  },
  'rgb-led': {
    type: 'rgb-led', name: 'LED RGB', w: 80, h: 60, fidelity: 'real',
    pins: [
      { id: 'R', label: 'R', dx: 10, dy: 58, side: 'b' },
      { id: 'G', label: 'G', dx: 30, dy: 58, side: 'b' },
      { id: 'B', label: 'B', dx: 50, dy: 58, side: 'b' },
      { id: 'C', label: '−', dx: 70, dy: 58, side: 'b', role: 'gnd' },
    ],
  },
  'seg7': {
    type: 'seg7', name: '7 đoạn', w: 74, h: 110, fidelity: 'real',
    pins: [
      { id: 'A', label: 'a', dx: 0, dy: 20, side: 'l' }, { id: 'B', label: 'b', dx: 0, dy: 38, side: 'l' },
      { id: 'C', label: 'c', dx: 0, dy: 56, side: 'l' }, { id: 'D', label: 'd', dx: 0, dy: 74, side: 'l' },
      { id: 'E', label: 'e', dx: 74, dy: 20, side: 'r' }, { id: 'F', label: 'f', dx: 74, dy: 38, side: 'r' },
      { id: 'G', label: 'g', dx: 74, dy: 56, side: 'r' }, { id: 'COM', label: '−', dx: 74, dy: 74, side: 'r', role: 'gnd' },
    ],
  },
  pir: {
    type: 'pir', name: 'PIR chuyển động', w: 70, h: 74, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 16, dy: 72, side: 'b', role: 'pwr' },
      { id: 'OUT', label: 'O', dx: 35, dy: 72, side: 'b' },
      { id: 'GND', label: 'G', dx: 54, dy: 72, side: 'b', role: 'gnd' },
    ],
  },
  relay: {
    type: 'relay', name: 'Relay 1 kênh', w: 92, h: 60, fidelity: 'real',
    pins: [
      { id: 'IN', label: 'IN', dx: 0, dy: 30, side: 'l' },
      { id: 'VCC', label: 'V', dx: 46, dy: 58, side: 'b', role: 'pwr' },
      { id: 'GND', label: 'G', dx: 70, dy: 58, side: 'b', role: 'gnd' },
      { id: 'NO', label: 'NO', dx: 92, dy: 16, side: 'r' },
      { id: 'COM', label: 'C', dx: 92, dy: 30, side: 'r' },
      { id: 'NC', label: 'NC', dx: 92, dy: 44, side: 'r' },
    ],
  },
  'dc-motor': {
    type: 'dc-motor', name: 'Động cơ DC', w: 84, h: 74, fidelity: 'behavior',
    pins: [
      { id: 'IN1', label: 'IN1', dx: 0, dy: 22, side: 'l' },
      { id: 'IN2', label: 'IN2', dx: 0, dy: 40, side: 'l' },
      { id: 'EN', label: 'EN', dx: 0, dy: 58, side: 'l' },
    ],
  },
  ultrasonic: {
    type: 'ultrasonic', name: 'HC-SR04', w: 96, h: 56, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 12, dy: 54, side: 'b', role: 'pwr' },
      { id: 'TRIG', label: 'T', dx: 36, dy: 54, side: 'b' },
      { id: 'ECHO', label: 'E', dx: 60, dy: 54, side: 'b' },
      { id: 'GND', label: 'G', dx: 84, dy: 54, side: 'b', role: 'gnd' },
    ],
  },
  'ir-receiver': {
    type: 'ir-receiver', name: 'Đầu thu IR', w: 44, h: 40, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 8, dy: 38, side: 'b', role: 'pwr' },
      { id: 'OUT', label: 'O', dx: 22, dy: 38, side: 'b' },
      { id: 'GND', label: 'G', dx: 36, dy: 38, side: 'b', role: 'gnd' },
    ],
  },
  'ir-remote': {
    type: 'ir-remote', name: 'Remote IR', w: 64, h: 120, fidelity: 'real',
    pins: [],
  },
  'rfid-reader': {
    type: 'rfid-reader', name: 'RFID RC522', w: 96, h: 110, fidelity: 'behavior',
    pins: [
      { id: 'SDA', label: 'S', dx: 0, dy: 20, side: 'l' }, { id: 'SCK', label: 'C', dx: 0, dy: 38, side: 'l' },
      { id: 'MOSI', label: 'I', dx: 0, dy: 56, side: 'l' }, { id: 'MISO', label: 'O', dx: 0, dy: 74, side: 'l' },
      { id: 'IRQ', label: 'Q', dx: 96, dy: 38, side: 'r' }, { id: 'GND', label: 'G', dx: 96, dy: 56, side: 'r', role: 'gnd' },
      { id: 'RST', label: 'R', dx: 96, dy: 74, side: 'r' }, { id: '3V3', label: '3', dx: 96, dy: 92, side: 'r', role: 'pwr' },
    ],
  },
  'rfid-card': {
    type: 'rfid-card', name: 'Thẻ RFID', w: 84, h: 52, fidelity: 'behavior',
    pins: [],
  },
  ldr: {
    type: 'ldr', name: 'Quang trở LDR', w: 56, h: 66, fidelity: 'behavior',
    pins: [
      { id: '1', label: '1', dx: 18, dy: 64, side: 'b' },
      { id: '2', label: '2', dx: 38, dy: 64, side: 'b' },
    ],
  },
  pot: {
    type: 'pot', name: 'Biến trở', w: 56, h: 60, fidelity: 'behavior',
    pins: [
      { id: '1', label: '1', dx: 10, dy: 58, side: 'b' },
      { id: 'W', label: 'W', dx: 28, dy: 58, side: 'b' },
      { id: '3', label: '3', dx: 46, dy: 58, side: 'b' },
    ],
  },
}

export function partDef(p: CircuitPart): PartDef {
  return PART_DEFS[p.type] ?? { type: p.type, name: p.type, w: 60, h: 40, pins: [], fidelity: 'behavior' }
}

export function pinPos(doc: CircuitDoc, ref: CircuitPin): { x: number; y: number } | null {
  const part = doc.parts.find(p => p.id === ref.part)
  if (!part) return null
  const pin = partDef(part).pins.find(q => q.id === ref.pin)
  if (!pin) return null
  return { x: part.x + pin.dx, y: part.y + pin.dy }
}

export function pinGpio(part: CircuitPart, pinId: string): number | null {
  return partDef(part).pins.find(p => p.id === pinId)?.gpio ?? null
}

// ---- Nets: union-find qua các dây ----
export interface Net {
  key: string
  pins: CircuitPin[]
  gpios: number[]           // chân GPIO của board trong net
  gnd: boolean
  vcc: boolean
}

export function buildNets(doc: CircuitDoc): Map<string, Net> {
  const parent = new Map<string, string>()
  const find = (k: string): string => {
    let r = k
    while (parent.get(r) !== r) r = parent.get(r)!
    let c = k
    while (parent.get(c) !== c) { const n = parent.get(c)!; parent.set(c, r); c = n }
    return r
  }
  const union = (a: string, b: string) => parent.set(find(a), find(b))
  const key = (p: CircuitPin) => `${p.part}:${p.pin}`

  for (const part of doc.parts)
    for (const pin of partDef(part).pins) {
      const k = key({ part: part.id, pin: pin.id })
      if (!parent.has(k)) parent.set(k, k)
    }
  for (const w of doc.wires) {
    const ka = key(w.a), kb = key(w.b)
    if (!parent.has(ka)) parent.set(ka, ka)
    if (!parent.has(kb)) parent.set(kb, kb)
    union(ka, kb)
  }

  const nets = new Map<string, Net>()
  const ensure = (k: string) => {
    const root = find(k)
    if (!nets.has(root)) nets.set(root, { key: root, pins: [], gpios: [], gnd: false, vcc: false })
    return nets.get(root)!
  }
  for (const part of doc.parts) {
    const board = part.type === 'esp32-devkit'
    for (const pin of partDef(part).pins) {
      const ref = { part: part.id, pin: pin.id }
      const net = ensure(key(ref))
      net.pins.push(ref)
      if (pin.gpio != null) net.gpios.push(pin.gpio)
      if (pin.role === 'gnd') net.gnd = true
      if (pin.role === 'pwr') net.vcc = true
      if (!board && part.type !== 'esp32-devkit') continue
    }
  }
  return nets
}

export function netOf(nets: Map<string, Net>, ref: CircuitPin): Net | undefined {
  const k = `${ref.part}:${ref.pin}`
  for (const n of nets.values()) if (n.pins.some(p => `${p.part}:${p.pin}` === k)) return n
  return undefined
}

/** Trả về GPIO của board đang nối vào net chứa chân linh kiện này (nếu có). */
export function boardGpioFor(nets: Map<string, Net>, ref: CircuitPin): number | null {
  const net = netOf(nets, ref)
  return net?.gpios.length ? net.gpios[0] : null
}

let uid = 0
export const newId = (p: string) => `${p}${Date.now().toString(36)}${(uid++).toString(36)}`

export const WIRE_COLORS = ['#e5484d', '#00a57d', '#f5a524', '#5d9cec', '#8b5cf6', '#e8833a', '#24262b']
