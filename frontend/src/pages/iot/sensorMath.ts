// Công thức hiệu chuẩn cảm biến I2C theo datasheet — dùng để tạo ra các thanh ghi THÔ (raw) sao cho thư viện
// Arduino thật (Adafruit_BMP280, Adafruit_BMP085, Sensirion CRC…) giải ngược lại đúng nhiệt độ/áp suất mong muốn.
export type Regs = [number, number][]

/** CRC-8 Sensirion (SHT3x / AHT2x): poly 0x31, init 0xFF. */
export function crc8Sensirion(bytes: ArrayLike<number>): number {
  let crc = 0xff
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i]
    for (let k = 0; k < 8; k++) crc = crc & 0x80 ? ((crc << 1) ^ 0x31) & 0xff : (crc << 1) & 0xff
  }
  return crc
}

// ================================ BMP280 ================================
/** Hệ số hiệu chuẩn mẫu trong datasheet Bosch BMP280 (ví dụ chính thức). */
export const BMP280_CAL = { T1: 27504, T2: 26435, T3: -1000, P1: 36477, P2: -10685, P3: 3024, P4: 2855, P5: 140, P6: -7, P7: 15500, P8: -14600, P9: 6000 }

function tFine(adcT: number, c = BMP280_CAL): number {
  const v1 = (((adcT >> 3) - (c.T1 << 1)) * c.T2) >> 11
  const v2 = (((((adcT >> 4) - c.T1) * ((adcT >> 4) - c.T1)) >> 12) * c.T3) >> 14
  return v1 + v2
}
/** Nhiệt độ °C từ ADC thô (công thức số nguyên 32-bit của Bosch). */
export function bmp280TempC(adcT: number, c = BMP280_CAL): number { return ((tFine(adcT, c) * 5 + 128) >> 8) / 100 }
/** Áp suất Pa từ ADC thô (công thức số nguyên 64-bit của Bosch). */
export function bmp280PressPa(adcT: number, adcP: number, c = BMP280_CAL): number {
  const B = BigInt
  let var1 = B(tFine(adcT, c)) - 128000n
  let var2 = var1 * var1 * B(c.P6)
  var2 = var2 + ((var1 * B(c.P5)) << 17n)
  var2 = var2 + (B(c.P4) << 35n)
  var1 = ((var1 * var1 * B(c.P3)) >> 8n) + ((var1 * B(c.P2)) << 12n)
  var1 = (((1n << 47n) + var1) * B(c.P1)) >> 33n
  if (var1 === 0n) return 0
  let p = 1048576n - B(adcP)
  p = (((p << 31n) - var2) * 3125n) / var1
  var1 = (B(c.P9) * (p >> 13n) * (p >> 13n)) >> 25n
  var2 = (B(c.P8) * p) >> 19n
  p = ((p + var1 + var2) >> 8n) + (B(c.P7) << 4n)
  return Number(p) / 256
}
function bsearch(lo: number, hi: number, f: (x: number) => number, target: number, increasing: boolean): number {
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if ((f(mid) < target) === increasing) lo = mid; else hi = mid
  }
  return Math.abs(f(lo) - target) <= Math.abs(f(hi) - target) ? lo : hi
}
/** ADC thô (20 bit) cho nhiệt độ/áp suất mong muốn (°C, hPa). */
export function bmp280Raw(tempC: number, pressHpa: number): { adcT: number; adcP: number } {
  const adcT = bsearch(0, (1 << 20) - 1, x => bmp280TempC(x), Math.max(-40, Math.min(85, tempC)), true)
  const adcP = bsearch(0, (1 << 20) - 1, x => bmp280PressPa(adcT, x), Math.max(30000, Math.min(110000, pressHpa * 100)), false)
  return { adcT, adcP }
}
const le16 = (v: number): [number, number] => [v & 0xff, (v >> 8) & 0xff]
/** Thanh ghi BMP280: chip-id 0xD0, hiệu chuẩn 0x88..0x9F, dữ liệu 0xF7..0xFC. */
export function bmp280Regs(tempC: number, pressHpa: number): Regs {
  const c = BMP280_CAL, { adcT, adcP } = bmp280Raw(tempC, pressHpa)
  const calib = [c.T1, c.T2, c.T3, c.P1, c.P2, c.P3, c.P4, c.P5, c.P6, c.P7, c.P8, c.P9].flatMap(v => le16(v & 0xffff))
  const out: Regs = [[0xd0, 0x58], [0xf3, 0x00]]
  calib.forEach((b, i) => out.push([0x88 + i, b]))
  const p = adcP << 4, t = adcT << 4
  out.push([0xf7, (p >> 16) & 0xff], [0xf8, (p >> 8) & 0xff], [0xf9, p & 0xff], [0xfa, (t >> 16) & 0xff], [0xfb, (t >> 8) & 0xff], [0xfc, t & 0xff])
  return out
}

// ================================ BMP180 ================================
/** Hệ số mẫu trong datasheet Bosch BMP180. */
export const BMP180_CAL = { AC1: 408, AC2: -72, AC3: -14383, AC4: 32741, AC5: 32757, AC6: 23153, B1: 6190, B2: 4, MB: -32768, MC: -8711, MD: 2868 }
const idiv = (a: number, b: number) => Math.trunc(a / b)
export function bmp180B5(ut: number, c = BMP180_CAL): number {
  const x1 = idiv((ut - c.AC6) * c.AC5, 32768)
  const x2 = idiv(c.MC * 2048, x1 + c.MD)
  return x1 + x2
}
/** °C từ UT thô. */
export function bmp180TempC(ut: number, c = BMP180_CAL): number { return idiv(bmp180B5(ut, c) + 8, 16) / 10 }
/** Pa từ UP thô (đã dịch theo oss) và UT. */
export function bmp180PressPa(up: number, ut: number, oss: number, c = BMP180_CAL): number {
  const b6 = bmp180B5(ut, c) - 4000
  let x1 = idiv(c.B2 * idiv(b6 * b6, 4096), 2048), x2 = idiv(c.AC2 * b6, 2048), x3 = x1 + x2
  const b3 = idiv(((c.AC1 * 4 + x3) << oss) + 2, 4)
  x1 = idiv(c.AC3 * b6, 8192); x2 = idiv(c.B1 * idiv(b6 * b6, 4096), 65536); x3 = idiv(x1 + x2 + 2, 4)
  const b4 = Math.trunc((c.AC4 * (x3 + 32768)) / 32768) >>> 0
  const b7 = (up - b3) * (50000 >> oss)
  let p = b7 < 0x80000000 ? idiv(b7 * 2, b4) : idiv(b7, b4) * 2
  x1 = idiv(p, 256) * idiv(p, 256); x1 = idiv(x1 * 3038, 65536); x2 = idiv(-7357 * p, 65536)
  p = p + idiv(x1 + x2 + 3791, 16)
  return p
}
export function bmp180RawTemp(tempC: number): number { return bsearch(0, 65535, ut => bmp180TempC(ut), Math.max(-40, Math.min(85, tempC)), true) }
export function bmp180RawPress(pressHpa: number, tempC: number, oss: number): number {
  const ut = bmp180RawTemp(tempC)
  return bsearch(0, (1 << 19) - 1, up => bmp180PressPa(up, ut, oss), Math.max(30000, Math.min(110000, pressHpa * 100)), true)
}
/** Thanh ghi hiệu chuẩn 0xAA..0xBF (big-endian) + chip-id 0xD0=0x55. */
export function bmp180CalRegs(): Regs {
  const c = BMP180_CAL
  const out: Regs = [[0xd0, 0x55]]
  ;[c.AC1, c.AC2, c.AC3, c.AC4, c.AC5, c.AC6, c.B1, c.B2, c.MB, c.MC, c.MD].forEach((v, i) => { out.push([0xaa + i * 2, (v >> 8) & 0xff], [0xab + i * 2, v & 0xff]) })
  return out
}
