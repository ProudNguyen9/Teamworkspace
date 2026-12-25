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
import { Ads1115, Aht20, Bh1750, Bmp180, Eeprom24, Hdc1080, Mpu6050, RegFile, RtcSlave, Sht31, Tsl2561, type TwiSlave } from './i2cSensors'

export type AvrDevTarget = DevTarget
export type DevEmit = (key: string, value: unknown) => void

const hex = (b: number) => b.toString(16).padStart(2, '0')
const toHex = (buf: ArrayLike<number>) => Array.from(buf as number[]).map(hex).join('')

// ============================== I2C (TWI) ==============================
export type { TwiSlave }

/** SSD1306 128x64: control byte (bit7 Co, bit6 D/C) → framebuffer page-major.
 *  Hỗ trợ 3 chế độ địa chỉ (ngang/dọc/page), tham số của lệnh nhiều byte, đảo màu, tắt màn, remap SEG/COM. */
export class Ssd1306 implements TwiSlave {
  fb = new Uint8Array(1024)
  private col = 0
  private page = 0
  private colStart = 0
  private colEnd = 127
  private pageStart = 0
  private pageEnd = 7
  private mode = 2          // reset mặc định = page addressing; Adafruit gửi 0x20 0x00 → ngang
  private argN = 0
  private args: number[] = []
  private argKind = 0
  private ctrl = 0x40
  private firstCtrl = true
  private dirty = false
  /** trạng thái hiển thị (không nằm trong GDDRAM) */
  on = false
  inverted = false
  allOn = false
  segRemap = false          // A1: cột 0 ↔ SEG127
  comReverse = false        // C8: quét COM ngược
  contrast = 0x7f
  private idx: number
  private emit: DevEmit
  constructor(idx: number, emit: DevEmit) {
    this.idx = idx
    this.emit = emit
  }
  private static readonly ARGS: Record<number, number> = {
    0x20: 1, 0x21: 2, 0x22: 2, 0x81: 1, 0x8d: 1, 0xa8: 1, 0xd3: 1, 0xd5: 1, 0xd9: 1, 0xda: 1, 0xdb: 1,
    0x26: 6, 0x27: 6, 0x29: 5, 0x2a: 5, 0xa3: 2,
  }
  private cmd(c: number) {
    if (this.argN > 0) {
      this.args.push(c)
      if (--this.argN === 0) this.applyArgs()
      return
    }
    const n = Ssd1306.ARGS[c]
    if (n) { this.argKind = c; this.args = []; this.argN = n; return }
    if ((c & 0xf8) === 0xb0) this.page = c & 7                                  // page start (page mode)
    else if ((c & 0xf0) === 0x00) this.col = (this.col & 0xf0) | (c & 0x0f)      // low nibble col
    else if ((c & 0xf0) === 0x10) this.col = ((c & 0x0f) << 4) | (this.col & 0x0f) // high nibble col
    else if (c === 0xa6) this.inverted = false
    else if (c === 0xa7) this.inverted = true
    else if (c === 0xa4) this.allOn = false
    else if (c === 0xa5) this.allOn = true
    else if (c === 0xae) this.on = false
    else if (c === 0xaf) this.on = true
    else if (c === 0xa0) this.segRemap = false
    else if (c === 0xa1) this.segRemap = true
    else if (c === 0xc0) this.comReverse = false
    else if (c === 0xc8) this.comReverse = true
    this.dirty = true
  }
  private applyArgs() {
    const a = this.args
    switch (this.argKind) {
      case 0x20: this.mode = a[0] & 3; break
      case 0x21: this.colStart = a[0] & 0x7f; this.colEnd = a[1] & 0x7f; this.col = this.colStart; break
      case 0x22: this.pageStart = a[0] & 7; this.pageEnd = a[1] & 7; this.page = this.pageStart; break
      case 0x81: this.contrast = a[0]; break
    }
    this.dirty = true
  }
  write(v: number) {
    // Byte đầu sau địa chỉ = control: bit6=D/C (0=cmd, 1=data), bit7=Co (mỗi byte kế tiếp lại có control)
    if (this.firstCtrl) { this.ctrl = v; this.firstCtrl = false; return true }
    if ((this.ctrl & 0x80) !== 0) this.firstCtrl = true
    if ((this.ctrl & 0x40) === 0) { this.cmd(v); return true }
    this.fb[(this.page & 7) * 128 + (this.col & 0x7f)] = v; this.dirty = true
    if (this.mode === 2) {                                  // page addressing: chỉ quấn cột trong page
      this.col = (this.col + 1) & 0x7f
    } else if (this.mode === 0) {                           // ngang: hết hàng cột → sang page kế
      if (this.col >= this.colEnd) { this.col = this.colStart; this.page = this.page >= this.pageEnd ? this.pageStart : (this.page + 1) & 7 }
      else this.col++
    } else {                                                // dọc: hết cột page → sang cột kế
      if (this.page >= this.pageEnd) { this.page = this.pageStart; this.col = this.col >= this.colEnd ? this.colStart : this.col + 1 }
      else this.page = (this.page + 1) & 7
    }
    return true
  }
  read() { return 0xff }
  /** Ảnh hiển thị thật: áp tắt màn / bật tất cả / đảo màu / remap. Mặc định Adafruit (A1+C8) = thẳng như bộ nhớ. */
  frame(): Uint8Array {
    if (!this.on) return new Uint8Array(1024)
    const out = new Uint8Array(1024)
    const flipX = !this.segRemap, flipY = !this.comReverse   // module lắp sao cho A1+C8 là chiều đúng
    for (let p = 0; p < 8; p++) for (let c = 0; c < 128; c++) {
      let b = this.allOn ? 0xff : this.fb[p * 128 + c]
      if (this.inverted) b = ~b & 0xff
      let dp = p, dc = c
      if (flipX) dc = 127 - c
      if (flipY) {
        dp = 7 - p
        let r = 0
        for (let k = 0; k < 8; k++) if (b & (1 << k)) r |= 1 << (7 - k)
        b = r
      }
      out[dp * 128 + dc] = b
    }
    return out
  }
  onStop() {
    this.firstCtrl = true
    if (this.dirty) { this.dirty = false; this.emit(`disp:${this.idx}`, toHex(this.frame())) }
  }
}

/** PCF8574 + HD44780 16x2: P0=RS P1=RW P2=E P3=BL P4-7=D4-7. Đúng giao thức: reset 8-bit, nhập 4-bit sau lệnh 0x20,
 *  mỗi byte = 2 xung E; chốt dữ liệu ở cạnh XUỐNG của E. */
export class PcfLcd implements TwiSlave {
  private ddram = new Uint8Array(80).fill(0x20)
  private cgram = new Uint8Array(64)
  private toCg = false
  private addr = 0
  private incr = true          // entry mode I/D
  private shiftOn = false      // entry mode S: dịch cả màn khi ghi
  private shift = 0            // độ dịch màn (display shift)
  private displayOn = false
  private mode4 = false
  private hi = -1
  private en = 0
  private readonly emit: DevEmit
  private readonly idx: number
  constructor(idx: number, emit: DevEmit) {
    this.idx = idx
    this.emit = emit
  }
  private bump() {
    if (this.toCg) { this.addr = (this.addr + (this.incr ? 1 : -1)) & 0x3f; return }
    this.addr = (this.addr + (this.incr ? 1 : -1)) & 0x7f
    if (this.shiftOn) this.shift = (this.shift + (this.incr ? 1 : -1) + 40) % 40
  }
  private exec(b: number, rs: number) {
    if (rs) {
      if (this.toCg) this.cgram[this.addr & 0x3f] = b
      else this.ddram[this.addr & 0x7f] = b
      this.bump()
      return
    }
    if (b & 0x80) { this.toCg = false; this.addr = b & 0x7f; return }            // set DDRAM addr
    if (b & 0x40) { this.toCg = true; this.addr = b & 0x3f; return }             // set CGRAM addr
    if (b & 0x20) { this.mode4 = (b & 0x10) === 0; return }                      // function set (DL)
    if (b & 0x10) {                                                              // cursor/display shift
      const disp = (b & 0x08) !== 0, right = (b & 0x04) !== 0
      if (disp) this.shift = (this.shift + (right ? -1 : 1) + 40) % 40
      else this.addr = (this.addr + (right ? 1 : -1)) & 0x7f
      return
    }
    if (b & 0x08) { this.displayOn = (b & 0x04) !== 0; return }                  // display control
    if (b & 0x04) { this.incr = (b & 0x02) !== 0; this.shiftOn = (b & 0x01) !== 0; return } // entry mode
    if (b === 0x01) { this.ddram.fill(0x20); this.addr = 0; this.shift = 0; this.incr = true; this.toCg = false; return } // clear
    if (b === 0x02) { this.addr = 0; this.shift = 0; this.toCg = false }         // home
  }
  private latchNibble(nib: number, rs: number) {
    if (!this.mode4) {            // chế độ 8-bit khi mới bật nguồn: một xung = lệnh với D7-D4, D3-D0 = 0
      this.exec(nib << 4, rs)
      return
    }
    if (this.hi < 0) { this.hi = nib; return }
    const b = (this.hi << 4) | nib
    this.hi = -1
    this.exec(b, rs)
  }
  write(v: number) {
    const en = (v >> 2) & 1, rs = v & 1, rw = (v >> 1) & 1, nib = (v >> 4) & 0xf
    if (this.en === 1 && en === 0 && rw === 0) this.latchNibble(nib, rs)         // cạnh xuống của E
    this.en = en
    return true
  }
  read() { return 0xff }
  /** 16 ký tự mỗi dòng sau khi áp độ dịch màn. */
  rows(): [Uint8Array, Uint8Array] {
    const r0 = new Uint8Array(16), r1 = new Uint8Array(16)
    for (let i = 0; i < 16; i++) { r0[i] = this.ddram[(i + this.shift) % 40]; r1[i] = this.ddram[0x40 + ((i + this.shift) % 40)] }
    return [r0, r1]
  }
  onStop() {
    const [r0, r1] = this.displayOn ? this.rows() : [new Uint8Array(16).fill(0x20), new Uint8Array(16).fill(0x20)]
    this.emit(`lcd:${this.idx}`, { l0: toHex(r0), l1: toHex(r1) })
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
export interface SpiSlave {
  cs: number          // gpio chân CS (active low)
  dc?: number         // gpio D/C (nếu có)
  onByte(v: number, dc: number): number
  onCs?(level: number): void
}

/** TFT RGB565 (ST7735 128×160 / ILI9341 240×320): byte cmd khi DC=0, data khi DC=1.
 *  Cửa sổ CASET/RASET luôn là toạ độ HIỂN THỊ (đã xoay); MADCTL (MV/MX/MY) quyết định ô nhớ vật lý.
 *  Khung `fb` là ảnh trên MODULE vật lý (dọc) nên chế độ landscape hiện xoay 90° như phần cứng thật.
 *  Chuẩn so khớp: ILI9341 rot0 = MX|BGR (0x48), ST7735 rot0 = MX|MY|RGB (0xC0) → hiển thị thẳng. */
export class St7735 implements SpiSlave {
  fb: Uint16Array
  madctl = 0
  private cmdState = 0
  private argN = 0
  private args: number[] = []
  private x0 = 0; private y0 = 0; private x1: number; private y1: number
  private px = 0; private py = 0
  private hi = -1
  private dirty = false
  private idx: number
  private emit: DevEmit
  public cs: number
  public dc: number
  private w: number; private h: number
  private ili: boolean
  constructor(idx: number, emit: DevEmit, cs: number, dc: number, w = 128, h = 160) {
    this.idx = idx
    this.emit = emit
    this.cs = cs
    this.dc = dc
    this.w = w
    this.h = h
    this.ili = w === 240
    this.x1 = w - 1
    this.y1 = h - 1
    this.fb = new Uint16Array(w * h)
  }
  private get lw() { return this.madctl & 0x20 ? this.h : this.w }
  private get lh() { return this.madctl & 0x20 ? this.w : this.h }
  private cmd(c: number) {
    this.args = []
    switch (c) {
      case 0x2a: this.argN = 4; this.cmdState = 0x2a; break // CASET
      case 0x2b: this.argN = 4; this.cmdState = 0x2b; break // RASET
      case 0x36: this.argN = 1; this.cmdState = 0x36; break // MADCTL
      case 0x2c: this.cmdState = 0x2c; this.argN = 0; this.px = this.x0; this.py = this.y0; this.hi = -1; break // RAMWR
      default: this.cmdState = 0; this.argN = c === 0x01 || c === 0x28 || c === 0x29 || c === 0x11 ? 0 : 1
    }
  }
  private put(X: number, Y: number, col: number) {
    if (X < 0 || Y < 0 || X >= this.lw || Y >= this.lh) return
    const mv = (this.madctl & 0x20) !== 0, mx = (this.madctl & 0x40) !== 0, my = (this.madctl & 0x80) !== 0
    let c = mv ? Y : X, r = mv ? X : Y
    if (mx) c = this.w - 1 - c
    if (my) r = this.h - 1 - r
    const px = this.w - 1 - c, py = this.ili ? r : this.h - 1 - r
    const bgr = (this.madctl & 0x08) !== 0
    if (this.ili ? !bgr : bgr) col = ((col & 0x1f) << 11) | (col & 0x07e0) | (col >> 11)   // đổi chỗ R↔B khi lệch thứ tự màu của panel
    this.fb[py * this.w + px] = col; this.dirty = true
  }
  onByte(v: number, dc: number) {
    if (dc === 0) { this.cmd(v); return 0xff }
    if (this.argN > 0) {
      this.args.push(v); this.argN--
      if (this.argN === 0) {
        const a = this.args
        if (this.cmdState === 0x2a) { this.x0 = (a[0] << 8) | a[1]; this.x1 = (a[2] << 8) | a[3] }
        if (this.cmdState === 0x2b) { this.y0 = (a[0] << 8) | a[1]; this.y1 = (a[2] << 8) | a[3] }
        if (this.cmdState === 0x36) this.madctl = a[0]
      }
      return 0xff
    }
    if (this.cmdState === 0x2c) {
      if (this.hi < 0) { this.hi = v; return 0xff }
      const col = (this.hi << 8) | v; this.hi = -1
      if (this.px <= this.x1 && this.py <= this.y1) this.put(this.px, this.py, col)
      this.px++
      if (this.px > this.x1) { this.px = this.x0; this.py++ }
    }
    return 0xff
  }
  flush() {
    if (!this.dirty) return
    this.dirty = false
    this.emit(`tft:${this.idx}`, toHex(this.fb))
  }
}

/** PCD8544 Nokia 5110: 84x48 = 504 byte, 6 bank dọc × 84 cột. Bộ lệnh cơ bản (H=0) / mở rộng (H=1). */
export class Pcd8544 implements SpiSlave {
  fb = new Uint8Array(504)
  private x = 0
  private y = 0
  private ext = false
  private dispMode = 0          // 0 = tắt/blank, 1 = bình thường, 2 = tất cả sáng, 3 = đảo màu
  private dirty = false
  vop = 0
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
      if ((v & 0xf8) === 0x20) { this.ext = (v & 1) !== 0; return 0xff }                 // function set: PD|V|H
      if (this.ext) { if (v & 0x80) this.vop = v & 0x7f; return 0xff }                   // H=1: Vop, bias, temp coeff
      if ((v & 0xf8) === 0x08) { const d = ((v >> 2) & 1) << 1 | (v & 1); this.dispMode = d === 0 ? 0 : d === 2 ? 1 : d === 1 ? 2 : 3; this.dirty = true }
      else if ((v & 0xf8) === 0x40) this.y = (v & 7) % 6                                 // Y bank 0..5
      else if (v & 0x80) this.x = (v & 0x7f) % 84                                        // X cột 0..83
      return 0xff
    }
    this.fb[this.y * 84 + this.x] = v; this.dirty = true
    if (++this.x >= 84) { this.x = 0; this.y = (this.y + 1) % 6 }                        // hết hàng → bank kế
    return 0xff
  }
  frame(): Uint8Array {
    const out = new Uint8Array(504)
    if (this.dispMode === 2) out.fill(0xff)
    else if (this.dispMode !== 0) for (let i = 0; i < 504; i++) out[i] = this.dispMode === 3 ? ~this.fb[i] & 0xff : this.fb[i]
    return out
  }
  flush() { if (this.dirty) { this.dirty = false; this.emit(`pcd:${this.idx}`, toHex(this.frame())) } }
}

/** MAX7219: thanh ghi dịch 16 bit — chốt khung {reg,data} CUỐI CÙNG khi CS lên cao.
 *  reg 1-8 = hàng; 0x09 decode; 0x0A cường độ; 0x0B scan limit; 0x0C shutdown (mặc định TẮT sau khi cấp nguồn); 0x0F display-test. */
export class Max7219 implements SpiSlave {
  digits = new Uint8Array(8)
  shutdown = true
  test = false
  scanLimit = 7
  intensity = 0
  decode = 0
  private b0 = -1
  private b1 = -1
  private idx: number
  private emit: DevEmit
  public cs: number
  constructor(idx: number, emit: DevEmit, cs: number) {
    this.idx = idx
    this.emit = emit
    this.cs = cs
  }
  onByte(v: number) {
    this.b0 = this.b1; this.b1 = v
    return 0xff
  }
  /** Ảnh các hàng đang hiển thị thật (áp shutdown/test/scan-limit). */
  rows(): number[] {
    if (this.shutdown) return new Array(8).fill(0)
    if (this.test) return new Array(8).fill(0xff)
    return Array.from(this.digits, (d, i) => (i <= this.scanLimit ? d : 0))
  }
  onCs(level: number) {
    if (level !== 1) { return }
    if (this.b0 >= 0) {
      const reg = this.b0 & 0x0f, val = this.b1
      if (reg >= 1 && reg <= 8) { this.digits[reg - 1] = val; this.emit(`mtx-row:${this.idx}:${reg - 1}`, val) }
      else if (reg === 0x09) this.decode = val
      else if (reg === 0x0a) this.intensity = val & 0x0f
      else if (reg === 0x0b) this.scanLimit = val & 7
      else if (reg === 0x0c) this.shutdown = (val & 1) === 0
      else if (reg === 0x0f) this.test = (val & 1) === 1
    }
    this.b0 = -1; this.b1 = -1
    this.emit(`mtx:${this.idx}`, this.rows())
  }
}

// ============================== GPIO decoders ==============================
/** WS2812: ≥800cyc low = latch; GRB → RGB packed.
 *  Ngưỡng bit tự chuẩn theo frame: sketch dùng _delay_us có overhead vài cycle
 *  (đo thực tế ~11cyc cho bit-0, ~17 cho bit-1), thư viện chuẩn ra ~5 vs ~13 —
 *  nên tách theo cụm min/max thay vì ngưỡng cố định. */
export class Ws2812 {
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
export class Ds18b20 {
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
export class Tm1637 {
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
export class Hx711 {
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
  /** Phát khung NEC (remote IR) ra chân OUT của đầu thu. */
  irSend(gpio: number, code: number): void
  warnings: string[]
  flushTimer?: number
}

/** Dựng tập ngoại vi AVR từ mạch + nets. Uno/Nano: I2C=A4(18)/A5(19), SPI MOSI=D11 SCK=D13. */
/** 16 MHz → 16 chu kỳ CPU mỗi µs. */
const US = 16

// ============================== DHT22 / AM2302 (1 dây riêng) ==============================
/** Master kéo DATA thấp ≥1 ms rồi thả → slave trả: thấp 80µs, cao 80µs, 40 bit
 *  (mỗi bit: thấp 50µs + cao 26µs = 0 / 70µs = 1), kết thúc thấp 50µs rồi thả.
 *  Dữ liệu: độ ẩm×10 (16 bit), nhiệt độ×10 (bit 15 = âm), checksum = tổng 4 byte & 0xFF. */
export class Dht22 {
  private tFall = -1
  private driving = false
  public gpio: number
  private read: () => { t: number; h: number }
  private drv: (lvl: number | null) => void
  private clock: (cb: () => void, c: number) => void
  constructor(gpio: number, read: () => { t: number; h: number }, drv: (lvl: number | null) => void, clock: (cb: () => void, c: number) => void) {
    this.gpio = gpio
    this.read = read
    this.drv = drv
    this.clock = clock
  }
  onEdge(v: number, cyc: number) {
    if (this.driving) return
    if (v === 0) { this.tFall = cyc; return }
    const low = this.tFall >= 0 ? cyc - this.tFall : 0
    this.tFall = -1
    if (low < 800 * US) return                     // không phải xung start (≥ 0.8 ms)
    const { t, h } = this.read()
    const hv = Math.round(Math.max(0, Math.min(100, h)) * 10)
    const tv = Math.round(Math.max(-40, Math.min(80, t)) * 10)
    const tw = tv < 0 ? ((-tv) & 0x7fff) | 0x8000 : tv
    const bytes = [hv >> 8, hv & 0xff, tw >> 8, tw & 0xff]
    bytes.push((bytes[0] + bytes[1] + bytes[2] + bytes[3]) & 0xff)
    // dựng chuỗi (mức, thời lượng µs) rồi lập lịch tuyệt đối tính từ lúc master thả
    const seq: [number | null, number][] = [[null, 30], [0, 80], [1, 80]]
    for (const b of bytes) for (let i = 7; i >= 0; i--) seq.push([0, 50], [1, (b >> i) & 1 ? 70 : 26])
    seq.push([0, 50])
    this.driving = true
    let at = 0
    for (const [lvl, us] of seq) {
      const l = lvl
      if (at === 0) this.drv(l)
      else this.clock(() => this.drv(l), at * US)
      at += us
    }
    this.clock(() => { this.drv(null); this.driving = false }, at * US)
  }
}

// ============================== HC-SR04 (siêu âm) ==============================
/** TRIG cao ≥10µs rồi xuống → sau ~300µs (phát 8 xung 40kHz) ECHO lên cao trong
 *  khoảng cách(cm) × 58µs rồi về thấp — đúng công thức firmware dùng (µs / 58 = cm). */
export class Hcsr04 {
  private tRise = -1
  private busy = false
  public trig: number
  public echo: number
  private dist: () => number
  private drvEcho: (lvl: number | null) => void
  private clock: (cb: () => void, c: number) => void
  constructor(trig: number, echo: number, dist: () => number, drvEcho: (lvl: number | null) => void, clock: (cb: () => void, c: number) => void) {
    this.trig = trig
    this.echo = echo
    this.dist = dist
    this.drvEcho = drvEcho
    this.clock = clock
    this.drvEcho(0)
  }
  onEdge(gpio: number, v: number, cyc: number) {
    if (gpio !== this.trig) return
    if (v === 1) { this.tRise = cyc; return }
    const high = this.tRise >= 0 ? cyc - this.tRise : 0
    this.tRise = -1
    if (high < 8 * US || this.busy) return
    const cm = Math.max(2, Math.min(400, this.dist()))
    this.busy = true
    this.clock(() => this.drvEcho(1), 300 * US)
    this.clock(() => { this.drvEcho(0); this.busy = false }, Math.round((300 + cm * 58) * US))
  }
}

/** Khung NEC đầu ra đầu thu IR (VS1838B, tích cực mức thấp, rảnh = cao):
 *  9ms thấp + 4.5ms cao, 32 bit LSB trước (562µs thấp + 562µs cao = 0 / 1687µs cao = 1), stop 562µs thấp. */
export function necSend(code: number, drv: (lvl: number | null) => void, clock: (cb: () => void, c: number) => void) {
  const seq: [number, number][] = [[0, 9000], [1, 4500]]
  for (let i = 0; i < 32; i++) seq.push([0, 562], [1, (code >>> i) & 1 ? 1687 : 562])
  seq.push([0, 562])
  let at = 0
  for (const [lvl, us] of seq) {
    const l = lvl
    if (at === 0) drv(l)
    else clock(() => drv(l), at * US)
    at += us
  }
  clock(() => drv(1), at * US)
}

// ============================== DS1302 RTC (3-wire) ==============================
/** CE khung giao dịch; bit dịch trên cạnh LÊN CLK; khi đọc slave trình bit trên cạnh XUỐNG. */
export class Ds1302 {
  regs = new Uint8Array(32)                // SEC MIN HR DATE MON DOW YEAR WP (BCD); 8..31 = RAM 31 byte
  private bits = -1                        // bits đã nhận trong frame; -1 = CE thấp
  private cmd = 0
  private tx = 0
  private rd = false
  private wbyte = 0
  private wcount = 0                       // số byte dữ liệu đã xử lý (burst)
  private wroteTime = false
  private offset = 0                       // ms: giờ RTC = now() + offset
  clk: number
  io: number
  ce: number
  private drv: (lvl: number | null) => void
  private ioLvl: () => number
  private now: () => number
  constructor(clk: number, io: number, ce: number,
    drv: (lvl: number | null) => void, ioLvl: () => number, now: () => number = () => Date.now()) {
    this.clk = clk; this.io = io; this.ce = ce; this.drv = drv; this.ioLvl = ioLvl; this.now = now
    this.refresh()
  }
  /** Đặt giờ RTC (chạy tiếp từ mốc này). */
  setTime(d: Date) { this.offset = d.getTime() - this.now(); this.refresh() }
  private get halted() { return (this.regs[0] & 0x80) !== 0 }
  private refresh() {
    if (this.halted) return                                   // CH=1: đồng hồ dừng
    const d = new Date(this.now() + this.offset), bcd = (n: number) => ((n / 10) | 0) << 4 | n % 10
    this.regs[0] = bcd(d.getSeconds()); this.regs[1] = bcd(d.getMinutes()); this.regs[2] = bcd(d.getHours())
    this.regs[3] = bcd(d.getDate()); this.regs[4] = bcd(d.getMonth() + 1); this.regs[5] = d.getDay() + 1; this.regs[6] = bcd(d.getFullYear() % 100)
  }
  private addrOf() { return (this.cmd >> 1) & 0x1f }
  private reg(i: number): number {
    if (i <= 6) this.refresh()
    return this.regs[i]
  }
  private commitTime() {
    const u = (b: number) => (b >> 4) * 10 + (b & 15), r = this.regs
    const d = new Date(2000 + u(r[6]), Math.max(0, u(r[4] & 0x1f) - 1), Math.max(1, u(r[3] & 0x3f)), u(r[2] & 0x3f), u(r[1] & 0x7f), u(r[0] & 0x7f))
    this.offset = d.getTime() - this.now()
  }
  private writeReg(i: number, v: number) {
    if (i === 7) { this.regs[7] = v; return }
    if ((this.regs[7] & 0x80) !== 0) return                   // WP=1: chặn ghi
    this.regs[i] = v
    if (i <= 6) this.wroteTime = true
  }
  onEdge(pin: number, dir: number) {
    if (pin === this.ce) {
      if (dir) { this.bits = 0; this.cmd = 0; this.tx = 0; this.rd = false; this.wcount = 0 }
      else {
        this.bits = -1; this.drv(null)
        if (this.wroteTime) { this.wroteTime = false; this.commitTime() }
      }
      return
    }
    if (this.bits < 0) return
    if (!dir) {                            // CLK xuống: trình bit đọc
      if (this.rd && this.bits >= 8) {
        const a = this.addrOf(), burst = a === 31, ram = (this.cmd & 0x40) !== 0
        const i = burst ? (ram ? 8 + this.wcount : this.wcount) : ram ? 8 + a : a
        const inRange = burst ? this.wcount < (ram ? 31 : 8) : i < 32
        this.drv(inRange ? (this.reg(i) >> this.tx) & 1 : 1)
        if (++this.tx === 8) { this.tx = 0; this.wcount++ }      // bit cuối giữ nguyên đến khi CE xuống
      }
      return
    }
    const b = this.ioLvl()
    if (this.bits < 8) {
      this.cmd |= b << this.bits; this.bits++
      if (this.bits === 8) { this.rd = (this.cmd & 1) !== 0; this.wbyte = 0; this.tx = 0; this.wcount = 0 }
      return
    }
    if (this.rd) { this.bits++; return }
    if (this.addrOf() !== 31 && this.wcount >= 1) return       // lệnh đơn chỉ nhận 1 byte dữ liệu
    this.wbyte |= b << ((this.bits - 8) % 8); this.bits++
    if ((this.bits - 8) % 8 === 0) {
      const a = this.addrOf(), burst = a === 31, ram = (this.cmd & 0x40) !== 0
      const i = burst ? (ram ? 8 + this.wcount : this.wcount) : ram ? 8 + a : a
      if (i < 32 && (!burst || this.wcount < (ram ? 31 : 8))) this.writeReg(i, this.wbyte)
      this.wbyte = 0; this.wcount++
    }
  }
}

// ============================== GPS NEO-6M (NMEA UART TX) ==============================
/** Phát chuỗi NMEA canned trên chân TX ở 9600 8N1 — 1667 cyc/bit @16MHz. */
export class GpsUart {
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
export class Hc05 {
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
export class Microsd implements SpiSlave {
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
export class Epd29 implements SpiSlave {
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

/** Slave đúng giao thức cho các chip không dùng mô hình "con trỏ thanh ghi" thuần; còn lại dùng RegFile. */
export function i2cSlaveFor(type: string): RegFile {
  switch (type) {
    case 'bh1750': return new Bh1750()
    case 'sht31': return new Sht31()
    case 'hdc1080': return new Hdc1080()
    case 'tsl2561': return new Tsl2561()
    case 'aht20': return new Aht20()
    case 'ads1115': return new Ads1115()
    case 'bmp180': return new Bmp180()
    case 'ds3231': return new RtcSlave('ds3231')
    case 'pcf8563': return new RtcSlave('pcf8563')
    default: return new RegFile()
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
  const dht: Dht22[] = []
  const sonar: Hcsr04[] = []
  const tm: Tm1637[] = []
  const hx: Hx711[] = []
  const rtc: Ds1302[] = []
  const gps: GpsUart[] = []
  const bt: Hc05[] = []
  let dispIdx = 0, lcdIdx = 0, mtxIdx = 0, tftIdx = 0, pcdIdx = 0, tmIdx = 0, wsIdx = 0, hxIdx = 0, epdIdx = 0

  const g = (p: string, pin: string) => boardGpioFor(nets, { part: p, pin })
  const addrSeen = new Map<number, string>()
  const addI2c = (addr: number, slave: TwiSlave, p: { id: string; type: string }) => {
    const prev = addrSeen.get(addr)
    if (prev) warnings.push(`${p.type} (${p.id}) trùng địa chỉ I2C 0x${addr.toString(16)} với ${prev} — ngoài đời sẽ xung đột.`)
    else addrSeen.set(addr, `${p.type} (${p.id})`)
    mux?.add(addr, slave)
  }
  const twiWired = (p: { id: string }) =>
    (g(p.id, 'SDA') === 18 || g(p.id, 'SDA') === 19 || g(p.id, 'DAT') === 18) && (g(p.id, 'SCL') === 19 || g(p.id, 'SCL') === 18)

  for (const p of doc.parts) {
    switch (p.type) {
      case 'ssd1306':
        if (!mux) break
        if (!twiWired(p)) { warnings.push(`${partDef(p).name} (${p.id}) chưa nối A4/A5 — I2C.`); break }
        addI2c(0x3c, new Ssd1306(dispIdx, emit), p); devMap.set(p.id, { kind: 'disp', idx: dispIdx++ })
        break
      case 'lcd1602':
        if (!mux) break
        if (!twiWired(p)) { warnings.push(`${partDef(p).name} (${p.id}) chưa nối A4/A5 — I2C.`); break }
        addI2c(0x27, new PcfLcd(lcdIdx, emit), p); devMap.set(p.id, { kind: 'lcd', idx: lcdIdx++ })
        break
      case 'rtc': case 'mpu6050': case 'eeprom': {
        if (!mux) break
        if (!twiWired(p)) { warnings.push(`${partDef(p).name} (${p.id}) chưa nối A4/A5 — I2C.`); break }
        const addr = p.type === 'rtc' || p.type === 'mpu6050' ? (p.type === 'mpu6050' && p.props.ad0 ? 0x69 : 0x68) : 0x50
        const rf = p.type === 'rtc' ? new RtcSlave('ds1307') : p.type === 'mpu6050' ? new Mpu6050() : new Eeprom24()
        addI2c(addr, rf, p); regfile.set(addr, rf)
        devMap.set(p.id, { kind: 'i2c', idx: addr })
        break
      }
      default: {
        const addr = I2C_SENSOR_ADDR[p.type]
        if (addr != null && mux) {
          if (!twiWired(p)) { warnings.push(`${partDef(p).name} (${p.id}) chưa nối A4/A5 — I2C.`); break }
          const rf = i2cSlaveFor(p.type); addI2c(addr, rf, p); regfile.set(addr, rf)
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
        } else if (p.type === 'dht22') {
          const dat = g(p.id, 'DAT')
          if (dat == null) { warnings.push('DHT22 chưa nối DAT.'); break }
          const pr = () => propsOf?.(p.id) ?? p.props
          dht.push(new Dht22(dat, () => ({ t: Number(pr().temp ?? 23.5), h: Number(pr().hum ?? 60) }), lvl => runner.setPin(dat, lvl), (cb, c) => runner.clockEvent(cb, c)))
        } else if (p.type === 'ultrasonic') {
          const trig = g(p.id, 'TRIG'), echo = g(p.id, 'ECHO')
          if (trig == null || echo == null) { warnings.push('HC-SR04 chưa nối TRIG/ECHO.'); break }
          sonar.push(new Hcsr04(trig, echo, () => Number((propsOf?.(p.id) ?? p.props).distance ?? 40), lvl => runner.setPin(echo, lvl), (cb, c) => runner.clockEvent(cb, c)))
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
          const when = new Date(2000 + Number(pr.year ?? d.getFullYear() % 100), Number(pr.month ?? d.getMonth() + 1) - 1, Number(pr.day ?? d.getDate()),
            Number(pr.hour ?? d.getHours()), Number(pr.min ?? d.getMinutes()), Number(pr.sec ?? d.getSeconds()))
          const slave = new Ds1302(clk, io, ce, lvl => runner.setPin(io, lvl), () => runner.pinLevel(io))
          slave.setTime(when)
          rtc.push(slave)
        } else if (p.type === 'gps-neo6m') {
          const tx = g(p.id, 'TX')
          if (tx == null) { warnings.push('GPS NEO-6M chưa nối TX.'); break }
          gps.push(new GpsUart(tx, '$GNRMC,083559.00,A,1040.3374,N,10640.1431,E,0.5,147.1,181226,,,A*48\r\n$GNGGA,083559.00,1040.3374,N,10640.1431,E,1,08,1.0,32.5,M,,M,,*51\r\n',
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
      for (const d of dht) if (gpio === d.gpio) d.onEdge(v, cyc)
      for (const u of sonar) u.onEdge(gpio, v, cyc)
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
    irSend(gpio, code) {
      necSend(code, lvl => runner.setPin(gpio, lvl), (cb, c) => runner.clockEvent(cb, c))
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
