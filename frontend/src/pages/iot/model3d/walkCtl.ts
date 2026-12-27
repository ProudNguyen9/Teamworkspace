// Trạng thái điều khiển chung giữa khung 3D (người đi) và lớp nút bấm phủ trên màn hình.
import type { V3 } from './modelDoc'

export type WalkAct = 'take' | 'lift' | 'use' | 'wire' | 'spin' | 'cancel'
export interface HudState {
  /** vật đang nhìn vào */
  name: string; note: string; take: boolean
  /** mở được bảng mạch (hộp mạch, board) */
  open: boolean; use: string; wire: boolean
  /** tên vật đang cầm; `fits` = chỗ đang ngắm đặt được */
  hold: string; fits: boolean
  /** tên thiết bị đang kéo dây dở */
  link: string
  locked: boolean
}
const BLANK: HudState = { name: '', note: '', take: false, open: false, use: '', wire: false, hold: '', fits: false, link: '', locked: false }
export class WalkCtl {
  keys = new Set<string>()
  yaw = 0; pitch = 0
  /** điểm muốn bắt đầu (bấm đúp trên mô hình); null = tự chọn chỗ trong nhà */
  start: V3 | null
  hud: HudState = BLANK
  act: (k: WalkAct) => void = () => {}
  click: (id: string, d: number) => void = () => {}
  wake: () => void = () => {}
  /** con trỏ đang ở trên khung vẽ (chuột tự do): ngắm theo con trỏ thay vì giữa màn hình */
  mouse: { x: number; y: number } | null = null
  onMove: (x: number, z: number, yaw: number) => void = () => {}
  private subs = new Set<() => void>()
  constructor(start: V3 | null = null) { this.start = start }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  get = () => this.hud
  set(h: Partial<HudState>) {
    if (Object.entries(h).every(([k, v]) => this.hud[k as keyof HudState] === v)) return
    this.hud = { ...this.hud, ...h }
    for (const f of this.subs) f()
  }
  press(k: string, on: boolean) { if (on) this.keys.add(k); else this.keys.delete(k); this.wake() }
}
