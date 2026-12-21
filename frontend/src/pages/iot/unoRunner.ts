// Runner Arduino Uno (ATmega328P) trên avr8js — chạy firmware.hex ngay trong trình duyệt.
// Mapping chân: D0-D7 → PORTD bit0-7, D8-D13 → PORTB bit0-5, A0-A5 → PORTC bit0-5.
// "gpio" trong callback = số chân Arduino (0-13 digital, 14-19 = A0-A5).
import {
  AVRADC, AVRIOPort, AVRSPI, AVRTWI, AVRTimer, AVRUSART, CPU,
  adcConfig, avrInstruction, portBConfig, portCConfig, portDConfig,
  spiConfig, timer0Config, timer1Config, timer2Config, twiConfig, usart0Config,
  type TWIEventHandler,
} from 'avr8js'

const FREQ = 16_000_000      // Uno 16MHz
const CYCLES_PER_FRAME = FREQ / 60

/** Parse Intel HEX (arduino-cli .hex output) → mảng word 16-bit cho CPU(progMem). */
function parseIntelHex(text: string): Uint16Array {
  let base = 0
  const bytes = new Uint8Array(0x8000) // 32KB flash ATmega328P
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith(':')) continue
    const len = parseInt(line.slice(1, 3), 16)
    const addr = parseInt(line.slice(3, 7), 16) + base
    const type = parseInt(line.slice(7, 9), 16)
    if (type === 0x00) {
      for (let i = 0; i < len; i++) bytes[addr + i] = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16)
    } else if (type === 0x04) {
      base = parseInt(line.slice(9, 13), 16) << 16
    } else if (type === 0x01) break
  }
  const words = new Uint16Array(bytes.length / 2)
  for (let i = 0; i < words.length; i++) words[i] = bytes[i * 2] | (bytes[i * 2 + 1] << 8)
  return words
}

export class UnoRunner {
  /** pin (arduino numbering) → 0|1, chỉ chân OUTPUT của firmware đẩy ra. */
  onPin: ((gpio: number, v: number) => void) | null = null
  onSerial: ((data: string) => void) | null = null
  /** Watcher sự kiện cạnh chân (protocol decode): nhận (gpio, level, cycle). */
  onEdge: ((gpio: number, v: number, cycles: number) => void) | null = null
  /** Gắn handler SPI (AVR master) — nhận từng byte MOSI, trả MISO. */
  spiByte: ((value: number) => number) | null = null
  /** Gắn handler TWI (I2C master) — implement TWIEventHandler. */
  twiHandler: TWIEventHandler | null = null

  private cpu: CPU | null = null
  private usart: AVRUSART | null = null
  private adc: AVRADC | null = null
  private twi: AVRTWI | null = null
  private ports: { port: AVRIOPort; base: number; bits: number }[] = []
  private raf = 0
  private running = false
  private injected: Record<number, number> = {}  // gpio → 0|1 (input từ UI)

  async start(hexText: string) {
    this.dispose()
    const cpu = new CPU(parseIntelHex(hexText), 2048 /* SRAM */)
    this.cpu = cpu

    const portB = new AVRIOPort(cpu, portBConfig) // D8-D13 → bit 0..5
    const portC = new AVRIOPort(cpu, portCConfig) // A0-A5 → bit 0..5 (gpio 14..19)
    const portD = new AVRIOPort(cpu, portDConfig) // D0-D7 → bit 0..7
    this.ports = [
      { port: portD, base: 0, bits: 8 },
      { port: portB, base: 8, bits: 6 },
      { port: portC, base: 14, bits: 6 },
    ]
    for (const { port, base } of this.ports) {
      port.addListener((v, ov) => {
        let diff = v ^ ov
        const cyc = cpu.cycles
        while (diff) {
          const b = diff & -diff
          const i = Math.log2(b) | 0
          const g = base + i, lvl = (v & b) ? 1 : 0
          this.onPin?.(g, lvl)
          this.onEdge?.(g, lvl, cyc)
          diff &= ~b
        }
      })
      // DDR transitions: port listener chỉ báo PORT-register — khi pin đổi hướng
      // input↔output mà PORT bit không đổi thì cạnh vật lý bị mất (vd. owLow() đầu
      // tiên của 1-wire). Wrap writeHooks để phát edge theo mức pin thật:
      // output→pin=PORT, input→pin=pinValue (drive ngoài/pull-up mô phỏng).
      const applyPullups = () => {
        // Chân INPUT không có drive ngoài đọc mức pull-up (PORT bit) — avr8js
        // mặc định pinValue=0 → pull-up pin đọc sai về 0 nếu không fix.
        const ddr = cpu.data[port.portConfig.DDR]
        const portv = cpu.data[port.portConfig.PORT]
        for (let bit = 0; bit < 8; bit++) {
          if (ddr & (1 << bit)) continue
          const g = base + bit
          const inj = this.injected[g]
          const want = inj != null ? inj === 1 : ((portv >> bit) & 1) === 1
          port.setPin(bit, want)
        }
      }
      const origPort = cpu.writeHooks[port.portConfig.PORT]
      cpu.writeHooks[port.portConfig.PORT] = (value, oldValue, addr, mask) => {
        const r = origPort(value, oldValue, addr, mask)
        applyPullups()
        return r
      }
      const origDdr = cpu.writeHooks[port.portConfig.DDR]
      cpu.writeHooks[port.portConfig.DDR] = (value, oldValue, addr, mask) => {
        const oldDdr = cpu.data[port.portConfig.DDR]
        const r = origDdr(value, oldValue, addr, mask)
        applyPullups()
        let changed = (value ^ oldDdr) & 0xff
        const portVal = cpu.data[port.portConfig.PORT]
        const cyc = cpu.cycles
        while (changed) {
          const b = changed & -changed
          const i = Math.log2(b) | 0
          // mức vật lý trước/sau đổi hướng
          const pinVal = (port as unknown as { pinValue: number }).pinValue
          const before = (oldDdr & b) ? (portVal & b) !== 0 : (pinVal & b) !== 0
          const after = (value & b) ? (portVal & b) !== 0 : (pinVal & b) !== 0
          if (before !== after) {
            const g = base + i, lvl = after ? 1 : 0
            this.onPin?.(g, lvl)
            this.onEdge?.(g, lvl, cyc)
          }
          changed &= ~b
        }
        return r
      }
    }

    const usart = new AVRUSART(cpu, usart0Config, FREQ)
    usart.onByteTransmit = v => this.onSerial?.(String.fromCharCode(v))
    this.usart = usart
    this.adc = new AVRADC(cpu, adcConfig)
    new AVRTimer(cpu, timer0Config)
    new AVRTimer(cpu, timer1Config)
    new AVRTimer(cpu, timer2Config)
    const spi = new AVRSPI(cpu, spiConfig, FREQ)
    spi.onByte = v => spi.completeTransfer(this.spiByte?.(v) ?? 0xff)
    const twi = new AVRTWI(cpu, twiConfig, FREQ)
    if (this.twiHandler) twi.eventHandler = this.twiHandler
    this.twi = twi
    this.reapplyInputs()
    this.running = true
    const loop = () => {
      if (!this.running || !this.cpu) return
      // Tab ẩn: rAF bị suspend → dùng setTimeout (bị clamp ~1s) và chạy một
      // burst ~1s MCU-time mỗi nhịp để millis()/delay() vẫn bám wall-clock.
      const hidden = document.visibilityState === 'hidden'
      const frames = hidden ? 60 : 1
      const target = this.cpu.cycles + CYCLES_PER_FRAME * frames
      try {
        // tick() sau MỖI instruction — timer/USART clock events fire đúng nhịp
        while (this.cpu.cycles < target) { avrInstruction(this.cpu); this.cpu.tick() }
      } catch (e) {
        console.error('[avr8js] cpu fault:', e)
      }
      this.raf = hidden
        ? (setTimeout(loop, 250) as unknown as number)
        : requestAnimationFrame(loop)
    }
    this.raf = document.visibilityState === 'hidden'
      ? (setTimeout(loop, 250) as unknown as number)
      : requestAnimationFrame(loop)
  }

  /** Inject mức chân từ UI (nút bấm, công tắc…) hoặc slave mô phỏng. level=null → thả. */
  setPin(gpio: number, level: number | null) {
    if (level === null) delete this.injected[gpio]
    else this.injected[gpio] = level ? 1 : 0
    if (!this.cpu) return
    const ref = this.pinRef(gpio)
    if (!ref) return
    // Luôn cập nhật pinValue (external drive): khi chân là OUTPUT avr8js vẫn lấy
    // lastValue cho PIN nên drive ngoài bị che — nhưng nó phải được ghi sẵn để
    // lần chuyển OUTPUT→INPUT kế tiếp đọc đúng mức slave đang trình (vd bit0 của
    // DS1302 đọc ngay sau khi master pinMode(INPUT)). Khi thả (null) mức dư =
    // pull-up nội = bit PORT tương ứng.
    const pullup = level === null ? ((this.cpu.data[ref.port.portConfig.PORT] >> ref.bit) & 1) === 1 : level === 1
    ref.port.setPin(ref.bit, pullup)
  }

  /** Ghi bytes vào UART RX của firmware. */
  writeSerial(data: string) {
    if (!this.usart) return
    for (let i = 0; i < data.length; i++) this.usart.writeByte(data.charCodeAt(i))
  }

  /** Áp (volt 0-5) cho kênh ADC — analogRead của A0-A5. */
  setAdcVolts(channel: number, volts: number) {
    if (this.adc && channel >= 0 && channel < this.adc.channelValues.length)
      this.adc.channelValues[channel] = Math.max(0, Math.min(5, volts))
  }

  /** Gắn/gỡ thiết bị ngoại vi JS (gọi trước hoặc sau start đều được). */
  attachDevs(d: { onEdge?: UnoRunner['onEdge']; spiByte?: UnoRunner['spiByte']; twiHandler?: TWIEventHandler | null }) {
    if ('onEdge' in d) this.onEdge = d.onEdge ?? null
    if ('spiByte' in d) this.spiByte = d.spiByte ?? null
    if ('twiHandler' in d) {
      this.twiHandler = d.twiHandler ?? null
      if (this.twi && this.twiHandler) this.twi.eventHandler = this.twiHandler
    }
  }

  /** Cycle hiện tại của CPU (16MHz → 62.5ns/cycle) — để decoder đo timing. */
  get cycles(): number { return this.cpu?.cycles ?? 0 }

  /** Lập lịch callback sau `cycles` chu kỳ CPU (responder cần drive pin đúng nhịp). */
  clockEvent(cb: () => void, cycles: number) {
    this.cpu?.addClockEvent(cb, cycles)
  }

  /** Bus TWI (I2C) — để gắn mux slave bên ngoài. */
  get twiBus(): AVRTWI | null { return this.twi }

  /** Mức line hiện tại = đọc thẳng thanh ghi PIN (firmware digitalRead cũng thấy giá trị này). */
  pinLevel(gpio: number): number {
    const ref = this.pinRef(gpio)
    if (!ref || !this.cpu) return 0
    return (this.cpu.data[ref.port.portConfig.PIN] >> ref.bit) & 1
  }

  private pinRef(gpio: number) {
    for (const { port, base, bits } of this.ports) {
      const bit = gpio - base
      if (bit >= 0 && bit < bits) return { port, bit }
    }
    return null
  }

  private reapplyInputs() {
    for (const [g, v] of Object.entries(this.injected)) {
      const ref = this.pinRef(+g)
      if (ref) ref.port.setPin(ref.bit, v === 1)
    }
  }

  dispose() {
    this.running = false
    cancelAnimationFrame(this.raf)
    clearTimeout(this.raf)
    this.cpu = null
    this.usart = null
    this.adc = null
    this.ports = []
  }
}
