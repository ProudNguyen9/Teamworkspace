// Ánh xạ part type → element @wokwi/elements (render giống y đúc wokwi.com).
// `pins`: id chân của ta → tên pin trong pinInfo của element, hoặc toạ độ [x,y] trực tiếp.
import type { CircuitPart } from './iotModel'
import { WOKWI_PINS } from './wokwiPins'

export interface WokwiCtx {
  part: CircuitPart
  running: boolean
  /** mức logic của net mà chân này nối vào (0|1|null) */
  lvl: (pinId: string) => number | null
  /** chân đã được nối dây tới linh kiện khác chưa */
  wired?: (pinId: string) => boolean
  /** PWM đo được trên net của chân */
  pwm: (pinId: string) => { freq: number; duty: number } | null
  /** gpio của board mà chân này nối vào */
  gpio: (pinId: string) => number | null
  /** trạng thái gpio của board */
  pinState: (gpio: number) => number | null
  /** dev event data của slave (disp/lcd/ws/mtx/tm/hx/tft/epd) */
  dev: (kind: string) => unknown
  /** phím/nút đang giữ */
  down: (key: string) => boolean
  /** kết quả mô phỏng điện (trạng thái/dòng LED) */
  elec?: { ledState?: Map<string, string>; elemI?: Map<string, number> } | null
}

export interface WokwiDef {
  el: string
  w: number
  h: number
  pins: Record<string, string | [number, number]>
  attrs?: (c: WokwiCtx) => Record<string, unknown>
  /** hook imperative chạy sau khi gán attrs (setPixel, imageData + redraw, canvas) */
  apply?: (el: HTMLElement, c: WokwiCtx) => void
}

/** Tra toạ độ pin trong pinInfo đã probe. */
export function wokwiPin(el: string, name: string): [number, number] | undefined {
  const p = WOKWI_PINS[el]?.pins[name]
  return p ? [p[0], p[1]] : undefined
}

const on = (c: WokwiCtx, pinId: string) => (c.running ? c.lvl(pinId) === 1 : false)
const pwmLvl = (c: WokwiCtx, pinId: string) => {
  const pw = c.pwm(pinId)
  return pw ? pw.duty : on(c, pinId) ? 1 : 0
}
/** Điểm sáng LED theo dòng thật (elec) — giống renderLed cũ. */
function ledLit(c: WokwiCtx) {
  const st = c.elec?.ledState?.get(`${c.part.id}:A`)
  if (st) {
    // độ sáng liên tục theo dòng thật: ~10 mA = sáng đầy, 1 mA ≈ 12% (mắt thấy rõ ở ~1 mA)
    const i = c.elec?.elemI?.get(`${c.part.id}:A`) ?? 0
    return { value: st !== 'off', brightness: Math.min(1, Math.max(0.12, i / 10)), burn: st === 'burn' }
  }
  return { value: on(c, 'A') && c.lvl('K') === 0, brightness: 1, burn: false }
}
/** Chân chung phải được nối và nằm ở mức đúng (cathode chung: thấp, anode chung: cao) thì đoạn mới có dòng. */
function commonOk(c: WokwiCtx, pinId: string, anode: boolean): boolean {
  if (c.wired && !c.wired(pinId)) return false
  const l = c.lvl(pinId)
  return anode ? l !== 0 : l !== 1
}
/** Đoạn sáng: cathode chung → đoạn CAO & chân chung THẤP; anode chung → đoạn THẤP & chân chung CAO. */
function segLit(c: WokwiCtx, seg: string, com: string): boolean {
  const anode = c.part.props.common === 'anode'
  if (!c.running || !commonOk(c, com, anode)) return false
  const l = c.lvl(seg)
  return anode ? l === 0 : l === 1
}
/** Giá trị một chữ số 7 đoạn: A..G (DP nếu có). */
function segValues(c: WokwiCtx, ids: string[], com = 'COM'): number[] {
  return ids.map(id => (segLit(c, id, com) ? 1 : 0))
}
/** NeoPixel dev ws: number[] màu 0xRRGGBB → {r,g,b} 0..1 */
function wsRgb(v: number) {
  return { r: ((v >> 16) & 0xff) / 255, g: ((v >> 8) & 0xff) / 255, b: (v & 0xff) / 255 }
}
/** SSD1306 mono hex (page-major, bit0 = pixel trên cùng của page) → ImageData 128×64. */
export function ssdImageData(hex: string): ImageData | null {
  if (hex.length < 2048) return null
  const img = new ImageData(128, 64)
  for (let i = 0; i < 1024; i++) {
    const b = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
    if (!b) continue
    const col = i % 128, page = (i / 128) | 0
    for (let bit = 0; bit < 8; bit++) {
      if (!((b >> bit) & 1)) continue
      const o = ((page * 8 + bit) * 128 + col) * 4
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255
      img.data[o + 3] = 255
    }
  }
  return img
}
/** ILI9341 RGB565 hex → ImageData w×h. */
export function tftImageData(hex: string, w: number, h: number): ImageData | null {
  if (hex.length < w * h * 4) return null
  const img = new ImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    const v = parseInt(hex.slice(i * 4, i * 4 + 4), 16)
    const o = i * 4
    img.data[o] = ((v >> 11) & 0x1f) << 3
    img.data[o + 1] = ((v >> 5) & 0x3f) << 2
    img.data[o + 2] = (v & 0x1f) << 3
    img.data[o + 3] = 255
  }
  return img
}
/** LCD1602 dev {l0,l1} hex-strings → characters (32 mã HD44780). */
export function lcdChars(d: unknown): number[] | undefined {
  const t = d as { l0?: string; l1?: string } | undefined
  if (!t || (t.l0 == null && t.l1 == null)) return undefined
  const row = (h?: string) => {
    const a: number[] = []
    for (let i = 0; i < 16; i++) {
      const c = h && i * 2 + 1 < h.length ? parseInt(h.slice(i * 2, i * 2 + 2), 16) : 0x20
      a.push(c > 0 && c < 0x80 ? c : c >= 0x80 ? c : 0x20)
    }
    return a
  }
  return [...row(t.l0), ...row(t.l1)]
}

const MQ_PINS = { VCC: 'VCC', GND: 'GND', A0: 'AOUT', D0: 'DOUT' }
const GAS_ATTRS = (c: WokwiCtx) => ({ ledPower: on(c, 'VCC'), ledD0: on(c, 'D0') })
const SENSOR_ATTRS = (c: WokwiCtx) => ({ ledPower: on(c, 'VCC'), ledSignal: on(c, 'D0') })

export const WOKWI_MAP: Record<string, WokwiDef> = {
  // ---------- Board ----------
  'esp32-devkit': {
    el: 'esp32-devkit-v1', w: 106.58, h: 204.28,
    pins: {
      EN: 'EN', VP: 'VP', VN: 'VN', GPIO34: 'D34', GPIO35: 'D35', GPIO32: 'D32', GPIO33: 'D33',
      GPIO25: 'D25', GPIO26: 'D26', GPIO27: 'D27', GPIO14: 'D14', GPIO12: 'D12', GPIO13: 'D13',
      GND2: 'GND.2', VIN: 'VIN', GPIO23: 'D23', GPIO22: 'D22', TX0: 'TX0', RX0: 'RX0',
      GPIO21: 'D21', GPIO19: 'D19', GPIO18: 'D18', GPIO5: 'D5', GPIO17: 'TX2', GPIO16: 'RX2',
      GPIO4: 'D4', GPIO2: 'D2', GPIO15: 'D15', GND3: 'GND.1', '3V3': '3V3',
    },
    // led1 = LED xanh GPIO2 onboard của ESP32 DevKit V1
    attrs: c => ({ ledPower: c.running, led1: c.pinState(2) === 1 }),
  },
  'arduino-uno': {
    el: 'arduino-uno', w: 274.31, h: 201.59,
    pins: {
      'A5·SCL': 'A5.2', 'A4·SDA': 'A4.2', AREF: 'AREF', GND: 'GND.2', '5V': '5V',
      D13: '13', D12: '12', 'D11~': '11', 'D10~': '10', 'D9~': '9', D8: '8', D7: '7',
      'D6~': '6', 'D5~': '5', D4: '4', 'D3~': '3', D2: '2', 'D1·TX': '1', 'D0·RX': '0',
      A0: 'A0', A1: 'A1', A2: 'A2', A3: 'A3',
    },
    attrs: c => ({
      ledPower: c.running, led13: c.pinState(13) === 1,
      ledTX: c.pinState(1) === 1, ledRX: c.pinState(0) === 1,
    }),
  },
  'arduino-nano': {
    el: 'arduino-nano', w: 169.69, h: 67.27,
    pins: {
      TX1: '1', RX0: '0', RST: 'RESET', GND: 'GND.1',
      D2: '2', D3: '3', D4: '4', D5: '5', D6: '6', D7: '7', D8: '8', D9: '9', D10: '10', D11: '11', D12: '12',
      D13: '13', '3V3': '3.3V', AREF: 'AREF', A0: 'A0', A1: 'A1', A2: 'A2', A3: 'A3', A4: 'A4', A5: 'A5',
      A6: 'A6', A7: 'A7', '5V': '5V', RST2: 'RESET.2', GND2: 'GND.2', VIN: 'VIN',
    },
    attrs: c => ({
      ledPower: c.running, led13: c.pinState(13) === 1,
      ledTX: c.pinState(1) === 1, ledRX: c.pinState(0) === 1,
    }),
  },
  // ---------- Quang ----------
  led: {
    el: 'led', w: 40, h: 50, pins: { A: 'A', K: 'C' },
    attrs: c => {
      const l = ledLit(c)
      const color = String(c.part.props.color ?? 'red')
      return {
        color: color === 'ir' ? 'white' : color,
        value: l.value, brightness: l.brightness,
        label: l.burn ? 'CHÁY' : '',
      }
    },
  },
  'rgb-led': {
    el: 'rgb-led', w: 42.13, h: 72.58, pins: { R: 'R', G: 'G', B: 'B', C: 'COM' },
    // catot chung: chân C phải được nối và không ở mức cao thì các kênh mới có dòng
    attrs: c => { const g = commonOk(c, 'C', false) ? 1 : 0; return { ledRed: pwmLvl(c, 'R') * g, ledGreen: pwmLvl(c, 'G') * g, ledBlue: pwmLvl(c, 'B') * g } },
  },
  seg7: {
    el: '7segment', w: 47.42, h: 83.14,
    pins: { F: 'F', G: 'G', A: 'A', B: 'B', E: 'E', D: 'D', COM: 'COM.1', C: 'C' },
    attrs: c => ({ digits: 1, values: segValues(c, ['A', 'B', 'C', 'D', 'E', 'F', 'G']) }),
  },
  'seg7-4': {
    el: '7segment', w: 189.72, h: 83.14,
    pins: { A: 'A', B: 'B', C: 'C', D: 'D', E: 'E', F: 'F', G: 'G', DP: 'DP', D1: 'DIG1', D2: 'DIG2', D3: 'DIG3', D4: 'DIG4' },
    attrs: c => {
      // multiplex: đoạn chỉ sáng trên chữ số đang được chọn — cathode chung chọn bằng mức THẤP, anode chung bằng mức CAO
      const segs = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP']
      const v: number[] = []
      for (let d = 0; d < 4; d++)
        for (const s of segs) v.push(segLit(c, s, `D${d + 1}`) ? 1 : 0)
      return { digits: 4, values: v }
    },
  },
  ws2812: {
    // Wokwi không có strip element — dùng neopixel-matrix 1×N (đúng cách wokwi.com dựng strip)
    el: 'neopixel-matrix', w: 197.58, h: 18.89,
    pins: { VCC: 'VCC', DIN: 'DIN', GND: 'GND', DOUT: 'DOUT' },
    attrs: c => ({ rows: 1, cols: Math.max(1, Math.min(64, Number(c.part.props.leds ?? 8))) }),
    apply: (el, c) => {
      const cols = (c.dev('ws') as number[] | undefined) ?? []
      const n = Math.max(1, Math.min(64, Number(c.part.props.leds ?? 8)))
      const e = el as unknown as { reset?: () => void; setPixel?: (r: number, col: number, rgb: { r: number; g: number; b: number }) => void }
      e.reset?.()
      for (let i = 0; i < n; i++) { const v = cols[i]; if (v) e.setPixel?.(0, i, wsRgb(v)) }
    },
  },
  'led-bar': {
    el: 'led-bar-graph', w: 38.17, h: 96.38,
    pins: Object.fromEntries([
      ...Array.from({ length: 10 }, (_, i) => [`A${i + 1}`, `A${i + 1}`] as const),
      ...Array.from({ length: 10 }, (_, i) => [`K${i + 1}`, `C${i + 1}`] as const),
    ]),
    // cần cả anode cao và catot thấp; có kết quả giải mạch thì dùng dòng thật (LED sáng khi có dòng)
    attrs: c => ({
      values: Array.from({ length: 10 }, (_, i) => {
        const st = c.elec?.ledState?.get(`${c.part.id}:${i + 1}`)
        if (st) return c.running && st !== 'off' ? Math.min(1, Math.max(0.15, (c.elec?.elemI?.get(`${c.part.id}:${i + 1}`) ?? 0) / 10)) : 0
        return on(c, `A${i + 1}`) && (!c.wired || c.wired(`K${i + 1}`)) && c.lvl(`K${i + 1}`) !== 1 ? 1 : 0
      }),
    }),
  },
  'led-ring': {
    el: 'led-ring', w: 141.59, h: 152.94,
    pins: { VCC: 'VCC', DIN: 'DIN', GND: 'GND', DOUT: 'DOUT' },
    attrs: () => ({ pixels: 12 }),
    apply: (el, c) => {
      const cols = (c.dev('ws') as number[] | undefined) ?? []
      const e = el as unknown as { reset?: () => void; setPixel?: (i: number, rgb: { r: number; g: number; b: number }) => void }
      e.reset?.()
      for (let i = 0; i < 12; i++) { const v = cols[i]; if (v) e.setPixel?.(i, wsRgb(v)) }
    },
  },
  'led-matrix-ws': {
    el: 'neopixel-matrix', w: 197.58, h: 177.63,
    pins: { VCC: 'VCC', DIN: 'DIN', GND: 'GND' },
    attrs: () => ({ rows: 8, cols: 8 }),
    apply: (el, c) => {
      const cols = (c.dev('ws') as number[] | undefined) ?? []
      const e = el as unknown as { reset?: () => void; setPixel?: (r: number, col: number, rgb: { r: number; g: number; b: number }) => void }
      e.reset?.()
      for (let i = 0; i < 64; i++) { const v = cols[i]; if (v) e.setPixel?.(i >> 3, i & 7, wsRgb(v)) }
    },
  },
  // ---------- Nhập liệu ----------
  button: {
    el: 'pushbutton', w: 67.28, h: 45.34, pins: { 1: '1.l', 2: '2.l' },
    attrs: c => ({ pressed: c.down(c.part.id), color: 'red', label: String(c.part.props.label ?? '') }),
  },
  'button-6': {
    el: 'pushbutton-6mm', w: 28.02, h: 22.67, pins: { 1: '1.l', 2: '2.l' },
    attrs: c => ({ pressed: c.down(c.part.id), color: String(c.part.props.color ?? 'red'), label: String(c.part.props.label ?? '') }),
  },
  'slide-switch': {
    el: 'slide-switch', w: 32.13, h: 34.88, pins: { L: '1', C: '2', R: '3' },
    attrs: c => ({ value: Number(c.part.props.pos ?? 0) }),
  },
  'slide-pot': {
    el: 'slide-potentiometer', w: 207.86, h: 109.59, pins: { 1: 'VCC', W: 'SIG', 3: 'GND' },
    attrs: c => ({ value: Number(c.part.props.value ?? 50), min: 0, max: 100 }),
  },
  pot: {
    el: 'potentiometer', w: 75.58, h: 75.58, pins: { 1: 'GND', W: 'SIG', 3: 'VCC' },
    attrs: c => ({ value: Number(c.part.props.value ?? 50), min: 0, max: 100 }),
  },
  resistor: {
    el: 'resistor', w: 59.13, h: 11.33, pins: { 1: '1', 2: '2' },
    attrs: c => ({ value: String(c.part.props.ohms ?? 330) }),
  },
  keypad: {
    el: 'membrane-keypad', w: 265.83, h: 287.23,
    pins: { R1: 'R1', R2: 'R2', R3: 'R3', R4: 'R4', C1: 'C1', C2: 'C2', C3: 'C3', C4: 'C4' },
    attrs: () => ({ columns: '4' }),
  },
  'keypad-3x4': {
    el: 'membrane-keypad', w: 209.14, h: 287.23,
    pins: { R1: 'R1', R2: 'R2', R3: 'R3', R4: 'R4', C1: 'C1', C2: 'C2', C3: 'C3' },
    attrs: () => ({ columns: '3' }),
  },
  joystick: {
    el: 'analog-joystick', w: 102.8, h: 120.19,
    pins: { GND: 'GND', VCC: 'VCC', VRX: 'HORZ', VRY: 'VERT', SW: 'SEL' },
    attrs: c => ({
      xValue: (Number(c.part.props.x ?? 50) / 100) * 2 - 1,
      yValue: (Number(c.part.props.y ?? 50) / 100) * 2 - 1,
      pressed: c.down(`sw:${c.part.id}`),
    }),
  },
  rotary: {
    el: 'ky-040', w: 116.45, h: 70.41, pins: { GND: 'GND', A: 'CLK', B: 'DT', SW: 'SW' },
    attrs: c => ({ angle: Number(c.part.props.rot ?? 0) * 15 }),
  },
  dip8: {
    el: 'dip-switch-8', w: 82.86, h: 55.34,
    pins: Object.fromEntries([
      ...Array.from({ length: 8 }, (_, i) => [`${i + 1}A`, `${i + 1}a`] as const),
      ...Array.from({ length: 8 }, (_, i) => [`${i + 1}B`, `${i + 1}b`] as const),
    ]),
    attrs: c => {
      const sw = Number(c.part.props.sw ?? 0)
      return { values: Array.from({ length: 8 }, (_, i) => (sw >> i) & 1) }
    },
  },
  'ir-remote': { el: 'ir-remote', w: 151.17, h: 316.16, pins: {} },
  // ---------- Cảm biến ----------
  ultrasonic: {
    el: 'hc-sr04', w: 170.08, h: 94.48,
    pins: { VCC: 'VCC', TRIG: 'TRIG', ECHO: 'ECHO', GND: 'GND' },
  },
  pir: {
    el: 'pir-motion-sensor', w: 90.7, h: 92.39,
    pins: { VCC: 'VCC', OUT: 'OUT', GND: 'GND' },
  },
  tilt: {
    el: 'tilt-switch', w: 88.44, h: 55.55, pins: { VCC: 'VCC', DO: 'OUT', GND: 'GND' },
  },
  dht22: {
    el: 'dht22', w: 57.06, h: 116.72, pins: { VCC: 'VCC', DAT: 'SDA', GND: 'GND' },
  },
  mpu6050: {
    el: 'mpu6050', w: 81.63, h: 61.22,
    pins: { VCC: 'VCC', GND: 'GND', SCL: 'SCL', SDA: 'SDA', AD0: 'AD0', INT: 'INT' },
    attrs: c => ({ led1: on(c, 'VCC') }),
  },
  flame: { el: 'flame-sensor', w: 199.94, h: 61.47, pins: MQ_PINS, attrs: SENSOR_ATTRS },
  mq2: { el: 'gas-sensor', w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq3: { el: 'gas-sensor', w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq5: { el: 'gas-sensor', w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq7: { el: 'gas-sensor', w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq9: { el: 'gas-sensor', w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  mq135: { el: 'gas-sensor', w: 136.94, h: 62.8, pins: MQ_PINS, attrs: GAS_ATTRS },
  sound: { el: 'small-sound-sensor', w: 133.08, h: 50.44, pins: MQ_PINS, attrs: SENSOR_ATTRS },
  mic: { el: 'big-sound-sensor', w: 140.05, h: 50.44, pins: MQ_PINS, attrs: SENSOR_ATTRS },
  mic4466: { el: 'big-sound-sensor', w: 140.05, h: 50.44, pins: MQ_PINS, attrs: SENSOR_ATTRS },
  pulse: {
    el: 'heart-beat-sensor', w: 88.44, h: 79.14, pins: { VCC: 'VCC', SIG: 'OUT', GND: 'GND' },
  },
  'ir-receiver': {
    el: 'ir-receiver', w: 61.14, h: 88.75, pins: { VCC: 'VCC', OUT: 'DAT', GND: 'GND' },
  },
  'ir-rx38': {
    el: 'ir-receiver', w: 61.14, h: 88.75, pins: { VCC: 'VCC', OUT: 'DAT', GND: 'GND' },
  },
  // ---------- Hiển thị / lưu trữ / driver ----------
  ssd1306: {
    el: 'ssd1306', w: 150, h: 116,
    pins: { GND: 'GND', VCC: 'VIN', SCL: 'CLK', SDA: 'DATA' },
    apply: (el, c) => {
      const hex = c.dev('disp')
      const img = typeof hex === 'string' ? ssdImageData(hex) : null
      const e = el as unknown as { imageData?: ImageData; redraw?: () => void }
      if (img) { e.imageData = img; e.redraw?.() }
    },
  },
  lcd1602: {
    el: 'lcd1602', w: 302.36, h: 136.06,
    pins: { GND: [4, 32], VCC: [4, 41.5], SDA: [4, 51], SCL: [4, 60.5] },
    attrs: c => ({ pins: 'i2c', backlight: c.running, characters: lcdChars(c.dev('lcd')) }),
  },
  ili9341: {
    el: 'ili9341', w: 175.73, h: 293.28,
    pins: { CS: 'CS', DC: 'D/C', RES: 'RST', MOSI: 'MOSI', SCK: 'SCK', VCC: 'VCC', LED: 'LED', MISO: 'MISO', GND: 'GND' },
    apply: (el, c) => {
      const hex = c.dev('tft')
      const cv = (el as unknown as { canvas?: HTMLCanvasElement | null }).canvas
      if (typeof hex !== 'string' || !cv) return
      const ctx = cv.getContext('2d')
      const img = tftImageData(hex, 240, 320)
      if (ctx && img) ctx.putImageData(img, 0, 0)
    },
  },
  microsd: {
    el: 'microsd-card', w: 81.63, h: 77.09,
    pins: { CS: 'CS', MOSI: 'DI', MISO: 'DO', SCK: 'SCK', VCC: 'VCC', GND: 'GND' },
  },
  rtc: {
    el: 'ds1307', w: 97.5, h: 83.94, pins: { VCC: '5V', GND: 'GND', SCL: 'SCL', SDA: 'SDA' },
  },
  hx711: {
    el: 'hx711', w: 219.2, h: 162.52,
    pins: { VCC: 'VCC', DT: 'DT', SCK: 'SCK', GND: 'GND' },
  },
  // ---------- Cơ điện ----------
  buzzer: {
    el: 'buzzer', w: 64.3, h: 75.6, pins: { '+': '1', '−': '2' },
    attrs: c => ({ hasSignal: on(c, '+') }),
  },
  servo: {
    el: 'servo', w: 170.08, h: 119.53, pins: { GND: 'GND', VCC: 'V+', SIG: 'PWM' },
    attrs: c => {
      const pw = c.pwm('SIG')
      let angle = on(c, 'SIG') ? 40 : c.lvl('SIG') === 0 ? -40 : 0
      if (pw && pw.freq >= 40 && pw.freq <= 400) {
        const us = pw.duty * (1_000_000 / pw.freq)
        angle = Math.max(-90, Math.min(90, ((us - 544) / 1856) * 180 - 90))
      }
      return { angle }
    },
  },
  'servo-mg996': {
    el: 'servo', w: 170.08, h: 119.53, pins: { GND: 'GND', VCC: 'V+', SIG: 'PWM' },
    attrs: c => {
      const pw = c.pwm('SIG')
      let angle = on(c, 'SIG') ? 40 : c.lvl('SIG') === 0 ? -40 : 0
      if (pw && pw.freq >= 40 && pw.freq <= 400) {
        const us = pw.duty * (1_000_000 / pw.freq)
        angle = Math.max(-90, Math.min(90, ((us - 544) / 1856) * 180 - 90))
      }
      return { angle, horn: 'double' }
    },
  },
  nema17: {
    el: 'stepper-motor', w: 220.34, h: 235.45,
    pins: { AP: 'A+', AM: 'A-', BP: 'B+', BM: 'B-' },
    attrs: () => ({ size: 17, units: '°', value: '' }),
  },
}

/**
 * Merge toạ độ/kích thước wokwi vào PartDef gốc — giữ nguyên id/label/gpio/role/side của chân
 * (sim/net code dùng chúng), chỉ đổi dx/dy theo pinInfo + w/h theo kích thước element.
 * Chân nào wokwi không có (vd hx711 EP/EM/AM/AP) được scale theo tỉ lệ khung mới.
 */
export function applyWokwiDef(def: {
  type: string; w: number; h: number; s?: number; hdr?: boolean
  pins: { id: string; dx: number; dy: number }[]
}) {
  const wd = WOKWI_MAP[def.type]
  if (!wd) return
  const sx = wd.w / def.w, sy = wd.h / def.h
  let maxY = wd.h, maxX = wd.w
  for (const p of def.pins) {
    const m = wd.pins[p.id]
    const xy = m == null ? undefined : Array.isArray(m) ? m : wokwiPin(wd.el, m)
    if (xy) { p.dx = Math.round(xy[0] * 10) / 10; p.dy = Math.round(xy[1] * 10) / 10 }
    else { p.dx = Math.round(p.dx * sx * 10) / 10; p.dy = Math.round(p.dy * sy * 10) / 10 }
    if (p.dy > maxY) maxY = p.dy
    if (p.dx > maxX) maxX = p.dx
  }
  def.w = Math.ceil(Math.max(wd.w, maxX) + 2)
  def.h = Math.ceil(Math.max(wd.h, maxY) + 6)
  def.s = undefined
  def.hdr = undefined
}
