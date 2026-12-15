// Runner Arduino Uno (ATmega328P) trên avr8js — chạy firmware.hex ngay trong trình duyệt.
// Mapping chân: D0-D7 → PORTD bit0-7, D8-D13 → PORTB bit0-5, A0-A5 → PORTC bit0-5.
// "gpio" trong callback = số chân Arduino (0-13 digital, 14-19 = A0-A5).
import {
  AVRADC, AVRIOPort, AVRSPI, AVRTWI, AVRTimer, AVRUSART, CPU, PinState,
  adcConfig, avrInstruction, portBConfig, portCConfig, portDConfig,
  spiConfig, timer0Config, timer1Config, timer2Config, twiConfig, usart0Config,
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

  private cpu: CPU | null = null
  private usart: AVRUSART | null = null
  private adc: AVRADC | null = null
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
    for (const { port, base } of this.ports)
      port.addListener((v, ov) => {
        let diff = v ^ ov
        while (diff) {
          const b = diff & -diff
          const i = Math.log2(b) | 0
          this.onPin?.(base + i, (v & b) ? 1 : 0)
          diff &= ~b
        }
      })

    const usart = new AVRUSART(cpu, usart0Config, FREQ)
    usart.onByteTransmit = v => this.onSerial?.(String.fromCharCode(v))
    this.usart = usart
    this.adc = new AVRADC(cpu, adcConfig)
    new AVRTimer(cpu, timer0Config)
    new AVRTimer(cpu, timer1Config)
    new AVRTimer(cpu, timer2Config)
    // SPI/TWI: gắn sẵn — ACK mọi byte (slave cụ thể sẽ mô phỏng sau nếu cần)
    const spi = new AVRSPI(cpu, spiConfig, FREQ)
    spi.onByte = () => spi.completeTransfer(0xff)
    new AVRTWI(cpu, twiConfig, FREQ)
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

  /** Inject mức chân từ UI (nút bấm, công tắc…). level=null → trả về trở kéo lên. */
  setPin(gpio: number, level: number | null) {
    if (level === null) delete this.injected[gpio]
    else this.injected[gpio] = level ? 1 : 0
    if (!this.cpu) return
    const ref = this.pinRef(gpio)
    if (!ref) return
    // Chỉ đè khi chân là INPUT — nếu firmware là OUTPUT thì CPU giữ giá trị.
    const st = ref.port.pinState(ref.bit)
    if (st === PinState.Input || st === PinState.InputPullUp || level === null)
      ref.port.setPin(ref.bit, level === null ? st === PinState.InputPullUp : level === 1)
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
