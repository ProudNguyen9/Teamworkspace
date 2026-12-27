// Test các ngoại vi giao thức (decode trong trình duyệt) bằng cách bơm đúng chuỗi byte như thư viện Arduino thật.
import { Dht22, Ds18b20, Hcsr04, Hx711, Max7219, Pcd8544, PcfLcd, Ssd1306, St7735, Tm1637 } from '../src/pages/iot/avrDevs'

let pass = 0, fail = 0
const failures: string[] = []
function t(name: string, fn: () => void) {
  try { fn(); pass++ } catch (e) { fail++; failures.push(`${name}\n      ${(e as Error).message}`) }
}
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m) }
const eq = (a: unknown, b: unknown, m = '') => { if (a !== b) throw new Error(`${m} expected ${String(b)} got ${String(a)}`) }
const unhex = (h: string) => Uint8Array.from(h.match(/../g)!.map(x => parseInt(x, 16)))

// ---------------------------------------------------------------- SSD1306 (I2C 0x3C)
function ssd() {
  const last: Record<string, unknown> = {}
  const dev = new Ssd1306(0, (k, v) => { last[k] = v })
  const tx = (...bytes: number[]) => { for (const b of bytes) dev.write(b); dev.onStop() }
  const cmds = (...c: number[]) => tx(0x00, ...c)
  const data = (arr: ArrayLike<number>) => { for (let i = 0; i < arr.length; i += 16) tx(0x40, ...Array.from(arr as number[]).slice(i, i + 16)) }
  return { dev, last, tx, cmds, data, frame: () => unhex(last['disp:0'] as string) }
}
const ADAFRUIT_INIT = [0xae, 0xd5, 0x80, 0xa8, 0x3f, 0xd3, 0x00, 0x40, 0x8d, 0x14, 0x20, 0x00, 0xa1, 0xc8, 0xda, 0x12, 0x81, 0xcf, 0xd9, 0xf1, 0xdb, 0x40, 0xa4, 0xa6, 0xaf]
t('SSD1306: màn tắt trước 0xAF → trắng/đen hoàn toàn (không hiện dữ liệu)', () => {
  const s = ssd(); s.cmds(0x21, 0, 127, 0x22, 0, 7); s.data(new Uint8Array(1024).fill(0xff))
  ok(s.frame().every(b => b === 0), 'màn chưa bật phải tối')
})
t('SSD1306: Adafruit init + display(): 1024 byte đổ đủ 8 page (chế độ địa chỉ ngang, tự sang page kế)', () => {
  const s = ssd(); s.cmds(...ADAFRUIT_INIT)
  const src = Uint8Array.from({ length: 1024 }, (_, i) => (i * 7 + 3) & 0xff)
  s.cmds(0x21, 0, 127, 0x22, 0, 7); s.data(src)
  eq(s.dev.fb[5 * 128 + 3], src[5 * 128 + 3], 'page 5 col 3'); eq(s.dev.fb[7 * 128 + 127], src[1023], 'ô cuối')
  for (let i = 0; i < 1024; i++) if (s.dev.fb[i] !== src[i]) throw new Error(`fb[${i}] lệch`)
})
t('SSD1306: ảnh phát ra thẳng như bộ nhớ khi A1+C8 (cấu hình Adafruit)', () => {
  const s = ssd(); s.cmds(...ADAFRUIT_INIT)
  const src = Uint8Array.from({ length: 1024 }, (_, i) => (i * 13 + 1) & 0xff)
  s.cmds(0x21, 0, 127, 0x22, 0, 7); s.data(src)
  const f = s.frame(); for (let i = 0; i < 1024; i++) if (f[i] !== src[i]) throw new Error(`frame[${i}] ${f[i]} != ${src[i]}`)
})
t('SSD1306: cửa sổ con (cột 10..19, page 2..3) quấn đúng trong cửa sổ', () => {
  const s = ssd(); s.cmds(...ADAFRUIT_INIT); s.cmds(0x21, 10, 19, 0x22, 2, 3)
  s.data(Uint8Array.from({ length: 40 }, (_, i) => i + 1))
  // 40 byte = 2 vòng × 20 ô: vòng 2 ghi đè vòng 1 → byte 21..40
  eq(s.dev.fb[2 * 128 + 10], 21); eq(s.dev.fb[2 * 128 + 19], 30); eq(s.dev.fb[3 * 128 + 10], 31); eq(s.dev.fb[3 * 128 + 19], 40)
  eq(s.dev.fb[2 * 128 + 9], 0, 'ngoài cửa sổ không bị ghi'); eq(s.dev.fb[2 * 128 + 20], 0)
})
t('SSD1306: page addressing (U8g2): B0|page, cột 0x00/0x10, ghi không nhảy page', () => {
  const s = ssd(); s.cmds(0xaf, 0xa1, 0xc8)
  s.cmds(0xb3, 0x02, 0x11); s.data(new Uint8Array([9, 8, 7]))
  eq(s.dev.fb[3 * 128 + 0x12], 9, 'cột = 0x12'); eq(s.dev.fb[3 * 128 + 0x14], 7)
  s.cmds(0xb3, 0x00, 0x10); s.data(new Uint8Array(130).fill(5))
  eq(s.dev.fb[4 * 128], 0, 'page mode: tràn cột KHÔNG sang page 4')
})
t('SSD1306: lệnh có tham số (0x8D,0x14 / 0xD5,0x80 / 0x81,0xCF) không làm hỏng con trỏ cột', () => {
  const s = ssd(); s.cmds(0xaf, 0x20, 0x00, 0x21, 5, 127, 0x22, 0, 7)
  s.cmds(0x8d, 0x14, 0xda, 0x12, 0xd5, 0x80, 0x81, 0xcf)
  s.data(new Uint8Array([0xaa]))
  eq(s.dev.fb[5], 0xaa, 'byte đầu phải ở cột 5')
})
t('SSD1306: đảo màu 0xA7 và bật toàn bộ 0xA5', () => {
  const s = ssd(); s.cmds(0xaf, 0xa1, 0xc8, 0x20, 0x00, 0x21, 0, 127, 0x22, 0, 7); s.data(new Uint8Array(1024).fill(0x0f))
  s.cmds(0xa7); ok(s.frame().every(b => b === 0xf0), 'invert'); s.cmds(0xa6); ok(s.frame().every(b => b === 0x0f), 'normal')
  s.cmds(0xa5); ok(s.frame().every(b => b === 0xff), 'all on'); s.cmds(0xa4, 0xae); ok(s.frame().every(b => b === 0), 'off')
})
t('SSD1306: lật dọc/ngang khi sketch dùng A0/C0 (xoay 180° so với cấu hình Adafruit)', () => {
  const s = ssd(); s.cmds(0xaf, 0xa0, 0xc0, 0x20, 0x00, 0x21, 0, 127, 0x22, 0, 7)
  const src = new Uint8Array(1024); src[0] = 0x01     // pixel góc trên-trái trong bộ nhớ
  s.data(src); const f = s.frame()
  eq(f[7 * 128 + 127], 0x80, 'trên-trái ↔ dưới-phải')
})
t('SSD1306: control byte Co=1 (0x80/0xC0) – mỗi byte kèm control riêng', () => {
  const s = ssd(); s.tx(0x80, 0xaf, 0x80, 0x20, 0x80, 0x00, 0x80, 0x21, 0x80, 3, 0x80, 127)
  s.tx(0xc0, 0x55)
  eq(s.dev.fb[3], 0x55); ok(s.dev.on, 'màn đã bật')
})

// ---------------------------------------------------------------- LCD1602 qua PCF8574 (LiquidCrystal_I2C)
function lcd() {
  const last: Record<string, unknown> = {}
  const dev = new PcfLcd(0, (k, v) => { last[k] = v })
  const BL = 0x08
  const nib = (n: number, rs: number) => { const d = (n << 4) | BL | rs; dev.write(d | 0x04); dev.write(d & ~0x04) }
  const send = (v: number, rs: number) => { nib(v >> 4, rs); nib(v & 15, rs) }
  const cmd = (v: number) => send(v, 0), chr = (c: string) => send(c.charCodeAt(0), 1)
  const init = () => { nib(3, 0); nib(3, 0); nib(3, 0); nib(2, 0); cmd(0x28); cmd(0x0c); cmd(0x01); cmd(0x06) }
  const text = (s: string) => { for (const c of s) chr(c) }
  const rows = () => { dev.onStop(); const v = last['lcd:0'] as { l0: string; l1: string }; return [Buffer.from(v.l0, 'hex').toString('latin1'), Buffer.from(v.l1, 'hex').toString('latin1')] }
  return { dev, nib, send, cmd, chr, init, text, rows }
}
t('LCD1602: init 4-bit chuẩn + in "Hello" dòng 1 và "World" dòng 2', () => {
  const l = lcd(); l.init(); l.text('Hello'); l.cmd(0x80 | 0x40); l.text('World')
  const [a, b] = l.rows(); eq(a, 'Hello           '); eq(b, 'World           ')
})
t('LCD1602: xoá 0x01 và về đầu 0x02', () => {
  const l = lcd(); l.init(); l.text('ABC'); l.cmd(0x01); l.text('Z'); eq(l.rows()[0], 'Z               ')
  l.cmd(0x02); l.text('Q'); eq(l.rows()[0].slice(0, 2), 'Q ')
})
t('LCD1602: display off (0x08) ẩn nội dung, on (0x0C) hiện lại', () => {
  const l = lcd(); l.init(); l.text('Hi'); l.cmd(0x08); eq(l.rows()[0], ' '.repeat(16)); l.cmd(0x0c); eq(l.rows()[0].slice(0, 2), 'Hi')
})
t('LCD1602: ký tự sau lệnh set cursor đúng cột (setCursor(5,0))', () => {
  const l = lcd(); l.init(); l.cmd(0x80 | 5); l.text('X'); eq(l.rows()[0], '     X          ')
})
t('LCD1602: scrollDisplayLeft (0x18) dịch cả màn 1 ô', () => {
  const l = lcd(); l.init(); l.text('ABCDEFGHIJKLMNOP'); l.cmd(0x18); eq(l.rows()[0].slice(0, 4), 'BCDE')
})
t('LCD1602: createChar (CGRAM 0x40) không làm hỏng DDRAM; ghi mã 0 hiện ký tự tuỳ biến', () => {
  const l = lcd(); l.init(); l.text('A'); l.cmd(0x40); for (let i = 0; i < 8; i++) l.send(0x1f, 1); l.cmd(0x80 | 1); l.send(0, 1)
  const [a] = l.rows(); eq(a.charCodeAt(0), 65, 'A còn nguyên'); eq(a.charCodeAt(1), 0, 'ô 1 = ký tự tuỳ biến #0')
})
t('LCD1602: entry mode giảm (0x04) ghi lùi', () => {
  const l = lcd(); l.init(); l.cmd(0x04); l.cmd(0x80 | 5); l.text('AB'); eq(l.rows()[0].slice(4, 6), 'BA')
})
t('LCD1602: dòng 2 địa chỉ 0x40 độc lập dòng 1', () => {
  const l = lcd(); l.init(); l.cmd(0xc0); l.text('Line2'); const [a, b] = l.rows(); eq(a.trim(), ''); eq(b.slice(0, 5), 'Line2')
})
t('LCD1602: nửa byte đầu (reset 8-bit 0x30 ×3) không in ký tự rác', () => {
  const l = lcd(); l.nib(3, 0); l.nib(3, 0); l.nib(3, 0); l.nib(2, 0); l.cmd(0x28); l.cmd(0x0c); eq(l.rows()[0], ' '.repeat(16))
})

// ---------------------------------------------------------------- Nokia 5110 PCD8544
function pcd() {
  const last: Record<string, unknown> = {}
  const dev = new Pcd8544(0, (k, v) => { last[k] = v }, 10, 9)
  const cmd = (v: number) => dev.onByte(v, 0), dat = (v: number) => dev.onByte(v, 1)
  return { dev, cmd, dat, frame: () => { dev.flush(); return unhex(last['pcd:0'] as string) } }
}
t('PCD8544: Adafruit display(): với mỗi bank gửi Y=0x40|b, X=0x80, 84 byte → fb[b*84+x]', () => {
  const p = pcd(); p.cmd(0x21); p.cmd(0xbf); p.cmd(0x04); p.cmd(0x14); p.cmd(0x20); p.cmd(0x0c)
  const src = Uint8Array.from({ length: 504 }, (_, i) => (i * 5 + 1) & 0xff)
  for (let b = 0; b < 6; b++) { p.cmd(0x40 | b); p.cmd(0x80); for (let x = 0; x < 84; x++) p.dat(src[b * 84 + x]) }
  const f = p.frame(); for (let i = 0; i < 504; i++) if (f[i] !== src[i]) throw new Error(`fb[${i}] ${f[i]} != ${src[i]} (bank ${Math.floor(i / 84)} col ${i % 84})`)
})
t('PCD8544: đặt X=0x80|20, Y=0x40|3 rồi ghi → fb[3*84+20]; ghi tràn hàng sang bank kế', () => {
  const p = pcd(); p.cmd(0x20); p.cmd(0x0c); p.cmd(0x40 | 3); p.cmd(0x80 | 20); p.dat(0xaa)
  const f = p.frame(); eq(f[3 * 84 + 20], 0xaa)
  p.cmd(0x40 | 3); p.cmd(0x80 | 83); p.dat(1); p.dat(2); const g = p.frame(); eq(g[3 * 84 + 83], 1); eq(g[4 * 84 + 0], 2, 'tràn → bank 4 cột 0')
})
t('PCD8544: lệnh mở rộng H=1 (Vop 0xB0|…) không bị hiểu là địa chỉ X', () => {
  const p = pcd(); p.cmd(0x21); p.cmd(0xb8); p.cmd(0x20); p.cmd(0x0c); p.dat(7)
  eq(p.frame()[0], 7, 'ghi tại cột 0 (Vop không đổi con trỏ)')
})
t('PCD8544: chế độ đảo (0x0D) và blank (0x08) và all-on (0x09)', () => {
  const p = pcd(); p.cmd(0x20); p.cmd(0x0c); p.dat(0x0f)
  p.cmd(0x0d); eq(p.frame()[0], 0xf0, 'inverse'); p.cmd(0x08); eq(p.frame()[0], 0, 'blank'); p.cmd(0x09); eq(p.frame()[0], 0xff, 'all on')
})

// ---------------------------------------------------------------- MAX7219
function mtx() {
  const last: Record<string, unknown> = {}
  const dev = new Max7219(0, (k, v) => { last[k] = v }, 10)
  const frame = (reg: number, val: number) => { dev.onByte(reg); dev.onByte(val); dev.onCs(1) }
  return { dev, frame, rows: () => last['mtx:0'] as number[] }
}
t('MAX7219: sau khi cấp nguồn ở chế độ shutdown → không hiển thị cho tới khi gửi 0x0C,1', () => {
  const m = mtx(); m.frame(1, 0xff); m.frame(2, 0x81); ok(m.rows().every(r => r === 0), 'phải tối')
  m.frame(0x0c, 1); eq(m.rows()[0], 0xff); eq(m.rows()[1], 0x81)
})
t('MAX7219: display-test 0x0F,1 sáng hết; 0x0F,0 trở lại ảnh cũ', () => {
  const m = mtx(); m.frame(0x0c, 1); m.frame(1, 0x18); m.frame(0x0f, 1); ok(m.rows().every(r => r === 0xff), 'all on')
  m.frame(0x0f, 0); eq(m.rows()[0], 0x18)
})
t('MAX7219: scan limit 0x0B,3 chỉ hiện 4 hàng đầu', () => {
  const m = mtx(); m.frame(0x0c, 1); for (let r = 1; r <= 8; r++) m.frame(r, 0xff); m.frame(0x0b, 3)
  eq(m.rows().filter(x => x === 0xff).length, 4)
})
t('MAX7219: khung dài hơn 16 bit (chuỗi nhiều module): chỉ 16 bit CUỐI được chốt', () => {
  const m = mtx(); m.frame(0x0c, 1)
  m.dev.onByte(1); m.dev.onByte(0xaa); m.dev.onByte(1); m.dev.onByte(0x55); m.dev.onCs(1)
  eq(m.rows()[0], 0x55)
})
t('MAX7219: CS không lên cao thì chưa chốt (khung dở dang bị huỷ)', () => {
  const m = mtx(); m.frame(0x0c, 1); m.dev.onByte(1); m.dev.onCs(1); eq(m.rows()[0], 0, 'chưa đủ 16 bit')
})

// ---------------------------------------------------------------- ST7735 / ILI9341
function tft(w: number, h: number) {
  const last: Record<string, unknown> = {}
  const dev = new St7735(0, (k, v) => { last[k] = v }, 10, 9, w, h)
  const cmd = (c: number, ...a: number[]) => { dev.onByte(c, 0); for (const b of a) dev.onByte(b, 1) }
  const win = (x0: number, y0: number, x1: number, y1: number) => { cmd(0x2a, x0 >> 8, x0 & 255, x1 >> 8, x1 & 255); cmd(0x2b, y0 >> 8, y0 & 255, y1 >> 8, y1 & 255); cmd(0x2c) }
  const px = (c: number) => { dev.onByte(c >> 8, 1); dev.onByte(c & 255, 1) }
  return { dev, cmd, win, px }
}
t('ST7735 rot0 (MADCTL 0xC0): pixel logic (3,5) nằm đúng (3,5) trên module', () => {
  const s = tft(128, 160); s.cmd(0x36, 0xc0); s.win(3, 5, 3, 5); s.px(0xf800)
  eq(s.dev.fb[5 * 128 + 3], 0xf800)
})
t('ST7735: tô đầy cửa sổ 10×4 đúng số pixel và thứ tự hàng trước', () => {
  const s = tft(128, 160); s.cmd(0x36, 0xc0); s.win(20, 30, 29, 33)
  for (let i = 0; i < 40; i++) s.px(0x001f + i)
  eq(s.dev.fb[30 * 128 + 20], 0x001f); eq(s.dev.fb[30 * 128 + 29], 0x001f + 9); eq(s.dev.fb[31 * 128 + 20], 0x001f + 10); eq(s.dev.fb[33 * 128 + 29], 0x001f + 39)
  eq(s.dev.fb[34 * 128 + 20], 0, 'ngoài cửa sổ')
})
t('ST7735 rot1 (MADCTL 0xA0, landscape 160×128): x tới 159 KHÔNG quấn vòng; module vật lý xoay 90°', () => {
  const s = tft(128, 160); s.cmd(0x36, 0xa0); s.win(150, 10, 150, 10); s.px(0x07e0)
  // logic (150,10) → mv: c=10,r=150; my: r=159-150=9; px=127-10=117, py=159-9=150
  eq(s.dev.fb[150 * 128 + 117], 0x07e0)
  let n = 0; for (const v of s.dev.fb) if (v) n++; eq(n, 1, 'chỉ 1 pixel được ghi')
})
t('ST7735: toạ độ vượt ngoài màn bị cắt, không ghi đè vòng sang dòng đầu', () => {
  const s = tft(128, 160); s.cmd(0x36, 0xc0); s.win(126, 0, 129, 0); for (let i = 0; i < 4; i++) s.px(0xffff)
  let n = 0; for (const v of s.dev.fb) if (v) n++; eq(n, 2, 'chỉ 2 pixel nằm trong 128 cột')
})
t('ILI9341 rot0 (MADCTL 0x48): (7,9) → (7,9) ; rot3 (0xE8): xoay -90° đúng công thức', () => {
  const a = tft(240, 320); a.cmd(0x36, 0x48); a.win(7, 9, 7, 9); a.px(0x1234); eq(a.dev.fb[9 * 240 + 7], 0x1234)
  const b = tft(240, 320); b.cmd(0x36, 0xe8); b.win(7, 9, 7, 9); b.px(0x1234); eq(b.dev.fb[(319 - 7) * 240 + 9], 0x1234)
})
t('ILI9341 rot1 (MADCTL 0x28): landscape 320×240 ghi được x=300', () => {
  const s = tft(240, 320); s.cmd(0x36, 0x28); s.win(300, 5, 300, 5); s.px(0xbeef)
  let n = 0; for (const v of s.dev.fb) if (v) n++; eq(n, 1)
})
t('ILI9341: thứ tự màu — bit BGR=1 (0x08) hiển thị đúng; thiếu bit thì đỏ↔xanh đổi chỗ', () => {
  const a = tft(240, 320); a.cmd(0x36, 0x48); a.win(0, 0, 0, 0); a.px(0xf800); eq(a.dev.fb[0], 0xf800)
  const b = tft(240, 320); b.cmd(0x36, 0x40); b.win(0, 0, 0, 0); b.px(0xf800); eq(b.dev.fb[0], 0x001f)
})

// ---------------------------------------------------------------- Mô phỏng thời gian cho thiết bị 1 dây / GPIO
const US = 16   // chu kỳ CPU/µs (16 MHz)
class Bus {
  now = 0
  private q: { at: number; cb: () => void }[] = []
  slave: number | null = null          // mức slave đang kéo (null = thả)
  master: number | null = null         // mức master đang kéo (null = thả)
  log: [number, number][] = []         // [thời điểm, mức đường dây]
  clock = (cb: () => void, c: number) => { this.q.push({ at: this.now + c, cb }); this.q.sort((a, b) => a.at - b.at) }
  drv = (l: number | null) => { this.slave = l; this.sample() }
  level() { return this.master === 0 || this.slave === 0 ? 0 : 1 }
  private sample() { const l = this.level(); if (!this.log.length || this.log[this.log.length - 1][1] !== l) this.log.push([this.now, l]) }
  setMaster(l: number | null) { this.master = l; this.sample() }
  advance(cyc: number) {
    const end = this.now + cyc
    while (this.q.length && this.q[0].at <= end) { const e = this.q.shift()!; this.now = e.at; e.cb(); this.sample() }
    this.now = end
  }
}

t('DHT22: gói 40 bit đúng: ẩm×10, nhiệt×10, checksum; nhiệt độ âm dùng bit dấu', () => {
  for (const [temp, hum] of [[25.3, 61.7], [-5.5, 40], [80, 100], [0, 0]] as const) {
    const bus = new Bus(); const dev = new Dht22(4, () => ({ t: temp, h: hum }), bus.drv, bus.clock)
    bus.setMaster(0); dev.onEdge(0, bus.now); bus.advance(1200 * US)
    bus.setMaster(null); bus.log.length = 0; const t0 = bus.now; dev.onEdge(1, bus.now); bus.advance(6000 * US)
    // giải mã từ nhật ký: các xung cao sau 2 xung response
    const hi: number[] = []
    for (let i = 0; i < bus.log.length - 1; i++) if (bus.log[i][1] === 1) hi.push((bus.log[i + 1][0] - bus.log[i][0]) / US)
    const r = hi.findIndex(d => d > 75)          // xung response ~80µs, sau đó 40 bit
    ok(r >= 0 && hi.length >= r + 41, `chỉ có ${hi.length} xung cao`); void t0
    const bits = hi.slice(r + 1, r + 41).map(d => (d > 50 ? 1 : 0))
    const byte = (k: number) => bits.slice(k * 8, k * 8 + 8).reduce((a, b) => (a << 1) | b, 0)
    const H = (byte(0) << 8) | byte(1), T = (byte(2) << 8) | byte(3)
    eq(H, Math.round(hum * 10), `ẩm @${temp}/${hum}`)
    eq(T & 0x8000 ? -(T & 0x7fff) : T, Math.round(temp * 10), `nhiệt @${temp}`)
    eq(byte(4), (byte(0) + byte(1) + byte(2) + byte(3)) & 0xff, 'checksum')
  }
})
t('DHT22: xung start < 0.8ms (nhiễu) không kích hoạt phản hồi', () => {
  const bus = new Bus(); const dev = new Dht22(4, () => ({ t: 20, h: 50 }), bus.drv, bus.clock)
  bus.setMaster(0); dev.onEdge(0, bus.now); bus.advance(300 * US); bus.setMaster(null); bus.log.length = 0; dev.onEdge(1, bus.now); bus.advance(6000 * US)
  eq(bus.log.length, 0)
})

t('HC-SR04: ECHO cao đúng cự ly×58µs sau ~300µs (đo 12cm, 100cm, 400cm; kẹp 2..400)', () => {
  for (const [cm, want] of [[12, 12], [100, 100], [400, 400], [1, 2], [900, 400]] as const) {
    const bus = new Bus(); const dev = new Hcsr04(7, 8, () => cm, bus.drv, bus.clock)
    bus.log.length = 0
    dev.onEdge(7, 1, bus.now); bus.advance(12 * US); dev.onEdge(7, 0, bus.now); const t0 = bus.now
    bus.advance(30000 * US)
    const rise = bus.log.find(e => e[1] === 1), fall = bus.log.find((e, i) => i > 0 && e[1] === 0 && bus.log[i - 1][1] === 1)
    ok(rise && fall, 'không có xung echo')
    const us = (fall![0] - rise![0]) / US
    ok(Math.abs(us / 58 - want) < 0.6, `echo ${us.toFixed(0)}µs → ${(us / 58).toFixed(1)}cm, cần ${want}cm`)
    ok(Math.abs((rise![0] - t0) / US - 300) < 5, 'trễ phát ~300µs')
  }
})
t('HC-SR04: xung TRIG < 8µs bị bỏ qua', () => {
  const bus = new Bus(); const dev = new Hcsr04(7, 8, () => 50, bus.drv, bus.clock); bus.log.length = 0
  dev.onEdge(7, 1, bus.now); bus.advance(3 * US); dev.onEdge(7, 0, bus.now); bus.advance(30000 * US); eq(bus.log.length, 0)
})

// Master 1-wire kiểu thư viện OneWire (Arduino): thời gian chuẩn
function oneWire(bus: Bus, dev: Ds18b20) {
  const edge = (v: number) => dev.onEdge(v, bus.now)
  const low = (us: number) => { bus.setMaster(0); edge(0); bus.advance(us * US) }
  const rel = () => { bus.setMaster(null); edge(1) }
  const reset = () => { low(480); rel(); bus.advance(70 * US); const present = bus.level() === 0; bus.advance(410 * US); return present }
  const w1 = () => { low(10); rel(); bus.advance(55 * US) }
  const w0 = () => { low(65); rel(); bus.advance(5 * US) }
  const write = (b: number) => { for (let i = 0; i < 8; i++) ((b >> i) & 1 ? w1() : w0()) }
  const rbit = () => { low(3); rel(); bus.advance(10 * US); const v = bus.level(); bus.advance(53 * US); return v }
  const read = () => { let v = 0; for (let i = 0; i < 8; i++) v |= rbit() << i; return v }
  return { reset, write, read }
}
function ds18(temp: number) {
  const bus = new Bus(); const dev = new Ds18b20(5, () => temp, bus.drv, bus.clock)
  return { bus, ow: oneWire(bus, dev) }
}
function readTemp(temp: number) {
  const { ow } = ds18(temp)
  ok(ow.reset(), 'không có xung presence'); ow.write(0xcc); ow.write(0x44)
  ok(ow.reset(), 'presence lần 2'); ow.write(0xcc); ow.write(0xbe)
  const pad = Array.from({ length: 9 }, () => ow.read())
  return pad
}
t('DS18B20: reset → presence; 0xCC 0x44 0xCC 0xBE → scratchpad 9 byte, CRC8 đúng, 25.0625°C', () => {
  const pad = readTemp(25.0625)
  let raw = (pad[1] << 8) | pad[0]; if (raw & 0x8000) raw -= 0x10000
  eq(raw / 16, 25.0625)
  let crc = 0; for (const b of pad.slice(0, 8)) { let x = b ^ crc; for (let i = 0; i < 8; i++) x = (x & 1) ? (x >> 1) ^ 0x8c : x >> 1; crc = x }
  eq(pad[8], crc, 'CRC8'); eq(pad[4], 0x7f, 'cấu hình 12-bit')
})
t('DS18B20: nhiệt độ âm (−10.125°C) mã hoá bù 2 đúng', () => {
  const pad = readTemp(-10.125); let raw = (pad[1] << 8) | pad[0]; if (raw & 0x8000) raw -= 0x10000
  eq(raw / 16, -10.125)
})
t('DS18B20: 85°C ở vài giá trị biên (0, 100, 125) đọc lại đúng', () => {
  for (const tc of [0, 100, 125, -55]) { const pad = readTemp(tc); let raw = (pad[1] << 8) | pad[0]; if (raw & 0x8000) raw -= 0x10000; eq(raw / 16, tc, `T=${tc}`) }
})

// TM1637 — master bit-bang như thư viện TM1637Display
function tm() {
  const out: Record<string, unknown> = {}
  let dioDrive: number | null = null
  const dev = new Tm1637(2, 3, 0, (k, v) => { out[k] = v }, l => { dioDrive = l })
  let clk = 1, dio = 1
  const setClk = (v: number) => { clk = v; dev.onEdge(2, v) }
  const setDio = (v: number) => { dio = v; dev.onEdge(3, v) }
  void clk; void dio
  const start = () => { setDio(1); setClk(1); setDio(0) }
  const stop = () => { setClk(0); setDio(0); setClk(1); setDio(1) }
  const byte = (b: number) => {
    for (let i = 0; i < 8; i++) { setClk(0); setDio((b >> i) & 1); setClk(1) }
    setClk(0); setDio(1)               // nhả DIO để đọc ACK
    setClk(1)
    const ack = dioDrive === 0
    setClk(0)
    return ack
  }
  return { dev, out, start, stop, byte }
}
t('TM1637: chuỗi 0x40 / 0xC0+4 digit / 0x88 → 4 digit đúng, mỗi byte có ACK', () => {
  const x = tm()
  x.start(); ok(x.byte(0x40), 'ack 0x40'); x.stop()
  x.start(); ok(x.byte(0xc0), 'ack 0xC0'); for (const d of [0x3f, 0x06, 0x5b, 0x4f]) ok(x.byte(d), `ack ${d}`); x.stop()
  x.start(); ok(x.byte(0x88 | 7), 'ack 0x8F'); x.stop()
  eq(JSON.stringify(Array.from(x.dev.digits.slice(0, 4))), JSON.stringify([0x3f, 0x06, 0x5b, 0x4f]))
})
t('TM1637: địa chỉ bắt đầu 0xC2 ghi từ digit thứ 3', () => {
  const x = tm(); x.start(); x.byte(0x40); x.stop(); x.start(); x.byte(0xc2); x.byte(0x7f); x.byte(0x6f); x.stop()
  eq(x.dev.digits[2], 0x7f); eq(x.dev.digits[3], 0x6f); eq(x.dev.digits[0], 0)
})

// HX711 — master đọc 24 bit + 1 xung gain như thư viện HX711
t('HX711: 25 xung SCK → 24 bit MSB trước, giá trị = khối lượng × hệ số, hỗ trợ số âm (bù 2)', () => {
  for (const grams of [0, 100, 2500, -300]) {
    let dt = 0; const out: Record<string, unknown> = {}
    const dev = new Hx711(6, 7, () => grams, 0, (k, v) => { out[k] = v }, l => { dt = l ?? 1 })
    ok(dt === 0, 'DT phải thấp khi sẵn sàng')
    let v = 0
    for (let i = 0; i < 24; i++) { dev.onEdge(6, 1); v = (v << 1) | dt; dev.onEdge(6, 0) }
    dev.onEdge(6, 1); dev.onEdge(6, 0)          // xung 25: chọn gain 128
    if (v & 0x800000) v -= 0x1000000
    ok(Math.abs(v - Math.round(grams * 838.86)) <= 1, `raw ${v} ≠ ${Math.round(grams * 838.86)} @${grams}g`)
    eq(out['hx:0'], v, 'sự kiện phát ra')
  }
})

console.log(`\nIoT device tests: ${pass} pass, ${fail} fail`)
if (fail) { console.log('\nFAILURES:\n  - ' + failures.join('\n  - ')); process.exit(1) }
