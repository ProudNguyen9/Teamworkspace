// Slave I2C đúng GIAO THỨC của từng chip (chạy trong trình duyệt cho engine AVR).
// Thanh ghi "thô" do I2C_FEEDS nạp qua RegFile.set(); lớp con đọc các thanh ghi đó rồi trả lời đúng như chip thật.
import { bmp180RawPress, bmp180RawTemp, crc8Sensirion } from './sensorMath'

export interface TwiSlave { write(v: number): boolean; read(): number; onStop?(): void }

/** Slave thanh ghi generic: byte đầu = reg ptr, ghi sau nạp regs[ptr++], đọc regs[ptr++]. */
export class RegFile implements TwiSlave {
  regs = new Uint8Array(256)
  ptr = 0
  protected first = true
  write(v: number) { if (this.first) { this.ptr = v; this.first = false } else this.regs[this.ptr++ & 0xff] = v; return true }
  read() { return this.regs[this.ptr++ & 0xff] }
  onStop() { this.first = true }
  set(reg: number, val: number) { this.regs[reg & 0xff] = val & 0xff }
  protected u16(reg: number) { return (this.regs[reg & 0xff] << 8) | this.regs[(reg + 1) & 0xff] }
}

/** BH1750: lệnh 1 byte (không có con trỏ thanh ghi), đọc 2 byte = đếm thô. lux = đếm / 1.2 · (69/MTreg) / (mode2 ? 2 : 1). */
export class Bh1750 extends RegFile {
  private mode = 0
  private mtHi = 2
  private mtLo = 5
  private idx = 0
  private ready = false
  write(v: number) {
    if (v === 0x00 || v === 0x01 || v === 0x07) { if (v === 0x07) this.ready = false; return true }
    if ((v & 0xf8) === 0x40) { this.mtHi = v & 7; return true }
    if ((v & 0xe0) === 0x60) { this.mtLo = v & 31; return true }
    if (v === 0x10 || v === 0x11 || v === 0x13 || v === 0x20 || v === 0x21 || v === 0x23) { this.mode = v; this.ready = true; return true }
    return false
  }
  private raw(): number {
    if (!this.ready) return 0
    const lux = this.u16(0x10) * 1.2                      // feed lưu lux/1.2
    const mt = Math.max(31, Math.min(254, (this.mtHi << 5) | this.mtLo)) || 69
    const mode2 = this.mode === 0x11 || this.mode === 0x21
    return Math.max(0, Math.min(65535, Math.round(lux * 1.2 * (mt / 69) * (mode2 ? 2 : 1))))
  }
  read() { const r = this.raw(); const b = this.idx === 0 ? r >> 8 : r & 0xff; this.idx ^= 1; return b }
  onStop() { this.idx = 0 }
}

/** SHT3x: lệnh 16 bit; đo → 6 byte {T_msb,T_lsb,CRC,H_msb,H_lsb,CRC}; trạng thái 0xF32D → 3 byte. */
export class Sht31 extends RegFile {
  private cmd: number[] = []
  private out: number[] = []
  private pos = 0
  write(v: number) {
    this.cmd.push(v)
    if (this.cmd.length === 2) {
      const c = (this.cmd[0] << 8) | this.cmd[1]; this.cmd = []
      const frame = (hi: number, lo: number) => [hi, lo, crc8Sensirion([hi, lo])]
      if (c === 0x30a2) { this.out = []; this.pos = 0 }                                          // soft reset
      else if (c === 0xf32d) { this.out = frame(0x00, 0x10); this.pos = 0 }                       // status
      else if ((c >> 8) === 0x24 || (c >> 8) === 0x2c) {                                          // đo một lần
        this.out = [...frame(this.regs[0], this.regs[1]), ...frame(this.regs[2], this.regs[3])]; this.pos = 0
      }
    }
    return true
  }
  read() { return this.pos < this.out.length ? this.out[this.pos++] : 0xff }
  onStop() { this.cmd = []; if (this.pos >= this.out.length) { this.out = []; this.pos = 0 } }
}

/** AHT20: 0xBA reset, 0xBE init, 0xAC 0x33 0x00 đo; đọc 7 byte {status, H[19:12], H[11:4], H[3:0]T[19:16], T[15:8], T[7:0], CRC}. */
export class Aht20 extends RegFile {
  private cmd: number[] = []
  private triggered = false
  private calibrated = true
  write(v: number) {
    this.cmd.push(v)
    const c = this.cmd[0]
    if (c === 0xba) { this.triggered = false; this.cmd = [] }
    else if (c === 0xbe && this.cmd.length === 3) { this.calibrated = true; this.cmd = [] }
    else if (c === 0xac && this.cmd.length === 3) { this.triggered = true; this.cmd = [] }
    else if (c !== 0xbe && c !== 0xac) this.cmd = []
    return true
  }
  private status() { return 0x10 | (this.calibrated ? 0x08 : 0) | 0x04 }
  private frame(): number[] {
    const hr = (this.regs[0] << 16) | (this.regs[1] << 8) | this.regs[2]
    const tr = (this.regs[3] << 16) | (this.regs[4] << 8) | this.regs[5]
    const b = [this.status(), (hr >> 12) & 0xff, (hr >> 4) & 0xff, ((hr & 0xf) << 4) | ((tr >> 16) & 0xf), (tr >> 8) & 0xff, tr & 0xff]
    return [...b, crc8Sensirion(b)]
  }
  private out: number[] = []
  private pos = 0
  read() {
    if (this.pos === 0) this.out = this.triggered ? this.frame() : [this.status()]
    const v = this.out[Math.min(this.pos, this.out.length - 1)]
    this.pos++
    return v
  }
  onStop() { this.pos = 0; this.cmd = [] }
}

/** ADS1115: con trỏ 0=chuyển đổi, 1=cấu hình, 2/3=ngưỡng. Gain (PGA) và kênh (MUX) lấy từ thanh ghi cấu hình.
 *  Điện áp đầu vào mV của A0..A3 nằm ở regs[0x10 + 2·k] (16 bit). */
export class Ads1115 extends RegFile {
  private pointer = 0
  private config = 0x8583
  private conv = 0
  private lo = 0x8000
  private hi = 0x7fff
  private wbytes: number[] = []
  private rbyte = 0
  private static readonly LSB_MV = [0.1875, 0.125, 0.0625, 0.03125, 0.015625, 0.0078125, 0.0078125, 0.0078125]
  write(v: number) {
    this.wbytes.push(v)
    if (this.wbytes.length === 1) this.pointer = v & 3
    else if (this.wbytes.length === 3) {
      const w = (this.wbytes[1] << 8) | this.wbytes[2]
      if (this.pointer === 1) { this.config = w; if (w & 0x8000) this.convert() }
      else if (this.pointer === 2) this.lo = w
      else if (this.pointer === 3) this.hi = w
    }
    return true
  }
  private mv(ch: number) { return this.u16(0x10 + 2 * ch) }
  private convert() {
    const mux = (this.config >> 12) & 7
    let v: number
    switch (mux) {
      case 0: v = this.mv(0) - this.mv(1); break
      case 1: v = this.mv(0) - this.mv(3); break
      case 2: v = this.mv(1) - this.mv(3); break
      case 3: v = this.mv(2) - this.mv(3); break
      default: v = this.mv(mux - 4)
    }
    const lsb = Ads1115.LSB_MV[(this.config >> 9) & 7]
    this.conv = Math.max(-32768, Math.min(32767, Math.round(v / lsb))) & 0xffff
  }
  read() {
    const word = this.pointer === 0 ? this.conv : this.pointer === 1 ? (this.config | 0x8000) : this.pointer === 2 ? this.lo : this.hi
    const b = this.rbyte === 0 ? word >> 8 : word & 0xff
    this.rbyte ^= 1
    return b & 0xff
  }
  onStop() { this.wbytes = []; this.rbyte = 0 }
}

/** BMP180: ghi 0xF4 = lệnh đo (0x2E nhiệt, 0x34|oss<<6 áp suất) → nạp kết quả thô vào 0xF6..0xF8.
 *  Nhiệt độ (°C×10 + 1000, 16 bit) ở regs[0x00..01]; áp suất Pa (24 bit) ở regs[0x02..04] do feed nạp. */
export class Bmp180 extends RegFile {
  write(v: number) {
    const isData = !this.first
    const reg = this.ptr
    const ok = super.write(v)
    if (isData && (reg & 0xff) === 0xf4) {
      const tempC = (this.u16(0x00) - 1000) / 10
      const pressHpa = ((this.regs[2] << 16) | (this.regs[3] << 8) | this.regs[4]) / 100
      if (v === 0x2e) { const ut = bmp180RawTemp(tempC); this.regs[0xf6] = ut >> 8; this.regs[0xf7] = ut & 0xff }
      else if ((v & 0x3f) === 0x34) {
        const oss = (v >> 6) & 3, up = bmp180RawPress(pressHpa, tempC, oss) << (8 - oss)
        this.regs[0xf6] = (up >> 16) & 0xff; this.regs[0xf7] = (up >> 8) & 0xff; this.regs[0xf8] = up & 0xff
      }
      this.regs[0xf4] = v & ~0x20          // SCO=0: đã đo xong
    }
    return ok
  }
}

/** RTC chạy thật: lúc khởi động = giờ trình duyệt; sketch gọi adjust() thì chạy tiếp từ mốc đã đặt. */
export type RtcKind = 'ds1307' | 'ds3231' | 'pcf8563'
const bcd = (n: number) => Math.floor(n / 10) * 16 + (n % 10)
const unbcd = (b: number) => (b >> 4) * 10 + (b & 15)
export class RtcSlave extends RegFile {
  private offset = 0                               // ms: giờ RTC = Date.now() + offset
  private touched = false
  private kind: RtcKind
  private now: () => number
  constructor(kind: RtcKind, now: () => number = () => Date.now()) { super(); this.kind = kind; this.now = now; this.refresh() }
  private get base() { return this.kind === 'pcf8563' ? 0x02 : 0x00 }
  private get sizeRegs() { return 7 }
  private inTime(reg: number) { return reg >= this.base && reg < this.base + this.sizeRegs }
  private refresh() {
    const d = new Date(this.now() + this.offset), b = this.base
    const y = d.getFullYear() % 100
    if (this.kind === 'pcf8563') {
      this.regs[b] = bcd(d.getSeconds()); this.regs[b + 1] = bcd(d.getMinutes()); this.regs[b + 2] = bcd(d.getHours())
      this.regs[b + 3] = bcd(d.getDate()); this.regs[b + 4] = d.getDay(); this.regs[b + 5] = bcd(d.getMonth() + 1); this.regs[b + 6] = bcd(y)
    } else {
      this.regs[b] = bcd(d.getSeconds()); this.regs[b + 1] = bcd(d.getMinutes()); this.regs[b + 2] = bcd(d.getHours())
      this.regs[b + 3] = d.getDay() + 1; this.regs[b + 4] = bcd(d.getDate()); this.regs[b + 5] = bcd(d.getMonth() + 1); this.regs[b + 6] = bcd(y)
    }
  }
  write(v: number) {
    const wasData = !this.first, reg = this.ptr
    const ok = super.write(v)
    if (wasData && this.inTime(reg & 0xff)) this.touched = true
    return ok
  }
  read() { if (this.inTime(this.ptr)) this.refresh(); return super.read() }
  onStop() {
    super.onStop()
    if (!this.touched) return
    this.touched = false
    const b = this.base, r = this.regs
    const sec = unbcd(r[b] & 0x7f), min = unbcd(r[b + 1] & 0x7f)
    const hr = r[b + 2] & 0x40 && this.kind !== 'pcf8563' ? unbcd(r[b + 2] & 0x1f) % 12 + (r[b + 2] & 0x20 ? 12 : 0) : unbcd(r[b + 2] & 0x3f)
    const date = this.kind === 'pcf8563' ? unbcd(r[b + 3] & 0x3f) : unbcd(r[b + 4] & 0x3f)
    const mon = unbcd(r[b + 5] & 0x1f), yr = 2000 + unbcd(r[b + 6])
    const target = new Date(yr, Math.max(0, mon - 1), Math.max(1, date), hr, min, sec).getTime()
    this.offset = target - this.now()
  }
}

/** EEPROM 24Cxx (≥ 24C32): địa chỉ 16 bit (MSB trước), ghi theo trang, đọc tuần tự quấn vòng. */
export class Eeprom24 extends RegFile {
  mem: Uint8Array
  private addr = 0
  private abytes = 0
  private size: number
  private page: number
  constructor(size = 32768, page = 64) { super(); this.size = size; this.page = page; this.mem = new Uint8Array(size).fill(0xff) }
  write(v: number) {
    if (this.abytes < 2) {
      this.addr = this.abytes === 0 ? ((v << 8) | (this.addr & 0xff)) % this.size : ((this.addr & 0xff00) | v) % this.size
      this.abytes++
      return true
    }
    const pageBase = this.addr - (this.addr % this.page)
    this.mem[this.addr] = v
    this.addr = pageBase + ((this.addr + 1 - pageBase) % this.page)        // ghi quấn trong trang
    return true
  }
  read() { const v = this.mem[this.addr]; this.addr = (this.addr + 1) % this.size; return v }
  onStop() { this.abytes = 0 }
}

/** MPU6050: WHO_AM_I=0x68, ngủ sau reset (PWR_MGMT_1=0x40); trọng lực 1g trục Z, nhiệt 25°C. */
export class Mpu6050 extends RegFile {
  constructor() {
    super()
    this.regs[0x75] = 0x68; this.regs[0x6b] = 0x40
    this.regs[0x3f] = 0x40; this.regs[0x40] = 0x00                 // az = +16384 (1g @ ±2g)
    const t = Math.round((25 - 36.53) * 340) & 0xffff
    this.regs[0x41] = t >> 8; this.regs[0x42] = t & 0xff
  }
}

/** HDC1080: con trỏ là địa chỉ THANH GHI 16 bit (0x00 nhiệt, 0x01 ẩm, 0xFE/0xFF ID) — đọc liên tiếp trả nhiệt rồi ẩm.
 *  Nhiệt/ẩm thô nằm ở regs[0..1] / regs[2..3] do feed nạp. */
export class Hdc1080 extends RegFile {
  private cfg = 0x1000
  write(v: number) {
    if (this.first) {
      this.first = false
      if (v === 0x00) this.ptr = 0
      else if (v === 0x01) this.ptr = 2
      else if (v === 0xfe) { this.regs[0x20] = 0x54; this.regs[0x21] = 0x49; this.ptr = 0x20 }      // Texas Instruments ID 0x5449
      else if (v === 0xff) { this.regs[0x22] = 0x10; this.regs[0x23] = 0x50; this.ptr = 0x22 }      // thiết bị 0x1050
      else if (v === 0x02) this.ptr = 0x24
      return true
    }
    if (this.ptr === 0x24 || this.ptr === 0x25) { this.cfg = ((this.cfg << 8) | v) & 0xffff }
    return true
  }
  read() { return this.regs[this.ptr++ & 0xff] }
}

/** TSL2561: mọi truy cập có bit lệnh 0x80 (0x20 = đọc/ghi word, 0x10 = block); số thanh ghi = 4 bit thấp.
 *  Đếm gốc ở 402 ms / gain 1× nằm ở regs[0x0C..0x0F] (CH0, CH1 — do feed nạp); slave co giãn theo thanh ghi TIMING (0x01)
 *  và trả 0 cho đến khi POWER-ON (0x00 = 0x03). */
export class Tsl2561 extends RegFile {
  private power = 0
  private timing = 0x02
  write(v: number) {
    if (this.first) { this.first = false; this.ptr = v & 0x0f; return true }
    const r = this.ptr & 0x0f
    if (r === 0x00) this.power = v & 3
    else if (r === 0x01) this.timing = v
    this.ptr++
    return true
  }
  private scaled(base: number): number {
    const integ = [13.7 / 402, 101 / 402, 1][this.timing & 3] ?? 1
    const sat = (this.timing & 3) === 0 ? 5047 : (this.timing & 3) === 1 ? 37177 : 65535
    return Math.min(sat, Math.round(base * integ * (this.timing & 0x10 ? 16 : 1)))
  }
  read() {
    const r = this.ptr & 0x0f; this.ptr++
    if (r === 0x00) return this.power === 3 ? 0x03 : 0x00
    if (r === 0x01) return this.timing
    if (r === 0x0a) return 0x1a                                            // ID: TSL2561, REV 0xA
    if (r >= 0x0c && r <= 0x0f) {
      if (this.power !== 3) return 0
      const w = this.scaled((this.regs[r & 0x0e] << 8) | this.regs[(r & 0x0e) + 1])  // base word big-endian trong feed
      return (r & 1) === 0 ? w & 0xff : w >> 8                              // thanh ghi LOW trước, HIGH sau
    }
    return this.regs[r]
  }
}
