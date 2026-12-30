// Thực thi các công cụ chạy trên trình duyệt do backend SkillBridge yêu cầu (sự kiện client_tool_calls):
// ui_read_page, ui_click, ui_type, ui_select, ui_press_key, ui_scroll, ui_navigate, ui_drag
// và chuyển tiếp công cụ của bề mặt đặc thù (iot_*) cho bề mặt đã đăng ký.
import type { AiClientToolCall, AiClientToolResult } from '../assistant.types'
import { isForbiddenUiRoute } from '../agent-safety'
import {
  centerOf, cleanText, dispatchFullClick, isInsideAiUi, isVisibleElement, setNativeValue, sleep, waitForPageSettle,
} from './dom'
import {
  highlightRect, moveCursorTo, moveCursorToElement, rippleAt, setCursorHolding, setCursorLabel, showCursor,
} from './cursor'
import { findEditorFor, findSurfaceForTool, type SurfaceRuntime } from './registry'
import { capturePageSnapshot, elementName, isDraggableElement, resolveRef, sensitiveKindOf } from './snapshot'

export type StepStatus = 'running' | 'done' | 'error' | 'blocked'

export interface ExecRuntime {
  navigate: (path: string) => void
  step: number
  signal?: AbortSignal
  startStep: (id: string, toolName: string, label: string) => void
  updateStep: (id: string, patch: { status?: StepStatus; detail?: string }) => void
  requestConsent: SurfaceRuntime['requestConsent']
  withApprovedBatch: SurfaceRuntime['withApprovedBatch']
  /** đang chờ người dùng trả lời hộp xác nhận */
  isPaused: () => boolean
  /** lấy (và xóa) kết quả gần nhất của cổng HTTP: request ghi bị chặn hoặc người dùng từ chối */
  consumeGateOutcome: () => { blocked: boolean; reason: string } | null
}

const TOOL_LABEL: Record<string, string> = {
  ui_read_page: 'Đọc trang hiện tại',
  ui_click: 'Bấm phần tử',
  ui_type: 'Nhập nội dung',
  ui_select: 'Chọn giá trị',
  ui_press_key: 'Nhấn phím',
  ui_scroll: 'Cuộn trang',
  ui_navigate: 'Mở trang',
  ui_drag: 'Kéo thả',
  iot_read: 'Đọc trạng thái IoT Lab',
  iot_catalog: 'Tra danh mục linh kiện',
  iot_circuit: 'Lắp mạch',
  iot_model: 'Lắp mô hình 3D',
  iot_code: 'Viết code',
  iot_sim: 'Điều khiển mô phỏng',
  iot_interact: 'Tác động linh kiện',
  net_read: 'Đọc trạng thái Hạ tầng Mạng & Server',
  net_catalog: 'Tra danh mục thiết bị mạng & Server',
  net_hardware: 'Lắp ráp Server & Module Cisco',
  net_topology: 'Dựng sơ đồ mạng & bấm cáp',
  net_cli: 'Cấu hình Cisco IOS CLI',
  net_desktop: 'Cấu hình dịch vụ Server / PC',
  net_physical3d: 'Điều khiển khung nhìn 2D/3D Data Center',
  net_sim: 'Điều khiển mô phỏng mạng',
  tw_read_project_context: 'Đọc thông tin dự án',
  tw_commit_plan: 'Gắn kế hoạch vào dự án',
  tw_schedule_meeting: 'Đặt lịch họp dự án',
}

type Outcome = { success: boolean; output: string; summary: string; status?: StepStatus }

function withSnapshot(message: string): string {
  return `${message}\n\n${capturePageSnapshot().text}`
}

function gateNote(rt: ExecRuntime, okMessage: string): Outcome {
  const gate = rt.consumeGateOutcome()
  if (gate?.blocked) {
    return {
      success: false,
      status: 'blocked',
      output: withSnapshot(`Cảnh báo thao tác ghi dữ liệu: ${gate.reason} Không thử lại thao tác này; hãy báo cho người dùng.`),
      summary: gate.reason,
    }
  }
  return { success: true, output: withSnapshot(okMessage), summary: okMessage }
}

async function settle(rt: ExecRuntime, quietMs = 280, timeoutMs = 4000) {
  await waitForPageSettle({ quietMs, timeoutMs, signal: rt.signal, isPaused: rt.isPaused })
}

function badRef(error: string): Outcome {
  return { success: false, status: 'error', output: withSnapshot(error), summary: error }
}

// ------------------------------------------------------------------ ui_click

async function uiClick(args: Record<string, unknown>, rt: ExecRuntime, reason: string): Promise<Outcome> {
  const ref = Number(args.ref)
  const resolved = resolveRef(ref)
  if (!resolved.ok) return badRef(resolved.error)
  const { element, label } = resolved

  if (sensitiveKindOf(element) === 'file') {
    const msg = 'Thao tác chọn tệp thuộc vùng cấm — người dùng cần tự chọn tệp.'
    return { success: false, status: 'blocked', output: withSnapshot(msg), summary: msg }
  }
  const href = element.closest('a')?.getAttribute('href')
  if (href && href.startsWith('/') && isForbiddenUiRoute(href)) {
    const msg = `Đường dẫn "${href}" thuộc vùng cấm — người dùng cần tự thực hiện.`
    return { success: false, status: 'blocked', output: withSnapshot(msg), summary: msg }
  }
  if (element.closest('[data-net-palette]')) {
    const msg = 'Không bấm lẻ nút thiết bị mạng bằng ui_click. Hãy dùng bộ công cụ net_* (net_read, net_topology, net_hardware, net_cli, net_desktop, net_physical3d, net_sim) để thiết kế sơ đồ, nối cáp và kiểm thử.'
    return { success: false, status: 'blocked', output: withSnapshot(msg), summary: 'Cần dùng công cụ net_*' }
  }
  if (element.closest('[data-iot-palette], [data-iot-model-palette], [data-iot-model-loose], [data-iot-model-sync2d]')) {
    const msg = 'Không bấm lẻ nút linh kiện/mô hình bằng ui_click. Hãy dùng bộ công cụ iot_* (iot_read, iot_circuit, iot_model, iot_code, iot_sim) để lắp mạch, nối dây, giữ/làm lại an toàn và gắn 3D.'
    return { success: false, status: 'blocked', output: withSnapshot(msg), summary: 'Cần dùng công cụ iot_*' }
  }

  element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  setCursorLabel(reason)
  const p = await moveCursorToElement(element, { signal: rt.signal })
  if (rt.signal?.aborted) return stopped()
  rippleAt(p)
  element.focus({ preventScroll: true })
  dispatchFullClick(element)
  await settle(rt)
  highlightRect(null)
  return gateNote(rt, `Đã bấm [${ref}] "${label}".`)
}

// ------------------------------------------------------------------ ui_type

async function uiType(args: Record<string, unknown>, rt: ExecRuntime, reason: string): Promise<Outcome> {
  const ref = Number(args.ref)
  const text = typeof args.text === 'string' ? args.text : String(args.text ?? '')
  const clearFirst = args.clearFirst !== false
  const resolved = resolveRef(ref)
  if (!resolved.ok) return badRef(resolved.error)
  const { element, label } = resolved

  const sensitive = sensitiveKindOf(element)
  if (sensitive) {
    const msg = `Không được phép tự nhập vào ô ${sensitive === 'file' ? 'chọn tệp' : 'mật khẩu/OTP'} [${ref}] "${label}".`
    return { success: false, status: 'blocked', output: withSnapshot(msg), summary: msg }
  }

  element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  setCursorLabel(reason)
  const p = await moveCursorToElement(element, { signal: rt.signal })
  if (rt.signal?.aborted) return stopped()
  rippleAt(p)

  const editor = findEditorFor(element)
  if (editor) {
    if (editor.adapter.writable && !editor.adapter.writable()) {
      const msg = `Trình soạn thảo [${ref}] không ghi được bằng ui_type${editor.adapter.hint ? ` — ${editor.adapter.hint}` : ''}.`
      return { success: false, status: 'error', output: withSnapshot(msg), summary: msg }
    }
    await editor.adapter.setText(text, { clearFirst })
  } else if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    element.focus({ preventScroll: true })
    setNativeValue(element, clearFirst ? text : `${element.value}${text}`)
  } else if (element.isContentEditable) {
    element.focus({ preventScroll: true })
    const sel = window.getSelection()
    const range = document.createRange()
    range.selectNodeContents(element)
    if (!clearFirst) range.collapse(false)
    sel?.removeAllRanges()
    sel?.addRange(range)
    // insertText đi qua đường nhập liệu của trình duyệt nên onInput và lịch sử hoàn tác đều hoạt động
    const ok = document.execCommand('insertText', false, text)
    if (!ok) {
      element.textContent = clearFirst ? text : `${element.textContent ?? ''}${text}`
      element.dispatchEvent(new InputEvent('input', { bubbles: true }))
    }
  } else {
    const msg = `Phần tử [${ref}] "${label}" không phải ô nhập liệu.`
    return { success: false, status: 'error', output: withSnapshot(msg), summary: msg }
  }

  await settle(rt, 220, 2500)
  highlightRect(null)
  return gateNote(rt, `Đã nhập "${cleanText(text, 40)}" vào [${ref}] "${label}".`)
}

// ------------------------------------------------------------------ ui_select

async function uiSelect(args: Record<string, unknown>, rt: ExecRuntime, reason: string): Promise<Outcome> {
  const ref = Number(args.ref)
  const value = typeof args.value === 'string' ? args.value.trim() : String(args.value ?? '').trim()
  const resolved = resolveRef(ref)
  if (!resolved.ok) return badRef(resolved.error)
  const { element, label } = resolved
  const needle = value.toLowerCase()

  setCursorLabel(reason)
  const p = await moveCursorToElement(element, { signal: rt.signal })
  if (rt.signal?.aborted) return stopped()
  rippleAt(p)

  let matched = false
  if (element instanceof HTMLSelectElement) {
    const opt = Array.from(element.options).find(o =>
      o.value.toLowerCase() === needle || o.text.trim().toLowerCase() === needle || o.text.toLowerCase().includes(needle))
    if (opt) { setNativeValue(element, opt.value); matched = true }
  } else {
    element.focus({ preventScroll: true })
    dispatchFullClick(element)
    await sleep(240, rt.signal)
    const options = Array.from(document.querySelectorAll<HTMLElement>(
      '[role="option"], [role="menuitem"], [role="listbox"] li, [data-floating] button, [data-floating] [role="button"]',
    )).filter(o => !isInsideAiUi(o) && isVisibleElement(o))
    const pick = options.find(o => elementName(o).toLowerCase() === needle) ?? options.find(o => elementName(o).toLowerCase().includes(needle))
    if (pick) {
      const pp = await moveCursorToElement(pick, { signal: rt.signal })
      rippleAt(pp)
      dispatchFullClick(pick)
      matched = true
    }
  }

  await settle(rt, 260, 3000)
  highlightRect(null)
  if (!matched) {
    const msg = `Không tìm thấy lựa chọn "${value}" trong [${ref}] "${label}".`
    return { success: false, status: 'error', output: withSnapshot(msg), summary: msg }
  }
  return gateNote(rt, `Đã chọn "${value}" tại [${ref}] "${label}".`)
}

// ------------------------------------------------------------------ ui_press_key

async function uiPressKey(args: Record<string, unknown>, rt: ExecRuntime): Promise<Outcome> {
  const key = typeof args.key === 'string' && ['Enter', 'Escape', 'Tab'].includes(args.key) ? args.key : 'Enter'
  const active = document.activeElement
  const target = active instanceof HTMLElement && !isInsideAiUi(active) ? active : document.body
  const init = { key, code: key, bubbles: true, cancelable: true }
  const notCancelled = target.dispatchEvent(new KeyboardEvent('keydown', init))
  target.dispatchEvent(new KeyboardEvent('keyup', init))
  if (key === 'Enter' && notCancelled && target instanceof HTMLInputElement && target.form) target.form.requestSubmit()
  await settle(rt)
  return gateNote(rt, `Đã nhấn phím ${key}.`)
}

// ------------------------------------------------------------------ ui_scroll

function scrollableAncestor(el: HTMLElement | null): HTMLElement | null {
  let cur = el
  while (cur && cur !== document.body) {
    const style = window.getComputedStyle(cur)
    if (/(auto|scroll)/.test(style.overflowY) && cur.scrollHeight > cur.clientHeight + 8) return cur
    cur = cur.parentElement
  }
  return null
}

async function uiScroll(args: Record<string, unknown>, rt: ExecRuntime): Promise<Outcome> {
  const ref = typeof args.ref === 'number' ? args.ref : null
  if (ref) {
    const resolved = resolveRef(ref)
    if (!resolved.ok) return badRef(resolved.error)
    resolved.element.scrollIntoView({ behavior: 'auto', block: 'center' })
  } else {
    const dir = typeof args.direction === 'string' ? args.direction.toLowerCase() : 'down'
    // nhiều màn TeamWorkspace cuộn trong khung nội dung chứ không cuộn cả cửa sổ
    const main = scrollableAncestor(document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2) as HTMLElement | null)
    const box: { scrollTop: number; scrollHeight: number; clientHeight: number } = main ?? document.documentElement
    const page = Math.round(box.clientHeight * 0.75)
    const top = dir === 'top' ? 0 : dir === 'bottom' ? box.scrollHeight : box.scrollTop + (dir === 'up' ? -page : page)
    if (main) main.scrollTo({ top, behavior: 'auto' })
    else window.scrollTo({ top, behavior: 'auto' })
  }
  await settle(rt, 200, 2000)
  return { success: true, output: capturePageSnapshot().text, summary: 'Đã cuộn trang.' }
}

// ------------------------------------------------------------------ ui_navigate

async function uiNavigate(args: Record<string, unknown>, rt: ExecRuntime, reason: string): Promise<Outcome> {
  const path = typeof args.path === 'string' ? args.path.trim() : ''
  if (!path.startsWith('/') || isForbiddenUiRoute(path)) {
    const msg = `Đường dẫn "${path}" thuộc vùng cấm hoặc không hợp lệ.`
    return { success: false, status: 'blocked', output: withSnapshot(msg), summary: msg }
  }
  setCursorLabel(reason || `Mở trang ${path}`)
  highlightRect(null)
  const current = `${window.location.pathname}${window.location.search}`
  if (current !== path) rt.navigate(path)
  await sleep(180, rt.signal)
  await settle(rt, 320, 5000)
  // Khi mở IoT Lab, chờ bề mặt iot-lab tải tài liệu & đăng ký xong để bước sau có đủ công cụ iot_*.
  if (/\/iot(?:[?#]|$)/i.test(path)) {
    const t0 = performance.now()
    while (performance.now() - t0 < 3000 && !rt.signal?.aborted) {
      if (findSurfaceForTool('iot_read')) break
      await sleep(120, rt.signal)
    }
  }
  const snap = capturePageSnapshot()
  return { success: true, output: `Đã mở trang ${snap.url}.\n\n${snap.text}`, summary: `Mở trang ${snap.url}` }
}

// ------------------------------------------------------------------ ui_drag

function fire(target: EventTarget, event: Event) { target.dispatchEvent(event) }

function pointerInit(p: { x: number; y: number }, buttons: number) {
  return { bubbles: true, cancelable: true, composed: true, clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, button: 0, buttons }
}

function dropPoint(target: HTMLElement, position: string): { x: number; y: number } {
  const r = target.getBoundingClientRect()
  const x = Math.round(r.left + r.width / 2)
  if (position === 'before') return { x, y: Math.round(r.top + Math.min(8, r.height / 4)) }
  if (position === 'after') return { x, y: Math.round(r.bottom - Math.min(8, r.height / 4)) }
  return { x, y: Math.round(r.top + r.height / 2) }
}

/** Kéo thả HTML5 (draggable): Kanban, lịch, sắp xếp sidebar. */
async function html5Drag(source: HTMLElement, target: HTMLElement, to: { x: number; y: number }, rt: ExecRuntime) {
  const from = centerOf(source)
  const dataTransfer = new DataTransfer()
  const ev = (type: string, p: { x: number; y: number }) =>
    new DragEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: p.x, clientY: p.y, dataTransfer })

  fire(source, ev('dragstart', from))
  // React cần một nhịp để ghi nhận "đang kéo thẻ nào" trước khi vùng thả nhận dragover/drop
  await sleep(90, rt.signal)
  fire(source, ev('drag', from))
  fire(target, ev('dragenter', to))
  fire(target, ev('dragover', to))
  await moveCursorTo(to, { signal: rt.signal })
  fire(target, ev('dragover', to))
  await sleep(70, rt.signal)
  if (!rt.signal?.aborted) fire(target, ev('drop', to))
  fire(source.isConnected ? source : document.body, ev('dragend', to))
}

/** Kéo bằng pointer/mouse event (Gantt, dashboard lưới, thanh chia khung). */
async function pointerDrag(source: HTMLElement, to: { x: number; y: number }, rt: ExecRuntime) {
  const from = centerOf(source)
  const hasPointer = typeof PointerEvent !== 'undefined'
  const pe = (type: string, p: { x: number; y: number }, buttons: number) =>
    new PointerEvent(type, { ...pointerInit(p, buttons), pointerId: 1, pointerType: 'mouse', isPrimary: true })
  const me = (type: string, p: { x: number; y: number }, buttons: number) => new MouseEvent(type, pointerInit(p, buttons))

  if (hasPointer) fire(source, pe('pointerdown', from, 1))
  fire(source, me('mousedown', from, 1))
  await sleep(40, rt.signal)

  const steps = 8
  for (let i = 1; i <= steps; i += 1) {
    if (rt.signal?.aborted) break
    const p = { x: Math.round(from.x + ((to.x - from.x) * i) / steps), y: Math.round(from.y + ((to.y - from.y) * i) / steps) }
    const under = (document.elementFromPoint(p.x, p.y) as HTMLElement | null) ?? source
    const tgt = isInsideAiUi(under) ? source : under
    if (hasPointer) fire(tgt, pe('pointermove', p, 1))
    fire(tgt, me('mousemove', p, 1))
    await moveCursorTo(p, { ms: 38, signal: rt.signal })
  }

  if (rt.signal?.aborted) {
    // Reset the drag delta before releasing so cancellation cannot commit a partial move.
    if (hasPointer) fire(source, pe('pointermove', from, 1))
    fire(source, me('mousemove', from, 1))
    if (hasPointer) fire(source, pe('pointerup', from, 0))
    fire(source, me('mouseup', from, 0))
    return
  }
  const under = (document.elementFromPoint(to.x, to.y) as HTMLElement | null) ?? source
  const end = isInsideAiUi(under) ? source : under
  if (hasPointer) fire(end, pe('pointerup', to, 0))
  fire(end, me('mouseup', to, 0))
}

async function uiDrag(args: Record<string, unknown>, rt: ExecRuntime, reason: string): Promise<Outcome> {
  const fromRef = Number(args.fromRef)
  const src = resolveRef(fromRef)
  if (!src.ok) return badRef(src.error)
  const position = typeof args.position === 'string' ? args.position : 'inside'
  const hasTarget = args.toRef !== undefined && args.toRef !== null && args.toRef !== ''
  const dx = Number(args.dx ?? 0) || 0
  const dy = Number(args.dy ?? 0) || 0

  let targetEl: HTMLElement | null = null
  let targetLabel = ''
  if (hasTarget) {
    const tgt = resolveRef(Number(args.toRef))
    if (!tgt.ok) return badRef(tgt.error)
    targetEl = tgt.element
    targetLabel = tgt.label
  } else if (!dx && !dy) {
    return badRef('ui_drag cần toRef hoặc dx/dy khác 0.')
  }

  // nguồn kéo thực tế: phần tử draggable gần nhất (model có thể chỉ vào chữ bên trong thẻ)
  const source = (src.element.closest('[draggable="true"], [data-ai-drag]') as HTMLElement | null) ?? src.element
  if (!isDraggableElement(source)) {
    return badRef(`Phần tử [${fromRef}] "${src.label}" không kéo được — chọn phần tử có ghi "kéo được".`)
  }

  source.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  targetEl?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  await sleep(60, rt.signal)

  setCursorLabel(reason)
  const start = await moveCursorToElement(source, { signal: rt.signal })
  if (rt.signal?.aborted) return stopped()
  rippleAt(start)
  setCursorHolding(true, cleanText(src.label, 36))

  const to = targetEl ? dropPoint(targetEl, position) : { x: start.x + dx, y: start.y + dy }
  if (targetEl) highlightRect(targetEl.getBoundingClientRect())

  try {
    const html5 = source.getAttribute('draggable') === 'true' && !!targetEl
    if (html5) await html5Drag(source, targetEl!, to, rt)
    else await pointerDrag(source, to, rt)
  } finally {
    setCursorHolding(false)
    highlightRect(null)
  }

  await settle(rt, source.matches('.dash-handle') ? 650 : 320, 4500)
  const where = targetEl ? `vào [${Number(args.toRef)}] "${targetLabel}"` : `lệch (${dx}, ${dy}) px`
  return gateNote(rt, `Đã kéo [${fromRef}] "${src.label}" ${where}. Kiểm tra ảnh chụp bên dưới để xác nhận vị trí mới.`)
}

// ------------------------------------------------------------------ điều phối

function stopped(): Outcome {
  return { success: false, status: 'error', output: 'Người dùng đã dừng thao tác.', summary: 'Đã dừng bởi người dùng' }
}

export async function executeClientToolCalls(calls: AiClientToolCall[], rt: ExecRuntime): Promise<AiClientToolResult[]> {
  const results: AiClientToolResult[] = []
  showCursor()

  for (const call of calls) {
    const args = call.arguments ?? {}
    const reason = typeof args.reason === 'string' && args.reason.trim() ? args.reason.trim() : (TOOL_LABEL[call.name] ?? call.name)
    const logId = `${call.callId}-${rt.step}`
    rt.startStep(logId, call.name, reason)

    if (rt.signal?.aborted) {
      const o = stopped()
      rt.updateStep(logId, { status: 'error', detail: o.summary })
      results.push({ callId: call.callId, name: call.name, success: false, output: o.output, summary: o.summary })
      continue
    }

    rt.consumeGateOutcome()
    let outcome: Outcome
    try {
      const surface = findSurfaceForTool(call.name)
      if (surface) {
        const res = await surface.execute(call, {
          signal: rt.signal,
          step: rt.step,
          requestConsent: rt.requestConsent,
          withApprovedBatch: rt.withApprovedBatch,
          log: detail => rt.updateStep(logId, { detail }),
        })
        const gate = rt.consumeGateOutcome()
        outcome = gate?.blocked
          ? { success: false, status: 'blocked', output: `Cảnh báo thao tác ghi dữ liệu: ${gate.reason}\n\n${res.output}`, summary: gate.reason }
          : { success: res.success, output: res.output, summary: res.summary ?? reason, status: res.success ? 'done' : 'error' }
      } else if (call.name.startsWith('iot_')) {
        const msg = 'IoT Lab chưa mở nên chưa dùng được công cụ iot_*. Hãy mở IoT Lab của một project loại IoT (đường dẫn /<workspace>/projects/<projectId>/iot) bằng ui_navigate rồi thử lại.'
        outcome = { success: false, status: 'error', output: withSnapshot(msg), summary: 'IoT Lab chưa mở' }
      } else {
        switch (call.name) {
          case 'ui_read_page': {
            await settle(rt, 180, 1500)
            const snap = capturePageSnapshot()
            outcome = { success: true, output: snap.text, summary: `Đọc trang ${snap.url} (${snap.elementCount} phần tử)` }
            break
          }
          case 'ui_click': outcome = await uiClick(args, rt, reason); break
          case 'ui_type': outcome = await uiType(args, rt, reason); break
          case 'ui_select': outcome = await uiSelect(args, rt, reason); break
          case 'ui_press_key': outcome = await uiPressKey(args, rt); break
          case 'ui_scroll': outcome = await uiScroll(args, rt); break
          case 'ui_navigate': outcome = await uiNavigate(args, rt, reason); break
          case 'ui_drag': outcome = await uiDrag(args, rt, reason); break
          default:
            outcome = { success: false, status: 'error', output: withSnapshot(`Công cụ "${call.name}" không được hỗ trợ trên TeamWorkspace.`), summary: `Không hỗ trợ ${call.name}` }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Lỗi thực thi công cụ giao diện.'
      outcome = { success: false, status: 'error', output: withSnapshot(message), summary: message }
    }

    rt.updateStep(logId, { status: outcome.status ?? (outcome.success ? 'done' : 'error'), detail: cleanText(outcome.summary, 160) })
    results.push({ callId: call.callId, name: call.name, success: outcome.success, output: outcome.output, summary: cleanText(outcome.summary, 200) })
  }

  setCursorHolding(false)
  highlightRect(null)
  setCursorLabel('Cú đang suy nghĩ bước tiếp theo…')
  return results
}
