import { isBoardPart, partDef, type BlynkLink, type CircuitPart } from './iotModel'

type Signal = { id: string; label: string } & (
  | { kind: 'input' | 'gpio'; gpio: number }
  | { kind: 'sensor'; value: number }
)

// Cùng đơn vị và giá trị ban đầu với thanh chỉnh trên mạch, không phải số đếm ADC.
type Field = [key: string, label: string, initial: number]
const temp: Field = ['temp', 'Nhiệt độ (°C)', 25]
const hum: Field = ['hum', 'Độ ẩm (%)', 60]
const lux: Field = ['lux', 'Độ sáng (lux)', 500]
const pot: Field = ['value', 'Vị trí (%)', 50]
const soil: Field = ['moist', 'Độ ẩm đất (%)', 40]
const pressure: Field = ['press', 'Áp suất (hPa)', 1013]
const fields: Record<string, Field[]> = {
  dht22: [['temp', temp[1], 23.5], hum], sht31: [temp, hum], hdc1080: [temp, hum], aht20: [temp, hum],
  tmp36: [temp], ds18b20: [temp], lm35: [temp], ntc: [temp], bmp280: [temp, pressure], bmp180: [temp, pressure],
  bh1750: [lux], tsl2561: [lux], ldr: [lux], pot: [pot], 'slide-pot': [pot], soil: [soil], 'soil-cap': [soil],
  ultrasonic: [['distance', 'Khoảng cách (cm)', 40]], vl53l0x: [['mm', 'Khoảng cách (mm)', 200]],
  water: [['level', 'Mực nước (%)', 40]], pulse: [['bpm', 'Nhịp tim (bpm)', 72]],
  ph: [['ph', 'Độ pH', 7]], turbidity: [['ntu', 'Độ đục (NTU)', 50]], uv: [['uvi', 'Chỉ số UV', 0]],
}

export function blynkSignals(parts: CircuitPart[]): Signal[] {
  const board = parts.find(p => p.type === 'esp32-devkit') ?? parts.find(p => isBoardPart(p.type))
  if (!board) return []
  const signals: Signal[] = []
  const pins = partDef(board).pins.filter(p => p.gpio != null && (board.type === 'esp32-devkit' || p.gpio < 20))
  for (const pin of pins.sort((a, b) => a.gpio! - b.gpio!)) {
    const gpio = pin.gpio!
    const label = board.type === 'esp32-devkit' ? `GPIO${gpio}` : pin.label
    signals.push({ kind: 'input', id: `input:${gpio}`, label: `→ ${label} · INPUT`, gpio })
    signals.push({ kind: 'gpio', id: `gpio:${gpio}`, label: `← ${label} · mức logic`, gpio })
  }
  for (const part of parts) {
    if (!Object.hasOwn(fields, part.type)) continue
    for (const [field, name, initial] of fields[part.type]) {
      const value = Number(part.props[field] ?? initial)
      if (Number.isFinite(value)) signals.push({
        kind: 'sensor', id: `sensor:${part.id}:${field}`, label: `← ${part.id} · ${name}`, value,
      })
    }
  }
  return signals
}

export function blynkMapping(links: BlynkLink[], signals: Signal[], pins: Record<number, number>) {
  const inputs: Record<number, number> = {}
  const readings: Record<number, number> = {}
  const used = new Set<number>()
  let issue = ''
  if (links.length > 16) issue = 'Mỗi phiên hỗ trợ tối đa 16 chân.'
  for (const { pin, signal } of links) {
    const s = signals.find(x => x.id === signal)
    if (!Number.isInteger(pin) || pin < 0 || pin > 255) issue = 'Nhập số chân từ V0 đến V255.'
    else if (used.has(pin)) issue = `V${pin} đang được gán hai lần.`
    else if (!s) issue = `Chọn tín hiệu có trên mạch cho V${pin}.`
    else if (s.kind === 'input') {
      if (Object.values(inputs).includes(s.gpio)) issue = 'Không thể đặt hai công tắc cho cùng một chân vào.'
      inputs[pin] = s.gpio
    } else {
      const value = s.kind === 'sensor' ? s.value : pins[s.gpio]
      if (value != null) readings[pin] = value
    }
    used.add(pin)
  }
  return { inputs, readings, issue }
}
