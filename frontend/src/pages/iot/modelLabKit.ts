// Đồ nghề dựng lab có mô hình 3D: mạch rút gọn, gắn linh kiện lên mô hình, đoạn code dùng chung.
import type { CircuitPart, CircuitWire } from './iotModel'
import { partSize } from './model3d/partSize'
import type { ModelBase, ModelItem, V3 } from './model3d/modelDoc'
import { builder, MODEL_TEMPLATES } from './model3d/templates'

const RED = '#e5484d', BLK = '#24262b', SIG = ['#f5a524', '#5d9cec', '#22c55e', '#a855f7', '#0ea5a4', '#d9468f']
export type P = [id: string, type: string, x: number, y: number, props?: Record<string, unknown>]
/** dây: "a.PIN b.PIN" — màu tự chọn theo nguồn/đất/tín hiệu */
export function circuit(parts: P[], wires: string[], base: ModelBase, b: ReturnType<typeof builder>) {
  const ps: CircuitPart[] = parts.map(([id, type, x, y, props = {}]) => ({ id, type, x, y, props }))
  let n = 0
  const ws: CircuitWire[] = wires.map((w, i) => {
    const [a, c] = w.split(' ').map(s => { const k = s.indexOf('.'); return { part: s.slice(0, k), pin: s.slice(k + 1) } })
    const color = /GND/.test(c.pin) || c.pin === 'VM' ? BLK : /3V3|VIN|VP/.test(c.pin) ? RED : SIG[n++ % SIG.length]
    return { id: `w${i + 1}`, a, b: c, color }
  })
  return JSON.stringify({ version: 1, parts: ps, wires: ws, model: { version: 1, base, items: b.items } })
}
export const mount = (b: ReturnType<typeof builder>, part: string, type: string, p: V3, r: V3 = [0, 0, 0], params?: Record<string, number>) =>
  b.add('part', p, { part, r, s: [...partSize(type)], ...(params ? { params } : {}) })

export const SERVO = `// Servo 50 Hz, 16 bit: 0,5 ms = 0 do, 2,5 ms = 180 do
void servoSetup(int pin) { ledcAttach(pin, 50, 16); }
void servoGoc(int pin, int goc) { ledcWrite(pin, map(goc, 0, 180, 1638, 8192)); }
float docKhoangCach(int trig, int echo) {
  digitalWrite(trig, LOW);  delayMicroseconds(2);
  digitalWrite(trig, HIGH); delayMicroseconds(10);
  digitalWrite(trig, LOW);
  unsigned long us = pulseIn(echo, HIGH, 40000UL);
  return us ? us / 58.0f : 400;
}
`

/** Chép một mẫu có sẵn vào bộ dựng; trả về hàm lấy vật thứ n của một loại để nối linh kiện. */
export function fromTemplate(b: ReturnType<typeof builder>, id: string) {
  b.items.push(...MODEL_TEMPLATES.find(t => t.id === id)!.build().items)
  return (type: string, n = 0): ModelItem => b.items.filter(i => i.type === type)[n]
}
/** LED kèm điện trở hạn dòng. */
export const led = (id: string, gpio: number, color: string, x: number, y: number): { parts: P[]; wires: string[] } => ({
  parts: [[`r${id}`, 'resistor', x, y, { ohms: 330 }], [id, 'led', x + 10, y + 60, { color }]],
  wires: [`r${id}.1 board1.GPIO${gpio}`, `r${id}.2 ${id}.A`, `${id}.K board1.GND2`],
})
