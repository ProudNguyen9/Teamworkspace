// Đọc trạng thái & đẩy giá trị linh kiện — một nguồn sự thật cho cả sơ đồ 2D và mô hình 3D.
import {
  adcChannelOf, boardGpioFor, netOf, ANALOG_FEEDS, I2C_FEEDS, I2C_SENSOR_ADDR,
  type CircuitDoc, type CircuitPart, type CircuitPin, type Net,
} from './iotModel'
import type { ElecResult } from './circuitSim'

export type PwmMap = Record<number, { freq: number; duty: number }>
export interface PartEnv {
  nets: Map<string, Net>
  pinStates: Record<number, number>
  pwm?: PwmMap
  elec?: ElecResult | null
  running: boolean
  /** linh kiện trong mạch — để lần theo chân GPIO qua điện trở hạn dòng */
  parts?: CircuitPart[]
}

/** GPIO điều khiển một chân, kể cả khi đi qua điện trở. */
function gpioVia(env: PartEnv, ref: CircuitPin): number | null {
  const g = boardGpioFor(env.nets, ref)
  if (g != null) return g
  for (const q of netOf(env.nets, ref)?.pins ?? []) {
    if (env.parts?.find(p => p.id === q.part)?.type !== 'resistor') continue
    const far = boardGpioFor(env.nets, { part: q.part, pin: q.pin === '1' ? '2' : '1' })
    if (far != null) return far
  }
  return null
}

/** Mức logic của net: GND/GPIO/nguồn, rồi tới áp giải được từ mô phỏng điện. */
export function netLevelOf(env: Omit<PartEnv, 'running'>, ref: CircuitPin): 0 | 1 | null {
  const net = netOf(env.nets, ref)
  if (!net) return null
  if (net.gnd) return 0
  if (net.gpios.length) return env.pinStates[net.gpios[0]] === 1 ? 1 : 0
  if (net.vcc) return 1
  const v = env.elec?.netV.get(net.key)
  if (v != null) return v >= 1.8 ? 1 : v <= 0.5 ? 0 : null
  return null
}

/** Công suất cấp cho tải 2 chân (quạt, bơm, loa…): 0 = không có điện, 0..1 = độ rộng xung.
 *  Dựa vào áp thật giữa hai đầu — chân '+' tự nó không phải là nguồn. */
export function loadPower(env: PartEnv, partId: string): number {
  if (!env.running) return 0
  const plus = netOf(env.nets, { part: partId, pin: '+' }), minus = netOf(env.nets, { part: partId, pin: '−' })
  if (!plus || !minus) return 0
  const pw = plus.gpios.length ? env.pwm?.[plus.gpios[0]] : undefined
  if (pw) return pw.duty > 0.02 ? pw.duty : 0
  const vp = env.elec?.netV.get(plus.key), vm = env.elec?.netV.get(minus.key) ?? 0
  return vp != null && vp - vm >= 1.8 ? 1 : 0
}

/** Góc servo 0..180° suy từ xung PWM; null khi chưa có xung điều khiển hợp lệ. */
export function servoAngle(pw?: { freq: number; duty: number }): number | null {
  if (!pw || pw.freq < 40 || pw.freq > 400 || pw.duty <= 0) return null
  const us = pw.duty * (1_000_000 / pw.freq)
  return Math.max(0, Math.min(180, ((us - 500) / 2000) * 180))
}

/** Kết quả đầu ra của một linh kiện chấp hành. */
export interface Act {
  /** 0..1 — mức hoạt động (sáng, đóng, quay…) */
  on: number
  /** góc servo (độ) hoặc góc trục stepper tích luỹ */
  angle?: number
  /** tốc độ có dấu -1..1 */
  speed?: number
  color?: string
}
export const LED_HEX: Record<string, string> = { red: '#ff3b4e', green: '#2ee56b', blue: '#4d8dff', yellow: '#ffb627', white: '#fff6e0' }
export const STEP_PHASES = [0b1000, 0b1100, 0b0100, 0b0110, 0b0010, 0b0011, 0b0001, 0b1001]

/** Trạng thái linh kiện chấp hành theo mạch đang chạy. `steps` = góc stepper đã tích luỹ (độ). */
export function actuatorOf(env: PartEnv, part: CircuitPart, steps?: number): Act | null {
  const id = part.id
  const lv = (pin: string) => netLevelOf(env, { part: id, pin })
  const pwmAt = (pin: string) => { const g = gpioVia(env, { part: id, pin }); return g != null ? env.pwm?.[g] : undefined }
  const off: Act = { on: 0 }
  switch (part.type) {
    case 'servo': case 'servo-mg996': {
      if (!env.running) return off
      const a = servoAngle(pwmAt('SIG'))
      return a == null ? off : { on: 1, angle: a }
    }
    case 'stepper': return { on: env.running ? 1 : 0, angle: steps ?? 0 }
    case 'nema17': return env.running && (lv('AP') === 1 || lv('BP') === 1) ? { on: 1, speed: 0.4 } : { on: 0, speed: 0 }
    case 'dc-motor': {
      if (!env.running) return { on: 0, speed: 0 }
      const a = lv('IN1') === 1, b = lv('IN2') === 1, pw = pwmAt('EN')
      const en = pw ? (pw.duty > 0.02 ? pw.duty : 0) : lv('EN') !== 0 ? 1 : 0
      const speed = a === b ? 0 : (a ? 1 : -1) * en
      return { on: Math.abs(speed), speed }
    }
    case 'fan': case 'pump': case 'vibro': case 'solenoid': case 'speaker': {
      const p = loadPower(env, id)
      return { on: p, speed: p }
    }
    case 'buzzer': {
      const pw = pwmAt('+')
      return { on: env.running && (pw ? pw.duty > 0.01 : lv('+') === 1) ? 1 : 0 }
    }
    case 'relay': { const on = env.running && lv('IN') === 1 ? 1 : 0; return { on, speed: on } }
    case 'relay-2': case 'relay-4': {
      const n = part.type === 'relay-2' ? 2 : 4
      const on = env.running && Array.from({ length: n }, (_, i) => lv(`IN${i + 1}`)).some(v => v === 1) ? 1 : 0
      return { on, speed: on }
    }
    case 'led': case 'ir-led': {
      if (!env.running) return off
      const st = env.elec?.ledState.get(part.type === 'led' ? `${id}:A` : id)
      const pw = pwmAt('A')
      const lit = st ? (st === 'off' ? 0 : st === 'dim' ? 0.35 : 1) : lv('A') === 1 && lv('K') === 0 ? 1 : 0
      return { on: pw && lit === 0 ? pw.duty : pw ? lit * pw.duty : lit, color: LED_HEX[String(part.props.color ?? 'red')] ?? LED_HEX.red }
    }
    case 'rgb-led': {
      if (!env.running) return off
      const ch = (pin: string) => pwmAt(pin)?.duty ?? (lv(pin) === 1 ? 1 : 0)
      const c = [ch('R'), ch('G'), ch('B')]
      return { on: Math.max(...c), color: '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('') }
    }
    default: return null
  }
}

/** Lệnh `adc` cho một mức áp tương tự trên chân `ref` (null nếu chân không vào ADC). */
export function analogCommand(doc: CircuitDoc, nets: Map<string, Net>, ref: CircuitPin, mv: number): string | null {
  const net = netOf(nets, ref), g = boardGpioFor(nets, ref)
  if (g == null) return null
  // Board AVR: A0-A5 = gpio 14-19 → kênh ADC 0-5 trực tiếp.
  const avr = net?.pins.some(q => {
    const t = doc.parts.find(p => p.id === q.part)?.type
    return t === 'arduino-uno' || t === 'arduino-nano'
  })
  if (avr && g >= 14 && g <= 19) return `adc 0 ${g - 14} ${Math.round(mv)}`
  const ch = adcChannelOf(g)
  return ch ? `adc ${ch.unit} ${ch.ch} ${Math.round(Math.max(0, Math.min(3300, mv)))}` : null
}

/** Các lệnh cần gửi vào mô phỏng sau khi giá trị cảm biến (props) đổi. */
export function sensorCommands(doc: CircuitDoc, nets: Map<string, Net>, part: CircuitPart): string[] {
  const out: string[] = [], pr = part.props
  const af = ANALOG_FEEDS[part.type]
  if (af) { const c = analogCommand(doc, nets, { part: part.id, pin: af.pin }, af.mv(pr)); if (c) out.push(c) }
  const addr = I2C_SENSOR_ADDR[part.type], feed = I2C_FEEDS[part.type]
  if (addr != null && feed) for (const [r, v] of feed(pr)) out.push(`i2cset ${addr.toString(16)} ${r.toString(16)} ${(v & 0xff).toString(16)}`)
  if (part.type === 'dht22') {
    const g = boardGpioFor(nets, { part: part.id, pin: 'DAT' })
    if (g != null) out.push(`dht ${g} ${Math.round(Number(pr.temp ?? 23.5) * 10)} ${Math.round(Number(pr.hum ?? 60) * 10)}`)
  } else if (part.type === 'ds18b20') {
    const g = boardGpioFor(nets, { part: part.id, pin: 'DAT' })
    if (g != null) out.push(`ds18 ${g} ${Math.round(Number(pr.temp ?? 25) * 1000)}`)
  }
  return out
}

/** Đo PWM từ cạnh chân (engine AVR không phát sự kiện PWM như QEMU). */
export class PwmMeter {
  private ch = new Map<number, { rise: number; fall: number; last: number; freq: number; duty: number }>()
  private hz: number
  constructor(cyclesPerSecond: number) { this.hz = cyclesPerSecond }

  edge(gpio: number, level: number, cycles: number) {
    const c = this.ch.get(gpio) ?? { rise: -1, fall: -1, last: cycles, freq: 0, duty: 0 }
    if (level) {
      if (c.rise >= 0 && c.fall > c.rise) {
        const period = cycles - c.rise
        const freq = this.hz / period
        // chỉ nhận xung điều khiển (≥30Hz) — LED nhấp nháy bằng delay() không phải PWM
        if (freq >= 30) { c.freq = freq; c.duty = (c.fall - c.rise) / period } else { c.freq = 0; c.duty = 0 }
      }
      c.rise = cycles
    } else c.fall = cycles
    c.last = cycles
    this.ch.set(gpio, c)
  }

  /** Ảnh chụp hiện tại; kênh im lặng quá 100ms bị loại. */
  read(cycles: number): PwmMap {
    const out: PwmMap = {}
    for (const [g, c] of this.ch)
      if (c.freq > 0 && cycles - c.last < this.hz / 10) out[g] = { freq: c.freq, duty: c.duty }
    return out
  }
}
export function samePwm(a: PwmMap, b: PwmMap): boolean {
  const ka = Object.keys(a)
  return ka.length === Object.keys(b).length && ka.every(k => b[+k] && Math.abs(a[+k].duty - b[+k].duty) < 5e-4 && Math.abs(a[+k].freq - b[+k].freq) < 2)
}
