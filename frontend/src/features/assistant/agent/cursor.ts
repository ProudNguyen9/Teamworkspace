// Con trỏ ảo của Cú: cho người dùng thấy agent đang bấm/kéo/gõ ở đâu.
// Trạng thái nằm trong store; AgentCursorOverlay chỉ việc vẽ. Mọi chuyển động tôn trọng "giảm chuyển động".
import { create } from 'zustand'
import { clampToViewport, prefersReducedMotion, sleep } from './dom'

export interface CursorPoint { x: number; y: number }

interface CursorState {
  visible: boolean
  pos: CursorPoint
  /** thời lượng transition của lần di chuyển hiện tại (ms) */
  moveMs: number
  label: string | null
  /** đang giữ nút (kéo thả) */
  holding: boolean
  /** nhãn vật đang kéo (tên linh kiện, tên thẻ) */
  carry: string | null
  /** dây cao su từ điểm neo tới con trỏ (nối dây mạch) — tọa độ màn hình */
  tether: { from: CursorPoint; color: string } | null
  /** vòng gợn tại điểm bấm */
  ripple: { x: number; y: number; key: number } | null
  /** khung tô sáng phần tử đích */
  highlight: { left: number; top: number; width: number; height: number } | null
}

const origin = (): CursorPoint =>
  typeof window === 'undefined' ? { x: 400, y: 300 } : { x: window.innerWidth - 72, y: window.innerHeight - 72 }

export const useAgentCursor = create<CursorState>(() => ({
  visible: false, pos: origin(), moveMs: 0, label: null, holding: false, carry: null, tether: null, ripple: null, highlight: null,
}))

let rippleKey = 0

export function cursorPos(): CursorPoint {
  return useAgentCursor.getState().pos
}

export function showCursor(label?: string | null) {
  const s = useAgentCursor.getState()
  useAgentCursor.setState({ visible: true, label: label ?? s.label, pos: s.visible ? s.pos : origin() })
}

export function hideCursor() {
  useAgentCursor.setState({ visible: false, label: null, holding: false, carry: null, tether: null, ripple: null, highlight: null })
}

export function setCursorLabel(label: string | null) {
  useAgentCursor.setState({ label })
}

export function setCursorHolding(holding: boolean, carry: string | null = null) {
  useAgentCursor.setState({ holding, carry: holding ? carry : null })
}

export function setCursorTether(tether: CursorState['tether']) {
  useAgentCursor.setState({ tether })
}

export function highlightRect(rect: DOMRect | null) {
  useAgentCursor.setState({
    highlight: rect ? { left: rect.left - 3, top: rect.top - 3, width: rect.width + 6, height: rect.height + 6 } : null,
  })
}

export function rippleAt(p: CursorPoint) {
  rippleKey += 1
  useAgentCursor.setState({ ripple: { ...p, key: rippleKey } })
}

/** Di chuyển con trỏ tới điểm màn hình; thời lượng tỉ lệ quãng đường, bằng 0 khi người dùng bật giảm chuyển động. */
export async function moveCursorTo(target: CursorPoint, opts: { ms?: number; signal?: AbortSignal; speed?: number } = {}): Promise<void> {
  const to = clampToViewport(target)
  const from = cursorPos()
  const dist = Math.hypot(to.x - from.x, to.y - from.y)
  const reduced = prefersReducedMotion()
  const ms = reduced ? 0 : Math.round((opts.ms ?? Math.min(520, 140 + dist * 0.45)) * (opts.speed ?? 1))
  useAgentCursor.setState({ visible: true, pos: to, moveMs: ms })
  if (ms > 0) await sleep(ms + 20, opts.signal)
}

export async function moveCursorToElement(el: Element, opts: { ms?: number; signal?: AbortSignal; speed?: number; highlight?: boolean } = {}): Promise<CursorPoint> {
  const rect = el.getBoundingClientRect()
  const p = { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) }
  if (opts.highlight !== false) highlightRect(rect)
  await moveCursorTo(p, opts)
  return p
}
