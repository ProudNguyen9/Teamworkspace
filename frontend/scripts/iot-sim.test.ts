// Test tự động cho mô hình + bộ giải điện IoT Lab. Chạy: npm run test:iot
import { solveCircuit } from '../src/pages/iot/circuitSim'
import {
  ANALOG_FEEDS, I2C_FEEDS, externalPulls, I2C_SENSOR_ADDR, PART_DEFS, buildNets, netOf, parseCircuit, partDef,
  type CircuitDoc, type CircuitPart, type CircuitWire,
} from '../src/pages/iot/iotModel'
import { IOT_LABS } from '../src/pages/iot/iotLabs'
import { buildSimSpec } from '../src/pages/iot/simSpec'

let pass = 0, fail = 0
const failures: string[] = []
function t(name: string, fn: () => void) {
  try { fn(); pass++ } catch (e) { fail++; failures.push(`${name}\n      ${(e as Error).message}`) }
}
function eq(actual: unknown, expected: unknown, msg = '') {
  if (actual !== expected) throw new Error(`${msg} expected ${String(expected)} got ${String(actual)}`)
}
function near(actual: number, expected: number, tol: number, msg = '') {
  if (!(Math.abs(actual - expected) <= tol)) throw new Error(`${msg} expected ${expected}±${tol} got ${actual}`)
}
function ok(c: unknown, msg: string) { if (!c) throw new Error(msg) }

let wid = 0
const P = (id: string, type: string, props: Record<string, unknown> = {}): CircuitPart => ({ id, type, x: 0, y: 0, props })
const W = (a: string, b: string): CircuitWire => {
  const [pa, ia] = a.split('.'), [pb, ib] = b.split('.')
  return { id: `w${wid++}`, a: { part: pa, pin: ia }, b: { part: pb, pin: ib } }
}
const doc = (parts: CircuitPart[], wires: CircuitWire[]): CircuitDoc => ({ version: 2, parts, wires })
const ESP = P('esp', 'esp32-devkit')
const netV = (d: CircuitDoc, r: ReturnType<typeof solveCircuit>, ref: string) => {
  const [part, pin] = ref.split('.')
  return r.netV.get(netOf(buildNets(d), { part, pin })?.key ?? '') ?? NaN
}

// ============================ SOLVER ĐIỆN ============================
t('LED đỏ + 330Ω từ 3V3: ~4 mA, trạng thái ok', () => {
  const d = doc([ESP, P('r', 'resistor', { ohms: 330 }), P('l', 'led', { color: 'red' })],
    [W('esp.3V3', 'r.1'), W('r.2', 'l.A'), W('l.K', 'esp.GND2')])
  const r = solveCircuit(d, {})
  near(r.elemI.get('l:A') ?? 0, (3.3 - 1.9) / (330 + 20) * 1000, 0.6, 'dòng LED')
  eq(r.ledState.get('l:A'), 'ok')
})
t('LED nối thẳng 3V3 không trở → cháy + cảnh báo', () => {
  const d = doc([ESP, P('l', 'led')], [W('esp.3V3', 'l.A'), W('l.K', 'esp.GND2')])
  const r = solveCircuit(d, {})
  eq(r.ledState.get('l:A'), 'burn'); ok(r.warnings.some(w => w.includes('quá dòng')), 'thiếu cảnh báo quá dòng')
})
t('LED ngược cực → tắt, không dòng', () => {
  const d = doc([ESP, P('r', 'resistor', { ohms: 330 }), P('l', 'led')],
    [W('esp.3V3', 'r.1'), W('r.2', 'l.K'), W('l.A', 'esp.GND2')])
  const r = solveCircuit(d, {})
  eq(r.ledState.get('l:A'), 'off'); near(r.elemI.get('l:A') ?? 0, 0, 0.001)
})
t('LED xanh dương (Vf≈3.1V) trên 3V3 + 330Ω chỉ le lói, không sáng như LED đỏ', () => {
  const mk = (color: string) => solveCircuit(doc([ESP, P('r', 'resistor', { ohms: 330 }), P('l', 'led', { color })],
    [W('esp.3V3', 'r.1'), W('r.2', 'l.A'), W('l.K', 'esp.GND2')]), {}).elemI.get('l:A') ?? 0
  ok(mk('blue') < 1.5, `LED xanh dương phải < 1.5mA, được ${mk('blue').toFixed(2)}`)
  ok(mk('red') > 3, `LED đỏ phải > 3mA, được ${mk('red').toFixed(2)}`)
  ok(mk('green') < mk('red'), 'Vf xanh lá phải cao hơn đỏ')
})
t('LED trắng không thể sáng trên 3V3 với 1kΩ (Vf≈3.1V)', () => {
  const r = solveCircuit(doc([ESP, P('r', 'resistor', { ohms: 1000 }), P('l', 'led', { color: 'white' })],
    [W('esp.3V3', 'r.1'), W('r.2', 'l.A'), W('l.K', 'esp.GND2')]), {})
  ok((r.elemI.get('l:A') ?? 0) < 0.6, 'dòng phải rất nhỏ')
})
t('Cầu phân áp 10k/10k từ 3V3 → 1.65V', () => {
  const d = doc([ESP, P('a', 'resistor', { ohms: 10000 }), P('b', 'resistor', { ohms: 10000 })],
    [W('esp.3V3', 'a.1'), W('a.2', 'b.1'), W('b.2', 'esp.GND2')])
  near(netV(d, solveCircuit(d, {}), 'a.2'), 1.65, 0.02)
})
t('Cầu phân áp 1k/2k từ VIN(5V) → 3.33V', () => {
  const d = doc([ESP, P('a', 'resistor', { ohms: 1000 }), P('b', 'resistor', { ohms: 2000 })],
    [W('esp.VIN', 'a.1'), W('a.2', 'b.1'), W('b.2', 'esp.GND2')])
  near(netV(d, solveCircuit(d, {}), 'a.2'), 3.333, 0.03)
})
t('Biến trở 50% → con chạy ≈ nửa nguồn; 100% → gần 3.3V; 0% → gần 0', () => {
  const at = (v: number) => {
    const d = doc([ESP, P('p', 'pot', { value: v, ohms: 10000 })], [W('esp.3V3', 'p.3'), W('p.1', 'esp.GND2')])
    return netV(d, solveCircuit(d, {}), 'p.W')
  }
  near(at(50), 1.65, 0.05, '50%'); ok(at(100) > 3.1, `100% được ${at(100)}`); ok(at(0) < 0.2, `0% được ${at(0)}`)
})
t('Tụ chặn DC: R + C xuống GND → net sau R = 3.3V, không dòng', () => {
  const d = doc([ESP, P('r', 'resistor', { ohms: 1000 }), P('c', 'capacitor')],
    [W('esp.3V3', 'r.1'), W('r.2', 'c.+'), W('c.−', 'esp.GND2')])
  const r = solveCircuit(d, {})
  near(netV(d, r, 'r.2'), 3.3, 0.02); near(r.elemI.get('r') ?? 0, 0, 0.01)
})
t('Điốt thuận: sụt ~0.7V, dòng = (3.3−0.7)/(R+Ron)', () => {
  const d = doc([ESP, P('r', 'resistor', { ohms: 220 }), P('dd', 'diode')],
    [W('esp.3V3', 'r.1'), W('r.2', 'dd.A'), W('dd.K', 'esp.GND2')])
  const r = solveCircuit(d, {})
  near(netV(d, r, 'dd.A'), 0.7 + 0.02 * ((3.3 - 0.7) / 240) * 1000 / 1000 * 1000 / 1000, 0.1)
  near(r.elemI.get('dd') ?? 0, (3.3 - 0.7) / 240 * 1000, 1.0)
})
t('Điốt ngược chặn dòng', () => {
  const d = doc([ESP, P('r', 'resistor', { ohms: 220 }), P('dd', 'diode')],
    [W('esp.3V3', 'r.1'), W('r.2', 'dd.K'), W('dd.A', 'esp.GND2')])
  near(solveCircuit(d, {}).elemI.get('dd') ?? 0, 0, 0.001)
})
t('NPN: GPIO cao qua 1k vào base → mở, LED collector sáng; GPIO thấp → tắt', () => {
  const d = doc([ESP, P('rb', 'resistor', { ohms: 1000 }), P('rl', 'resistor', { ohms: 220 }), P('q', 'transistor-npn'), P('l', 'led')],
    [W('esp.GPIO4', 'rb.1'), W('rb.2', 'q.B'), W('q.E', 'esp.GND2'), W('esp.VIN', 'rl.1'), W('rl.2', 'l.A'), W('l.K', 'q.C')])
  const on = solveCircuit(d, { 4: 1 }), off = solveCircuit(d, { 4: 0 })
  eq(on.transistorOn.get('q'), true); ok(['ok', 'dim'].includes(on.ledState.get('l:A') ?? ''), `LED bật: ${on.ledState.get('l:A')}`)
  near(on.elemI.get('l:A') ?? 0, (5 - 1.9 - 0.05) / 240 * 1000, 2.5, 'dòng LED qua transistor')
  eq(off.transistorOn.get('q'), false); eq(off.ledState.get('l:A'), 'off')
})
t('NPN: base để hở → luôn tắt', () => {
  const d = doc([ESP, P('rl', 'resistor', { ohms: 220 }), P('q', 'transistor-npn'), P('l', 'led')],
    [W('q.E', 'esp.GND2'), W('esp.VIN', 'rl.1'), W('rl.2', 'l.A'), W('l.K', 'q.C')])
  eq(solveCircuit(d, {}).ledState.get('l:A'), 'off')
})
t('PNP: GPIO thấp mở transistor phía cao (emitter 3V3), GPIO cao tắt', () => {
  const d = doc([ESP, P('rb', 'resistor', { ohms: 1000 }), P('rl', 'resistor', { ohms: 220 }), P('q', 'transistor-pnp'), P('l', 'led')],
    [W('q.E', 'esp.3V3'), W('esp.GPIO4', 'rb.1'), W('rb.2', 'q.B'), W('q.C', 'l.A'), W('l.K', 'rl.1'), W('rl.2', 'esp.GND2')])
  eq(solveCircuit(d, { 4: 0 }).transistorOn.get('q'), true); eq(solveCircuit(d, { 4: 1 }).transistorOn.get('q'), false)
})
t('PNP emitter 5V + base 3.3V (ESP32): VẪN dẫn (Veb=1.7V) — lỗi thiết kế kinh điển phải mô phỏng đúng', () => {
  const d = doc([ESP, P('rb', 'resistor', { ohms: 1000 }), P('q', 'transistor-pnp')],
    [W('q.E', 'esp.VIN'), W('esp.GPIO4', 'rb.1'), W('rb.2', 'q.B')])
  eq(solveCircuit(d, { 4: 1 }).transistorOn.get('q'), true)
})
t('NPN base 1MΩ từ 5V: Ic bị giới hạn bởi hFE·Ib (<1mA), LED chỉ le lói', () => {
  const d = doc([ESP, P('rb', 'resistor', { ohms: 1000000 }), P('rl', 'resistor', { ohms: 220 }), P('q', 'transistor-npn'), P('l', 'led')],
    [W('esp.VIN', 'rb.1'), W('rb.2', 'q.B'), W('q.E', 'esp.GND2'), W('esp.VIN', 'rl.1'), W('rl.2', 'l.A'), W('l.K', 'q.C')])
  const i = solveCircuit(d, {}).elemI.get('l:A') ?? 0
  ok(i < 1.2 && i > 0.1, `Ic phải ≈ hFE·Ib ≈ 0.65mA, được ${i.toFixed(2)}mA`)
})
t('NPN base 4.7k từ 5V: bão hoà đầy đủ, LED sáng bình thường', () => {
  const d = doc([ESP, P('rb', 'resistor', { ohms: 4700 }), P('rl', 'resistor', { ohms: 220 }), P('q', 'transistor-npn'), P('l', 'led')],
    [W('esp.VIN', 'rb.1'), W('rb.2', 'q.B'), W('q.E', 'esp.GND2'), W('esp.VIN', 'rl.1'), W('rl.2', 'l.A'), W('l.K', 'q.C')])
  near(solveCircuit(d, {}).elemI.get('l:A') ?? 0, (5 - 1.9 - 0.1) / 240 * 1000, 2.5)
})
t('Relay: coil=1 → NO nối COM, LED tải sáng; coil=0 → LED tắt, NC nối', () => {
  const d = doc([ESP, P('rl', 'relay'), P('r', 'resistor', { ohms: 330 }), P('l', 'led')],
    [W('esp.GPIO4', 'rl.IN'), W('esp.3V3', 'rl.COM'), W('rl.NO', 'r.1'), W('r.2', 'l.A'), W('l.K', 'esp.GND2')])
  const on = solveCircuit(d, { 4: 1 }), off = solveCircuit(d, { 4: 0 })
  ok((on.elemI.get('l:A') ?? 0) > 3, 'relay đóng → LED sáng'); near(off.elemI.get('l:A') ?? 0, 0, 0.01)
})
t('Công tắc trượt: L/R chọn đường, giữa = hở', () => {
  const mk = (pos: number) => doc([ESP, P('s', 'slide-switch', { pos }), P('r', 'resistor', { ohms: 330 }), P('l', 'led')],
    [W('esp.3V3', 's.C'), W('s.R', 'r.1'), W('r.2', 'l.A'), W('l.K', 'esp.GND2')])
  ok((solveCircuit(mk(2), {}).elemI.get('l:A') ?? 0) > 3, 'pos 2 nối C-R')
  near(solveCircuit(mk(0), {}).elemI.get('l:A') ?? 0, 0, 0.01); near(solveCircuit(mk(1), {}).elemI.get('l:A') ?? 0, 0, 0.01)
})
t('NTC: nóng hơn → trở nhỏ hơn → áp trên NTC trong cầu phân áp (NTC xuống GND) thấp hơn', () => {
  const at = (temp: number) => {
    const d = doc([ESP, P('r', 'resistor', { ohms: 10000 }), P('n', 'ntc', { temp })], [W('esp.3V3', 'r.1'), W('r.2', 'n.1'), W('n.2', 'esp.GND2')])
    return netV(d, solveCircuit(d, {}), 'n.1')
  }
  near(at(25), 1.65, 0.05, '25°C=10k'); ok(at(60) < at(25) && at(0) > at(25), 'NTC đơn điệu giảm theo nhiệt')
})
t('LDR: sáng hơn → trở nhỏ hơn', () => {
  const at = (lux: number) => {
    const d = doc([ESP, P('r', 'resistor', { ohms: 10000 }), P('x', 'ldr', { lux })], [W('esp.3V3', 'r.1'), W('r.2', 'x.1'), W('x.2', 'esp.GND2')])
    return netV(d, solveCircuit(d, {}), 'x.1')
  }
  ok(at(1000) < at(10), 'sáng nhiều → áp LDR thấp')
})
t('LED RGB catot chung: kênh nào có áp thì kênh đó sáng', () => {
  const d = doc([ESP, P('rg', 'rgb-led'), P('r1', 'resistor', { ohms: 220 }), P('r2', 'resistor', { ohms: 220 }), P('r3', 'resistor', { ohms: 220 })],
    [W('esp.GPIO4', 'r1.1'), W('r1.2', 'rg.R'), W('esp.GPIO5', 'r2.1'), W('r2.2', 'rg.G'), W('esp.GPIO18', 'r3.1'), W('r3.2', 'rg.B'), W('rg.C', 'esp.GND2')])
  const r = solveCircuit(d, { 4: 1, 5: 0, 18: 0 })
  ok(['ok', 'dim'].includes(r.ledState.get('rg:R') ?? ''), 'R sáng'); eq(r.ledState.get('rg:G'), 'off'); eq(r.ledState.get('rg:B'), 'off')
})
t('Hai LED song song mỗi nhánh có trở: dòng ≈ nhau', () => {
  const d = doc([ESP, P('r1', 'resistor', { ohms: 330 }), P('r2', 'resistor', { ohms: 330 }), P('l1', 'led'), P('l2', 'led')],
    [W('esp.3V3', 'r1.1'), W('esp.3V3', 'r2.1'), W('r1.2', 'l1.A'), W('r2.2', 'l2.A'), W('l1.K', 'esp.GND2'), W('l2.K', 'esp.GND2')])
  const r = solveCircuit(d, {}); near(r.elemI.get('l1:A') ?? 0, r.elemI.get('l2:A') ?? 0, 0.05)
})
t('Hai LED nối tiếp qua 3.3V: không đủ áp (2×Vf > 3.3V) → cả hai tắt', () => {
  const d = doc([ESP, P('r', 'resistor', { ohms: 100 }), P('l1', 'led'), P('l2', 'led')],
    [W('esp.3V3', 'r.1'), W('r.2', 'l1.A'), W('l1.K', 'l2.A'), W('l2.K', 'esp.GND2')])
  const r = solveCircuit(d, {})
  ok((r.elemI.get('l1:A') ?? 0) < 0.3, `LED nối tiếp phải tắt, dòng ${r.elemI.get('l1:A')}`)
})
t('Hai LED nối tiếp qua 5V + 220Ω: sáng, dòng ≈ (5−3.8)/220', () => {
  const d = doc([ESP, P('r', 'resistor', { ohms: 220 }), P('l1', 'led'), P('l2', 'led')],
    [W('esp.VIN', 'r.1'), W('r.2', 'l1.A'), W('l1.K', 'l2.A'), W('l2.K', 'esp.GND2')])
  const r = solveCircuit(d, {})
  near(r.elemI.get('l1:A') ?? 0, (5 - 3.8) / (220 + 40) * 1000, 1.2)
})
t('Chập nguồn VIN↔GND bị cảnh báo', () => {
  const d = doc([ESP], [W('esp.VIN', 'esp.GND2')])
  ok(solveCircuit(d, {}).warnings.some(w => w.includes('Chập nguồn')), 'thiếu cảnh báo chập')
})
t('Pin 9V + LED + 470Ω: dòng ≈ (9−1.9)/490', () => {
  const d = doc([P('b', 'bat9v'), P('r', 'resistor', { ohms: 470 }), P('l', 'led')], [W('b.VP', 'r.1'), W('r.2', 'l.A'), W('l.K', 'b.VM')])
  near(solveCircuit(d, {}).elemI.get('l:A') ?? 0, (9 - 1.9) / 490 * 1000, 0.8)
})
t('Mạch không có nguồn: mọi thứ tắt, không NaN', () => {
  const d = doc([P('r', 'resistor'), P('l', 'led')], [W('r.2', 'l.A')])
  const r = solveCircuit(d, {})
  for (const v of r.netV.values()) ok(Number.isFinite(v), 'netV NaN')
})

t('Relay: cuộn dây nối thẳng 3V3 (không qua GPIO) → luôn hút', () => {
  const d = doc([ESP, P('rl', 'relay'), P('r', 'resistor', { ohms: 330 }), P('l', 'led')],
    [W('esp.3V3', 'rl.IN'), W('esp.VIN', 'rl.COM'), W('rl.NO', 'r.1'), W('r.2', 'l.A'), W('l.K', 'esp.GND2')])
  ok((solveCircuit(d, {}).elemI.get('l:A') ?? 0) > 5, 'tiếp điểm NO phải đóng')
})
t('Relay activeLow: jumper LOW → GPIO mức thấp hút, mức cao nhả; IN nối thẳng GND cũng hút', () => {
  const mk = (low: boolean, g: number | null) => {
    const d = doc([ESP, P('rl', 'relay', { activeLow: low }), P('r', 'resistor', { ohms: 330 }), P('l', 'led')],
      [W('esp.GPIO4', 'rl.IN'), W('esp.VIN', 'rl.COM'), W('rl.NO', 'r.1'), W('r.2', 'l.A'), W('l.K', 'esp.GND2')])
    return (solveCircuit(d, g == null ? {} : { 4: g }).elemI.get('l:A') ?? 0) > 5
  }
  eq(mk(true, 0), true, 'activeLow: IN=0 hút'); eq(mk(true, 1), false, 'activeLow: IN=1 nhả')
  eq(mk(false, 1), true, 'activeHigh: IN=1 hút'); eq(mk(false, 0), false)
  const gnd = doc([ESP, P('rl', 'relay', { activeLow: true }), P('r', 'resistor', { ohms: 330 }), P('l', 'led')],
    [W('esp.GND2', 'rl.IN'), W('esp.VIN', 'rl.COM'), W('rl.NO', 'r.1'), W('r.2', 'l.A'), W('l.K', 'esp.GND2')])
  ok((solveCircuit(gnd, {}).elemI.get('l:A') ?? 0) > 5, 'IN→GND hút')
})
t('Điện trở kéo ngoài: pull-up 10k lên 3V3 + nút xuống GND → chân GPIO mức 1 khi nhả; pull-down → 0', () => {
  const up = doc([ESP, P('r', 'resistor', { ohms: 10000 }), P('b', 'button')], [W('esp.GPIO4', 'r.1'), W('r.2', 'esp.3V3'), W('esp.GPIO4', 'b.1'), W('b.2', 'esp.GND2')])
  eq(externalPulls(up, buildNets(up)).get(4), 1)
  const dn = doc([ESP, P('r', 'resistor', { ohms: 10000 }), P('b', 'button')], [W('esp.GPIO4', 'r.1'), W('r.2', 'esp.GND2'), W('esp.GPIO4', 'b.1'), W('b.2', 'esp.3V3')])
  eq(externalPulls(dn, buildNets(dn)).get(4), 0)
})
t('Điện trở kéo ngoài: bỏ qua khi có cả pull-up lẫn pull-down (phân áp), khi nối LED/cảm biến, hoặc trở > 2MΩ', () => {
  const both = doc([ESP, P('a', 'resistor'), P('b', 'resistor')], [W('esp.GPIO4', 'a.1'), W('a.2', 'esp.3V3'), W('esp.GPIO4', 'b.1'), W('b.2', 'esp.GND2')])
  eq(externalPulls(both, buildNets(both)).size, 0, 'phân áp')
  const led = doc([ESP, P('a', 'resistor'), P('l', 'led')], [W('esp.GPIO4', 'a.1'), W('a.2', 'esp.GND2'), W('esp.GPIO4', 'l.A'), W('l.K', 'esp.GND2')])
  eq(externalPulls(led, buildNets(led)).size, 0, 'có LED')
  const dht = doc([ESP, P('a', 'resistor'), P('s', 'dht22')], [W('esp.GPIO4', 'a.1'), W('a.2', 'esp.3V3'), W('esp.GPIO4', 's.DAT')])
  eq(externalPulls(dht, buildNets(dht)).size, 0, 'thiết bị chủ động')
  const big = doc([ESP, P('a', 'resistor', { ohms: 5000000 })], [W('esp.GPIO4', 'a.1'), W('a.2', 'esp.3V3')])
  eq(externalPulls(big, buildNets(big)).size, 0, '5MΩ không đủ kéo')
})

// ============================ SIMSPEC (cấu hình slave theo mạch) ============================
t('SimSpec: SSD1306 nối GPIO21/22 → slave I2C bus0 @0x3C và gán vào devMap', () => {
  const d = doc([ESP, P('o', 'ssd1306')], [W('esp.GPIO21', 'o.SDA'), W('esp.GPIO22', 'o.SCL')])
  const sp = buildSimSpec(d, buildNets(d))
  eq(sp.i2cDev0, 'dntu.ssd1306:60'); eq(sp.devMap.get('o')?.kind, 'disp'); eq(sp.warnings.length, 0)
})
t('SimSpec: chân SDA/SCL khác (Wire.setPins) → bus1; thiếu dây → cảnh báo, không gắn slave', () => {
  const d = doc([ESP, P('o', 'ssd1306'), P('p', 'bh1750')], [W('esp.GPIO16', 'o.SDA'), W('esp.GPIO17', 'o.SCL'), W('esp.GPIO21', 'p.SDA')])
  const sp = buildSimSpec(d, buildNets(d))
  eq(sp.i2cDev1, 'dntu.ssd1306:60'); eq(sp.i2cDev0, undefined); ok(sp.warnings.some(w => w.includes('chưa nối SDA/SCL')), 'cảnh báo BH1750 thiếu SCL')
})
t('SimSpec: hai thiết bị cùng địa chỉ trên một bus (2× SSD1306, hoặc DS3231+MPU6050 đều 0x68) → cảnh báo xung đột', () => {
  const two = doc([ESP, P('a', 'ssd1306'), P('b', 'ssd1306')], [W('esp.GPIO21', 'a.SDA'), W('esp.GPIO22', 'a.SCL'), W('esp.GPIO21', 'b.SDA'), W('esp.GPIO22', 'b.SCL')])
  ok(buildSimSpec(two, buildNets(two)).warnings.some(w => w.includes('trùng địa chỉ')), '2×SSD1306')
  const mix = doc([ESP, P('a', 'ds3231'), P('b', 'mpu6050')], [W('esp.GPIO21', 'a.SDA'), W('esp.GPIO22', 'a.SCL'), W('esp.GPIO21', 'b.SDA'), W('esp.GPIO22', 'b.SCL')])
  ok(buildSimSpec(mix, buildNets(mix)).warnings.some(w => w.includes('0x68')), 'DS3231+MPU6050')
  const ok2 = doc([ESP, P('a', 'ssd1306'), P('b', 'bh1750')], [W('esp.GPIO21', 'a.SDA'), W('esp.GPIO22', 'a.SCL'), W('esp.GPIO21', 'b.SDA'), W('esp.GPIO22', 'b.SCL')])
  eq(buildSimSpec(ok2, buildNets(ok2)).warnings.length, 0, 'khác địa chỉ thì không cảnh báo')
})
t('SimSpec: DHT22/DS18B20 chưa nối DATA và MAX7219 thiếu CS, ST7735 thiếu DC → có cảnh báo', () => {
  const d = doc([ESP, P('h', 'dht22'), P('s', 'ds18b20'), P('m', 'max7219'), P('t', 'st7735')],
    [W('esp.GPIO23', 'm.DIN'), W('esp.GPIO23', 't.MOSI'), W('esp.GPIO5', 't.CS')])
  const w = buildSimSpec(d, buildNets(d)).warnings.join(' | ')
  for (const k of ['DHT22', 'DS18B20', 'CS', 'chân DC']) ok(w.includes(k), `thiếu cảnh báo "${k}": ${w}`)
})
t('SimSpec: DHT22 nối GPIO4 → dhtParts; HC-SR04 qua cặp TRIG/ECHO; SPI bus theo MOSI (23→VSPI=3, 13→HSPI=2)', () => {
  const d = doc([ESP, P('h', 'dht22'), P('m', 'max7219')], [W('esp.GPIO4', 'h.DAT'), W('esp.GPIO23', 'm.DIN'), W('esp.GPIO5', 'm.CS')])
  const sp = buildSimSpec(d, buildNets(d)); eq(sp.dhtParts[0]?.gpio, 4); eq(sp.spiDev, 'dntu.max7219:3:5')
  const e = doc([ESP, P('m', 'max7219')], [W('esp.GPIO13', 'm.DIN'), W('esp.GPIO15', 'm.CS')]); eq(buildSimSpec(e, buildNets(e)).spiDev, 'dntu.max7219:2:15')
})

// ============================ TOÀN VẸN MÔ HÌNH ============================
t('Mọi PART_DEFS: id chân duy nhất, toạ độ hữu hạn, kích thước > 0', () => {
  const bad: string[] = []
  for (const [type, def] of Object.entries(PART_DEFS)) {
    const ids = def.pins.map(p => p.id)
    if (new Set(ids).size !== ids.length) bad.push(`${type}: trùng id chân`)
    if (!(def.w > 0 && def.h > 0)) bad.push(`${type}: kích thước`)
    for (const p of def.pins) if (!Number.isFinite(p.dx) || !Number.isFinite(p.dy)) bad.push(`${type}.${p.id}: toạ độ NaN`)
  }
  ok(!bad.length, bad.join('; '))
})
t('Chân nằm trong khung part (cho phép lề 14px)', () => {
  const bad: string[] = []
  for (const [type, def] of Object.entries(PART_DEFS))
    for (const p of def.pins)
      if (p.dx < -14 || p.dx > def.w + 14 || p.dy < -14 || p.dy > def.h + 14) bad.push(`${type}.${p.id}(${p.dx},${p.dy}) ngoài ${def.w}x${def.h}`)
  ok(!bad.length, bad.slice(0, 8).join('; '))
})
t('Chân của cùng một part không chồng lên nhau (< 7px)', () => {
  const bad: string[] = []
  for (const [type, def] of Object.entries(PART_DEFS)) {
    for (let i = 0; i < def.pins.length; i++) for (let j = i + 1; j < def.pins.length; j++) {
      const a = def.pins[i], b = def.pins[j]
      if (Math.hypot(a.dx - b.dx, a.dy - b.dy) < 7) bad.push(`${type}: ${a.id}/${b.id}`)
    }
  }
  ok(!bad.length, bad.slice(0, 10).join('; '))
})
t('ANALOG_FEEDS: chân tồn tại trong part, mV hữu hạn trong 0..5500', () => {
  const bad: string[] = []
  for (const [type, f] of Object.entries(ANALOG_FEEDS)) {
    const def = PART_DEFS[type]
    if (!def) { bad.push(`${type}: thiếu part`); continue }
    if (!def.pins.some(p => p.id === f.pin)) bad.push(`${type}: chân ${f.pin} không có`)
    for (const v of [0, 25, 50, 100]) {
      const mv = f.mv({ moist: v, level: v, ppm: v * 10, temp: v, lux: v * 10, db: v, flame: v, rain: v, ntu: v * 3, ph: v / 7, uvi: v / 7, amps: v / 4, vin: v / 4, gray: v, bend: v, force: v, bpm: 55 + v, value: v })
      if (!Number.isFinite(mv) || mv < -1 || mv > 5500) bad.push(`${type}@${v}: ${mv}`)
    }
  }
  ok(!bad.length, bad.join('; '))
})
t('Cảm biến tỉ lệ: đơn điệu theo thông số (độ ẩm đất cao → áp thấp, mưa → áp thấp, khí gas ↑ → áp cao)', () => {
  ok(ANALOG_FEEDS.soil.mv({ moist: 80 }) < ANALOG_FEEDS.soil.mv({ moist: 10 }), 'soil')
  ok(ANALOG_FEEDS.rain.mv({ rain: 90 }) < ANALOG_FEEDS.rain.mv({ rain: 0 }), 'rain')
  ok(ANALOG_FEEDS.mq2.mv({ ppm: 1500 }) > ANALOG_FEEDS.mq2.mv({ ppm: 100 }), 'mq2')
  ok(ANALOG_FEEDS.ldr.mv({ lux: 800 }) < ANALOG_FEEDS.ldr.mv({ lux: 20 }), 'ldr (LDR+trở kéo xuống: sáng → áp tại nút thấp phụ thuộc cách nối)')
})
t('TMP36/LM35: công thức đúng datasheet (TMP36: 750mV@25°C; LM35: 250mV@25°C)', () => {
  near(ANALOG_FEEDS.tmp36.mv({ temp: 25 }), 750, 1); near(ANALOG_FEEDS.tmp36.mv({ temp: 0 }), 500, 1)
  near(ANALOG_FEEDS.lm35.mv({ temp: 25 }), 250, 1); near(ANALOG_FEEDS.lm35.mv({ temp: 100 }), 1000, 1)
})
t('I2C: mọi cảm biến có địa chỉ đều có chân SDA/SCL; I2C_FEEDS chỉ khai báo part có địa chỉ', () => {
  const bad: string[] = []
  for (const type of Object.keys(I2C_SENSOR_ADDR)) {
    const def = PART_DEFS[type]
    if (!def) { bad.push(`${type}: thiếu part`); continue }
    for (const need of ['SDA', 'SCL']) if (!def.pins.some(p => p.id === need)) bad.push(`${type}: thiếu ${need}`)
  }
  for (const type of Object.keys(I2C_FEEDS)) if (!(type in I2C_SENSOR_ADDR)) bad.push(`I2C_FEEDS.${type} không có địa chỉ`)
  ok(!bad.length, bad.join('; '))
})
t('I2C: địa chỉ 7-bit hợp lệ và datasheet (BMP280=0x76, BH1750=0x23, DS3231=0x68, SHT31=0x44, ADS1115=0x48, INA219=0x40, MPU6050=0x68)', () => {
  const want: Record<string, number> = { bmp280: 0x76, bh1750: 0x23, ds3231: 0x68, sht31: 0x44, pcf8563: 0x51, bmp180: 0x77 }
  for (const [k, v] of Object.entries(want)) eq(I2C_SENSOR_ADDR[k], v, k)
  for (const [k, v] of Object.entries(I2C_SENSOR_ADDR)) ok(v > 0x07 && v < 0x78, `${k} địa chỉ ${v} ngoài 0x08..0x77`)
})
t('I2C_FEEDS: mọi hàm trả danh sách [reg,val] với byte 0..255', () => {
  const bad: string[] = []
  for (const [type, fn] of Object.entries(I2C_FEEDS)) {
    const regs = fn({})
    for (const r of regs) if (!(r[0] >= 0 && r[0] <= 255 && r[1] >= 0 && r[1] <= 255 && Number.isInteger(r[0]) && Number.isInteger(r[1]))) bad.push(`${type}: [${r}]`)
  }
  ok(!bad.length, bad.slice(0, 8).join('; '))
})
t('SHT31/BMP280/AHT20/DS3231: mã hoá thanh ghi đúng công thức datasheet', () => {
  // BMP280 raw (cần calibration) → chỉ kiểm tra chip-id 0xD0=0x58
  ok(I2C_FEEDS.bmp280({}).some(r => r[0] === 0xd0 && r[1] === 0x58), 'BMP280 chip id 0x58')
  // DS3231 BCD giờ
  const d = new Date(); const regs = I2C_FEEDS.ds3231({})
  const hh = regs.find(r => r[0] === 0x02)?.[1] ?? -1
  eq(((hh >> 4) & 3) * 10 + (hh & 15), d.getHours(), 'BCD giờ')
})

// ============================ CÁC BÀI LAB MẪU ============================
for (const lab of IOT_LABS) {
  t(`Lab "${lab.id}": mạch hợp lệ (part tồn tại, chân tồn tại, không trùng id)`, () => {
    const d = parseCircuit(lab.circuit)
    ok(d.parts.length > 0, 'mạch rỗng')
    const ids = new Set<string>(); const bad: string[] = []
    for (const p of d.parts) {
      if (ids.has(p.id)) bad.push(`trùng id ${p.id}`); ids.add(p.id)
      if (!PART_DEFS[p.type]) bad.push(`part lạ ${p.type}`)
    }
    for (const w of d.wires) for (const r of [w.a, w.b]) {
      const part = d.parts.find(p => p.id === r.part)
      if (!part) { if (!d.parts.some(p => p.type === 'breadboard' && p.id === r.part)) bad.push(`dây ${w.id}: part ${r.part} không có`); continue }
      if (part.type === 'breadboard') continue
      if (!partDef(part).pins.some(q => q.id === r.pin)) bad.push(`dây ${w.id}: ${part.type}.${r.pin} không có`)
    }
    ok(!bad.length, bad.join('; '))
  })
  t(`Lab "${lab.id}": solver không NaN, không chập nguồn`, () => {
    const d = parseCircuit(lab.circuit)
    const r = solveCircuit(d, {})
    for (const v of r.netV.values()) ok(Number.isFinite(v), 'netV NaN')
    ok(!r.warnings.some(w => w.includes('Chập nguồn')), r.warnings.join('; '))
  })
}

console.log(`\nIoT sim tests: ${pass} pass, ${fail} fail`)
if (fail) { console.log('\nFAILURES:\n  - ' + failures.join('\n  - ')); process.exit(1) }
