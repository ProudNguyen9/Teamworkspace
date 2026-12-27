// Tiện ích DOM dùng chung cho agent: nhận biết vùng của trợ lý, phần tử hiển thị, chờ trang lắng.
import { getInFlightRequestCount, subscribeInFlightChange } from '../../../api/sb-mode'

/** Mọi thứ thuộc giao diện trợ lý (khung chat, con trỏ ảo, hộp xác nhận) — agent không đọc và không bấm vào đây. */
export const AI_UI_SELECTOR = '[data-ai-assistant-root], [data-ai-ignore]'

export function isInsideAiUi(el: Element | null): boolean {
  return !!el?.closest(AI_UI_SELECTOR)
}

export function isVisibleElement(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement) && !(el instanceof SVGElement)) return false
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

export function isHiddenByStyle(el: Element): boolean {
  if (el instanceof HTMLElement && (el.hidden || el.closest('[hidden]'))) return true
  if (el.getAttribute('aria-hidden') === 'true') return true
  if (el instanceof HTMLInputElement && el.type === 'hidden') return true
  const style = window.getComputedStyle(el)
  return style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0'
}

export function cleanText(raw: string | null | undefined, maxLen = 90): string {
  const collapsed = (raw ?? '').replace(/\s+/g, ' ').trim()
  return collapsed.length <= maxLen ? collapsed : `${collapsed.slice(0, maxLen - 1)}…`
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0 || signal?.aborted) return Promise.resolve()
  return new Promise(resolve => {
    const done = () => { window.clearTimeout(timer); signal?.removeEventListener('abort', done); resolve() }
    const timer = window.setTimeout(done, ms)
    signal?.addEventListener('abort', done, { once: true })
  })
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

export function centerOf(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect()
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
}

export function clampToViewport(p: { x: number; y: number }): { x: number; y: number } {
  return {
    x: Math.min(Math.max(p.x, 6), window.innerWidth - 6),
    y: Math.min(Math.max(p.y, 6), window.innerHeight - 6),
  }
}

/** Gán giá trị cho input/textarea/select theo cách React nhận biết được (setter gốc + sự kiện input/change). */
export function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set
  if (setter) setter.call(el, value)
  else el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

export function dispatchFullClick(el: HTMLElement) {
  const { x, y } = centerOf(el)
  const base = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }
  if (typeof PointerEvent !== 'undefined') el.dispatchEvent(new PointerEvent('pointerdown', { ...base, pointerId: 1, isPrimary: true }))
  el.dispatchEvent(new MouseEvent('mousedown', base))
  if (typeof PointerEvent !== 'undefined') el.dispatchEvent(new PointerEvent('pointerup', { ...base, pointerId: 1, isPrimary: true }))
  el.dispatchEvent(new MouseEvent('mouseup', base))
  el.click()
}

export interface SettleOptions {
  quietMs?: number
  timeoutMs?: number
  signal?: AbortSignal
  /** Trả true khi agent đang chờ người dùng trả lời hộp xác nhận — khi đó không tính giờ. */
  isPaused?: () => boolean
}

/**
 * Chờ giao diện "lắng": không còn request đang bay và DOM (ngoài vùng trợ lý) im lặng `quietMs`.
 * Luôn kết thúc sau `timeoutMs` để một trang có hoạt ảnh liên tục không treo agent.
 */
export function waitForPageSettle(opts: SettleOptions = {}): Promise<void> {
  const quietMs = opts.quietMs ?? 280
  const timeoutMs = opts.timeoutMs ?? 4000
  if (opts.signal?.aborted) return Promise.resolve()

  return new Promise<void>(resolve => {
    let settled = false
    let quietTimer: number | null = null
    let maxTimer: number | null = null
    let observer: MutationObserver | null = null
    let unsubNet: (() => void) | null = null
    let pausePoll: number | null = null

    const finish = () => {
      if (settled) return
      settled = true
      if (quietTimer !== null) window.clearTimeout(quietTimer)
      if (maxTimer !== null) window.clearTimeout(maxTimer)
      if (pausePoll !== null) window.clearInterval(pausePoll)
      observer?.disconnect()
      unsubNet?.()
      opts.signal?.removeEventListener('abort', finish)
      resolve()
    }

    const schedule = () => {
      if (settled) return
      if (quietTimer !== null) { window.clearTimeout(quietTimer); quietTimer = null }
      if (opts.isPaused?.()) {
        if (maxTimer !== null) { window.clearTimeout(maxTimer); maxTimer = null }
        return
      }
      if (maxTimer === null) maxTimer = window.setTimeout(finish, timeoutMs)
      if (getInFlightRequestCount() > 0) return
      quietTimer = window.setTimeout(() => {
        if (!opts.isPaused?.() && getInFlightRequestCount() === 0) finish()
        else schedule()
      }, quietMs)
    }

    observer = new MutationObserver(records => {
      // thay đổi chỉ nằm trong vùng trợ lý (con trỏ ảo, nhật ký bước) không tính là trang đang đổi
      if (records.every(r => r.target instanceof Element && isInsideAiUi(r.target))) return
      schedule()
    })
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true })
    unsubNet = subscribeInFlightChange(schedule)
    if (opts.isPaused) pausePoll = window.setInterval(schedule, 250)
    opts.signal?.addEventListener('abort', finish, { once: true })
    schedule()
  })
}
