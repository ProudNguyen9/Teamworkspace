// Kích thước thật (cm) của linh kiện khi gắn lên mô hình.
import { PART_DEFS, UNITS_PER_MM, type CircuitPart } from '../iotModel'
import { WOKWI_MAP } from '../wokwiMap'
import { round, type ModelItem, type V3 } from './modelDoc'

const REAL: Record<string, V3> = {
  led: [0.6, 0.9, 0.6], 'ir-led': [0.6, 0.9, 0.6], 'rgb-led': [0.6, 0.9, 0.6], button: [1.2, 0.9, 1.2], 'button-6': [0.6, 0.6, 0.6],
  servo: [2.3, 2.9, 1.2], 'servo-mg996': [4, 4.4, 2], 'dc-motor': [2.4, 2.4, 3.6], stepper: [2.8, 2.4, 2.8], nema17: [4.2, 4.6, 4.2],
  ultrasonic: [4.5, 1.5, 2], pir: [2.4, 2.2, 3.2], pump: [2.4, 3, 4.5], fan: [4, 1, 4], buzzer: [1.2, 1, 1.2], speaker: [4, 1.8, 4], vibro: [1, 0.3, 1], solenoid: [2, 1.6, 4.5],
  relay: [2.6, 1.9, 5], 'relay-2': [3.9, 1.9, 5], 'relay-4': [7.5, 1.9, 5.5], ldr: [0.5, 0.7, 0.5], dht22: [1.5, 0.9, 2.6],
  soil: [2, 0.25, 6], 'soil-cap': [2.2, 0.25, 9], water: [2, 0.25, 6.2], rain: [4, 0.3, 5.4], flame: [1.5, 0.8, 3.4], 'ir-obstacle': [1.5, 0.9, 3.4],
  resistor: [0.9, 0.3, 0.3], capacitor: [0.6, 1.1, 0.6], diode: [0.7, 0.3, 0.3], 'transistor-npn': [0.5, 0.5, 0.4], 'transistor-pnp': [0.5, 0.5, 0.4],
  bat9v: [2.65, 1.75, 4.85], 'holder-aa': [6.2, 1.6, 5.8], solar: [7, 0.4, 5.5], 'rfid-card': [8.5, 0.1, 5.4], 'ir-remote': [4, 0.7, 8.6],
  keypad: [6.9, 0.4, 7.7], 'keypad-3x4': [5.6, 0.4, 7], lcd1602: [8, 1.3, 3.6], ssd1306: [2.7, 0.5, 2.7], pot: [1.7, 2, 1.7], joystick: [2.6, 3, 3.4],
  tmp36: [0.5, 0.5, 0.4], lm35: [0.5, 0.5, 0.4], ds18b20: [0.5, 0.5, 0.4], ntc: [0.5, 0.4, 0.3], hall: [0.5, 0.5, 0.3], reed: [1.8, 0.3, 0.3],
}
export function partSize(type: string): V3 {
  const r = REAL[type]
  if (r) return r
  const d = PART_DEFS[type]
  if (!d) return [2.5, 0.5, 2]
  const k = type in WOKWI_MAP ? 3.78 : UNITS_PER_MM   // px@96dpi hoặc đơn vị vẽ → mm
  const c = (v: number) => round(Math.max(0.6, Math.min(9, v / k / 10)), 2)
  return [c(d.w), type === 'esp32-devkit' || type.startsWith('arduino') ? 1.3 : 0.6, c(d.h)]
}
/** Linh kiện có hướng nhìn → mặc định dựng đứng, mặt quay về người xem. */
const UPRIGHT = new Set(['ultrasonic', 'vl53l0x', 'pir', 'ir-obstacle', 'flame', 'lcd1602', 'ssd1306', 'keypad', 'keypad-3x4', 'nokia5110', 'st7735', 'ili9341', 'epaper-29', 'tm1637', 'seg7-4', 'max7219', 'led-matrix-ws', 'rfid-reader', 'dht22', 'water', 'soil', 'soil-cap'])
export const partItem = (id: string, part: CircuitPart): ModelItem =>
  ({ id, type: 'part', part: part.id, p: [0, 0, 0], r: UPRIGHT.has(part.type) ? [90, 0, 0] : [0, 0, 0], s: [...partSize(part.type)] })
