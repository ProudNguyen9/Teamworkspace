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

// ---- Arduino Uno (engine avr8js, Phase E): chân D0-D13 + A0-A5 + nguồn ----
// gpio trong PinDef = số chân digital AVR (0-13 = D0-D13, 14-19 = A0-A5).
const UNO_W = 200
const unoRowY = (i: number) => 60 + i * ROW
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
  ...unoLeft.map(([id, gpio, role], i): PinDef => ({ id, label: id, dx: 0, dy: unoRowY(i), side: 'l', gpio: gpio >= 0 ? gpio : undefined, role })),
  ...unoRight.map(([id, gpio, role], i): PinDef => ({ id, label: id, dx: UNO_W, dy: unoRowY(i), side: 'r', gpio: gpio >= 0 ? gpio : undefined, role })),
]

export const PART_DEFS: Record<string, PartDef> = {
  'esp32-devkit': {
    type: 'esp32-devkit', name: 'ESP32 DevKit', w: BW, h: rowY(14) + 24, pins: esp32Pins, fidelity: 'real',
  },
  'arduino-uno': {
    type: 'arduino-uno', name: 'Arduino Uno (avr8js)', w: UNO_W, h: unoRowY(14) + 24, pins: unoPins, fidelity: 'real',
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
    type: 'buzzer', name: 'Còi buzzer', w: 64, h: 60, fidelity: 'real',
    pins: [
      { id: '+', label: '+', dx: 22, dy: 58, side: 'b' },
      { id: '−', label: '−', dx: 42, dy: 58, side: 'b' },
    ],
  },
  servo: {
    type: 'servo', name: 'Servo SG90', w: 96, h: 74, fidelity: 'real',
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
    type: 'dc-motor', name: 'Động cơ DC', w: 84, h: 74, fidelity: 'real',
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
    type: 'rfid-reader', name: 'RFID RC522', w: 96, h: 110, fidelity: 'real',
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
    type: 'ldr', name: 'Quang trở LDR', w: 56, h: 66, fidelity: 'real',
    pins: [
      { id: '1', label: '1', dx: 18, dy: 64, side: 'b' },
      { id: '2', label: '2', dx: 38, dy: 64, side: 'b' },
    ],
  },
  pot: {
    type: 'pot', name: 'Biến trở', w: 56, h: 60, fidelity: 'real',
    pins: [
      { id: '1', label: '1', dx: 10, dy: 58, side: 'b' },
      { id: 'W', label: 'W', dx: 28, dy: 58, side: 'b' },
      { id: '3', label: '3', dx: 46, dy: 58, side: 'b' },
    ],
  },
  // ---- Linh kiện rời & IC (GĐ4) ----
  resistor: {
    type: 'resistor', name: 'Điện trở', w: 64, h: 24, fidelity: 'real',
    pins: [
      { id: '1', label: '1', dx: 0, dy: 12, side: 'l' },
      { id: '2', label: '2', dx: 64, dy: 12, side: 'r' },
    ],
  },
  capacitor: {
    type: 'capacitor', name: 'Tụ điện', w: 40, h: 40, fidelity: 'behavior',
    pins: [
      { id: '+', label: '+', dx: 12, dy: 38, side: 'b' },
      { id: '−', label: '−', dx: 28, dy: 38, side: 'b', role: 'gnd' },
    ],
  },
  'transistor-npn': {
    type: 'transistor-npn', name: 'S8050 NPN', w: 56, h: 66, fidelity: 'real',
    pins: [
      { id: 'E', label: 'E', dx: 12, dy: 64, side: 'b' },
      { id: 'B', label: 'B', dx: 28, dy: 64, side: 'b' },
      { id: 'C', label: 'C', dx: 44, dy: 64, side: 'b' },
    ],
  },
  'transistor-pnp': {
    type: 'transistor-pnp', name: 'S8550 PNP', w: 56, h: 66, fidelity: 'real',
    pins: [
      { id: 'E', label: 'E', dx: 12, dy: 64, side: 'b' },
      { id: 'B', label: 'B', dx: 28, dy: 64, side: 'b' },
      { id: 'C', label: 'C', dx: 44, dy: 64, side: 'b' },
    ],
  },
  diode: {
    type: 'diode', name: 'Diode 1N4007', w: 56, h: 24, fidelity: 'real',
    pins: [
      { id: 'A', label: 'A', dx: 0, dy: 12, side: 'l' },
      { id: 'K', label: 'K', dx: 56, dy: 12, side: 'r' },
    ],
  },
  ntc: {
    type: 'ntc', name: 'NTC 10k', w: 44, h: 46, fidelity: 'real',
    pins: [
      { id: '1', label: '1', dx: 12, dy: 44, side: 'b' },
      { id: '2', label: '2', dx: 32, dy: 44, side: 'b' },
    ],
  },
  'hc595': {
    type: 'hc595', name: '74HC595', w: 120, h: 110, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 14, dy: 0, side: 't', role: 'pwr' },
      { id: 'GND', label: 'G', dx: 14, dy: 110, side: 'b', role: 'gnd' },
      { id: 'DS', label: 'DS', dx: 0, dy: 24, side: 'l' },
      { id: 'SH', label: 'SH', dx: 0, dy: 44, side: 'l' },
      { id: 'ST', label: 'ST', dx: 0, dy: 64, side: 'l' },
      { id: 'Q0', label: 'Q0', dx: 120, dy: 14, side: 'r' }, { id: 'Q1', label: 'Q1', dx: 120, dy: 28, side: 'r' },
      { id: 'Q2', label: 'Q2', dx: 120, dy: 42, side: 'r' }, { id: 'Q3', label: 'Q3', dx: 120, dy: 56, side: 'r' },
      { id: 'Q4', label: 'Q4', dx: 120, dy: 70, side: 'r' }, { id: 'Q5', label: 'Q5', dx: 120, dy: 84, side: 'r' },
      { id: 'Q6', label: 'Q6', dx: 120, dy: 96, side: 'r' }, { id: 'Q7', label: 'Q7', dx: 120, dy: 106, side: 'r' },
    ],
  },
  'l293d': {
    type: 'l293d', name: 'L293D', w: 130, h: 96, fidelity: 'real',
    pins: [
      { id: 'EN1', label: 'E1', dx: 0, dy: 16, side: 'l' },
      { id: 'IN1', label: 'I1', dx: 0, dy: 36, side: 'l' },
      { id: 'IN2', label: 'I2', dx: 0, dy: 56, side: 'l' },
      { id: 'EN2', label: 'E2', dx: 0, dy: 78, side: 'l' },
      { id: 'IN3', label: 'I3', dx: 130, dy: 36, side: 'r' },
      { id: 'IN4', label: 'I4', dx: 130, dy: 56, side: 'r' },
      { id: 'OUT1', label: 'O1', dx: 44, dy: 0, side: 't' },
      { id: 'OUT2', label: 'O2', dx: 66, dy: 0, side: 't' },
      { id: 'OUT3', label: 'O3', dx: 88, dy: 0, side: 't' },
      { id: 'OUT4', label: 'O4', dx: 110, dy: 0, side: 't' },
      { id: 'VCC1', label: 'V1', dx: 44, dy: 96, side: 'b', role: 'pwr' },
      { id: 'VCC2', label: 'V2', dx: 66, dy: 96, side: 'b', role: 'pwr' },
      { id: 'GND', label: 'G', dx: 88, dy: 96, side: 'b', role: 'gnd' },
    ],
  },

  // ---- Phase C: linh kiện bậc QEMU-slave (giao thức thật I2C/SPI/1-wire) ----
  dht22: {
    type: 'dht22', name: 'DHT22 ẩm/nhiệt', w: 100, h: 74, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 14, dy: 72, side: 'b', role: 'pwr' },
      { id: 'DAT', label: 'D', dx: 50, dy: 72, side: 'b' },
      { id: 'GND', label: 'G', dx: 86, dy: 72, side: 'b', role: 'gnd' },
    ],
  },
  ssd1306: {
    type: 'ssd1306', name: 'OLED SSD1306', w: 140, h: 96, fidelity: 'real',
    pins: [
      { id: 'GND', label: 'G', dx: 40, dy: 94, side: 'b', role: 'gnd' },
      { id: 'VCC', label: 'V', dx: 60, dy: 94, side: 'b', role: 'pwr' },
      { id: 'SCL', label: 'C', dx: 80, dy: 94, side: 'b' },
      { id: 'SDA', label: 'D', dx: 100, dy: 94, side: 'b' },
    ],
  },
  lcd1602: {
    type: 'lcd1602', name: 'LCD 16×2 (I2C)', w: 176, h: 72, fidelity: 'real',
    pins: [
      { id: 'GND', label: 'G', dx: 58, dy: 70, side: 'b', role: 'gnd' },
      { id: 'VCC', label: 'V', dx: 78, dy: 70, side: 'b', role: 'pwr' },
      { id: 'SDA', label: 'D', dx: 98, dy: 70, side: 'b' },
      { id: 'SCL', label: 'C', dx: 118, dy: 70, side: 'b' },
    ],
  },
  max7219: {
    type: 'max7219', name: 'Matrix MAX7219', w: 104, h: 104, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 12, dy: 102, side: 'b', role: 'pwr' },
      { id: 'GND', label: 'G', dx: 30, dy: 102, side: 'b', role: 'gnd' },
      { id: 'DIN', label: 'D', dx: 48, dy: 102, side: 'b' },
      { id: 'CS', label: 'C', dx: 66, dy: 102, side: 'b' },
      { id: 'CLK', label: 'K', dx: 84, dy: 102, side: 'b' },
    ],
  },
  joystick: {
    type: 'joystick', name: 'Joystick 2 trục', w: 100, h: 112, fidelity: 'real',
    pins: [
      { id: 'GND', label: 'G', dx: 12, dy: 110, side: 'b', role: 'gnd' },
      { id: 'VCC', label: 'V', dx: 28, dy: 110, side: 'b', role: 'pwr' },
      { id: 'VRX', label: 'X', dx: 44, dy: 110, side: 'b' },
      { id: 'VRY', label: 'Y', dx: 60, dy: 110, side: 'b' },
      { id: 'SW', label: 'S', dx: 76, dy: 110, side: 'b' },
    ],
  },
  tmp36: {
    type: 'tmp36', name: 'TMP36 nhiệt', w: 44, h: 66, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 8, dy: 64, side: 'b', role: 'pwr' },
      { id: 'OUT', label: 'O', dx: 22, dy: 64, side: 'b' },
      { id: 'GND', label: 'G', dx: 36, dy: 64, side: 'b', role: 'gnd' },
    ],
  },
  mq2: {
    type: 'mq2', name: 'MQ-2 khí gas', w: 88, h: 84, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 16, dy: 82, side: 'b', role: 'pwr' },
      { id: 'GND', label: 'G', dx: 32, dy: 82, side: 'b', role: 'gnd' },
      { id: 'A0', label: 'A', dx: 48, dy: 82, side: 'b' },
      { id: 'D0', label: 'D', dx: 64, dy: 82, side: 'b' },
    ],
  },
  soil: {
    type: 'soil', name: 'Độ ẩm đất', w: 76, h: 80, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 14, dy: 78, side: 'b', role: 'pwr' },
      { id: 'GND', label: 'G', dx: 30, dy: 78, side: 'b', role: 'gnd' },
      { id: 'A0', label: 'A', dx: 46, dy: 78, side: 'b' },
      { id: 'D0', label: 'D', dx: 62, dy: 78, side: 'b' },
    ],
  },
  'slide-switch': {
    type: 'slide-switch', name: 'Công tắc trượt', w: 60, h: 40, fidelity: 'real',
    pins: [
      { id: 'L', label: '1', dx: 0, dy: 20, side: 'l' },
      { id: 'C', label: 'C', dx: 30, dy: 38, side: 'b' },
      { id: 'R', label: '2', dx: 60, dy: 20, side: 'r' },
    ],
  },
  dip4: {
    type: 'dip4', name: 'DIP switch ×4', w: 96, h: 52, fidelity: 'real',
    pins: [
      { id: '1A', label: '1', dx: 12, dy: 0, side: 't' }, { id: '2A', label: '2', dx: 34, dy: 0, side: 't' },
      { id: '3A', label: '3', dx: 56, dy: 0, side: 't' }, { id: '4A', label: '4', dx: 78, dy: 0, side: 't' },
      { id: '1B', label: '1', dx: 12, dy: 52, side: 'b' }, { id: '2B', label: '2', dx: 34, dy: 52, side: 'b' },
      { id: '3B', label: '3', dx: 56, dy: 52, side: 'b' }, { id: '4B', label: '4', dx: 78, dy: 52, side: 'b' },
    ],
  },
  rotary: {
    type: 'rotary', name: 'Rotary encoder', w: 60, h: 70, fidelity: 'real',
    pins: [
      { id: 'GND', label: 'G', dx: 8, dy: 68, side: 'b', role: 'gnd' },
      { id: 'A', label: 'A', dx: 22, dy: 68, side: 'b' },
      { id: 'B', label: 'B', dx: 38, dy: 68, side: 'b' },
      { id: 'SW', label: 'S', dx: 52, dy: 68, side: 'b' },
    ],
  },
  stepper: {
    type: 'stepper', name: 'Stepper 28BYJ-48', w: 120, h: 96, fidelity: 'real',
    pins: [
      { id: 'IN1', label: '1', dx: 0, dy: 56, side: 'l' },
      { id: 'IN2', label: '2', dx: 0, dy: 68, side: 'l' },
      { id: 'IN3', label: '3', dx: 0, dy: 80, side: 'l' },
      { id: 'IN4', label: '4', dx: 0, dy: 92, side: 'l' },
      { id: 'VCC', label: 'V', dx: 96, dy: 94, side: 'b', role: 'pwr' },
      { id: 'GND', label: 'G', dx: 112, dy: 94, side: 'b', role: 'gnd' },
    ],
  },
  rtc: {
    type: 'rtc', name: 'RTC DS1307', w: 76, h: 60, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 14, dy: 58, side: 'b', role: 'pwr' },
      { id: 'GND', label: 'G', dx: 30, dy: 58, side: 'b', role: 'gnd' },
      { id: 'SCL', label: 'C', dx: 46, dy: 58, side: 'b' },
      { id: 'SDA', label: 'D', dx: 62, dy: 58, side: 'b' },
    ],
  },
  mpu6050: {
    type: 'mpu6050', name: 'MPU6050 IMU', w: 84, h: 60, fidelity: 'real',
    pins: [
      { id: 'VCC', label: 'V', dx: 10, dy: 58, side: 'b', role: 'pwr' },
      { id: 'GND', label: 'G', dx: 24, dy: 58, side: 'b', role: 'gnd' },
      { id: 'SCL', label: 'C', dx: 38, dy: 58, side: 'b' },
      { id: 'SDA', label: 'D', dx: 52, dy: 58, side: 'b' },
      { id: 'AD0', label: 'A', dx: 66, dy: 58, side: 'b' },
      { id: 'INT', label: 'I', dx: 80, dy: 58, side: 'b' },
    ],
  },
  eeprom: {
    type: 'eeprom', name: 'EEPROM 24C256', w: 68, h: 56, fidelity: 'real',
    pins: [
      { id: 'GND', label: 'G', dx: 12, dy: 54, side: 'b', role: 'gnd' },
      { id: 'VCC', label: 'V', dx: 26, dy: 54, side: 'b', role: 'pwr' },
      { id: 'SCL', label: 'C', dx: 40, dy: 54, side: 'b' },
      { id: 'SDA', label: 'D', dx: 54, dy: 54, side: 'b' },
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
    const board = isBoardPart(part.type)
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

/** Linh kiện là board vi điều khiển (chân có gpio). */
export function isBoardPart(type: string): boolean {
  return type === 'esp32-devkit' || type === 'arduino-uno'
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
