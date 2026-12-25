// Kiểu dữ liệu và khe nối dùng chung của danh mục vật dụng.
import type { V3 } from './modelDoc'

export interface SlotDef { key: string; label: string; accepts: string[] }
export interface ParamDef { key: string; label: string; min: number; max: number; step: number; def: number; unit?: string }
export interface TextParam { key: string; label: string; def: string }
export interface ModelDef {
  type: string
  name: string
  cat: string
  size: V3
  color: string
  mat: string
  kw?: string
  hint?: string
  slots?: SlotDef[]
  params?: ParamDef[]
  text?: TextParam
  /** đặt lên trên mọi thứ bên dưới (mái nhà) */
  over?: boolean
  /** kéo đi lại được khi vận hành (xe, người…) */
  mobile?: boolean
  /** thân nhiệt/khối lớn làm PIR phát hiện khi di chuyển */
  warm?: boolean
  /** tự đi bằng chân, mặt hướng +Z (xe thì đầu hướng −Z) */
  walks?: boolean
  /** khí luồn qua được (vật nhỏ, thưa) */
  loose?: boolean
  /** phần đặc theo chiều cao [đáy, đỉnh] 0..1 cho tia cảm biến và khói; null = rỗng */
  solid?: [number, number] | null
  /** hình đã cố định chất liệu (lá, kính, nước…) nên chỉ đổi được màu */
  fixed?: boolean
}

export const GO: ParamDef = { key: 'go', label: 'Tự chạy', min: 0, max: 30, step: 1, def: 0, unit: 'cm/s' }
export const SERVO = ['servo', 'servo-mg996'], MOTOR = ['dc-motor', 'stepper', 'nema17'], RELAY = ['relay', 'relay-2', 'relay-4']
export const MOVE = [...SERVO, ...MOTOR, ...RELAY, 'solenoid']
export const SPIN = ['dc-motor', 'fan', 'nema17', 'stepper', ...RELAY]
export const LIGHT = ['led', 'rgb-led', ...RELAY]
export const PUMP = ['pump', 'dc-motor', ...RELAY]
export const ACTUATORS = new Set([...MOVE, ...SPIN, ...LIGHT, ...PUMP, 'buzzer', 'speaker', 'vibro'])

export const drive = (label: string): SlotDef[] => [{ key: 'drive', label, accepts: MOVE }]
export const lamp = (label = 'Đèn sáng theo'): SlotDef[] => [{ key: 'light', label, accepts: LIGHT }]
export const OPEN: ParamDef = { key: 'open', label: 'Mở sẵn', min: 0, max: 100, step: 5, def: 0, unit: '%' }
export const A0: ParamDef = { key: 'a0', label: 'Góc servo khi đóng', min: 0, max: 180, step: 5, def: 0, unit: '°' }
export const A1: ParamDef = { key: 'a1', label: 'Góc servo khi mở', min: 0, max: 180, step: 5, def: 90, unit: '°' }
export const MOVING = [OPEN, A0, A1]
export const LEVEL: ParamDef = { key: 'level', label: 'Mực nước ban đầu', min: 0, max: 100, step: 5, def: 50, unit: '%' }
export const FLOW: ParamDef = { key: 'flow', label: 'Tốc độ bơm', min: 1, max: 30, step: 1, def: 8, unit: '%/s' }
export const TANK_SLOTS: SlotDef[] = [
  { key: 'pumpIn', label: 'Bơm nước vào', accepts: PUMP },
  { key: 'pumpOut', label: 'Bơm nước ra', accepts: PUMP },
]
export const MOIST: ParamDef = { key: 'moist', label: 'Độ ẩm đất ban đầu', min: 0, max: 100, step: 5, def: 30, unit: '%' }
export const WATERING: SlotDef[] = [{ key: 'pumpIn', label: 'Bơm tưới', accepts: PUMP }]

export const D = (type: string, name: string, cat: string, size: V3, color: string, mat: string, o: Partial<ModelDef> = {}): ModelDef =>
  ({ type, name, cat, size, color, mat, ...o })

