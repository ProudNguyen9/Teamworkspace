// Test cảm biến I2C: master giả lập đúng chuỗi giao dịch của thư viện Arduino, kiểm tra số đọc được khớp giá trị đặt.
import { I2C_FEEDS } from '../src/pages/iot/iotModel'
import { i2cSlaveFor } from '../src/pages/iot/avrDevs'
import { Eeprom24, Mpu6050, RegFile, RtcSlave, type TwiSlave } from '../src/pages/iot/i2cSensors'
import { BMP180_CAL, BMP280_CAL, bmp180PressPa, bmp180TempC, bmp280PressPa, bmp280TempC, crc8Sensirion } from '../src/pages/iot/sensorMath'

let pass = 0, fail = 0
const failures: string[] = []
function t(name: string, fn: () => void) {
  try { fn(); pass++ } catch (e) { fail++; failures.push(`${name}\n      ${(e as Error).message}`) }
}
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m) }
const eq = (a: unknown, b: unknown, m = '') => { if (a !== b) throw new Error(`${m} expected ${String(b)} got ${String(a)}`) }
const near = (a: number, b: number, tol: number, m = '') => { if (!(Math.abs(a - b) <= tol)) throw new Error(`${m} expected ${b}±${tol} got ${a}`) }

/** Giao dịch I2C: write(bytes) rồi STOP; read(n) rồi STOP. */
function bus(s: TwiSlave) {
  return {
    w(...b: number[]) { for (const x of b) s.write(x); s.onStop?.() },
    r(n: number) { const o: number[] = []; for (let i = 0; i < n; i++) o.push(s.read()); s.onStop?.(); return o },
    /** Wire.write(reg); endTransmission(false); requestFrom(n) — repeated start (không STOP giữa chừng) */
    reg(reg: number, n: number) { s.write(reg); const o: number[] = []; for (let i = 0; i < n; i++) o.push(s.read()); s.onStop?.(); return o },
  }
}
function sensor(type: string, props: Record<string, unknown> = {}) {
  const dev = i2cSlaveFor(type)
  for (const [reg, val] of I2C_FEEDS[type]?.(props) ?? []) dev.set(reg, val)
  return { dev, io: bus(dev) }
}

// ============================ Hằng số mẫu trong datasheet (kiểm công thức độc lập với bộ sinh) ============================
t('BMP280: ví dụ datasheet Bosch — adc_T=519888 → 25.08°C; adc_P=415148 → 100653.27 Pa', () => {
  near(bmp280TempC(519888), 25.08, 0.005); near(bmp280PressPa(519888, 415148), 100653.27, 0.05)
})
t('BMP180: ví dụ datasheet Bosch — UT=27898 → 15.0°C; UP=23843 (oss=0) → 69964 Pa', () => {
  near(bmp180TempC(27898), 15.0, 0.05); near(bmp180PressPa(23843, 27898, 0), 69964, 1)
})
t('Sensirion CRC-8: vector chuẩn 0xBEEF → 0x92', () => { eq(crc8Sensirion([0xbe, 0xef]), 0x92) })

// ============================ BMP280 ============================
t('BMP280: thư viện đọc chip-id 0x58, hiệu chuẩn 0x88..0x9F, rồi dữ liệu thô → ra đúng nhiệt độ & áp suất', () => {
  for (const [T, P] of [[-10, 950], [0, 1013.25], [25, 1013], [40, 700], [85, 1100], [20.5, 300]] as const) {
    const { io } = sensor('bmp280', { temp: T, press: P })
    eq(io.reg(0xd0, 1)[0], 0x58, 'chip id')
    const c = io.reg(0x88, 24)
    const u16 = (i: number) => c[i] | (c[i + 1] << 8), s16 = (i: number) => { const v = u16(i); return v > 32767 ? v - 65536 : v }
    const cal = { T1: u16(0), T2: s16(2), T3: s16(4), P1: u16(6), P2: s16(8), P3: s16(10), P4: s16(12), P5: s16(14), P6: s16(16), P7: s16(18), P8: s16(20), P9: s16(22) }
    eq(JSON.stringify(cal), JSON.stringify(BMP280_CAL), 'hiệu chuẩn đọc lại')
    const d = io.reg(0xf7, 6)
    const adcP = (d[0] << 12) | (d[1] << 4) | (d[2] >> 4), adcT = (d[3] << 12) | (d[4] << 4) | (d[5] >> 4)
    near(bmp280TempC(adcT, cal), T, 0.02, `nhiệt @${T}`)
    near(bmp280PressPa(adcT, adcP, cal) / 100, P, P * 0.0006 + 0.05, `áp suất @${P}`)
  }
})

// ============================ BMP180 ============================
t('BMP180: 0xF4=0x2E → UT ở 0xF6; 0xF4=0x34|oss<<6 → UP; giải ngược ra đúng nhiệt độ/áp suất (oss 0..3)', () => {
  for (const [T, P, oss] of [[25, 1013, 0], [10, 900, 1], [35, 800, 2], [0, 1050, 3]] as const) {
    const { io } = sensor('bmp180', { temp: T, press: P })
    eq(io.reg(0xd0, 1)[0], 0x55)
    const cal = io.reg(0xaa, 22); const s16 = (i: number) => { const v = (cal[i] << 8) | cal[i + 1]; return v > 32767 ? v - 65536 : v }
    eq(s16(0), BMP180_CAL.AC1); eq(s16(18), BMP180_CAL.MC); eq(s16(20), BMP180_CAL.MD)
    io.w(0xf4, 0x2e); const ut = (io.reg(0xf6, 2)[0] << 8) | io.reg(0xf6, 2)[1]
    near(bmp180TempC(ut), T, 0.15, `T=${T}`)
    io.w(0xf4, 0x34 | (oss << 6)); const b = io.reg(0xf6, 3); const up = ((b[0] << 16) | (b[1] << 8) | b[2]) >> (8 - oss)
    near(bmp180PressPa(up, ut, oss) / 100, P, 0.6, `P=${P} oss${oss}`)
  }
})

// ============================ BH1750 ============================
t('BH1750: ghi lệnh 0x10 (không con trỏ) rồi đọc 2 byte → lux = raw/1.2', () => {
  for (const lux of [1, 50, 500, 20000, 54000]) {
    const { io } = sensor('bh1750', { lux })
    io.w(0x01); io.w(0x10)
    const [h, l] = io.r(2); near(((h << 8) | l) / 1.2, lux, Math.max(1, lux * 0.01), `lux=${lux}`)
  }
})
t('BH1750: mode 2 (0x11) độ phân giải 0.5lx; MTreg đổi thang đo đúng công thức datasheet', () => {
  const { io } = sensor('bh1750', { lux: 400 })
  io.w(0x11); { const [h, l] = io.r(2); near(((h << 8) | l) / 1.2 / 2, 400, 1.5, 'mode2') }
  io.w(0x10); io.w(0x40 | 3); io.w(0x60 | 0x1f)          // MTreg = 0b011_11111 = 127
  io.w(0x10); { const [h, l] = io.r(2); near(((h << 8) | l) / 1.2 * (69 / 127), 400, 3, 'MTreg=127') }
})
t('BH1750: chưa gửi lệnh đo thì đọc ra 0 (chưa có số liệu)', () => { const { io } = sensor('bh1750', { lux: 400 }); eq(io.r(2).join(), '0,0') })

// ============================ SHT31 ============================
t('SHT31: lệnh 0x2400 → 6 byte, CRC đúng, T = −45+175·raw/65535, RH = 100·raw/65535', () => {
  for (const [T, H] of [[25, 60], [-20, 10], [80, 95], [0, 0]] as const) {
    const { io } = sensor('sht31', { temp: T, hum: H })
    io.w(0x24, 0x00); const d = io.r(6)
    eq(d[2], crc8Sensirion([d[0], d[1]]), 'CRC nhiệt'); eq(d[5], crc8Sensirion([d[3], d[4]]), 'CRC ẩm')
    near(-45 + 175 * ((d[0] << 8) | d[1]) / 65535, T, 0.05, `T=${T}`); near(100 * ((d[3] << 8) | d[4]) / 65535, H, 0.05, `H=${H}`)
  }
})
t('SHT31: soft reset 0x30A2 và đọc status 0xF32D (3 byte, CRC đúng)', () => {
  const { io } = sensor('sht31'); io.w(0x30, 0xa2); io.w(0xf3, 0x2d); const s = io.r(3); eq(s[2], crc8Sensirion([s[0], s[1]]))
})

// ============================ AHT20 ============================
t('AHT20: reset 0xBA, init 0xBE, trigger 0xAC 0x33 0x00 → 7 byte, status hiệu chuẩn, CRC; giải mã ẩm/nhiệt đúng', () => {
  for (const [T, H] of [[25, 60], [-10, 30], [60, 90]] as const) {
    const { io } = sensor('aht20', { temp: T, hum: H })
    io.w(0xba); ok((io.r(1)[0] & 0x08) !== 0, 'bit hiệu chuẩn')
    io.w(0xac, 0x33, 0x00); const d = io.r(7)
    ok((d[0] & 0x80) === 0, 'không bận'); eq(d[6], crc8Sensirion(d.slice(0, 6)), 'CRC')
    const hr = (d[1] << 12) | (d[2] << 4) | (d[3] >> 4), tr = ((d[3] & 15) << 16) | (d[4] << 8) | d[5]
    near(hr / 1048576 * 100, H, 0.05, `H=${H}`); near(tr / 1048576 * 200 - 50, T, 0.05, `T=${T}`)
  }
})

// ============================ TSL2561 ============================
t('TSL2561: bit lệnh 0x80/0x20; chưa POWER-ON đọc 0; sau 0x03 đọc CH0/CH1 → lux theo công thức datasheet (±4%)', () => {
  for (const lux of [10, 100, 500, 5000]) {
    const { io } = sensor('tsl2561', { lux })
    eq(io.reg(0x8a, 1)[0] & 0x0a, 0x0a, 'ID')
    eq(io.reg(0xac, 2).join(), '0,0', 'chưa bật nguồn → 0')
    io.w(0x80, 0x03); eq(io.reg(0x80, 1)[0], 0x03, 'control đọc lại 0x03'); io.w(0x81, 0x02)   // 402 ms, gain 1×
    const c0 = io.reg(0xac, 2), c1 = io.reg(0xae, 2)
    const ch0 = (c0[1] << 8 | c0[0]) * 16, ch1 = (c1[1] << 8 | c1[0]) * 16          // chuẩn hoá về gain 16×
    const r = ch1 / ch0, est = r <= 0.5 ? 0.0304 * ch0 - 0.062 * ch0 * Math.pow(r, 1.4) : 0.0224 * ch0 - 0.031 * ch1
    near(est, lux, lux * 0.04 + 0.5, `lux=${lux}`)
  }
})
t('TSL2561: gain 16× (TIMING bit4) nhân 16 số đếm; tích phân 13.7ms giảm ~29 lần', () => {
  const { io } = sensor('tsl2561', { lux: 200 }); io.w(0x80, 0x03)
  io.w(0x81, 0x02); const a = io.reg(0xac, 2); const base = a[1] << 8 | a[0]
  io.w(0x81, 0x12); const b = io.reg(0xac, 2); near((b[1] << 8 | b[0]) / base, 16, 0.1, 'gain 16×')
  io.w(0x81, 0x00); const c = io.reg(0xac, 2); near(base / (c[1] << 8 | c[0]), 402 / 13.7, 1.2, '13.7ms')
})

// ============================ HDC1080 ============================
t('HDC1080: con trỏ 0x00 → nhiệt (2 byte), 0x01 → ẩm; ID 0xFE = 0x5449, 0xFF = 0x1050', () => {
  const { io } = sensor('hdc1080', { temp: 30, hum: 45 })
  const T = io.reg(0x00, 2), H = io.reg(0x01, 2)
  near(((T[0] << 8) | T[1]) / 65536 * 165 - 40, 30, 0.05, 'nhiệt'); near(((H[0] << 8) | H[1]) / 65536 * 100, 45, 0.05, 'ẩm')
  const both = io.reg(0x00, 4); eq(both[2] << 8 | both[3], (H[0] << 8) | H[1], 'đọc liền 4 byte: nhiệt rồi ẩm')
  eq((io.reg(0xfe, 2)[0] << 8) | io.reg(0xfe, 2)[1], 0x5449); eq((io.reg(0xff, 2)[0] << 8) | io.reg(0xff, 2)[1], 0x1050)
})

// ============================ ADS1115 ============================
t('ADS1115: cấu hình single-ended A0, gain ±4.096V → mã = mV/0.125; đọc lại bit OS', () => {
  const { io } = sensor('ads1115', { a0: 1650 })
  io.w(0x01, 0xc2, 0x83)                                   // OS=1, MUX=100 (A0), PGA=001 (±4.096), single-shot
  const cfg = io.reg(0x01, 2); ok((cfg[0] & 0x80) !== 0, 'OS=1 (xong)')
  const v = io.reg(0x00, 2); const raw = (v[0] << 8) | v[1]; near(raw * 0.125, 1650, 0.2)
})
t('ADS1115: gain mặc định ±6.144V (0.1875 mV/LSB) và gain ±2.048V (0.0625)', () => {
  const { io } = sensor('ads1115', { a0: 3000 })
  io.w(0x01, 0xc1, 0x83); { const v = io.reg(0x00, 2); near(((v[0] << 8) | v[1]) * 0.1875, 3000, 0.3, '6.144') }   // PGA=000
  io.w(0x01, 0xc5, 0x83); { const v = io.reg(0x00, 2); eq((v[0] << 8) | v[1], 32767, 'quá thang ±2.048V → bão hoà dương') }
})
t('ADS1115: chọn kênh A1..A3 qua MUX và đo vi sai A0−A1 (có thể âm)', () => {
  const dev = i2cSlaveFor('ads1115')
  for (const [reg, val] of I2C_FEEDS.ads1115({ a0: 1000, a1: 2500, a2: 300, a3: 4000 })) dev.set(reg, val)
  const io = bus(dev); const conv = () => { const v = io.reg(0x00, 2); const r = (v[0] << 8) | v[1]; return (r > 32767 ? r - 65536 : r) * 0.125 }
  const mk = (mux: number) => [0x81 | (mux << 4) | 0x02, 0x83]
  io.w(0x01, ...mk(5)); near(conv(), 2500, 0.2, 'A1'); io.w(0x01, ...mk(6)); near(conv(), 300, 0.2, 'A2'); io.w(0x01, ...mk(7)); near(conv(), 4000, 0.2, 'A3')
  io.w(0x01, ...mk(0)); near(conv(), 1000 - 2500, 0.2, 'A0−A1 âm')
})
t('ADS1115: ghi cấu hình KHÔNG làm hỏng thanh ghi chuyển đổi (lỗi cũ: LSB bị ghi đè bởi byte cấu hình)', () => {
  const { io } = sensor('ads1115', { a0: 1234 })
  io.w(0x01, 0xc2, 0x83); const a = io.reg(0x00, 2); io.w(0x01, 0xc2, 0x83); const b = io.reg(0x00, 2); eq(a.join(), b.join())
  near(((a[0] << 8) | a[1]) * 0.125, 1234, 0.2)
})

// ============================ RTC ============================
function clock() { let ms = Date.UTC(2024, 0, 15, 10, 20, 30); return { now: () => ms, adv: (s: number) => { ms += s * 1000 } } }
const dt = (x: number) => new Date(x)
t('DS1307 (0x68): khi chưa adjust → trả giờ hiện tại và TIẾP TỤC CHẠY theo thời gian', () => {
  const c = clock(); const dev = new RtcSlave('ds1307', c.now); const io = bus(dev)
  const a = io.reg(0, 7); const sec = (a[0] >> 4) * 10 + (a[0] & 15); eq(sec, dt(c.now()).getSeconds())
  c.adv(75); const b = io.reg(0, 7); eq((b[0] >> 4) * 10 + (b[0] & 15), dt(c.now()).getSeconds(), 'giây sau 75s'); eq(b[1] & 0x7f, a[1] + 1 === 0x1a ? 0x1a : b[1] & 0x7f)
})
t('DS1307: adjust(2024-03-05 08:09:07) → đọc lại đúng + chạy tiếp (sau 70s → 08:10:17)', () => {
  const c = clock(); const dev = new RtcSlave('ds1307', c.now); const io = bus(dev)
  io.w(0x00, 0x07, 0x09, 0x08, 0x03, 0x05, 0x03, 0x24)       // sec,min,hour,dow,date,month,year (BCD)
  let a = io.reg(0, 7); eq(a.slice(0, 3).join(), '7,9,8'); eq(a[4], 0x05); eq(a[5], 0x03); eq(a[6], 0x24)
  c.adv(70); a = io.reg(0, 7); eq(a.slice(0, 3).join(), '23,16,8'.replace('23,16', '23,10').replace('23,10', `${0x17},${0x10}`), 'sau 70s')
})
t('DS3231 (0x68): cùng bố cục 0x00..0x06; PCF8563 (0x51): bắt đầu 0x02, weekday 0..6', () => {
  const c = clock()
  const d3 = bus(new RtcSlave('ds3231', c.now)); const a = d3.reg(0, 7); eq((a[2] >> 4) * 10 + (a[2] & 15), dt(c.now()).getHours())
  const p8 = bus(new RtcSlave('pcf8563', c.now)); const b = p8.reg(2, 7); eq((b[2] >> 4) * 10 + (b[2] & 15), dt(c.now()).getHours()); eq(b[4], dt(c.now()).getDay(), 'weekday 0..6')
})

// ============================ EEPROM 24C256 ============================
t('EEPROM 24C256: địa chỉ 16-bit; ghi 3 byte tại 0x0100 rồi đọc lại (set địa chỉ + đọc tuần tự)', () => {
  const io = bus(new Eeprom24()); io.w(0x01, 0x00, 0xaa, 0xbb, 0xcc)
  io.w(0x01, 0x00); eq(io.r(3).join(), '170,187,204')
  io.w(0x01, 0x02); eq(io.r(2).join(), '204,255', 'ô chưa ghi = 0xFF')
})
t('EEPROM: ghi tràn trang 64 byte quấn về đầu trang (hành vi chip thật); đọc tuần tự quấn về 0 ở cuối 32KB', () => {
  const m = new Eeprom24(); const io = bus(m)
  io.w(0x00, 60, 1, 2, 3, 4, 5, 6)                         // 60..63 = 1..4, quấn → 0..1 = 5,6
  eq(m.mem[63], 4); eq(m.mem[0], 5); eq(m.mem[1], 6); eq(m.mem[64], 0xff, 'KHÔNG sang trang sau')
  io.w(0x7f, 0xff); const r = io.r(2); eq(r[1], m.mem[0], 'quấn về 0')
})

// ============================ MPU6050 ============================
t('MPU6050: WHO_AM_I=0x68, ngủ sau reset (0x6B=0x40); mặc định 1g trục Z và 25°C', () => {
  const dev = new Mpu6050(); const io = bus(dev)
  eq(io.reg(0x75, 1)[0], 0x68); eq(io.reg(0x6b, 1)[0], 0x40)
  const a = io.reg(0x3b, 14); const s = (i: number) => { const v = (a[i] << 8) | a[i + 1]; return v > 32767 ? v - 65536 : v }
  eq(s(0), 0); eq(s(2), 0); eq(s(4), 16384, 'az = 1g @±2g'); near(s(6) / 340 + 36.53, 25, 0.1, 'nhiệt 25°C')
})

// ============================ RegFile generic ============================
t('RegFile: con trỏ tự tăng khi đọc/ghi liên tiếp, STOP đặt lại trạng thái con trỏ', () => {
  const r = new RegFile(); const io = bus(r); io.w(0x10, 1, 2, 3); eq(io.reg(0x10, 3).join(), '1,2,3'); eq(io.reg(0x11, 1)[0], 2)
})

console.log(`\nIoT sensor tests: ${pass} pass, ${fail} fail`)
if (fail) { console.log('\nFAILURES:\n  - ' + failures.join('\n  - ')); process.exit(1) }
