// Ngoại vi JS cho engine AVR (avr8js): decode giao thức thật trong trình duyệt.
// - TWI (A4/A5): mux theo địa chỉ → slave regfile/ssd1306/pcflcd/ds1307
// - SPI (D11 MOSI/D13 SCK): mux theo CS → st7735/pcd8544/max7219
// - GPIO timing: WS2812, DS18B20 (1-wire), TM1637, HX711
// Emit qua onDev(key, value) — cùng format `dev` của QEMU (disp/lcd/mtx) +
// kind mới: tft/pcd/tm/ws/hx/ds18.
import type { AVRTWI, TWIEventHandler } from 'avr8js'
import { boardGpioFor, I2C_SENSOR_ADDR, partDef, type CircuitDoc, type Net } from './iotModel'
import type { DevTarget } from './simSpec'
import type { UnoRunner } from './unoRunner'

export type AvrDevTarget = DevTarget
export type DevEmit = (key: string, value: unknown) => void

const hex = (b: number) => b.toString(16).padStart(2, '0')
const toHex = (buf: ArrayLike<number>) => Array.from(buf as number[]).map(hex).join('')

// ============================== I2C (TWI) ==============================
interface TwiSlave { write(v: number): boolean; read(): number; onStop?(): void }

/** Slave thanh ghi generic: byte đầu = reg ptr, ghi sau nạp regs[ptr++], đọc regs[ptr++]. */
class RegFile implements TwiSlave {
  regs = new Uint8Array(256)
  ptr = 0
  private first = true
  write(v: number) { if (this.first) { this.ptr = v; this.first = false } else this.regs[this.ptr++ & 0xff] = v; return true }
  read() { return this.regs[this.ptr++ & 0xff] }
  onStop() { this.first = true }
  set(reg: number, val: number) { this.regs[reg & 0xff] = val & 0xff }
}

/** SSD1306 128x64: control byte (0x00=cmd, 0x40=data) → framebuffer page-major. */
class Ssd1306 implements TwiSlave {
  fb = new Uint8Array(1024)
  private col = 0
  private page = 0
  private lower = 0   // col start
  private upper = 127 // col end
  private argN = 0
  private args: number[] = []
  private argKind = 0
  private ctrl = 0x40
  private firstCtrl = true
  private dirty = false
    private idx: number
  private emit: DevEmit
  constructor(idx: number, emit: DevEmit) {
    this.idx = idx
    this.emit = emit
  }
  private cmd(c: number) {
    if (this.argN > 0) {
      this.args.push(c)
      if (--this.argN === 0) {
        if (this.argKind === 0x21) { this.lower = this.args[0] & 0x7f; this.upper = this.args[1] & 0x7f; this.col = this.lower }
        if (this.argKind === 0x2b) this.page = this.args[0] & 7
      }
      return
    }
    if (c === 0x21) { this.argKind = 0x21; this.args = []; this.argN = 2; return }   // column range
    if (c === 0x22) { this.argKind = 0x2b; this.args = []; this.argN = 2; return }   // page range
    if ((c & 0xf8) === 0xb0) this.page = c & 7
    else if ((c & 0xf0) === 0x00) this.col = (this.col & 0xf0) | (c & 0x0f)
    else if ((c & 0xf0) === 0x10) this.col = ((c & 0x0f) << 4) | (this.col & 0x0f)
    else if (c === 0x20) { this.argKind = 0; this.args = []; this.argN = 1 }
  }
  write(v: number) {
    // Byte đầu sau địa chỉ = control: bit6=D/C (0=cmd, 1=data), bit7=Co
    if (this.firstCtrl) { this.ctrl = v; this.firstCtrl = false; return true }
    if ((this.ctrl & 0x40) === 0) { this.cmd(v); return true }
    const i = (this.page & 7) * 128 + (this.col & 0x7f)
    this.fb[i] = v; this.dirty = true
    this.col = this.col >= this.upper ? this.lower : this.col + 1
    return true
  }
  read() { return 0xff }
  onStop() {
    this.firstCtrl = true
    if (this.dirty) { this.dirty = false; this.emit(`disp:${this.idx}`, toHex(this.fb)) }
  }
}

/** PCF8574 + HD44780 16x2: nibble cao trước, E strobe; P0=RS P2=E P3=backlight. */
class PcfLcd implements TwiSlave {
  private ddram = new Uint8Array(80).fill(0x20)
  private nibble = -1
  private rs = 0
  private addr = 0
  private shiftMode4 = false
  private readonly emit: DevEmit
  private readonly idx: number
  constructor(idx: number, emit: DevEmit) {
    this.idx = idx
    this.emit = emit
  }
  private exec(b: number, rs: number) {
    if (rs) {
      this.ddram[this.addr & 0x7f] = b
      this.addr = (this.addr + 1) & 0x7f
      return
    }
    if ((b & 0xf0) === 0x20) { this.shiftMode4 = (b & 4) === 0; return } // function set
    if ((b & 0x80) !== 0) { this.addr = b & 0x7f; return }              // set DDRAM addr
    if ((b & 0x7c) === 0x10) return                                     // cursor shift
    if ((b & 0x78) === 0x08) return                                     // display ctrl
    if ((b & 0x7e) === 0x04) { this.addr = (this.addr + 0) & 0x7f; return } // entry mode
    if (b === 0x01) { this.ddram.fill(0x20); this.addr = 0; return }     // clear
    if (b === 0x02) { this.addr = 0; return }                           // home
    void this.shiftMode4
  }
  write(v: number) {
    this.rs = (v >> 0) & 1
    const en = (v >> 2) & 1
    const nib = (v >> 4) & 0xf
    if (en === 0 && this.nibble === -1) return true         // chờ E lên
    if (en === 1 && this.nibble === -1) { this.nibble = nib; return true }  // nibble cao
    if (en === 1) return true
    // E xuống: nibble thấp → ghép byte (4-bit mode)
    if (this.nibble >= 0) {
      const b = (this.nibble << 4) | nib
      this.nibble = -1
      this.exec(b, this.rs)
    }
    return true
  }
  read() { return 0xff }
  onStop() {
    const l0 = toHex(this.ddram.slice(0, 16))
    const l1 = toHex(this.ddram.slice(0x40, 0x40 + 16))
    this.emit(`lcd:${this.idx}`, { l0, l1 })
  }
}

/** MUX TWI: route theo địa chỉ 7-bit tới slave đã đăng ký. */
class TwiMux implements TWIEventHandler {
  private slaves = new Map<number, TwiSlave>()
  private cur: TwiSlave | null = null
    private twi: AVRTWI
  constructor(twi: AVRTWI) {
    this.twi = twi
  }
  add(addr: number, s: TwiSlave) { this.slaves.set(addr & 0x7f, s) }
  start() { this.twi.completeStart() }
  stop() { this.cur?.onStop?.(); this.cur = null; this.twi.completeStop() }
  connectToSlave(addr: number) {
    this.cur = this.slaves.get(addr & 0x7f) ?? null
    this.twi.completeConnect(!!this.cur)
  }
  writeByte(v: number) { this.twi.completeWrite(this.cur ? this.cur.write(v) : false) }
  readByte() { this.twi.completeRead(this.cur ? this.cur.read() : 0xff) }
}

// ============================== SPI ==============================
interface SpiSlave {
  cs: number          // gpio chân CS (active low)
  dc?: number         // gpio D/C (nếu có)
  onByte(v: number, dc: number): number
  onCs?(level: number): void
}

/** TFT RGB565 (ST7735 128×160 / ILI9341 240×320): byte cmd khi DC=0, data khi DC=1. */
class St7735 implements SpiSlave {
  fb: Uint16Array
  private cmdState = 0
  private argN = 0
  private x0 = 0; private y0 = 0; private x1: number; private y1: number
  private px = 0; private py = 0
  private hi = -1
  private dirty = false
    private idx: number
  private emit: DevEmit
  public cs: number
  public dc: number
  private w: number; private h: number
  constructor(idx: number, emit: DevEmit, cs: number, dc: number, w = 128, h = 160) {
    this.idx = idx
    this.emit = emit
    this.cs = cs
    this.dc = dc
    this.w = w
    this.h = h
    this.x1 = w - 1
    this.y1 = h - 1
    this.fb = new Uint16Array(w * h)
  }
  private cmd(c: number) {
    switch (c) {
      case 0x2a: this.argN = 4; this.cmdState = 0x2a; break // CASET
      case 0x2b: this.argN = 4; this.cmdState = 0x2b; break // RASET
      case 0x2c: this.cmdState = 0x2c; this.px = this.x0; this.py = this.y0; break // RAMWR
      default: this.cmdState = 0; this.argN = c === 0x01 || c === 0x28 || c === 0x29 || c === 0x11 ? 0 : 1
    }
  }
  private args: number[] = []
  onByte(v: number, dc: number) {
    if (dc === 0) { this.cmd(v); this.args = []; return 0xff }
    if (this.argN > 0) {
      this.args.push(v); this.argN--
      if (this.argN === 0) {
        const a = this.args
        if (this.cmdState === 0x2a) { this.x0 = ((a[0] << 8) | a[1]) % this.w; this.x1 = ((a[2] << 8) | a[3]) % this.w }
        if (this.cmdState === 0x2b) { this.y0 = ((a[0] << 8) | a[1]) % this.h; this.y1 = ((a[2] << 8) | a[3]) % this.h }
      }
      return 0xff
    }
    if (this.cmdState === 0x2c) {
      if (this.hi < 0) { this.hi = v; return 0xff }
      const col = (this.hi << 8) | v; this.hi = -1
      if (this.px <= this.x1 && this.py <= this.y1 && this.px < this.w && this.py < this.h) {
        this.fb[this.py * this.w + this.px] = col; this.dirty = true
      }
      this.px++
      if (this.px > this.x1) { this.px = this.x0; this.py++ }
    }
    return 0xff
  }
  flush() {
    if (!this.dirty) return
    this.dirty = false
    // nén: hex RGB565 toàn khung (128*160*2 byte = 40960 hex chars)
    this.emit(`tft:${this.idx}`, toHex(this.fb))
  }
}

/** PCD8544 Nokia 5110: 84x48 = 504 byte, 6 hàng dọc × 84 cột. */
class Pcd8544 implements SpiSlave {
  fb = new Uint8Array(504)
  private addr = 0
  private dirty = false
    private idx: number
  private emit: DevEmit
  public cs: number
  public dc: number
  constructor(idx: number, emit: DevEmit, cs: number, dc: number) {
    this.idx = idx
    this.emit = emit
    this.cs = cs
    this.dc = dc
  }
  onByte(v: number, dc: number) {
    if (dc === 0) {
      if ((v & 0xe0) === 0x20) this.addr = (this.addr & ~0x1ff) | ((v & 0x40 ? (v & 7) << 7 : this.addr & 0x1ff)) // fn set
      else if ((v & 0xf8) === 0x80) this.addr = (this.addr & 0x1ff) | 0 // display ctrl
      else if ((v & 0x80) === 0) {
        if (v & 0x40) this.addr = (this.addr & 0x07f) | ((v & 7) << 7)  // set Y row
        else this.addr = (this.addr & 0x180) | (v & 0x7f)              // set X col
      }
      return 0xff
    }
    if (this.addr < 504) { this.fb[this.addr++] = v; this.dirty = true }
    return 0xff
  }
  flush() { if (this.dirty) { this.dirty = false; this.emit(`pcd:${this.idx}`, toHex(this.fb)) } }
}

/** MAX7219: 16-bit frame {reg,data}; reg 1-8 = digits → emit rows[8] (byte mỗi hàng). */
class Max7219 implements SpiSlave {
  digits = new Uint8Array(8)
  private hi = -1
    private idx: number
  private emit: DevEmit
  public cs: number
  constructor(idx: number, emit: DevEmit, cs: number) {
    this.idx = idx
    this.emit = emit
    this.cs = cs
  }
  onByte(v: number) {
    if (this.hi < 0) { this.hi = v; return 0xff }
    const reg = this.hi & 0x0f, val = v; this.hi = -1
    if (reg >= 1 && reg <= 8) { this.digits[reg - 1] = val; this.emit(`mtx-row:${this.idx}:${reg - 1}`, val) }
    return 0xff
  }
  onCs(level: number) {
    if (level === 1) this.emit(`mtx:${this.idx}`, Array.from(this.digits))
  }
}

// ============================== GPIO decoders ==============================
/** WS2812: ≥800cyc low = latch; GRB → RGB packed.
 *  Ngưỡng bit tự chuẩn theo frame: sketch dùng _delay_us có overhead vài cycle
 *  (đo thực tế ~11cyc cho bit-0, ~17 cho bit-1), thư viện chuẩn ra ~5 vs ~13 —
 *  nên tách theo cụm min/max thay vì ngưỡng cố định. */
class Ws2812 {
  private tRise = -1
  private tFall = -1
  private highs: number[] = []
    public gpio: number
  private n: number
  private idx: number
  private emit: DevEmit
  constructor(gpio: number, n: number, idx: number, emit: DevEmit) {
    this.gpio = gpio
    this.n = n
    this.idx = idx
    this.emit = emit
  }
  onEdge(v: number, cyc: number) {
    if (v === 1) {
      if (this.tFall >= 0 && cyc - this.tFall >= 800) this.highs = [] // latch → frame mới
      this.tRise = cyc
    } else {
      this.tFall = cyc
      if (this.tRise < 0) return
      this.highs.push(cyc - this.tRise)
      this.tRise = -1
      if (this.highs.length >= this.n * 24) this.finish()
    }
  }
  flush(cyc: number) {
    // latch không cần đủ nLED: emit phần đã nhận nếu ≥1 LED và pin thấp lâu (idle)
    if (this.highs.length >= 24 && this.tFall >= 0 && cyc - this.tFall >= 800) this.finish()
  }
  private finish() {
    const s = [...this.highs].sort((a, b) => a - b)
    // tách cụm tại khoảng trống lớn nhất; 1 cụm (gap < 30% max) thì dùng ngưỡng danh nghĩa ~13cyc
    let thr = 13, best = 0
    for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > best) { best = s[i] - s[i - 1]; thr = (s[i] + s[i - 1]) / 2 }
    if (best < Math.max(1.5, s[s.length - 1] * 0.3)) thr = 13
    const bits = this.highs.map(h => (h >= thr ? 1 : 0))
    this.emit(`ws:${this.idx}`, Ws2812.colors(bits))
    this.highs = []
  }
  static colors(bits: number[]): number[] {
    const out: number[] = []
    for (let i = 0; i + 23 < bits.length; i += 24) {
      let v = 0
      for (let b = 0; b < 24; b++) v = (v << 1) | bits[i + b]
      const g = (v >> 16) & 0xff, r = (v >> 8) & 0xff, bl = v & 0xff // GRB → RGB
      out.push((r << 16) | (g << 8) | bl)
    }
    return out
  }
}

/** DS18B20: reset ≥7680cyc → presence; đọc ROM(0xCC) + func(0x44/0xBE); trả scratchpad. */
class Ds18b20 {
  private state: 'idle' | 'rom' | 'func' | 'read' = 'idle'
  private tFall = -1
  private bitCnt = 0
  private byte = 0
  private padIdx = 0
  private pendingLow = false       // read slot bit-0 chờ master thả
  private driving = false          // đang tự kéo pin — bỏ qua edge do mình tạo
  private pad = new Uint8Array(9)
  public gpio: number
  private tempC: () => number
  private drv: (lvl: number | null) => void
  private clock: (cb: () => void, c: number) => void
  constructor(gpio: number, tempC: () => number, drv: (lvl: number | null) => void, clock: (cb: () => void, c: number) => void) {
    this.gpio = gpio
    this.tempC = tempC
    this.drv = drv
    this.clock = clock
    this.drv(1)   // bus 1-wire kéo lên khi rảnh — pinValue mặc định 0 trong avr8js
  }
  private setTemp(t: number) {
    const v = Math.round(t * 16) & 0xffff
    this.pad[0] = v & 0xff; this.pad[1] = (v >> 8) & 0xff
    this.pad[2] = 0x4b; this.pad[3] = 0x46; this.pad[4] = 0x7f
    this.pad[5] = 0xff; this.pad[6] = 0x00; this.pad[7] = 0x00
    this.pad[8] = crc8(this.pad.slice(0, 8))
  }
  update() { this.setTemp(this.tempC()) }
  private driveFor(lvl: number | null, holdCyc: number) {
    this.driving = true
    this.drv(lvl)
    if (holdCyc > 0) this.clock(() => { this.drv(null); this.driving = false }, holdCyc)
    else this.driving = false
  }
  onEdge(v: number, cyc: number) {
    if (this.driving) return
    if (v === 0) {
      // read slot trong trạng thái 'read': master kéo thấp ngắn → đánh dấu bit 0
      // rồi kéo thấp ngay khi master thả (cạnh lên = pin đã về INPUT_PULLUP).
      if (this.state === 'read' && this.padIdx <= 8) {
        this.pendingLow = ((this.pad[this.padIdx] >> this.bitCnt) & 1) === 0
        if (++this.bitCnt >= 8) { this.bitCnt = 0; this.padIdx++ }
      }
      this.tFall = cyc
      return
    }
    const low = this.tFall >= 0 ? cyc - this.tFall : 0
    this.tFall = -1
    // Reset pulse ≥ ~440µs — ưu tiên trước read-slot (DS18B20: low dài = reset mọi state).
    if (low >= 7000) {
      this.bitCnt = 0; this.byte = 0; this.padIdx = 0; this.pendingLow = false
      this.state = 'rom'
      this.clock(() => this.driveFor(0, 2400), 960)
      return
    }
    // Master vừa thả line trong read slot: bit 0 → slave giữ thấp ~22µs rồi thả
    // (master lấy mẫu ~10-15µs sau khi thả; slot kế cách ~60µs nên 22µs an toàn).
    if (this.state === 'read' && this.pendingLow) {
      this.pendingLow = false
      this.driveFor(0, 350)
      return
    }
    this.pendingLow = false
    if (this.state === 'idle' || this.state === 'read' || low <= 0) return
    const bit = low < 260 ? 1 : 0  // write-1 slot < ~16µs, write-0 ≥60µs
    this.byte |= bit << this.bitCnt
    if (++this.bitCnt < 8) return
    const b = this.byte; this.byte = 0; this.bitCnt = 0
    if (this.state === 'rom') {
      this.state = b === 0xcc ? 'func' : 'idle'   // chỉ hỗ trợ SKIP ROM
    } else if (this.state === 'func') {
      if (b === 0x44) { this.update(); this.state = 'idle' }
      else if (b === 0xbe) { this.state = 'read'; this.bitCnt = 0; this.byte = 0; this.padIdx = 0 }
      else this.state = 'idle'
    }
  }
}

/** TM1637: CLK/DIO; start=DIO↓ khi CLK=1, bit lấy mẫu cạnh CLK↑, stop=DIO↑ khi CLK=1. */
class Tm1637 {
  private inByte = false
  private bitCnt = 0
  private byte = 0
  private mode: 'cmd' | 'data' = 'cmd'
  private addr = 0
  private ackPhase = false
  private clkLvl = 1
  private dioLvl = 1
  digits = new Uint8Array(6)
    public clk: number
  public dio: number
  private idx: number
  private emit: DevEmit
  private drive: (lvl: number | null) => void
  constructor(clk: number, dio: number, idx: number, emit: DevEmit, drive: (lvl: number | null) => void) {
    this.clk = clk
    this.dio = dio
    this.idx = idx
    this.emit = emit
    this.drive = drive
  }
  onEdge(gpio: number, v: number) {
    if (gpio === this.clk) {
      this.clkLvl = v
      if (v === 1) {
        if (!this.inByte) return
        if (this.bitCnt < 8) { this.byte |= this.dioLvl << this.bitCnt; this.bitCnt++ }
        else if (!this.ackPhase) { this.ackPhase = true; this.drive(0) }   // xung thứ 9 = ACK
      } else {
        if (this.ackPhase) { this.ackPhase = false; this.drive(null); this.finishByte() }
      }
      return
    }
    if (gpio === this.dio) {
      this.dioLvl = v
      if (this.clkLvl !== 1) return
      if (v === 0) { this.inByte = true; this.bitCnt = 0; this.byte = 0; this.ackPhase = false }  // start
      else if (this.inByte) { this.inByte = false; this.mode = 'cmd' }                          // stop
    }
  }
  private finishByte() {
    const b = this.byte; this.byte = 0; this.bitCnt = 0
    if (this.mode === 'cmd') {
      if ((b & 0xf0) === 0xc0) { this.addr = b & 0x0f; this.mode = 'data' }  // set address
    } else {
      if (this.addr < 6) this.digits[this.addr++] = b
      this.emit(`tm:${this.idx}`, Array.from(this.digits))
    }
  }
}

/** HX711: DT sẵn sàng =0; 24 bit MSB sau mỗi cạnh SCK↓; xung thứ 25+ = hoàn tất + gain. */
class Hx711 {
  private bitsOut = 0
  private word = 0
  private armed = false
    public sck: number
  public dt: number
  private weightG: () => number
  private idx: number
  private emit: DevEmit
  private drive: (lvl: number | null) => void
  constructor(sck: number, dt: number, weightG: () => number, idx: number, emit: DevEmit, drive: (lvl: number | null) => void) {
    this.sck = sck
    this.dt = dt
    this.weightG = weightG
    this.idx = idx
    this.emit = emit
    this.drive = drive
    this.arm()                                    // DT=0 báo sẵn sàng từ đầu
  }
  private arm() {
    // 24-bit signed: gram → raw ~ w * 2^23 / 10000g
    this.word = Math.round(this.weightG() * 838.86) & 0xffffff
    this.bitsOut = 0
    this.armed = true
    this.drive(0)                                   // DT thấp = dữ liệu sẵn sàng
  }
  onEdge(gpio: number, v: number) {
    if (gpio !== this.sck || v !== 1) return        // bit đổi ở cạnh LÊN SCK (datasheet)
    if (!this.armed) { this.arm(); return }
    if (this.bitsOut < 24) {
      this.drive(((this.word >> (23 - this.bitsOut)) & 1) === 0 ? 0 : 1)
      this.bitsOut++
    } else {
      const val = (this.word & 0x800000) ? this.word - 0x1000000 : this.word
      this.emit(`hx:${this.idx}`, val)
      this.arm()                                    // nạp mẫu mới cho lần đọc sau
    }
  }
}

// ============================== assemble ==============================
export interface AvrDevs {
  devMap: Map<string, AvrDevTarget>
  regfile: Map<number, RegFile>
  onEdge(gpio: number, v: number, cyc: number): void
  spiByte(v: number): number
  twiHandler: TWIEventHandler
  flush(): void
  warnings: string[]
  flushTimer?: number
}

/** Dựng tập ngoại vi AVR từ mạch + nets. Uno/Nano: I2C=A4(18)/A5(19), SPI MOSI=D11 SCK=D13. */
// ============================== DS1302 RTC (3-wire) ==============================
/** CE khung giao dịch; bit dịch trên cạnh LÊN CLK; khi đọc slave trình bit trên cạnh XUỐNG. */
class Ds1302 {
  regs = new Uint8Array(8)                 // SEC MIN HR DATE MON DOW YEAR WP (BCD)
  private bits = -1                        // bits đã nhận trong frame; -1 = CE thấp
  private cmd = 0
  private tx = 0
  private rd = false
  private wbyte = 0
  clk: number
  io: number
  ce: number
  private drv: (lvl: number | null) => void
  private ioLvl: () => number
  constructor(clk: number, io: number, ce: number,
    drv: (lvl: number | null) => void, ioLvl: () => number) {
    this.clk = clk; this.io = io; this.ce = ce; this.drv = drv; this.ioLvl = ioLvl
  }
  onEdge(pin: number, dir: number) {
    if (pin === this.ce) {
      if (dir) { this.bits = 0; this.cmd = 0; this.tx = 0; this.rd = false }
      else { this.bits = -1; this.drv(null) }
      return
    }
    if (this.bits < 0) return
    if (!dir) {                            // CLK xuống: trình bit đọc
      if (this.rd && this.tx < 8) {
        const a = (this.cmd >> 1) & 0x1f
        this.drv(a <= 7 ? (this.regs[a] >> this.tx) & 1 : 1)
        if (++this.tx === 8) this.drv(null)
      }
      return
    }
    if (this.bits >= 16) return
    const b = this.ioLvl()
    if (this.bits < 8) {
      this.cmd |= b << this.bits; this.bits++
      if (this.bits === 8) { this.rd = (this.cmd & 1) !== 0; if (!this.rd) this.wbyte = 0 }
    } else if (!this.rd) {
      this.wbyte |= b << (this.bits - 8); this.bits++
      if (this.bits === 16) {
        const a = (this.cmd >> 1) & 0x1f
        if (a <= 7) this.regs[a] = this.wbyte
      }
    }
  }
}

// ============================== GPS NEO-6M (NMEA UART TX) ==============================
/** Phát chuỗi NMEA canned trên chân TX ở 9600 8N1 — 1667 cyc/bit @16MHz. */
class GpsUart {
  private buf: number[]
  private pos = 0
  private idle = 0
  tx: number
  private drv: (lvl: number) => void
  private clock: (cb: () => void, c: number) => void
  constructor(tx: number, msg: string,
    drv: (lvl: number) => void, clock: (cb: () => void, c: number) => void) {
    this.tx = tx; this.drv = drv; this.clock = clock
    this.buf = Array.from(msg).map(c => c.charCodeAt(0))
    this.drv(1)
    this.clock(() => this.tick(), 1667)
  }
  private bitAt(pos: number) {
    const byte = (pos / 10) | 0, bit = pos % 10
    if (byte >= this.buf.length) return 1
    if (bit === 0) return 0
    if (bit === 9) return 1
    return (this.buf[byte] >> (bit - 1)) & 1
  }
  private tick() {
    let lvl: number
    if (this.pos < this.buf.length * 10) lvl = this.bitAt(this.pos++)
    else if (this.idle > 0) { this.idle--; lvl = 1 }
    else { this.pos = 0; this.idle = 9600; lvl = this.bitAt(this.pos++) }
    this.drv(lvl)
    this.clock(() => this.tick(), 1667)
  }
}

// ============================== HC-05 (UART AT echo) ==============================
/** Decode byte master→module trên chân RXD (cạnh xuống = start, sample giữa bit);
 *  trả "OK\r\n" trên TXD. */
class Hc05 {
  private rbits = -1
  private racc = 0
  private rgen = 0                        // chống rxTick cũ của frame trước
  private prev = -1                       // byte trước — phát hiện cặp '\r\n'
  private tbuf = new Uint8Array(0)
  private tpos = 0
  rx: number
  tx: number
  private drv: (lvl: number) => void
  private rxLvl: () => number
  private clock: (cb: () => void, c: number) => void
  constructor(rx: number, tx: number,
    drv: (lvl: number) => void, rxLvl: () => number,
    clock: (cb: () => void, c: number) => void) {
    this.rx = rx; this.tx = tx; this.drv = drv; this.rxLvl = rxLvl; this.clock = clock
  }
  onEdge(pin: number, dir: number) {
    if (pin !== this.rx || dir || this.rbits >= 0) return
    this.racc = 0; this.rbits = 0
    const g = ++this.rgen
    this.clock(() => this.rxTick(g), 2500)  // 1.5 bit @9600
  }
  private rxTick(g: number) {
    if (g !== this.rgen || this.rbits < 0) return
    const bit = this.rxLvl()
    this.racc |= bit << this.rbits++
    if (this.rbits < 8) { this.clock(() => this.rxTick(g), 1667); return }
    // Byte xong ngay tại sample bit7 — KHÔNG thêm tick kiểm stop (nó đua với
    // start edge của byte kế tiếp ~155µs sau và nuốt mất đồng bộ stream).
    this.rbits = -1
    // Chỉ trigger trên cặp '\r\n' (cuối AT command) khi không có reply đang
    // phát dở — một '\n' decode nhầm giữa stream mà reset tpos sẽ cắt đôi
    // reply đang gửi.
    const eol = this.prev === 0x0d && this.racc === 0x0a
    this.prev = this.racc
    if (eol && this.tpos >= this.tbuf.length * 10) {
      this.tbuf = Uint8Array.from([0x4f, 0x4b, 0x0d, 0x0a])   // "OK\r\n"
      this.tpos = 0
      this.clock(() => this.txTick(), 5000)                    // ~3 bit
    }
  }
  private txTick() {
    if (this.tpos >= this.tbuf.length * 10) return
    const byte = (this.tpos / 10) | 0, bit = this.tpos % 10
    this.drv(bit === 0 ? 0 : bit === 9 ? 1 : (this.tbuf[byte] >> (bit - 1)) & 1)
    this.tpos++
    this.clock(() => this.txTick(), 1667)
    if (this.tpos === this.tbuf.length * 10) this.drv(1)
  }
}

// ============================== microSD (SPI-mode) ==============================
class Microsd implements SpiSlave {
  private st = 0                           // 0 idle, 1..5 arg/crc, 6 chờ FE, 7 nhận data
  private cmd = 0
  private arg = 0
  private resp: number[] = []
  private rpos = 0
  private ready = false
  cs: number
  constructor(cs: number) { this.cs = cs }
  private push(b: number) { if (this.resp.length < 520) this.resp.push(b & 0xff) }
  private cmdDone() {
    const a = this.arg >>> 0
    this.resp = []; this.rpos = 0
    switch (this.cmd) {
      case 0: this.push(0x01); this.ready = false; break                    // GO_IDLE
      case 8:                                                              // SEND_IF_COND
        this.push(0x01); this.push(0); this.push(0)
        this.push((a >>> 8) & 0xff); this.push(a & 0xff); break
      case 55: this.push(this.ready ? 0 : 0x01); break                     // APP_CMD
      case 41: this.push(0); this.ready = true; break                      // ACMD41
      case 58: this.push(0); this.push(0xc0); this.push(0xff); this.push(0x80); this.push(0); break // OCR
      case 16: this.push(0); break                                         // SET_BLOCKLEN
      case 17:                                                             // READ_BLOCK
        this.push(0); this.push(0xfe)
        for (let i = 0; i < 512; i++) this.push((i ^ (a >>> 9)) & 0xff)
        this.push(0xff); this.push(0xff); break
      case 24: this.push(0); this.st = 6; break                            // WRITE_BLOCK
      default: this.push(0x05); break
    }
    if (this.st !== 6) this.st = 0
  }
  onByte(v: number) {
    const b = v & 0xff
    if (this.rpos < this.resp.length) return this.resp[this.rpos++]
    switch (this.st) {
      case 0:
        if (b === 0xff) return 0xff
        this.cmd = b & 0x3f; this.arg = 0; this.st = 1; this.resp = []; this.rpos = 0
        return 0xff
      case 1: case 2: case 3: case 4:
        this.arg = (this.arg * 256 + b) >>> 0; this.st++; return 0xff
      case 5: this.cmdDone(); return 0xff
      case 6: if (b === 0xfe) { this.st = 7; this.arg = 514 } return 0xff
      case 7: if (--this.arg === 0) { this.st = 0; return 0x05 } return 0xff
      default: this.st = 0; return 0xff
    }
  }
}

// ============================== E-paper SSD1680 2.9" ==============================
/** Framebuffer đóng gói 16 byte-cột × 296 hàng (1bpp), emit `epd:` khi nhả CS. */
class Epd29 implements SpiSlave {
  static W = 16; static H = 296
  fb = new Uint8Array(Epd29.W * Epd29.H).fill(0xff)
  private argn = 0
  private cur = 0
  private av: number[] = []
  private cx = 0; private cy = 0; private xe = Epd29.W - 1
  private wram = false
  private dirty = false
  private idx: number
  private emit: DevEmit
  cs: number
  dc: number
  constructor(idx: number, emit: DevEmit, cs: number, dc: number) {
    this.idx = idx; this.emit = emit; this.cs = cs; this.dc = dc
  }
  private argCount(cmd: number) {
    switch (cmd) {
      case 0x01: return 3; case 0x11: return 1; case 0x44: return 2; case 0x45: return 4
      case 0x4e: return 1; case 0x4f: return 2; case 0x21: return 2; case 0x22: return 1
      case 0x3c: return 1; case 0x18: return 1; case 0x2c: return 1; case 0x37: return 10
      case 0x32: return 153; case 0x3f: return 1; case 0x03: return 1; case 0x0c: return 2
      case 0x10: return 1; default: return 0
    }
  }
  private apply() {
    switch (this.cur) {
      case 0x44: this.xe = this.av[1] < Epd29.W ? this.av[1] : Epd29.W - 1; break
      case 0x4e: this.cx = this.av[0] < Epd29.W ? this.av[0] : Epd29.W - 1; break
      case 0x4f: this.cy = (this.av[0] | (this.av[1] << 8)) % Epd29.H; break
    }
  }
  onByte(v: number, dc: number) {
    const b = v & 0xff
    if (dc === 0) {
      this.cur = b; this.argn = this.argCount(b); this.av = []
      this.wram = b === 0x24 || b === 0x26
      if (b === 0x12) { this.fb.fill(0xff); this.cx = 0; this.cy = 0; this.xe = Epd29.W - 1 }
      return 0
    }
    if (this.wram && this.argn <= 0) {
      if (this.cx < Epd29.W && this.cy < Epd29.H) { this.fb[this.cy * Epd29.W + this.cx] = b; this.dirty = true }
      if (++this.cx > this.xe) { this.cx = 0; this.cy = (this.cy + 1) % Epd29.H }
      return 0
    }
    if (this.argn > 0) {
      if (this.av.length < 8) this.av.push(b)
      if (--this.argn === 0) this.apply()
    }
    return 0
  }
  onCs(level: number) {
    if (level === 1 && this.dirty) { this.dirty = false; this.emit(`epd:${this.idx}`, toHex(this.fb)) }
  }
}

export function buildAvrDevs(doc: CircuitDoc, nets: Map<string, Net>, runner: UnoRunner, emit: DevEmit,
  propsOf?: (partId: string) => Record<string, unknown>): AvrDevs {
  const devMap = new Map<string, AvrDevTarget>()
  const warnings: string[] = []
  const twi = runner.twiBus
  const mux = twi ? new TwiMux(twi) : null
  const regfile = new Map<number, RegFile>()
  const spiSlaves: SpiSlave[] = []
  const ws: Ws2812[] = []
  const ds18: Ds18b20[] = []
  const tm: Tm1637[] = []
  const hx: Hx711[] = []
  const rtc: Ds1302[] = []
  const gps: GpsUart[] = []
  const bt: Hc05[] = []
  let dispIdx = 0, lcdIdx = 0, mtxIdx = 0, tftIdx = 0, pcdIdx = 0, tmIdx = 0, wsIdx = 0, hxIdx = 0, epdIdx = 0

  const g = (p: string, pin: string) => boardGpioFor(nets, { part: p, pin })
  const twiWired = (p: { id: string }) =>
    (g(p.id, 'SDA') === 18 || g(p.id, 'SDA') === 19 || g(p.id, 'DAT') === 18) && (g(p.id, 'SCL') === 19 || g(p.id, 'SCL') === 18)

  for (const p of doc.parts) {
    switch (p.type) {
      case 'ssd1306':
        if (!mux) break
        if (!twiWired(p)) { warnings.push(`${partDef(p).name} (${p.id}) chưa nối A4/A5 — I2C.`); break }
        mux.add(0x3c, new Ssd1306(dispIdx, emit)); devMap.set(p.id, { kind: 'disp', idx: dispIdx++ })
        break
      case 'lcd1602':
        if (!mux) break
        if (!twiWired(p)) { warnings.push(`${partDef(p).name} (${p.id}) chưa nối A4/A5 — I2C.`); break }
        mux.add(0x27, new PcfLcd(lcdIdx, emit)); devMap.set(p.id, { kind: 'lcd', idx: lcdIdx++ })
        break
      case 'rtc': case 'mpu6050': case 'eeprom': {
        if (!mux) break
        if (!twiWired(p)) { warnings.push(`${partDef(p).name} (${p.id}) chưa nối A4/A5 — I2C.`); break }
        const addr = p.type === 'rtc' || p.type === 'mpu6050' ? (p.type === 'mpu6050' && p.props.ad0 ? 0x69 : 0x68) : 0x50
        const rf = new RegFile(); mux.add(addr, rf); regfile.set(addr, rf)
        devMap.set(p.id, { kind: 'i2c', idx: addr })
        break
      }
      default: {
        const addr = I2C_SENSOR_ADDR[p.type]
        if (addr != null && mux) {
          if (!twiWired(p)) { warnings.push(`${partDef(p).name} (${p.id}) chưa nối A4/A5 — I2C.`); break }
          const rf = new RegFile(); mux.add(addr, rf); regfile.set(addr, rf)
          devMap.set(p.id, { kind: 'i2c', idx: addr })
          break
        }
        if (p.type === 'max7219') {
          const cs = g(p.id, 'CS')
          if (cs == null) { warnings.push('MAX7219 chưa nối CS.'); break }
          spiSlaves.push(new Max7219(mtxIdx, emit, cs)); devMap.set(p.id, { kind: 'mtx', idx: mtxIdx++ })
        } else if (p.type === 'st7735' || p.type === 'ili9341' || p.type === 'nokia5110') {
          const cs = g(p.id, 'CS') ?? g(p.id, 'CE'), dc = g(p.id, 'DC')
          if (cs == null || dc == null) { warnings.push(`${partDef(p).name} chưa nối CS/DC.`); break }
          const s = p.type === 'nokia5110'
            ? new Pcd8544(pcdIdx, emit, cs, dc)
            : new St7735(tftIdx, emit, cs, dc, p.type === 'ili9341' ? 240 : 128, p.type === 'ili9341' ? 320 : 160)
          spiSlaves.push(s); devMap.set(p.id, { kind: p.type === 'nokia5110' ? 'pcd' : 'tft', idx: p.type === 'nokia5110' ? pcdIdx++ : tftIdx++ })
        } else if (p.type === 'ws2812' || p.type === 'led-ring' || p.type === 'led-matrix-ws') {
          const din = g(p.id, 'DIN') ?? g(p.id, 'DI')
          if (din == null) { warnings.push(`${partDef(p).name} chưa nối DIN.`); break }
          const n = p.type === 'led-ring' ? 12 : p.type === 'led-matrix-ws' ? 64 : Math.max(1, Math.min(64, Number(p.props.leds ?? 8)))
          ws.push(new Ws2812(din, n, wsIdx, emit)); devMap.set(p.id, { kind: 'ws', idx: wsIdx++ })
        } else if (p.type === 'ds18b20') {
          const dat = g(p.id, 'DAT') ?? g(p.id, 'D')
          if (dat == null) { warnings.push('DS18B20 chưa nối DAT.'); break }
          const temp = () => Number((propsOf?.(p.id) ?? p.props).temp ?? 25)
          const d = new Ds18b20(dat, temp, lvl => runner.setPin(dat, lvl), (cb, c) => runner.clockEvent(cb, c))
          ds18.push(d); devMap.set(p.id, { kind: 'ds18', idx: dat })
        } else if (p.type === 'tm1637') {
          const clk = g(p.id, 'CLK'), dio = g(p.id, 'DIO')
          if (clk == null || dio == null) { warnings.push('TM1637 chưa nối CLK/DIO.'); break }
          tm.push(new Tm1637(clk, dio, tmIdx, emit, lvl => runner.setPin(dio, lvl)))
          devMap.set(p.id, { kind: 'tm', idx: tmIdx++ })
        } else if (p.type === 'hx711') {
          const sck = g(p.id, 'SCK'), dt = g(p.id, 'DT')
          if (sck == null || dt == null) { warnings.push('HX711 chưa nối SCK/DT.'); break }
          hx.push(new Hx711(sck, dt, () => Number((propsOf?.(p.id) ?? p.props).weight ?? 0), hxIdx, emit, lvl => runner.setPin(dt, lvl)))
          devMap.set(p.id, { kind: 'hx', idx: hxIdx++ })
        } else if (p.type === 'ds1302') {
          const clk = g(p.id, 'CLK'), io = g(p.id, 'DAT'), ce = g(p.id, 'RST')
          if (clk == null || io == null || ce == null) { warnings.push('DS1302 chưa nối CLK/DAT/RST.'); break }
          const pr = propsOf?.(p.id) ?? p.props
          const d = new Date()
          const vals = [Number(pr.sec ?? d.getSeconds()), Number(pr.min ?? d.getMinutes()), Number(pr.hour ?? d.getHours()),
            Number(pr.day ?? d.getDate()), Number(pr.month ?? d.getMonth() + 1), 1, Number(pr.year ?? d.getFullYear() % 100), 0]
          const slave = new Ds1302(clk, io, ce, lvl => runner.setPin(io, lvl), () => runner.pinLevel(io))
          for (let i = 0; i < 8; i++) slave.regs[i] = (((vals[i] / 10) | 0) << 4) | (vals[i] % 10)
          rtc.push(slave)
        } else if (p.type === 'gps-neo6m') {
          const tx = g(p.id, 'TX')
          if (tx == null) { warnings.push('GPS NEO-6M chưa nối TX.'); break }
          gps.push(new GpsUart(tx, '$GNRMC,083559.00,A,1040.3374,N,10640.1431,E,0.5,147.1,181226,,,A*5F\r\n$GNGGA,083559.00,1040.3374,N,10640.1431,E,1,08,1.0,32.5,M,,M,,*50\r\n',
            lvl => runner.setPin(tx, lvl), (cb, c) => runner.clockEvent(cb, c)))
        } else if (p.type === 'hc05') {
          const rxd = g(p.id, 'RXD'), txd = g(p.id, 'TXD')
          if (rxd == null || txd == null) { warnings.push('HC-05 chưa nối RXD/TXD.'); break }
          const drv = (lvl: number) => runner.setPin(txd, lvl)
          drv(1)   // TXD idle HIGH — HC-05 thật luôn lái đường TXD
          bt.push(new Hc05(rxd, txd, drv, () => runner.pinLevel(rxd), (cb, c) => runner.clockEvent(cb, c)))
        } else if (p.type === 'microsd') {
          const cs = g(p.id, 'CS')
          if (cs == null) { warnings.push('microSD chưa nối CS.'); break }
          spiSlaves.push(new Microsd(cs))
        } else if (p.type === 'epaper-29') {
          const cs = g(p.id, 'CS'), dc = g(p.id, 'DC')
          if (cs == null || dc == null) { warnings.push('E-paper 2.9" chưa nối CS/DC.'); break }
          spiSlaves.push(new Epd29(epdIdx, emit, cs, dc)); devMap.set(p.id, { kind: 'epd', idx: epdIdx++ })
        }
      }
    }
  }

  const wsByGpio = new Map(ws.map(w => [w.gpio, w]))
  const dsByGpio = new Map(ds18.map(d => [d.gpio, d]))
  const csByGpio = new Map(spiSlaves.map(s => [s.cs, s]))

  return {
    devMap, regfile, warnings,
    twiHandler: mux ?? (new (class implements TWIEventHandler {
      start() {}; stop() {}; connectToSlave() {}; writeByte() {}; readByte() {}
    })()),
    onEdge(gpio, v, cyc) {
      wsByGpio.get(gpio)?.onEdge(v, cyc)
      if (dsByGpio.has(gpio)) dsByGpio.get(gpio)!.onEdge(v, cyc)
      csByGpio.get(gpio)?.onCs?.(v)
      for (const t of tm) if (gpio === t.clk || gpio === t.dio) t.onEdge(gpio, v)
      for (const h of hx) if (gpio === h.sck) h.onEdge(gpio, v)
      for (const r of rtc) if (gpio === r.clk || gpio === r.ce) r.onEdge(gpio, v)
      for (const b of bt) b.onEdge(gpio, v)
    },
    spiByte(v) {
      for (const s of spiSlaves)
        if (runner.pinLevel(s.cs) === 0)
          return s.onByte(v, s.dc != null ? runner.pinLevel(s.dc) : 1)
      return 0xff
    },
    flush() {
      const cyc = runner.cycles
      for (const w of ws) w.flush(cyc)
      for (const s of spiSlaves) (s as St7735 | Pcd8544).flush?.()
    },
  }
}

/** CRC8 Dallas/Maxim (poly x^8+x^5+x^4+1, reflected) — DS18B20 kiểm tra. */
function crc8(buf: Uint8Array): number {
  let crc = 0
  for (const b of buf) {
    let x = b ^ crc
    for (let i = 0; i < 8; i++) x = (x & 1) ? (x >> 1) ^ 0x8c : x >> 1
    crc = x
  }
  return crc
}

// ============================== QEMU engine decoders ==============================
/** Thụ động: cùng decoder với AVR nhưng chỉ đọc (slave nằm trong QEMU).
 *  pin events kèm timestamp ns ảo → cyc = ts/62.5 giữ nguyên ngưỡng của AVR. */

/** HX711 quan sát: SCK (pin event) + DT (ipin event); sample DT ở cạnh XUỐNG SCK
 *  (slave trong QEMU trình bit ở cạnh lên → DT đã ổn định khi SCK về 0). */
class HxWatch {
  private word = 0
  private bits = 0
  private dtLvl = 0
  sck: number
  dt: number
  private idx: number
  private emit: DevEmit
  constructor(sck: number, dt: number, idx: number, emit: DevEmit) {
    this.sck = sck
    this.dt = dt
    this.idx = idx
    this.emit = emit
  }
  onEdge(gpio: number, v: number) {
    if (gpio === this.dt) { this.dtLvl = v; return }
    if (gpio !== this.sck || v !== 0) return
    this.word = (this.word << 1) | this.dtLvl
    if (++this.bits >= 24) {
      this.emit(`hx:${this.idx}`, (this.word & 0x800000) ? this.word - 0x1000000 : this.word)
      this.bits = 0
      this.word = 0
    }
  }
}

export interface QemuDevs {
  onEdge(gpio: number, v: number, cyc: number): void
  flush(cyc: number): void
}

/** Decoders thụ động cho engine QEMU: WS2812/TM1637 (chỉ hiển thị) + HX711 (quan sát).
 *  DS18B20/HX711 được slave trong QEMU trả lời; I2C/SPI qua slave QEMU sẵn có. */
export function buildQemuDevs(doc: CircuitDoc, nets: Map<string, Net>, emit: DevEmit): QemuDevs {
  const ws: Ws2812[] = []
  const tm: Tm1637[] = []
  const hx: HxWatch[] = []
  let wsIdx = 0, tmIdx = 0, hxIdx = 0
  const g = (p: string, pin: string) => boardGpioFor(nets, { part: p, pin })

  for (const p of doc.parts) {
    if (p.type === 'ws2812' || p.type === 'led-ring' || p.type === 'led-matrix-ws') {
      const din = g(p.id, 'DIN') ?? g(p.id, 'DI')
      if (din == null) continue
      const n = p.type === 'led-ring' ? 12 : p.type === 'led-matrix-ws' ? 64 : Math.max(1, Math.min(64, Number(p.props.leds ?? 8)))
      ws.push(new Ws2812(din, n, wsIdx++, emit))
    } else if (p.type === 'tm1637') {
      const clk = g(p.id, 'CLK'), dio = g(p.id, 'DIO')
      if (clk == null || dio == null) continue
      tm.push(new Tm1637(clk, dio, tmIdx++, emit, () => { /* ACK không kịp qua SignalR — master bỏ qua */ }))
    } else if (p.type === 'hx711') {
      const sck = g(p.id, 'SCK'), dt = g(p.id, 'DT')
      if (sck == null || dt == null) continue
      hx.push(new HxWatch(sck, dt, hxIdx++, emit))
    }
  }

  const wsByGpio = new Map(ws.map(w => [w.gpio, w]))
  return {
    onEdge(gpio, v, cyc) {
      wsByGpio.get(gpio)?.onEdge(v, cyc)
      for (const t of tm) if (gpio === t.clk || gpio === t.dio) t.onEdge(gpio, v)
      for (const h of hx) h.onEdge(gpio, v)
    },
    flush(cyc) { for (const w of ws) w.flush(cyc) },
  }
}
