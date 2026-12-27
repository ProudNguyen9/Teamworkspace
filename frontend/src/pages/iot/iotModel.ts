// Mô hình mạch IoT Lab: linh kiện, chân, dây nối, nets.
// JSON circuit: { version, parts: [{id,type,x,y,props}], wires: [{id,a:{part,pin},b:{part,pin},color}] }
import { applyWokwiDef } from './wokwiMap'
import { normalizeModel, type ModelDoc } from './model3d/modelDoc'
import { bmp180CalRegs, bmp280Regs } from './sensorMath'
import { BREADBOARD_DEF, bbGroup, bbHoleAt } from './breadboard'

export interface CircuitPin { part: string; pin: string }
export interface CircuitPart { id: string; type: string; x: number; y: number; props: Record<string, unknown> }
export interface CircuitWire { id: string; a: CircuitPin; b: CircuitPin; color?: string; points?: { x: number; y: number }[] }
/** Widget dashboard IoT: gauge (số), switch (publish on/off), chart (đồ thị), text (payload thô). */
export interface DashWidget { id: string; type: 'gauge' | 'switch' | 'chart' | 'text'; topic: string; label: string; min?: number; max?: number }
/** Mạch chỉ lưu ánh xạ Virtual Pin; thông tin xác thực thiết bị nằm ở backend. */
export interface BlynkLink { pin: number; signal: string }
export interface CircuitDoc { version: number; parts: CircuitPart[]; wires: CircuitWire[]; dashboard?: DashWidget[]; blynk?: BlynkLink[]; /** mô hình 3D gắn với mạch */ model?: ModelDoc }

export function parseCircuit(json: string): CircuitDoc {
  try {
    const d = JSON.parse(json) as CircuitDoc
    if (Array.isArray(d?.parts) && Array.isArray(d?.wires)) {
      const { model: raw, ...rest } = d, model = normalizeModel(raw)
      const doc: CircuitDoc = model ? { ...rest, model } : rest
      return (doc.version ?? 1) < 2 ? { ...resolveOverlaps(doc), version: 2 } : doc
    }
  } catch { /* ignore */ }
  return { version: 2, parts: [], wires: [] }
}

// ---- Tránh chồng lấn: kích thước đã theo cỡ thật nên mạch cũ/lab mẫu cần dãn ra ----
const OVERLAP_GAP = 22
interface Box { x: number; y: number; w: number; h: number }
function boxOf(p: CircuitPart): Box {
  const d = partDef(p)
  const pad = isBoardPart(p.type) ? 12 : 0
  return { x: p.x - pad, y: p.y, w: d.w + pad * 2, h: d.h }
}
const boxesHit = (a: Box, b: Box) =>
  a.x < b.x + b.w + OVERLAP_GAP && b.x < a.x + a.w + OVERLAP_GAP && a.y < b.y + b.h + OVERLAP_GAP && b.y < a.y + a.h + OVERLAP_GAP
function nearestFree(p: CircuitPart, placed: CircuitPart[]): { x: number; y: number } | null {
  const free = (x: number, y: number) => p.type === 'breadboard' || placed.every(q => q.type === 'breadboard' || !boxesHit(boxOf({ ...p, x, y }), boxOf(q)))
  if (free(p.x, p.y)) return null
  for (let r = 1; r <= 80; r++) {
    let best: { x: number; y: number } | null = null, bd = Infinity
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
      const x = Math.round((p.x + dx * OVERLAP_GAP) / 8) * 8, y = Math.round((p.y + dy * OVERLAP_GAP) / 8) * 8
      if (x < -400 || y < -400) continue
      if (free(x, y)) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = { x, y } } }
    }
    if (best) return best
  }
  return null
}
/** Đẩy các linh kiện đang chồng nhau ra chỗ trống gần nhất (board giữ nguyên). */
export function resolveOverlaps(doc: CircuitDoc): CircuitDoc {
  const parts = doc.parts.map(p => ({ ...p }))
  const order = [...parts].sort((a, b) => Number(!isBoardPart(a.type)) - Number(!isBoardPart(b.type)) || a.y - b.y || a.x - b.x)
  const placed: CircuitPart[] = []
  let moved = false
  for (const p of order) {
    const spot = nearestFree(p, placed)
    if (spot) { p.x = spot.x; p.y = spot.y; moved = true }
    placed.push(p)
  }
  return moved ? { ...doc, parts } : doc
}
/** Chỗ trống gần (x,y) để đặt linh kiện mới. */
export function freeSpot(doc: CircuitDoc, type: string, x: number, y: number): { x: number; y: number } {
  const probe: CircuitPart = { id: '_new', type, x: Math.round(x / 8) * 8, y: Math.round(y / 8) * 8, props: {} }
  return nearestFree(probe, doc.parts) ?? { x: probe.x, y: probe.y }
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
  /** hệ số phóng của artwork so với toạ độ gốc — đưa linh kiện về đúng kích thước thật (8.66 đơn vị = 1 mm). */
  s?: number
  /** vẽ dải header nhựa đen dưới hàng chân (module breakout). */
  hdr?: boolean
}

// ---- Thước đo chung: bước chân 2.54 mm = 22 đơn vị → 1 mm ≈ 8.66 đơn vị ----
export const UNITS_PER_MM = 22 / 2.54
const PITCH = 22
type PinSpec = [id: string, label: string, role?: PinDef['role']]

/** Hàng chân nằm ngang, căn giữa theo bề rộng w. */
function rowPins(specs: PinSpec[], w: number, y: number, side: 't' | 'b', pitch = PITCH): PinDef[] {
  const x0 = w / 2 - ((specs.length - 1) * pitch) / 2
  return specs.map(([id, label, role], i) => ({ id, label, dx: Math.round(x0 + i * pitch), dy: Math.round(y), side, role }))
}
/** Cột chân thẳng đứng, căn giữa theo chiều cao h. */
function colPins(specs: PinSpec[], h: number, x: number, side: 'l' | 'r', pitch = PITCH): PinDef[] {
  const y0 = h / 2 - ((specs.length - 1) * pitch) / 2
  return specs.map(([id, label, role], i) => ({ id, label, dx: Math.round(x), dy: Math.round(y0 + i * pitch), side, role }))
}
/** Linh kiện có artwork vẽ ở toạ độ gốc nw×nh rồi phóng s lần để đúng cỡ thật. */
function mod(type: string, name: string, nw: number, nh: number, s: number, fidelity: PartDef['fidelity'],
  pins: (w: number, h: number) => PinDef[], opt?: { hdr?: boolean }): PartDef {
  const w = Math.round(nw * s), h = Math.round(nh * s)
  return { type, name, w, h, s: s === 1 ? undefined : s, fidelity, pins: pins(w, h), hdr: opt?.hdr }
}
/** IC DIP đứng: hàng trái từ trên xuống (chân 1..n), hàng phải từ dưới lên (chân n+1..2n); hai hàng cách 7.62 mm. */
function dip(type: string, name: string, left: PinSpec[], right: PinSpec[]): PartDef {
  const n = left.length, w = 66, h = 28 + (n - 1) * PITCH
  return {
    type, name, w, h, fidelity: 'real',
    pins: [
      ...left.map(([id, label, role], i): PinDef => ({ id, label, dx: 0, dy: 14 + i * PITCH, side: 'l', role })),
      ...right.map(([id, label, role], i): PinDef => ({ id, label, dx: w, dy: 14 + (n - 1 - i) * PITCH, side: 'r', role })),
    ],
  }
}

// ---- ESP32 DevKit 30-pin: cột trái & phải, cách 22px, khởi đầu y=54 ----
const ROW = 22
const BW = 220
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

// ---- Arduino Uno (engine avr8js, Phase E): chân D0-D13 + A0-A5 + nguồn ----
// gpio trong PinDef = số chân digital AVR (0-13 = D0-D13, 14-19 = A0-A5).
// Uno R3 thật 53.3×68.6 mm: hai hàng header cách nhau ~48 mm
const UNO_W = 416
const UNO_H = 594
const unoRightY = (i: number) => 168 + i * ROW
const unoLeftY = (i: number) => 304 + i * ROW
const unoRight: [string, number, PinDef['role']][] = [
  ['D0·RX', 0, 'io'], ['D1·TX', 1, 'io'], ['D2', 2, 'io'], ['D3~', 3, 'io'], ['D4', 4, 'io'],
  ['D5~', 5, 'io'], ['D6~', 6, 'io'], ['D7', 7, 'io'], ['D8', 8, 'io'], ['D9~', 9, 'io'],
  ['D10~', 10, 'io'], ['D11~', 11, 'io'], ['D12', 12, 'io'], ['D13', 13, 'io'], ['AREF', -1, 'io'],
]
const unoLeft: [string, number, PinDef['role']][] = [
  ['A0', 14, 'io'], ['A1', 15, 'io'], ['A2', 16, 'io'], ['A3', 17, 'io'],
  ['A4·SDA', 18, 'io'], ['A5·SCL', 19, 'io'], ['GND', -1, 'gnd'], ['5V', -1, 'pwr'],
]
const unoPins: PinDef[] = [
  ...unoLeft.map(([id, gpio, role], i): PinDef => ({ id, label: id, dx: 0, dy: unoLeftY(i), side: 'l', gpio: gpio >= 0 ? gpio : undefined, role })),
  ...unoRight.map(([id, gpio, role], i): PinDef => ({ id, label: id, dx: UNO_W, dy: unoRightY(i), side: 'r', gpio: gpio >= 0 ? gpio : undefined, role })),
]

export const PART_DEFS: Record<string, PartDef> = {
  'esp32-devkit': {
    type: 'esp32-devkit', name: 'ESP32 DevKit', w: BW, h: rowY(14) + 24, pins: esp32Pins, fidelity: 'real',
  },
  'arduino-uno': {
    type: 'arduino-uno', name: 'Arduino Uno (avr8js)', w: UNO_W, h: UNO_H, pins: unoPins, fidelity: 'real',
  },
  led: mod('led', 'LED', 44, 66, 1, 'real', () => [
    { id: 'A', label: '+', dx: 11, dy: 64, side: 'b', role: 'io' },
    { id: 'K', label: '−', dx: 33, dy: 64, side: 'b', role: 'io' },
  ]),
  button: mod('button', 'Nút bấm', 52, 52, 1, 'real', () => [
    { id: '1', label: '1', dx: 0, dy: 26, side: 'l' },
    { id: '2', label: '2', dx: 52, dy: 26, side: 'r' },
  ]),
  // buzzer 12 mm, chân cách 7.6 mm
  buzzer: mod('buzzer', 'Còi buzzer', 64, 60, 1.6, 'real', (w, h) => rowPins([['+', '+'], ['−', '−']], w, h - 3, 'b', 66)),
  // SG90: thân 32 mm
  servo: mod('servo', 'Servo SG90', 96, 74, 2.9, 'real', (w, h) => rowPins([['GND', 'GND', 'gnd'], ['VCC', 'VCC', 'pwr'], ['SIG', 'SIG', 'io']], w, h - 6, 'b'), { hdr: true }),
  // keypad màng 69×77 mm, 8 chân bus 2.54
  keypad: mod('keypad', 'Keypad 4×4', 168, 190, 3.56, 'behavior', (w, h) => rowPins([
    ['R1', 'R1'], ['R2', 'R2'], ['R3', 'R3'], ['R4', 'R4'], ['C1', 'C1'], ['C2', 'C2'], ['C3', 'C3'], ['C4', 'C4']], w, h - 2, 'b'), { hdr: true }),
  'rgb-led': mod('rgb-led', 'LED RGB', 80, 60, 0.6, 'real', (w, h) => rowPins([['R', 'R'], ['G', 'G'], ['B', 'B'], ['C', '−', 'gnd']], w, h - 1, 'b')),
  // LED 7 đoạn 0.56": 12.7×19 mm, 2 hàng chân
  seg7: mod('seg7', '7 đoạn', 74, 110, 1.5, 'real', (w, h) => [
    ...rowPins([['F', 'f'], ['G', 'g'], ['A', 'a'], ['B', 'b']], w, 0, 't'),
    ...rowPins([['E', 'e'], ['D', 'd'], ['COM', '−', 'gnd'], ['C', 'c']], w, h, 'b'),
  ], { hdr: true }),
  // HC-SR501: bo 32 mm
  pir: mod('pir', 'PIR chuyển động', 70, 74, 3.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 6, 'b'), { hdr: true }),
  // module relay 1 kênh 50×26 mm: header trái, cực vít 5.08 mm bên phải
  relay: mod('relay', 'Relay 1 kênh', 92, 60, 4.5, 'real', (w, h) => [
    ...colPins([['IN', 'IN'], ['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd']], h, 0, 'l'),
    ...colPins([['NO', 'NO'], ['COM', 'C'], ['NC', 'NC']], h, w, 'r', 44),
  ], { hdr: true }),
  // motor DC 24 mm
  'dc-motor': mod('dc-motor', 'Động cơ DC', 84, 74, 4, 'real', (_w, h) => colPins([['IN1', 'IN1'], ['IN2', 'IN2'], ['EN', 'EN']], h, 0, 'l'), { hdr: true }),
  // HC-SR04: 45×20 mm
  ultrasonic: mod('ultrasonic', 'HC-SR04', 96, 56, 4.06, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['TRIG', 'T'], ['ECHO', 'E'], ['GND', 'G', 'gnd']], w, h - 8, 'b'), { hdr: true }),
  'ir-receiver': mod('ir-receiver', 'Đầu thu IR', 44, 40, 1.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 2, 'b')),
  // remote mini 38×86 mm
  'ir-remote': mod('ir-remote', 'Remote IR', 64, 120, 5.6, 'real', () => []),
  // RC522: 40×60 mm
  'rfid-reader': mod('rfid-reader', 'RFID RC522', 96, 110, 4.2, 'real', (w, h) => rowPins([
    ['SDA', 'S'], ['SCK', 'C'], ['MOSI', 'I'], ['MISO', 'O'], ['IRQ', 'Q'], ['GND', 'G', 'gnd'], ['RST', 'R'], ['3V3', '3', 'pwr']], w, h - 6, 'b'), { hdr: true }),
  // thẻ ISO 85.6×54 mm
  'rfid-card': mod('rfid-card', 'Thẻ RFID', 84, 52, 8.8, 'behavior', () => []),
  ldr: mod('ldr', 'Quang trở LDR', 56, 66, 0.95, 'real', () => [
    { id: '1', label: '1', dx: 16, dy: 62, side: 'b' },
    { id: '2', label: '2', dx: 38, dy: 62, side: 'b' },
  ]),
  // biến trở núm xoay 16 mm, chân cách 5 mm
  pot: mod('pot', 'Biến trở', 56, 60, 2, 'real', (w, h) => rowPins([['1', '1'], ['W', 'W'], ['3', '3']], w, h - 4, 'b', 44)),
  // ---- Linh kiện rời & IC (GĐ4) ----
  resistor: mod('resistor', 'Điện trở', 64, 24, 1.4, 'real', (w, h) => [
    { id: '1', label: '1', dx: 0, dy: Math.round(h / 2), side: 'l' },
    { id: '2', label: '2', dx: w, dy: Math.round(h / 2), side: 'r' },
  ]),
  capacitor: mod('capacitor', 'Tụ điện', 40, 40, 1.2, 'behavior', (w, h) => rowPins([['+', '+'], ['−', '−', 'gnd']], w, h - 2, 'b')),
  'transistor-npn': mod('transistor-npn', 'S8050 NPN', 56, 66, 0.9, 'real', (w, h) => rowPins([['E', 'E'], ['B', 'B'], ['C', 'C']], w, h - 2, 'b')),
  'transistor-pnp': mod('transistor-pnp', 'S8550 PNP', 56, 66, 0.9, 'real', (w, h) => rowPins([['E', 'E'], ['B', 'B'], ['C', 'C']], w, h - 2, 'b')),
  diode: mod('diode', 'Diode 1N4007', 56, 24, 1.5, 'real', (w, h) => [
    { id: 'A', label: 'A', dx: 0, dy: Math.round(h / 2), side: 'l' },
    { id: 'K', label: 'K', dx: w, dy: Math.round(h / 2), side: 'r' },
  ]),
  ntc: mod('ntc', 'NTC 10k', 44, 46, 1, 'real', (w, h) => rowPins([['1', '1'], ['2', '2']], w, h - 2, 'b')),
  // DIP-16 / DIP-8: chân 2.54 mm, hai hàng cách 7.62 mm
  hc595: dip('hc595', '74HC595',
    [['Q1', 'Q1'], ['Q2', 'Q2'], ['Q3', 'Q3'], ['Q4', 'Q4'], ['Q5', 'Q5'], ['Q6', 'Q6'], ['Q7', 'Q7'], ['GND', 'GND', 'gnd']],
    [['Q7S', 'QH′'], ['MR', 'MR'], ['SH', 'SH'], ['ST', 'ST'], ['OE', 'OE'], ['DS', 'DS'], ['Q0', 'Q0'], ['VCC', 'VCC', 'pwr']]),
  l293d: dip('l293d', 'L293D',
    [['EN1', 'EN1'], ['IN1', 'IN1'], ['OUT1', 'OUT1'], ['GND', 'GND', 'gnd'], ['GND5', 'GND', 'gnd'], ['OUT2', 'OUT2'], ['IN2', 'IN2'], ['VCC2', 'VCC2', 'pwr']],
    [['EN2', 'EN2'], ['IN3', 'IN3'], ['OUT3', 'OUT3'], ['GND12', 'GND', 'gnd'], ['GND13', 'GND', 'gnd'], ['OUT4', 'OUT4'], ['IN4', 'IN4'], ['VCC1', 'VCC1', 'pwr']]),
  eeprom: dip('eeprom', 'EEPROM 24C256',
    [['A0', 'A0'], ['A1', 'A1'], ['A2', 'A2'], ['GND', 'GND', 'gnd']],
    [['SDA', 'SDA'], ['SCL', 'SCL'], ['WP', 'WP'], ['VCC', 'VCC', 'pwr']]),

  // ---- Phase C: linh kiện bậc QEMU-slave (giao thức thật I2C/SPI/1-wire) ----
  dht22: mod('dht22', 'DHT22 ẩm/nhiệt', 100, 74, 2.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['DAT', 'D'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  // OLED 0.96" 27×27 mm
  ssd1306: mod('ssd1306', 'OLED SSD1306', 140, 96, 1.67, 'real', (w, h) => rowPins([['GND', 'G', 'gnd'], ['VCC', 'V', 'pwr'], ['SCL', 'C'], ['SDA', 'D']], w, h - 3, 'b'), { hdr: true }),
  // LCD 1602 + backpack I2C: 80×36 mm
  lcd1602: mod('lcd1602', 'LCD 16×2 (I2C)', 176, 72, 3.94, 'real', (w, h) => rowPins([['GND', 'G', 'gnd'], ['VCC', 'V', 'pwr'], ['SDA', 'D'], ['SCL', 'C']], w, h - 6, 'b'), { hdr: true }),
  // ma trận 8×8 32×32 mm
  max7219: mod('max7219', 'Matrix MAX7219', 104, 104, 2.66, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['DIN', 'D'], ['CS', 'C'], ['CLK', 'K']], w, h - 5, 'b'), { hdr: true }),
  joystick: mod('joystick', 'Joystick 2 trục', 100, 112, 2.25, 'real', (w, h) => rowPins([['GND', 'G', 'gnd'], ['VCC', 'V', 'pwr'], ['VRX', 'X'], ['VRY', 'Y'], ['SW', 'S']], w, h - 4, 'b'), { hdr: true }),
  tmp36: mod('tmp36', 'TMP36 nhiệt', 44, 66, 0.9, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 2, 'b')),
  mq2: mod('mq2', 'MQ-2 khí gas', 88, 84, 3.1, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 6, 'b'), { hdr: true }),
  soil: mod('soil', 'Độ ẩm đất', 76, 80, 3.6, 'real', (w) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, 10, 't'), { hdr: true }),
  'slide-switch': mod('slide-switch', 'Công tắc trượt', 60, 40, 1.3, 'real', (w, h) => rowPins([['L', '1'], ['C', 'C'], ['R', '2']], w, h - 2, 'b')),
  // DIP switch 4 vị trí: DIP-8
  dip4: mod('dip4', 'DIP switch ×4', 96, 52, 1, 'real', () => [
    { id: '1A', label: '1', dx: 12, dy: 0, side: 't' }, { id: '2A', label: '2', dx: 34, dy: 0, side: 't' },
    { id: '3A', label: '3', dx: 56, dy: 0, side: 't' }, { id: '4A', label: '4', dx: 78, dy: 0, side: 't' },
    { id: '1B', label: '1', dx: 12, dy: 52, side: 'b' }, { id: '2B', label: '2', dx: 34, dy: 52, side: 'b' },
    { id: '3B', label: '3', dx: 56, dy: 52, side: 'b' }, { id: '4B', label: '4', dx: 78, dy: 52, side: 'b' },
  ]),
  // encoder EC11: 12 mm
  rotary: mod('rotary', 'Rotary encoder', 60, 70, 1.7, 'real', (w, h) => rowPins([['GND', 'G', 'gnd'], ['A', 'A'], ['B', 'B'], ['SW', 'S']], w, h - 3, 'b')),
  // 28BYJ-48 + driver: thân Ø28 mm, tai 42 mm
  stepper: mod('stepper', 'Stepper 28BYJ-48', 120, 96, 3, 'real', (w, h) => [
    ...colPins([['IN1', '1'], ['IN2', '2'], ['IN3', '3'], ['IN4', '4']], h, 0, 'l'),
    ...rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd']], w - 40, h - 6, 'b'),
  ], { hdr: true }),
  // ZS-042: 38×22 mm
  rtc: mod('rtc', 'RTC DS1307', 76, 60, 4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 8, 'b'), { hdr: true }),
  // GY-521: 20×16 mm
  mpu6050: mod('mpu6050', 'MPU6050 IMU', 84, 60, 2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['AD0', 'A'], ['INT', 'I']], w, h - 4, 'b'), { hdr: true }),

  // ================= Linh kiện mở rộng (chuẩn cỡ thật, thang 8.66 u/mm) =================
  // ---- Nhập liệu ----
  'button-6': mod('button-6', 'Nút bấm 6mm', 40, 40, 1.3, 'real', (w, h) => [
    { id: '1', label: '1', dx: 0, dy: Math.round(h / 2), side: 'l' },
    { id: '2', label: '2', dx: w, dy: Math.round(h / 2), side: 'r' },
  ]),
  dip8: dip('dip8', 'DIP switch ×8',
    [['1A', '1'], ['2A', '2'], ['3A', '3'], ['4A', '4'], ['5A', '5'], ['6A', '6'], ['7A', '7'], ['8A', '8']],
    [['8B', '8'], ['7B', '7'], ['6B', '6'], ['5B', '5'], ['4B', '4'], ['3B', '3'], ['2B', '2'], ['1B', '1']]),
  'slide-pot': mod('slide-pot', 'Biến trở trượt', 100, 36, 3.9, 'real', (w, h) => rowPins([['1', '1'], ['W', 'W'], ['3', '3']], w, h - 4, 'b', 44)),
  'keypad-3x4': mod('keypad-3x4', 'Keypad 3×4', 168, 190, 1.6, 'behavior', (w, h) => rowPins([
    ['R1', 'R1'], ['R2', 'R2'], ['R3', 'R3'], ['R4', 'R4'], ['C1', 'C1'], ['C2', 'C2'], ['C3', 'C3']], w, h - 2, 'b'), { hdr: true }),
  touch: mod('touch', 'Chạm TTP223', 76, 60, 2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  tilt: mod('tilt', 'Cảm biến nghiêng', 76, 60, 2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['DO', 'D'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  reed: mod('reed', 'Công tắc từ', 60, 24, 1.6, 'real', (w, h) => [
    { id: '1', label: '1', dx: 0, dy: Math.round(h / 2), side: 'l' },
    { id: '2', label: '2', dx: w, dy: Math.round(h / 2), side: 'r' },
  ]),
  hall: mod('hall', 'Hall A3144', 56, 66, 0.9, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 2, 'b')),
  'ir-obstacle': mod('ir-obstacle', 'Vật cản IR', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  track: mod('track', 'Cảm biến vạch', 76, 60, 2.5, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 4, 'b'), { hdr: true }),
  'clock-gen': mod('clock-gen', 'Phát xung', 76, 60, 2, 'real', (w, h) => rowPins([['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),

  // ---- Cảm biến analog (inject ADC) ----
  lm35: mod('lm35', 'LM35 nhiệt', 44, 66, 0.9, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 2, 'b')),
  flame: mod('flame', 'Lửa IR', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 4, 'b'), { hdr: true }),
  rain: mod('rain', 'Mưa', 76, 60, 3, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 4, 'b'), { hdr: true }),
  sound: mod('sound', 'Âm thanh KY-038', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 4, 'b'), { hdr: true }),
  mq3: mod('mq3', 'MQ-3 cồn', 88, 84, 3.1, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 6, 'b'), { hdr: true }),
  mq5: mod('mq5', 'MQ-5 gas', 88, 84, 3.1, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 6, 'b'), { hdr: true }),
  mq7: mod('mq7', 'MQ-7 CO', 88, 84, 3.1, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 6, 'b'), { hdr: true }),
  mq9: mod('mq9', 'MQ-9 CO/dễ cháy', 88, 84, 3.1, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 6, 'b'), { hdr: true }),
  mq135: mod('mq135', 'MQ-135 không khí', 88, 84, 3.1, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 6, 'b'), { hdr: true }),
  water: mod('water', 'Mực nước', 76, 60, 3, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['S', 'S']], w, h - 4, 'b'), { hdr: true }),
  flex: mod('flex', 'Cảm biến uốn', 100, 24, 6, 'real', (w, h) => [
    { id: '1', label: '1', dx: 0, dy: Math.round(h / 2), side: 'l' },
    { id: 'SIG', label: 'S', dx: w, dy: Math.round(h / 2), side: 'r' },
  ]),
  force: mod('force', 'Lực FSR402', 60, 66, 2.4, 'real', (w, h) => rowPins([['1', '1'], ['SIG', 'S']], w, h - 2, 'b')),
  pulse: mod('pulse', 'Nhịp tim', 76, 60, 1.8, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['SIG', 'S'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  mic: mod('mic', 'Mic MAX9814', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  mic4466: mod('mic4466', 'Mic MAX4466', 76, 60, 2.6, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  acs712: mod('acs712', 'Dòng ACS712', 92, 60, 2.8, 'real', (w, h) => [
    ...rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 4, 'b'),
    ...colPins([['IPP', 'IP+'], ['IPM', 'IP−']], h, w, 'r', 44),
  ], { hdr: true }),
  'volt-div': mod('volt-div', 'Đo áp 25V', 76, 60, 2.4, 'real', (w, h) => rowPins([['S', 'S'], ['P', '+', 'pwr'], ['M', '−', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  turbidity: mod('turbidity', 'Độ đục nước', 76, 60, 3, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 4, 'b'), { hdr: true }),
  ph: mod('ph', 'Độ pH', 76, 60, 3, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A'], ['D0', 'D']], w, h - 4, 'b'), { hdr: true }),
  uv: mod('uv', 'UV GUVA-S12SD', 76, 60, 2.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  'soil-cap': mod('soil-cap', 'Độ ẩm đất điện dung', 76, 80, 3.5, 'real', (w) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['A0', 'A']], w, 10, 't'), { hdr: true }),

  // ---- Truyền động / driver ----
  fan: mod('fan', 'Quạt DC 5V', 80, 80, 4.3, 'real', (w, h) => rowPins([['+', '+', 'pwr'], ['−', '−', 'gnd']], w, h - 6, 'b')),
  pump: mod('pump', 'Bơm mini', 64, 70, 3, 'real', (w, h) => rowPins([['+', '+', 'pwr'], ['−', '−', 'gnd']], w, h - 6, 'b')),
  vibro: mod('vibro', 'Motor rung', 48, 48, 1.8, 'real', (w, h) => rowPins([['+', '+', 'pwr'], ['−', '−', 'gnd']], w, h - 4, 'b')),
  solenoid: mod('solenoid', 'Solenoid', 80, 56, 3, 'real', (w, h) => rowPins([['+', '+', 'pwr'], ['−', '−', 'gnd']], w, h - 6, 'b')),
  speaker: mod('speaker', 'Loa 8Ω', 80, 80, 3.2, 'real', (w, h) => rowPins([['+', '+'], ['−', '−', 'gnd']], w, h - 6, 'b')),
  'ir-led': mod('ir-led', 'LED hồng ngoại', 44, 66, 1, 'real', () => [
    { id: 'A', label: '+', dx: 11, dy: 64, side: 'b', role: 'io' },
    { id: 'K', label: '−', dx: 33, dy: 64, side: 'b', role: 'io' },
  ]),
  'servo-mg996': mod('servo-mg996', 'Servo MG996R', 96, 74, 3.6, 'real', (w, h) => rowPins([['GND', 'GND', 'gnd'], ['VCC', 'VCC', 'pwr'], ['SIG', 'SIG', 'io']], w, h - 6, 'b'), { hdr: true }),
  nema17: mod('nema17', 'Stepper NEMA17', 84, 74, 4.3, 'real', (w, h) => rowPins([['AP', 'A+'], ['AM', 'A−'], ['BP', 'B+'], ['BM', 'B−']], w, h - 6, 'b')),
  l298n: mod('l298n', 'Driver L298N', 130, 96, 3, 'real', (w, h) => [
    ...colPins([['EN1', 'EA'], ['IN1', 'I1'], ['IN2', 'I2'], ['IN3', 'I3'], ['IN4', 'I4'], ['EN2', 'EB']], h, 0, 'l'),
    ...colPins([['OUT1', 'O1'], ['OUT2', 'O2'], ['OUT3', 'O3'], ['OUT4', 'O4']], h, w, 'r', 44),
    ...rowPins([['V12', '12V', 'pwr'], ['GND', 'G', 'gnd'], ['V5', '5V', 'pwr']], w, h - 4, 'b'),
  ], { hdr: true }),
  uln2003: mod('uln2003', 'Board ULN2003', 120, 96, 2.8, 'real', (w, h) => [
    ...colPins([['IN1', '1'], ['IN2', '2'], ['IN3', '3'], ['IN4', '4']], h, 0, 'l'),
    ...colPins([['OUT1', 'O1'], ['OUT2', 'O2'], ['OUT3', 'O3'], ['OUT4', 'O4']], h, w, 'r', 44),
    ...rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd']], w, h - 4, 'b'),
  ], { hdr: true }),
  a4988: dip('a4988', 'Driver A4988',
    [['EN', 'EN'], ['MS1', 'MS1'], ['MS2', 'MS2'], ['MS3', 'MS3'], ['RST', 'RST'], ['SLP', 'SLP'], ['DIR', 'DIR'], ['STEP', 'STEP']],
    [['GND', 'GND', 'gnd'], ['VDD', 'VDD', 'pwr'], ['B1', '1B'], ['A1', '1A'], ['A2', '2A'], ['B2', '2B'], ['GNDM', 'GND', 'gnd'], ['VMOT', 'VMOT', 'pwr']]),
  hc165: dip('hc165', '74HC165',
    [['PL', 'PL'], ['CP', 'CP'], ['D4', 'D4'], ['D5', 'D5'], ['D6', 'D6'], ['D7', 'D7'], ['Q7N', 'Q7̅'], ['GND', 'GND', 'gnd']],
    [['Q7', 'Q7'], ['DS', 'DS'], ['D0', 'D0'], ['D1', 'D1'], ['D2', 'D2'], ['D3', 'D3'], ['INH', 'INH'], ['VCC', 'VCC', 'pwr']]),
  'relay-2': mod('relay-2', 'Relay 2 kênh', 92, 60, 4.3, 'real', (w, h) => [
    ...colPins([['IN1', 'I1'], ['IN2', 'I2'], ['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd']], h, 0, 'l'),
    ...colPins([['NO1', 'NO1'], ['C1', 'C1'], ['NC1', 'NC1'], ['NO2', 'NO2'], ['C2', 'C2'], ['NC2', 'NC2']], h, w, 'r'),
  ], { hdr: true }),
  'relay-4': mod('relay-4', 'Relay 4 kênh', 92, 60, 6.5, 'real', (w, h) => [
    ...colPins([['IN1', 'I1'], ['IN2', 'I2'], ['IN3', 'I3'], ['IN4', 'I4'], ['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd']], h, 0, 'l'),
    ...colPins([['NO1', 'NO1'], ['C1', 'C1'], ['NC1', 'NC1'], ['NO2', 'NO2'], ['C2', 'C2'], ['NC2', 'NC2'], ['NO3', 'NO3'], ['C3', 'C3'], ['NC3', 'NC3'], ['NO4', 'NO4'], ['C4', 'C4'], ['NC4', 'NC4']], h, w, 'r'),
  ], { hdr: true }),

  // ---- Hiển thị ----
  'led-bar': mod('led-bar', 'Thanh LED 10', 240, 46, 1.2, 'real', (w, h) => [
    ...rowPins([['A1', '1'], ['A2', '2'], ['A3', '3'], ['A4', '4'], ['A5', '5'], ['A6', '6'], ['A7', '7'], ['A8', '8'], ['A9', '9'], ['A10', 'A']], w, 0, 't'),
    ...rowPins([['K1', '1'], ['K2', '2'], ['K3', '3'], ['K4', '4'], ['K5', '5'], ['K6', '6'], ['K7', '7'], ['K8', '8'], ['K9', '9'], ['K10', 'K']], w, h, 'b'),
  ], { hdr: true }),
  'seg7-4': mod('seg7-4', '7 đoạn ×4', 176, 72, 2.5, 'real', (w, h) => [
    ...rowPins([['A', 'a'], ['B', 'b'], ['F', 'f'], ['G', 'g'], ['D1', '1'], ['D2', '2']], w, 0, 't'),
    ...rowPins([['C', 'c'], ['D', 'd'], ['E', 'e'], ['DP', '.'], ['D3', '3'], ['D4', '4']], w, h, 'b'),
  ], { hdr: true }),

  // ---- Nguồn ----
  bat9v: mod('bat9v', 'Pin 9V', 64, 80, 3, 'real', w => [
    { id: 'VP', label: '+', dx: w / 2 - 22, dy: 0, side: 't', role: 'pwr' },
    { id: 'VM', label: '−', dx: w / 2 + 22, dy: 0, side: 't', role: 'gnd' },
  ]),
  'holder-aa': mod('holder-aa', 'Khay 4×AA', 100, 60, 4.9, 'real', (w, h) => [
    { id: 'VP', label: '+', dx: 0, dy: h / 2, side: 'l', role: 'pwr' },
    { id: 'VM', label: '−', dx: w, dy: h / 2, side: 'r', role: 'gnd' },
  ]),
  solar: mod('solar', 'Pin mặt trời', 100, 80, 4, 'real', (w, h) => rowPins([['VP', '+', 'pwr'], ['VM', '−', 'gnd']], w, h - 4, 'b')),
  buck2596: mod('buck2596', 'Hạ áp LM2596', 92, 60, 4, 'real', (w, h) => [
    ...colPins([['INP', 'IN+', 'pwr'], ['INM', 'IN−', 'gnd']], h, 0, 'l', 44),
    ...colPins([['OUTP', 'OUT+', 'pwr'], ['OUTM', 'OUT−', 'gnd']], h, w, 'r', 44),
  ]),

  // ---- Cảm biến / module I2C (slave dntu.regfile, giá trị đẩy qua i2cset) ----
  bh1750: mod('bh1750', 'Ánh sáng BH1750', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['ADDR', 'A']], w, h - 4, 'b'), { hdr: true }),
  sht31: mod('sht31', 'SHT31 ẩm/nhiệt', 76, 60, 2.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 4, 'b'), { hdr: true }),
  bmp280: mod('bmp280', 'BMP280 áp suất', 76, 60, 2.6, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['SDO', 'O']], w, h - 4, 'b'), { hdr: true }),
  bmp180: mod('bmp180', 'BMP180 áp suất', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 4, 'b'), { hdr: true }),
  ds3231: mod('ds3231', 'RTC DS3231', 76, 60, 4.3, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 8, 'b'), { hdr: true }),
  pcf8563: mod('pcf8563', 'RTC PCF8563', 76, 60, 3, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 6, 'b'), { hdr: true }),
  ads1115: mod('ads1115', 'ADC 16-bit ADS1115', 76, 60, 3, 'real', (w, h) => [
    ...colPins([['A0', 'A0'], ['A1', 'A1'], ['A2', 'A2'], ['A3', 'A3']], h, 0, 'l'),
    ...rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['ADDR', 'A']], w, h - 6, 'b'),
  ], { hdr: true }),
  adxl345: mod('adxl345', 'Gia tốc ADXL345', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['INT1', 'I']], w, h - 4, 'b'), { hdr: true }),
  hmc5883: mod('hmc5883', 'La bàn HMC5883', 76, 60, 2.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['DRDY', 'R']], w, h - 4, 'b'), { hdr: true }),
  qmc5883: mod('qmc5883', 'La bàn QMC5883', 76, 60, 2.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['DRDY', 'R']], w, h - 4, 'b'), { hdr: true }),
  ina219: mod('ina219', 'Dòng/áp INA219', 76, 60, 3, 'real', (w, h) => [
    ...colPins([['INP', 'IN+'], ['INM', 'IN−']], h, w, 'r', 44),
    ...rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 6, 'b'),
  ], { hdr: true }),
  ina226: mod('ina226', 'Dòng/áp INA226', 76, 60, 3, 'real', (w, h) => [
    ...colPins([['INP', 'IN+'], ['INM', 'IN−']], h, w, 'r', 44),
    ...rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 6, 'b'),
  ], { hdr: true }),
  mlx90614: mod('mlx90614', 'Nhiệt IR MLX90614', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 4, 'b'), { hdr: true }),
  vl53l0x: mod('vl53l0x', 'Laser ToF VL53L0X', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['GPIO1', 'I']], w, h - 4, 'b'), { hdr: true }),
  max30102: mod('max30102', 'Nhịp/SpO2 MAX30102', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['INT', 'I']], w, h - 4, 'b'), { hdr: true }),
  mcp23017: dip('mcp23017', 'Mở rộng MCP23017',
    [['GPB0', 'B0'], ['GPB1', 'B1'], ['GPB2', 'B2'], ['GPB3', 'B3'], ['GPB4', 'B4'], ['GPB5', 'B5'], ['GPB6', 'B6'], ['GPB7', 'B7'], ['VDD', 'VDD', 'pwr'], ['VSS', 'VSS', 'gnd'], ['NC1', 'NC'], ['SCL', 'SCL'], ['SDA', 'SDA'], ['NC2', 'NC']],
    [['A0', 'A0'], ['A1', 'A1'], ['A2', 'A2'], ['RST', 'RST'], ['INTB', 'IB'], ['INTA', 'IA'], ['GPA0', 'A0'], ['GPA1', 'A1'], ['GPA2', 'A2'], ['GPA3', 'A3'], ['GPA4', 'A4'], ['GPA5', 'A5'], ['GPA6', 'A6'], ['GPA7', 'A7']]),
  aht20: mod('aht20', 'AHT20 ẩm/nhiệt', 76, 60, 2.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 4, 'b'), { hdr: true }),
  sgp30: mod('sgp30', 'Khí SGP30', 76, 60, 2.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 4, 'b'), { hdr: true }),
  as5600: mod('as5600', 'Encoder góc AS5600', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['OUT', 'O']], w, h - 4, 'b'), { hdr: true }),
  lsm6ds3: mod('lsm6ds3', 'IMU LSM6DS3', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['INT1', 'I']], w, h - 4, 'b'), { hdr: true }),
  tsl2561: mod('tsl2561', 'Ánh sáng TSL2561', 76, 60, 2.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D'], ['INT', 'I']], w, h - 4, 'b'), { hdr: true }),
  hdc1080: mod('hdc1080', 'HDC1080 ẩm/nhiệt', 76, 60, 2.2, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['SCL', 'C'], ['SDA', 'D']], w, h - 4, 'b'), { hdr: true }),
  'ir-rx38': mod('ir-rx38', 'Đầu thu VS1838B', 44, 40, 1.4, 'real', (w, h) => rowPins([['VCC', 'V', 'pwr'], ['OUT', 'O'], ['GND', 'G', 'gnd']], w, h - 2, 'b')),
  // ---- Linh kiện giao thức (decode trong trình duyệt, engine AVR) ----
  ws2812: mod('ws2812', 'Dải NeoPixel WS2812', 180, 36, 1, 'real', (w, h) => [
    ...colPins([['VCC', '5V', 'pwr'], ['DIN', 'DIN'], ['GND', 'G', 'gnd']], h, 0, 'l'),
    ...colPins([['DOUT', 'DO']], h, w, 'r'),
  ]),
  'led-ring': mod('led-ring', 'Vòng NeoPixel ×12', 110, 110, 1, 'real', (w, h) =>
    rowPins([['VCC', '5V', 'pwr'], ['DIN', 'DI'], ['GND', 'G', 'gnd'], ['DOUT', 'DO']], w, h - 4, 'b')),
  'led-matrix-ws': mod('led-matrix-ws', 'Ma trận WS2812 8×8', 130, 130, 1, 'real', (w, h) =>
    rowPins([['VCC', '5V', 'pwr'], ['DIN', 'DI'], ['GND', 'G', 'gnd']], w, h - 4, 'b')),
  ds18b20: mod('ds18b20', 'DS18B20 1-wire', 50, 60, 1, 'real', (w, h) =>
    rowPins([['VDD', 'V', 'pwr'], ['DAT', 'DQ'], ['GND', 'G', 'gnd']], w, h - 2, 'b')),
  tm1637: mod('tm1637', 'Đồng hồ TM1637', 120, 70, 3, 'real', (w, h) =>
    rowPins([['CLK', 'CLK'], ['DIO', 'DIO'], ['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  hx711: mod('hx711', 'Cân HX711', 96, 60, 1, 'real', (w, h) => [
    ...colPins([['EP', 'E+'], ['EM', 'E−'], ['AM', 'A−'], ['AP', 'A+']], h, 0, 'l'),
    ...rowPins([['DT', 'DT'], ['SCK', 'SCK'], ['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd']], w, h - 5, 'b'),
  ], { hdr: true }),
  nokia5110: mod('nokia5110', 'LCD Nokia 5110', 130, 100, 2.9, 'real', (w, h) =>
    rowPins([['RST', 'RST'], ['CE', 'CE'], ['DC', 'DC'], ['DIN', 'DIN'], ['CLK', 'CLK'], ['VCC', 'V', 'pwr'], ['BL', 'BL'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  st7735: mod('st7735', 'TFT ST7735 1.8"', 140, 90, 3.5, 'real', (w, h) =>
    rowPins([['CS', 'CS'], ['DC', 'DC'], ['RES', 'RST'], ['MOSI', 'SDA'], ['SCK', 'SCK'], ['VCC', 'V', 'pwr'], ['BL', 'BL'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  ili9341: mod('ili9341', 'TFT ILI9341 2.4"', 140, 100, 1, 'real', (w, h) =>
    rowPins([['CS', 'CS'], ['DC', 'DC'], ['RES', 'RST'], ['MOSI', 'SDI'], ['SCK', 'SCK'], ['VCC', 'V', 'pwr'], ['LED', 'LED'], ['MISO', 'SDO'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  ds1302: mod('ds1302', 'RTC DS1302', 96, 70, 3, 'real', (w, h) =>
    rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['CLK', 'CLK'], ['DAT', 'IO'], ['RST', 'CE']], w, h - 4, 'b'), { hdr: true }),
  'gps-neo6m': mod('gps-neo6m', 'GPS NEO-6M', 100, 80, 2.5, 'real', (w, h) =>
    rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['RX', 'RX'], ['TX', 'TX']], w, h - 4, 'b'), { hdr: true }),
  hc05: mod('hc05', 'Bluetooth HC-05', 96, 70, 1.5, 'real', (w, h) =>
    rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['TXD', 'TX'], ['RXD', 'RX']], w, h - 4, 'b'), { hdr: true }),
  microsd: mod('microsd', 'Thẻ nhớ microSD', 110, 84, 1, 'real', (w, h) =>
    rowPins([['CS', 'CS'], ['MOSI', 'DI'], ['MISO', 'DO'], ['SCK', 'CK'], ['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd']], w, h - 4, 'b'), { hdr: true }),
  'epaper-29': mod('epaper-29', 'E-paper 2.9"', 120, 130, 1.4, 'real', (w, h) =>
    rowPins([['VCC', 'V', 'pwr'], ['GND', 'G', 'gnd'], ['DIN', 'DIN'], ['CLK', 'CLK'], ['CS', 'CS'], ['DC', 'DC'], ['RST', 'RST'], ['BUSY', 'BSY']], w, h - 4, 'b'), { hdr: true }),
  // Arduino Nano — cùng ATmega328P với Uno, chạy avr8js chung
  'arduino-nano': {
    type: 'arduino-nano', name: 'Arduino Nano (avr8js)', w: 156, h: 390, fidelity: 'real',
    pins: [
      // hàng trái J1: TX1,RX0,RST,GND,D2..D12
      ...(['TX1', 'RX0', 'RST', 'GND', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12'] as const).map((id, i): PinDef => ({
        id, label: id, dx: 0, dy: 44 + i * PITCH, side: 'l',
        gpio: id === 'TX1' ? 1 : id === 'RX0' ? 0 : id.startsWith('D') ? +id.slice(1) : undefined,
        role: id === 'GND' ? 'gnd' : 'io',
      })),
      // hàng phải J2: D13,3V3,AREF,A0..A7,+5V,RST,GND,VIN
      ...(['D13', '3V3', 'AREF', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', '5V', 'RST2', 'GND2', 'VIN'] as const).map((id, i): PinDef => ({
        id, label: id === 'RST2' ? 'RST' : id === 'GND2' ? 'GND' : id, dx: 156, dy: 44 + i * PITCH, side: 'r',
        gpio: id === 'D13' ? 13 : /^A[0-7]$/.test(id) ? 14 + +id.slice(1) : undefined,
        role: id === '3V3' || id === '5V' || id === 'VIN' ? 'pwr' : id === 'GND2' ? 'gnd' : 'io',
      })),
    ],
  },
}

// ---- Ánh xạ @wokwi/elements: kích thước + toạ độ chân giống y đúc render wokwi.com ----
PART_DEFS.breadboard = BREADBOARD_DEF
for (const def of Object.values(PART_DEFS)) applyWokwiDef(def)

/** Kéo linh kiện lại gần breadboard → hút chân vào lỗ gần nhất (như cắm thật). Trả về vị trí mới hoặc null. */
export function snapToBreadboard(doc: CircuitDoc, part: CircuitPart, x: number, y: number, reach = 12): { x: number; y: number } | null {
  if (part.type === 'breadboard') return null
  const pins = partDef(part).pins
  if (!pins.length) return null
  let best: { dx: number; dy: number; d: number } | null = null
  for (const bb of doc.parts) {
    if (bb.type !== 'breadboard') continue
    for (const pin of pins) {
      const h = bbHoleAt(x + pin.dx - bb.x, y + pin.dy - bb.y, reach)
      if (!h) continue
      const ddx = bb.x + h.x - (x + pin.dx), ddy = bb.y + h.y - (y + pin.dy), d = Math.hypot(ddx, ddy)
      if (!best || d < best.d) best = { dx: ddx, dy: ddy, d }
    }
  }
  return best ? { x: Math.round((x + best.dx) * 10) / 10, y: Math.round((y + best.dy) * 10) / 10 } : null
}

// ---- Bảng inject giá trị cảm biến vào sim ----

/** Analog: props → điện áp ra (mV) trên chân tín hiệu; inject bằng lệnh `adc` / uno.setAdcVolts. */
export const ANALOG_FEEDS: Record<string, { pin: string; mv: (p: Record<string, unknown>) => number }> = {
  pot: { pin: 'W', mv: p => (Number(p.value ?? 50) / 100) * 3300 },
  'slide-pot': { pin: 'W', mv: p => (Number(p.value ?? 50) / 100) * 3300 },
  ldr: { pin: '2', mv: p => 3300 * Math.exp(-Number(p.lux ?? 500) / 300) },
  tmp36: { pin: 'OUT', mv: p => 500 + Number(p.temp ?? 25) * 10 },
  lm35: { pin: 'OUT', mv: p => Number(p.temp ?? 25) * 10 },
  mq2: { pin: 'A0', mv: p => 300 + (Number(p.ppm ?? 200) / 2000) * 3000 },
  mq3: { pin: 'A0', mv: p => 300 + (Number(p.ppm ?? 200) / 1000) * 2800 },
  mq5: { pin: 'A0', mv: p => 300 + (Number(p.ppm ?? 200) / 3000) * 2800 },
  mq7: { pin: 'A0', mv: p => 300 + (Number(p.ppm ?? 100) / 1000) * 2800 },
  mq9: { pin: 'A0', mv: p => 300 + (Number(p.ppm ?? 100) / 2000) * 2800 },
  mq135: { pin: 'A0', mv: p => Math.min(3300, 300 + (Number(p.ppm ?? 100) / 400) * 2800) },
  soil: { pin: 'A0', mv: p => 3300 - (Number(p.moist ?? 40) / 100) * 2100 },
  'soil-cap': { pin: 'A0', mv: p => 3300 - (Number(p.moist ?? 40) / 100) * 2000 },
  water: { pin: 'S', mv: p => 200 + (Number(p.level ?? 40) / 100) * 2500 },
  flex: { pin: 'SIG', mv: p => 800 + (Number(p.bend ?? 0) / 100) * 1800 },
  force: { pin: 'SIG', mv: p => (Number(p.force ?? 0) / 100) * 3300 },
  pulse: { pin: 'SIG', mv: p => 1500 + Math.max(0, (Number(p.bpm ?? 72) - 55)) * 25 },
  mic: { pin: 'OUT', mv: p => 1200 + (Number(p.db ?? 40) / 100) * 1600 },
  mic4466: { pin: 'OUT', mv: p => 1200 + (Number(p.db ?? 40) / 100) * 1600 },
  sound: { pin: 'A0', mv: p => 200 + (Number(p.db ?? 30) / 120) * 2800 },
  flame: { pin: 'A0', mv: p => 200 + (Number(p.flame ?? 0) / 100) * 2600 },
  rain: { pin: 'A0', mv: p => 3300 - (Number(p.rain ?? 0) / 100) * 2500 },
  turbidity: { pin: 'A0', mv: p => 3300 - (Number(p.ntu ?? 50) / 300) * 2200 },
  ph: { pin: 'A0', mv: p => Math.max(0, Math.min(3300, 1650 + (Number(p.ph ?? 7) - 7) * 300)) },
  uv: { pin: 'OUT', mv: p => Math.min(1200, (Number(p.uvi ?? 0) / 15) * 1100) },
  acs712: { pin: 'OUT', mv: p => 1650 + (Number(p.amps ?? 0) / 30) * 1000 },
  'volt-div': { pin: 'S', mv: p => (Number(p.vin ?? 12) / 25) * 3300 },
  track: { pin: 'A0', mv: p => 3300 - (Number(p.gray ?? 50) / 100) * 2800 },
}

/** Cảm biến ra áp tuyệt đối (không phụ thuộc nguồn nuôi) — các cảm biến analog khác là tỉ lệ (ratiometric). */
const ABSOLUTE_ANALOG = new Set(['tmp36', 'lm35', 'uv', 'ph', 'volt-div'])
/** Linh kiện thuần điện trở có trong bộ giải mạch: áp ở chân analog lấy theo mạch thật (nối 5V hay 3V3, trở kéo…). */
export const SOLVED_ANALOG = new Set(['pot', 'slide-pot', 'ntc', 'resistor'])

/** Áp thật (mV) ở chân analog: công thức feed tính cho nguồn 3.3V; cảm biến tỉ lệ được nuôi 5V thì co giãn ×5/3.3. */
export function analogMv(doc: CircuitDoc, nets: Map<string, Net>, partId: string, mv3v3: number): number {
  const part = doc.parts.find(p => p.id === partId)
  if (!part || ABSOLUTE_ANALOG.has(part.type)) return mv3v3
  const pwr = partDef(part).pins.find(q => q.role === 'pwr')
  const net = pwr ? netOf(nets, { part: part.id, pin: pwr.id }) : undefined
  const five = net?.pins.some(q => {
    const t = doc.parts.find(x => x.id === q.part)?.type
    return t != null && isBoardPart(t) && (q.pin === '5V' || q.pin === 'VIN')
  })
  return five ? mv3v3 * 5000 / 3300 : mv3v3
}

/** Giá trị analog khởi đầu của mọi cảm biến trong mạch — [chân, mV đã co giãn theo nguồn]. */
export function analogInits(doc: CircuitDoc, nets: Map<string, Net>): [CircuitPin, number][] {
  const out: [CircuitPin, number][] = []
  for (const p of doc.parts) {
    const af = ANALOG_FEEDS[p.type]
    if (af) out.push([{ part: p.id, pin: af.pin }, analogMv(doc, nets, p.id, af.mv(p.props))])
    if (p.type === 'joystick') {
      out.push([{ part: p.id, pin: 'VRX' }, analogMv(doc, nets, p.id, (Number(p.props.jx ?? 50) / 100) * 3300)])
      out.push([{ part: p.id, pin: 'VRY' }, analogMv(doc, nets, p.id, (Number(p.props.jy ?? 50) / 100) * 3300)])
    }
  }
  return out
}

/** Áp từ bộ giải mạch trên các net có chân ADC của board mà nối linh kiện điện trở (biến trở, NTC, cầu phân áp…):
 *  trả [gpio, volt] — engine tự đổi sang kênh ADC của mình. */
export function solvedAdc(doc: CircuitDoc, nets: Map<string, Net>, netV: Map<string, number>): [number, number][] {
  const out: [number, number][] = []
  for (const n of nets.values()) {
    const v = netV.get(n.key)
    if (v == null || !n.gpios.length) continue
    if (!n.pins.some(q => SOLVED_ANALOG.has(doc.parts.find(p => p.id === q.part)?.type ?? ''))) continue
    for (const g of n.gpios) out.push([g, v])
  }
  return out
}

/** Điện trở kéo NGOÀI (pull-up/pull-down 1 đầu nối thẳng rail) trên các chân GPIO chỉ nối với linh kiện thụ động
 *  (điện trở, nút, công tắc…): trả [gpio → mức khi không bị nút kéo]. Chân có thiết bị chủ động (cảm biến, driver…) bỏ qua. */
const PASSIVE_NET = new Set(['resistor', 'capacitor', 'button', 'button-6', 'slide-switch', 'dip4', 'dip8', 'reed', 'tilt'])
export function externalPulls(doc: CircuitDoc, nets: Map<string, Net>): Map<number, 0 | 1> {
  const out = new Map<number, 0 | 1>()
  const byId = new Map(doc.parts.map(p => [p.id, p]))
  for (const n of nets.values()) {
    if (!n.gpios.length || n.gnd || n.vcc) continue
    const parts = n.pins.map(q => byId.get(q.part)).filter((p): p is CircuitPart => !!p)
    if (parts.some(p => !isBoardPart(p.type) && !PASSIVE_NET.has(p.type))) continue
    let up = false, down = false
    for (const q of n.pins) {
      const p = byId.get(q.part)
      if (p?.type !== 'resistor' || Number(p.props?.ohms ?? 330) > 2_000_000) continue
      const o = netOf(nets, { part: p.id, pin: q.pin === '1' ? '2' : '1' })
      if (o?.vcc && !o.gnd) up = true
      else if (o?.gnd && !o.vcc) down = true
    }
    if (up !== down) for (const g of n.gpios) out.set(g, up ? 1 : 0)
  }
  return out
}

/** I2C regfile: địa chỉ slave theo loại part (dntu.regfile:<addr>). */
export const I2C_SENSOR_ADDR: Record<string, number> = {
  bh1750: 0x23, sht31: 0x44, bmp280: 0x76, bmp180: 0x77, ds3231: 0x68, pcf8563: 0x51,
  ads1115: 0x48, adxl345: 0x53, hmc5883: 0x1e, qmc5883: 0x0d, ina219: 0x40, ina226: 0x41,
  mlx90614: 0x5a, vl53l0x: 0x29, max30102: 0x57, mcp23017: 0x20, aht20: 0x38, sgp30: 0x58,
  as5600: 0x36, lsm6ds3: 0x6a, tsl2561: 0x39, hdc1080: 0x43,
}

type Regs = [number, number][]
const u16be = (reg: number, v: number): Regs => [[reg, (v >> 8) & 0xff], [reg + 1, v & 0xff]]
const u16le = (reg: number, v: number): Regs => [[reg, v & 0xff], [reg + 1, (v >> 8) & 0xff]]
const u24be = (reg: number, v: number): Regs => [[reg, (v >> 16) & 0xff], [reg + 1, (v >> 8) & 0xff], [reg + 2, v & 0xff]]
const num = (v: unknown, d: number) => Number(v ?? d)
const bcd = (v: number) => Math.floor(v / 10) * 16 + (v % 10)

/** I2C regfile: props → các cặp [reg, byte] đẩy bằng `i2cset` (giá trị cảm biến hiện tại). */
export const I2C_FEEDS: Record<string, (p: Record<string, unknown>) => Regs> = {
  bh1750: p => { const lx = Math.round(num(p.lux, 500) / 1.2); return [...u16be(0x10, lx), ...u16be(0x00, lx)] },
  // đếm gốc ở 402ms/1× (≈ lux/0.382 với CH1 = 0.2·CH0, theo công thức datasheet gói T/FN/CL) — slave co giãn theo TIMING
  tsl2561: p => { const c0 = Math.min(65535, Math.round(num(p.lux, 500) / 0.382)), c1 = Math.round(c0 * 0.2); return [[0x0c, c0 >> 8], [0x0d, c0 & 0xff], [0x0e, c1 >> 8], [0x0f, c1 & 0xff]] },
  sht31: p => {
    const tr = Math.round((num(p.temp, 25) + 45) * 65535 / 175), hr = Math.round(num(p.hum, 60) * 65535 / 100)
    return [[0x2c, tr >> 8], [0x2d, tr & 0xff], [0x2e, 0], [0x2f, hr >> 8], [0x30, hr & 0xff], [0x31, 0], [0x00, tr >> 8], [0x01, tr & 0xff], [0x02, hr >> 8], [0x03, hr & 0xff]]
  },
  hdc1080: p => [...u16be(0x00, Math.round((num(p.temp, 25) + 40) / 165 * 65536)), ...u16be(0x02, Math.round(num(p.hum, 60) * 655.36))],
  aht20: p => { const hr = Math.round(num(p.hum, 60) * 10485.76), tr = Math.round((num(p.temp, 25) + 50) * 5242.88); return [[0x71, 0x18], ...u24be(0x00, hr), ...u24be(0x03, tr)] },
  bmp280: p => bmp280Regs(num(p.temp, 25), num(p.press, 1013)),
  // BMP180: hiệu chuẩn 0xAA..0xBF + giá trị thật ở thanh ghi ảo 0x00..0x04 (nhiệt ×10+1000, áp suất Pa) — slave tính UT/UP khi nhận lệnh đo
  bmp180: p => [...bmp180CalRegs(), ...u16be(0x00, Math.round(num(p.temp, 25) * 10) + 1000), ...u24be(0x02, Math.round(num(p.press, 1013) * 100))],
  ds3231: p => { const d = new Date(); return [[0x00, bcd(d.getSeconds())], [0x01, bcd(d.getMinutes())], [0x02, bcd(d.getHours())], [0x03, bcd(d.getDay() + 1)], [0x04, bcd(d.getDate())], [0x05, bcd(d.getMonth() + 1)], [0x06, bcd(d.getFullYear() % 100)], ...u16be(0x11, Math.round(num(p.temp, 25) * 4) << 6)] },
  pcf8563: () => { const d = new Date(); return [[0x02, bcd(d.getSeconds())], [0x03, bcd(d.getMinutes())], [0x04, bcd(d.getHours())], [0x05, bcd(d.getDate())], [0x06, d.getDay()], [0x07, bcd(d.getMonth() + 1)], [0x08, bcd(d.getFullYear() % 100)]] },
  // mV đầu vào A0..A3 ở thanh ghi ảo 0x10..0x17; slave tự đổi sang mã ADC theo gain/kênh trong thanh ghi cấu hình
  ads1115: p => [...u16be(0x10, Math.round(num(p.a0, 1650))), ...u16be(0x12, Math.round(num(p.a1, 0))), ...u16be(0x14, Math.round(num(p.a2, 0))), ...u16be(0x16, Math.round(num(p.a3, 0)))],
  adxl345: p => { const g = (k: string, d: number) => Math.round(num(p[k], d) * 2.56) & 0xffff; return [...u16le(0x32, g('ax', 0)), ...u16le(0x34, g('ay', 0)), ...u16le(0x36, g('az', 100))] },
  lsm6ds3: p => { const a = (k: string, d: number) => Math.round(num(p[k], d) * 163.84) & 0xffff; return [...u16le(0x28, a('ax', 0)), ...u16le(0x2a, a('ay', 0)), ...u16le(0x2c, a('az', 100)), ...u16le(0x22, a('gx', 0)), ...u16le(0x24, a('gy', 0)), ...u16le(0x26, a('gz', 0))] },
  hmc5883: p => { const f = (k: string) => Math.round(num(p[k], 0) * 109) & 0xffff; return [...u16be(0x03, f('mx')), ...u16be(0x05, f('mz')), ...u16be(0x07, f('my')), [0x09, 1]] },
  qmc5883: p => { const f = (k: string) => Math.round(num(p[k], 0) * 300) & 0xffff; return [...u16le(0x00, f('mx')), ...u16le(0x02, f('my')), ...u16le(0x04, f('mz')), [0x09, 1]] },
  ina219: p => [...u16be(0x02, Math.round(num(p.volts, 12) / 0.032) << 3), ...u16be(0x04, Math.round(num(p.amps, 0) * 50)), ...u16be(0x03, Math.round(num(p.amps, 0) * num(p.volts, 12) * 5))],
  ina226: p => [...u16be(0x02, Math.round(num(p.volts, 12) * 800)), ...u16be(0x04, Math.round(num(p.amps, 0) * 10000)), ...u16be(0x03, Math.round(num(p.amps, 0) * num(p.volts, 12) * 250))],
  mlx90614: p => { const k = (t: number) => Math.round((t + 273.15) * 50); return [...u16le(0x06, k(num(p.amb, 25))), ...u16le(0x07, k(num(p.temp, 32)))] },
  vl53l0x: p => u16be(0x1e, Math.round(num(p.mm, 200))),
  max30102: () => [[0xff, 0x15], [0x07, 80 + Math.round(60 * Math.sin(Date.now() / 300))], [0xfe, 0x05]],
  mcp23017: p => [[0x12, num(p.sw, 0) & 0xff], [0x13, (num(p.sw, 0) >> 8) & 0xff]],
  sgp30: p => { const c = Math.round(num(p.co2, 400)), t = Math.round(num(p.tvoc, 0)); return [[0x20, c >> 8], [0x21, c & 0xff], [0x22, 0], [0x23, t >> 8], [0x24, t & 0xff]] },
  as5600: p => { const a = Math.round((num(p.deg, 0) % 360) / 360 * 4096); return [...u16be(0x0e, a)] },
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
  /** nhóm lỗ breadboard thuộc net này (`<bbId>#S12L`, `<bbId>#RA`) */
  groups?: string[]
}

/** Chân thuộc nguồn điện thật (không phải tải): pin/khay pin/pin mặt trời; mạch hạ áp chỉ tính ngõ ra. */
const SOURCE_PINS: Record<string, readonly string[] | 'all'> = { bat9v: 'all', 'holder-aa': 'all', solar: 'all', buck2596: ['OUTP', 'OUTM'] }
export function isSourcePin(type: string, pinId: string): boolean {
  const s = SOURCE_PINS[type]
  return s === 'all' || (!!s && s.includes(pinId))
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

  const reg = (k: string) => { if (!parent.has(k)) parent.set(k, k) }
  const bbIds = new Set(doc.parts.filter(p => p.type === 'breadboard').map(p => p.id))
  const groups = new Set<string>()
  const holeRefs = new Map<string, CircuitPin>()
  /** Lỗ breadboard → nút nhóm (nửa hàng / đường nguồn) để mọi lỗ cùng nhóm thông nhau. */
  const joinHole = (ref: CircuitPin) => {
    const g = bbGroup(ref.pin)
    if (!g) return
    const gk = `${ref.part}#${g}`
    reg(gk); groups.add(gk)
    union(key(ref), gk)
  }

  for (const part of doc.parts) {
    if (part.type === 'breadboard') continue
    for (const pin of partDef(part).pins) reg(key({ part: part.id, pin: pin.id }))
  }
  for (const w of doc.wires) {
    const ka = key(w.a), kb = key(w.b)
    reg(ka); reg(kb)
    union(ka, kb)
    for (const r of [w.a, w.b]) if (bbIds.has(r.part)) { holeRefs.set(key(r), r); joinHole(r) }
  }
  // chân linh kiện cắm vào lỗ breadboard (khoảng cách ≤ 4.8) → nối vào nhóm của lỗ
  if (bbIds.size) {
    for (const part of doc.parts) {
      if (part.type === 'breadboard') continue
      for (const pin of partDef(part).pins) {
        for (const bb of doc.parts) {
          if (bb.type !== 'breadboard') continue
          const h = bbHoleAt(part.x + pin.dx - bb.x, part.y + pin.dy - bb.y, 4.8)
          if (!h) continue
          const gk = `${bb.id}#${bbGroup(h.id)}`
          reg(gk); groups.add(gk)
          union(key({ part: part.id, pin: pin.id }), gk)
          break
        }
      }
    }
  }

  const nets = new Map<string, Net>()
  const ensure = (k: string) => {
    const root = find(k)
    if (!nets.has(root)) nets.set(root, { key: root, pins: [], gpios: [], gnd: false, vcc: false, groups: [] })
    return nets.get(root)!
  }
  for (const gk of groups) ensure(gk).groups!.push(gk)
  for (const ref of holeRefs.values()) ensure(key(ref)).pins.push(ref)
  for (const part of doc.parts) {
    if (part.type === 'breadboard') continue
    const board = isBoardPart(part.type)
    for (const pin of partDef(part).pins) {
      const ref = { part: part.id, pin: pin.id }
      const net = ensure(key(ref))
      net.pins.push(ref)
      if (pin.gpio != null) net.gpios.push(pin.gpio)
      // vai trò gnd/pwr của chân TẢI (cảm biến, bơm, quạt…) chỉ là nhãn — chỉ chân của nguồn thật
      // (board, pin, khay pin, pin mặt trời, ngõ ra mạch hạ áp) mới cố định net về GND/VCC
      if (board || isSourcePin(part.type, pin.id)) {
        if (pin.role === 'gnd') net.gnd = true
        if (pin.role === 'pwr') net.vcc = true
      }
      if (!board && part.type !== 'esp32-devkit') continue
    }
  }
  return nets
}

/** Linh kiện là board vi điều khiển (chân có gpio). */
export function isBoardPart(type: string): boolean {
  return type === 'esp32-devkit' || type === 'arduino-uno' || type === 'arduino-nano'
}

/** Ánh xạ GPIO → kênh ADC của ESP32 (lệnh `adc <unit> <ch> <mv>` của QEMU).
 *  Trả về {unit, ch} hoặc null nếu chân không có ADC. */
export function adcChannelOf(gpio: number): { unit: number; ch: number } | null {
  const adc1: Record<number, number> = { 36: 0, 37: 1, 38: 2, 39: 3, 32: 4, 33: 5, 34: 6, 35: 7 }
  if (gpio in adc1) return { unit: 1, ch: adc1[gpio] }
  const adc2: Record<number, number> = { 4: 0, 0: 1, 2: 2, 15: 3, 13: 4, 12: 5, 14: 6, 27: 7, 25: 8, 26: 9 }
  if (gpio in adc2) return { unit: 2, ch: adc2[gpio] }
  return null
}

export function netOf(nets: Map<string, Net>, ref: CircuitPin): Net | undefined {
  const k = `${ref.part}:${ref.pin}`
  for (const n of nets.values()) if (n.pins.some(p => `${p.part}:${p.pin}` === k)) return n
  const g = bbGroup(ref.pin)
  if (g) {
    const gk = `${ref.part}#${g}`
    for (const n of nets.values()) if (n.groups?.includes(gk)) return n
  }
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
