// Test bổ sung: RTC DS1302, GPS NMEA, WS2812, microSD, và logic hiển thị của linh kiện (wokwiMap).
import { Ds1302, Epd29, GpsUart, Hc05, Microsd, Ws2812, necSend } from '../src/pages/iot/avrDevs'
import { WOKWI_MAP, type WokwiCtx } from '../src/pages/iot/wokwiMap'
import type { CircuitPart } from '../src/pages/iot/iotModel'

let pass = 0, fail = 0
const failures: string[] = []
function t(name: string, fn: () => void) {
  try { fn(); pass++ } catch (e) { fail++; failures.push(`${name}\n      ${(e as Error).message}`) }
}
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m) }
const eq = (a: unknown, b: unknown, m = '') => { if (a !== b) throw new Error(`${m} expected ${String(b)} got ${String(a)}`) }

// ---------------------------------------------------------------- DS1302 (3 dây: CE/IO/SCLK) — master kiểu thư viện Arduino
function rtc(start: Date) {
  let now = start.getTime(); let io = 1; let slave: number | null = null
  const dev = new Ds1302(2, 3, 4, l => { slave = l }, () => io, () => now)
  const line = () => (slave === null ? 1 : slave)
  const clk = (v: number) => dev.onEdge(2, v)
  const writeByte = (b: number) => { for (let i = 0; i < 8; i++) { io = (b >> i) & 1; clk(1); clk(0) } }
  const readByte = () => { let v = 0; for (let i = 0; i < 8; i++) { v |= line() << i; clk(1); clk(0) } return v }
  const begin = () => { dev.onEdge(4, 1) }
  const end = () => { dev.onEdge(4, 0); io = 1 }
  const wr = (addr: number, v: number, ram = false) => { begin(); writeByte(0x80 | (ram ? 0x40 : 0) | (addr << 1)); writeByte(v); end() }
  const rd = (addr: number, ram = false) => {
    begin(); writeByte(0x81 | (ram ? 0x40 : 0) | (addr << 1))
    // bit đầu xuất hiện ở cạnh xuống của xung thứ 8 của lệnh: writeByte đã tạo cạnh xuống đó
    const v = readByte(); end(); return v
  }
  const burst = (n: number) => { begin(); writeByte(0xbf); const a: number[] = []; for (let i = 0; i < n; i++) a.push(readByte()); end(); return a }
  return { dev, wr, rd, burst, adv: (s: number) => { now += s * 1000 } }
}
const bcdv = (b: number) => (b >> 4) * 10 + (b & 15)
t('DS1302: đọc đơn từng thanh ghi → đúng giờ hiện tại (BCD), chạy tiếp theo thời gian', () => {
  const r = rtc(new Date(2025, 5, 7, 8, 9, 10))
  eq(bcdv(r.rd(0)), 10); eq(bcdv(r.rd(1)), 9); eq(bcdv(r.rd(2)), 8); eq(bcdv(r.rd(3)), 7); eq(bcdv(r.rd(4)), 6); eq(bcdv(r.rd(6)), 25)
  r.adv(75); eq(bcdv(r.rd(0)), 25, 'giây +75'); eq(bcdv(r.rd(1)), 10, 'phút +1')
})
t('DS1302: đọc BURST 0xBF (virtuabotixRTC): 8 byte sec,min,hour,date,month,day,year,wp', () => {
  const r = rtc(new Date(2025, 11, 31, 23, 59, 58)); const b = r.burst(8)
  eq(bcdv(b[0]), 58); eq(bcdv(b[1]), 59); eq(bcdv(b[2]), 23); eq(bcdv(b[3]), 31); eq(bcdv(b[4]), 12); eq(bcdv(b[6]), 25)
  r.adv(5); eq(bcdv(r.burst(8)[4]), 1, 'sang tháng 1'); eq(bcdv(r.burst(8)[6]), 26, 'sang năm 26')
})
t('DS1302: sketch đặt giờ (ghi các thanh ghi) → chạy tiếp từ giờ đã đặt', () => {
  const r = rtc(new Date(2025, 0, 1, 0, 0, 0))
  r.wr(7, 0x00); r.wr(0, 0x30); r.wr(1, 0x15); r.wr(2, 0x13); r.wr(3, 0x20); r.wr(4, 0x03); r.wr(6, 0x24)  // 2024-03-20 13:15:30
  eq(bcdv(r.rd(2)), 13); eq(bcdv(r.rd(6)), 24)
  r.adv(45); eq(bcdv(r.rd(0)), 15, 'giây'); eq(bcdv(r.rd(1)), 16, 'phút')
})
t('DS1302: bit CH (0x80 ở thanh ghi giây) dừng đồng hồ', () => {
  const r = rtc(new Date(2025, 0, 1, 10, 0, 0)); r.wr(7, 0); r.wr(0, 0x80 | 0x20)
  const a = r.rd(0); r.adv(30); eq(r.rd(0), a, 'đồng hồ đã dừng'); ok((a & 0x80) !== 0, 'CH vẫn =1')
})
t('DS1302: WP=1 (ghi 0x80 vào thanh ghi 7) chặn ghi các thanh ghi khác', () => {
  const r = rtc(new Date(2025, 0, 1, 10, 0, 0)); r.wr(7, 0x80); r.wr(1, 0x59); eq(bcdv(r.rd(1)), 0, 'phút không đổi')
  r.wr(7, 0x00); r.wr(1, 0x59); eq(bcdv(r.rd(1)), 59)
})
t('DS1302: 31 byte RAM (0xC0/0xC1) đọc ghi được', () => {
  const r = rtc(new Date()); r.wr(7, 0); r.wr(5, 0xa5, true); eq(r.rd(5, true), 0xa5); r.wr(0, 0x5a, true); eq(r.rd(0, true), 0x5a)
})

// ---------------------------------------------------------------- Mô phỏng thời gian
class Sched {
  now = 0
  q: { at: number; cb: () => void }[] = []
  clock = (cb: () => void, c: number) => { this.q.push({ at: this.now + c, cb }); this.q.sort((a, b) => a.at - b.at) }
  run(until: number) { while (this.q.length && this.q[0].at <= until) { const e = this.q.shift()!; this.now = e.at; e.cb() } this.now = until }
}
const nmeaOk = (s: string) => { const m = /^\$(.*)\*([0-9A-F]{2})$/.exec(s); if (!m) return false; let x = 0; for (const ch of m[1]) x ^= ch.charCodeAt(0); return x === parseInt(m[2], 16) }
t('GPS: UART 9600 8N1 (1667 chu kỳ/bit) → câu NMEA giải mã đúng và CHECKSUM đúng', () => {
  const sc = new Sched(); const log: [number, number][] = []
  new GpsUart(3, '$GNRMC,083559.00,A,1040.3374,N,10640.1431,E,0.5,147.1,181226,,,A*48\r\n$GNGGA,083559.00,1040.3374,N,10640.1431,E,1,08,1.0,32.5,M,,M,,*51\r\n',
    l => { if (!log.length || log[log.length - 1][1] !== l) log.push([sc.now, l]) }, sc.clock)
  sc.run(1667 * 10 * 175)
  // giải mã: tìm cạnh xuống (start), lấy mẫu giữa bit
  const levelAt = (t: number) => { let l = 1; for (const [tt, v] of log) { if (tt <= t) l = v; else break } return l }
  const bytes: number[] = []; let t0 = 0
  for (let k = 0; k < 160; k++) {
    const start = log.find(([tt, v]) => tt >= t0 && v === 0); if (!start) break
    let b = 0; for (let i = 0; i < 8; i++) b |= levelAt(start[0] + 1667 * (i + 1.5)) << i
    ok(levelAt(start[0] + 1667 * 9.5) === 1, 'stop bit'); bytes.push(b); t0 = start[0] + 1667 * 9.5
  }
  const text = String.fromCharCode(...bytes); const lines = text.split('\r\n').filter(Boolean)
  ok(lines.length >= 2, `chỉ giải mã được ${lines.length} câu: ${JSON.stringify(text.slice(0, 60))}`)
  for (const l of lines.slice(0, 2)) ok(nmeaOk(l), `checksum sai: ${l}`)
  ok(lines[0].startsWith('$GNRMC'), 'câu đầu RMC')
})

// ---------------------------------------------------------------- WS2812
function ws(n: number) { const out: Record<string, unknown> = {}; return { dev: new Ws2812(6, n, 0, (k, v) => { out[k] = v }), out } }
/** Gửi khung bit: 24·n bit, mỗi bit đo bằng chu kỳ mức cao; chu kỳ bit = period. */
function sendFrame(w: ReturnType<typeof ws>, grb: number[], hi0: number, hi1: number, period: number, t0 = 2000) {
  let t = t0
  for (const px of grb) for (let i = 23; i >= 0; i--) {
    const bit = (px >> i) & 1
    w.dev.onEdge(1, t); w.dev.onEdge(0, t + (bit ? hi1 : hi0)); t += period
  }
  return t
}
const grb = (r: number, g: number, b: number) => (g << 16) | (r << 8) | b
for (const [name, h0, h1, per] of [['thư viện chuẩn 16MHz (6/13 chu kỳ)', 6, 13, 20], ['bit-bang _delay_us (11/17 chu kỳ)', 11, 17, 30]] as const) {
  t(`WS2812 [${name}]: 4 LED màu khác nhau → RGB đúng thứ tự (GRB → RGB)`, () => {
    const w = ws(4); sendFrame(w, [grb(255, 0, 0), grb(0, 255, 0), grb(0, 0, 255), grb(0x12, 0x34, 0x56)], h0, h1, per)
    eq(JSON.stringify(w.out['ws:0']), JSON.stringify([0xff0000, 0x00ff00, 0x0000ff, 0x123456]))
  })
}
t('WS2812: toàn bit 0 (tắt hết) và toàn bit 1 (trắng) đều giải mã đúng', () => {
  const a = ws(2); sendFrame(a, [0, 0], 6, 13, 20); eq(JSON.stringify(a.out['ws:0']), JSON.stringify([0, 0]))
  const b = ws(2); sendFrame(b, [0xffffff, 0xffffff], 6, 13, 20); eq(JSON.stringify(b.out['ws:0']), JSON.stringify([0xffffff, 0xffffff]))
})
t('WS2812: hai khung liên tiếp (cách nhau ≥ 50µs latch) cập nhật màu mới', () => {
  const w = ws(1); let t = sendFrame(w, [grb(255, 0, 0)], 6, 13, 20); t += 1000; sendFrame(w, [grb(0, 0, 255)], 6, 13, 20, t)
  eq(JSON.stringify(w.out['ws:0']), JSON.stringify([0x0000ff]))
})
t('WS2812: khung ngắn hơn số LED khai báo được chốt khi nghỉ (latch) qua flush', () => {
  const w = ws(8); const end = sendFrame(w, [grb(1, 2, 3), grb(4, 5, 6)], 6, 13, 20); w.dev.flush(end + 1200)
  eq(JSON.stringify(w.out['ws:0']), JSON.stringify([0x010203, 0x040506]))
})

// ---------------------------------------------------------------- microSD (SPI-mode)
t('microSD: khởi tạo chuẩn CMD0→R1=0x01, CMD8→0x01+echo 0x1AA, CMD55+ACMD41 → 0x00, CMD58 OCR', () => {
  const sd = new Microsd(10)
  const cmd = (c: number, arg: number) => {
    sd.onByte(0x40 | c); sd.onByte(arg >>> 24); sd.onByte((arg >>> 16) & 255); sd.onByte((arg >>> 8) & 255); sd.onByte(arg & 255); sd.onByte(c === 0 ? 0x95 : 0x87)
    const r: number[] = []; for (let i = 0; i < 8; i++) r.push(sd.onByte(0xff)); return r.filter(x => x !== 0xff)
  }
  for (let i = 0; i < 10; i++) sd.onByte(0xff)
  eq(cmd(0, 0)[0], 0x01, 'CMD0'); const r8 = cmd(8, 0x1aa); eq(r8.join(), '1,0,0,1,170', 'CMD8')
  eq(cmd(55, 0)[0], 0x01, 'CMD55 khi còn idle'); eq(cmd(41, 0x40000000)[0], 0x00, 'ACMD41 → sẵn sàng')
  eq(cmd(58, 0)[0], 0x00, 'CMD58'); eq(cmd(17, 0).slice(0, 2).join(), '0,254', 'READ: R1 rồi token 0xFE')
})

// ---------------------------------------------------------------- IR NEC & HC-05
t('IR NEC: khung 9ms thấp + 4.5ms cao + 32 bit (562µs thấp, 562/1687µs cao) + stop; đầu ra tích cực mức thấp, rảnh = cao', () => {
  const sc = new Sched(); const log: [number, number][] = []
  necSend(0x20df10ef, l => { const v = l ?? 1; if (!log.length || log[log.length - 1][1] !== v) log.push([sc.now, v]) }, sc.clock)
  sc.run(16 * 120000)
  const us = (i: number) => (log[i + 1][0] - log[i][0]) / 16
  ok(Math.abs(us(0) - 9000) < 20 && log[0][1] === 0, 'leader thấp 9ms'); ok(Math.abs(us(1) - 4500) < 20, 'leader cao 4.5ms')
  let code = 0
  for (let b = 0; b < 32; b++) { ok(Math.abs(us(2 + b * 2) - 562) < 10, `bit ${b} mức thấp`); code |= ((us(3 + b * 2) > 1000 ? 1 : 0) << b) >>> 0 }
  eq(code >>> 0, 0x20df10ef, 'mã giải mã được'); eq(log[log.length - 1][1], 1, 'trở về idle cao')
})
t('HC-05: nhận "AT\r\n" qua RXD (9600 8N1) → trả "OK\r\n" trên TXD', () => {
  const sc = new Sched(); const tx: [number, number][] = []; let rxLvl = 1
  const dev = new Hc05(1, 2, l => { if (!tx.length || tx[tx.length - 1][1] !== l) tx.push([sc.now, l]) }, () => rxLvl, sc.clock)
  const sendByte = (b: number, at: number) => {
    const bits = [0, ...Array.from({ length: 8 }, (_, i) => (b >> i) & 1), 1]
    bits.forEach((v, i) => sc.clock(() => { rxLvl = v; if (i === 0) dev.onEdge(1, 0) }, at + i * 1667 - sc.now))
  }
  const msg = [0x41, 0x54, 0x0d, 0x0a]; msg.forEach((b, k) => sendByte(b, 1000 + k * 16670))
  sc.run(1000 + 16670 * 4 + 1667 * 60)
  const lv = (t: number) => { let l = 1; for (const [tt, v] of tx) { if (tt <= t) l = v; else break } return l }
  const out: number[] = []; let t0 = 0
  for (let k = 0; k < 4; k++) {
    const st = tx.find(([tt, v]) => tt >= t0 && v === 0); if (!st) break
    let b = 0; for (let i = 0; i < 8; i++) b |= lv(st[0] + 1667 * (i + 1.5)) << i
    out.push(b); t0 = st[0] + 1667 * 9.5
  }
  eq(JSON.stringify(out), JSON.stringify([0x4f, 0x4b, 0x0d, 0x0a]), 'OK\\r\\n')
})

// ---------------------------------------------------------------- E-paper SSD1680
t('E-paper SSD1680: đặt cửa sổ X (0x44) + con trỏ (0x4E/0x4F), ghi RAM 0x24, nhả CS → phát fb; 0x12 xoá trắng', () => {
  const out: Record<string, string> = {}; const e = new Epd29(0, (k, v) => { out[k] = v as string }, 5, 9)
  const cmd = (b: number) => e.onByte(b, 0), dat = (b: number) => e.onByte(b, 1)
  e.onCs(0); cmd(0x01); dat(0x27); dat(0x01); dat(0x00); cmd(0x11); dat(0x03)
  cmd(0x44); dat(0); dat(15); cmd(0x45); dat(0); dat(0); dat(0x27); dat(0x01)   // cả khung 16×296
  cmd(0x4e); dat(0); cmd(0x4f); dat(0); dat(0); cmd(0x24)
  for (let i = 0; i < 16 * 296; i++) dat(i % 2 ? 0x00 : 0xff)
  e.onCs(1)
  ok(out['epd:0']?.length === 16 * 296 * 2, 'fb hex đủ dài'); ok(out['epd:0'].startsWith('ff00ff00'), 'hai byte đầu đúng')
  const again: Record<string, string> = {}; const e2 = new Epd29(0, (k, v) => { again[k] = v as string }, 5, 9)
  e2.onCs(0); e2.onByte(0x12, 0); e2.onCs(1)                                    // SW reset không phát fb (chưa ghi)
  ok(!('epd:0' in again), 'reset không phát fb bẩn')
})
t('E-paper: byte rơi ngoài cửa sổ X không ghi (giới hạn xe); xoay vòng hàng khi đầy X', () => {
  const fb: Record<string, string> = {}; const e = new Epd29(0, (k, v) => { fb[k] = v as string }, 5, 9)
  e.onCs(0); e.onByte(0x44, 0); e.onByte(0, 1); e.onByte(1, 1)                  // cửa sổ 2 cột
  e.onByte(0x4e, 0); e.onByte(0, 1); e.onByte(0x4f, 0); e.onByte(0, 1); e.onByte(0, 1)
  e.onByte(0x24, 0); for (const b of [0xaa, 0xbb, 0xcc, 0xdd]) e.onByte(b, 1)   // 4 byte → 2 hàng
  e.onCs(1); const h = fb['epd:0']
  eq(h.slice(0, 4), 'aabb', 'hàng 0'); eq(h.slice(32, 36), 'ccdd', 'hàng 1'); ok(h.slice(4, 32).split('').every(c => c === 'f'), 'còn lại trắng')
})

// ---------------------------------------------------------------- Logic hiển thị của linh kiện (wokwiMap)
function ctx(type: string, levels: Record<string, number | null>, over: Partial<WokwiCtx> = {}, props: Record<string, unknown> = {}): WokwiCtx {
  const part: CircuitPart = { id: 'p', type, x: 0, y: 0, props }
  return {
    part, running: true, lvl: id => (id in levels ? levels[id] : null), pwm: () => null, gpio: () => null, pinState: () => null,
    dev: () => undefined, down: () => false, wired: id => id in levels, ...over,
  }
}
const attrs = (type: string, c: WokwiCtx) => WOKWI_MAP[type].attrs!(c) as Record<string, number[] | number | boolean>
t('7 đoạn cathode chung: đoạn CAO + COM THẤP mới sáng; COM để hở hoặc CAO thì tắt', () => {
  const on = attrs('seg7', ctx('seg7', { A: 1, B: 1, C: 0, D: 0, E: 0, F: 0, G: 0, COM: 0 })).values as number[]
  eq(on.join(), '1,1,0,0,0,0,0')
  eq((attrs('seg7', ctx('seg7', { A: 1, COM: null }, { wired: () => false })).values as number[]).join(), '0,0,0,0,0,0,0', 'COM hở')
  eq((attrs('seg7', ctx('seg7', { A: 1, COM: 1 })).values as number[])[0], 0, 'COM cao')
})
t('7 đoạn anode chung: đoạn THẤP + COM CAO mới sáng', () => {
  const v = attrs('seg7', ctx('seg7', { A: 0, B: 1, COM: 1 }, {}, { common: 'anode' })).values as number[]
  eq(v[0], 1); eq(v[1], 0)
})
t('7 đoạn ×4 (cathode): chọn chữ số bằng mức THẤP; chữ số mức cao thì không sáng', () => {
  const lv: Record<string, number> = { A: 1, B: 1, C: 1, D: 1, E: 1, F: 1, G: 1, DP: 0, D1: 0, D2: 1, D3: 1, D4: 1 }
  const v = attrs('seg7-4', ctx('seg7-4', lv)).values as number[]
  eq(v.slice(0, 8).join(), '1,1,1,1,1,1,1,0', 'chữ số 1 hiện số 8'); eq(v.slice(8, 32).every(x => x === 0), true, 'ba chữ số còn lại tắt')
})
t('LED RGB catot chung: kênh sáng chỉ khi chân C nối và không ở mức cao', () => {
  const a = attrs('rgb-led', ctx('rgb-led', { R: 1, G: 0, B: 1, C: 0 })); eq(a.ledRed, 1); eq(a.ledGreen, 0); eq(a.ledBlue, 1)
  const b = attrs('rgb-led', ctx('rgb-led', { R: 1, G: 1, B: 1, C: 1 })); eq(b.ledRed, 0, 'C cao → không có dòng')
  const c = attrs('rgb-led', ctx('rgb-led', { R: 1 }, { wired: id => id === 'R' })); eq(c.ledRed, 0, 'C hở → không sáng')
})
t('LED thanh 10 đoạn: cần anode CAO và catot THẤP; ưu tiên dòng thật từ bộ giải', () => {
  const v = attrs('led-bar', ctx('led-bar', { A1: 1, K1: 0, A2: 1, K2: 1, A3: 1 }, { wired: id => id !== 'K3' })).values as number[]
  eq(v[0], 1); eq(v[1], 0, 'catot cao'); eq(v[2], 0, 'catot hở')
  const elec = { ledState: new Map([['p:1', 'ok'], ['p:2', 'off']]), elemI: new Map([['p:1', 5], ['p:2', 0]]) }
  const w = attrs('led-bar', ctx('led-bar', { A1: 1, K1: 0 }, { elec })).values as number[]
  eq(w[0], 0.5, 'độ sáng ∝ dòng'); eq(w[1], 0)
})
t('LED: độ sáng liên tục theo dòng; cháy khi quá dòng; tắt khi ngược cực', () => {
  const mk = (i: number, st: string) => attrs('led', ctx('led', {}, { elec: { ledState: new Map([['p:A', st]]), elemI: new Map([['p:A', i]]) } }, { color: 'red' }))
  const a = mk(5, 'ok'); eq(a.value, true); eq(a.brightness, 0.5)
  eq(mk(0.4, 'dim').brightness, 0.12, 'sàn 12%'); eq(mk(30, 'burn').brightness, 1); eq(mk(0, 'off').value, false)
})
t('Servo: xung 1500µs → giữa (0°), 544µs → −90°, 2400µs → +90° (thư viện Servo.write)', () => {
  const at = (us: number) => attrs('servo', ctx('servo', { SIG: 1 }, { pwm: () => ({ freq: 50, duty: us / 20000 }) })).angle as number
  ok(Math.abs(at(1472)) < 0.6, `giữa ≈ 0: ${at(1472)}`); ok(Math.abs(at(544) + 90) < 0.1, '544µs'); ok(Math.abs(at(2400) - 90) < 0.1, '2400µs'); eq(at(100), -90, 'kẹp')
})

console.log(`\nIoT device tests (2): ${pass} pass, ${fail} fail`)
if (fail) { console.log('\nFAILURES:\n  - ' + failures.join('\n  - ')); process.exit(1) }
