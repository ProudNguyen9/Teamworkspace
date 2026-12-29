// Ảnh chụp trang dạng văn bản đánh số [n] — đúng giao thức của bộ công cụ ui_* ở backend SkillBridge.
// Mỗi lần chụp tạo bảng `số → phần tử` mới; ui_click/ui_type/ui_select/ui_drag chỉ nhận số từ lần chụp gần nhất.
import { AI_UI_SELECTOR, cleanText, isHiddenByStyle, isInsideAiUi, isVisibleElement } from './dom'
import { findEditorFor, listEditors, listSurfaces } from './registry'

export interface PageSnapshot {
  text: string
  version: number
  elementCount: number
  url: string
  title: string
}

const MAX_ELEMENTS = 120
const MAX_SNAPSHOT_CHARS = 6000

/** Vùng có công cụ riêng (canvas mạch, palette linh kiện/mô hình, Monaco) — không liệt kê từng phần tử con vào ảnh chụp để AI dùng đúng tool iot_*. */
const OPAQUE_SELECTOR = '[data-iot-canvas], [data-iot-palette], [data-iot-model-palette], [data-iot-model-loose], [data-iot-model-sync2d], .monaco-editor'

const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="combobox"]',
  '[draggable="true"]',
  '[data-ai-drag]',
  '[data-ai-drop]',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

const CONTAINER_SELECTOR = 'a[href], button, label, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [draggable="true"], [data-ai-drag]'

let versionCounter = 0
let refMap = new Map<number, HTMLElement>()

export type SensitiveKind = 'password' | 'otp' | 'file'

export function sensitiveKindOf(el: HTMLElement): SensitiveKind | null {
  if (el.dataset.aiSensitive === 'true' || el.closest("[data-ai-sensitive='true']")) return 'password'
  if (el instanceof HTMLInputElement) {
    const type = (el.type || 'text').toLowerCase()
    if (type === 'password') return 'password'
    if (type === 'file') return 'file'
    const ac = (el.getAttribute('autocomplete') || '').toLowerCase()
    if (ac === 'one-time-code' || ac.includes('password')) return 'otp'
  }
  const descriptor = [el.getAttribute('aria-label'), el.getAttribute('placeholder'), el.getAttribute('name'), el.id]
    .filter(Boolean).join(' ').toLowerCase()
  if (/(^|\b)(otp|mã\s*xác\s*nhận|mã\s*xác\s*thực|2fa|totp|mật\s*khẩu|password)(\b|$)/i.test(descriptor)
    && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el.isContentEditable)) {
    return /(otp|2fa|totp|xác\s*nhận|xác\s*thực)/i.test(descriptor) ? 'otp' : 'password'
  }
  return null
}

function labelFromAssociations(el: HTMLElement): string {
  const aria = el.getAttribute('aria-label')
  if (aria?.trim()) return aria.trim()
  const labelledBy = el.getAttribute('aria-labelledby')
  if (labelledBy) {
    const parts = labelledBy.split(/\s+/).map(id => document.getElementById(id)?.innerText?.trim()).filter(Boolean)
    if (parts.length) return parts.join(' ')
  }
  if (el.id) {
    try {
      const explicit = document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(el.id)}"]`)
      if (explicit?.innerText?.trim()) return explicit.innerText.trim()
    } catch { /* id không hợp lệ cho selector */ }
  }
  const wrapping = el.closest('label')
  if (wrapping) {
    const clone = wrapping.cloneNode(true) as HTMLElement
    clone.querySelectorAll('input, select, textarea').forEach(n => n.remove())
    const text = clone.innerText?.trim()
    if (text) return text
  }
  return ''
}

export function elementName(el: HTMLElement): string {
  const explicitDrag = el.getAttribute('data-ai-drag') || el.getAttribute('data-ai-drop')
  if (explicitDrag && explicitDrag !== 'true' && explicitDrag !== 'pointer' && explicitDrag !== 'mouse') return cleanText(explicitDrag, 80)
  const fromLabel = labelFromAssociations(el)
  if (fromLabel) return cleanText(fromLabel, 80)
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) {
    const inner = cleanText(el.innerText, 80)
    if (inner) return inner
  }
  const placeholder = el.getAttribute('placeholder') || el.getAttribute('data-placeholder')
  if (placeholder?.trim()) return cleanText(placeholder, 80)
  const title = el.getAttribute('title')
  if (title?.trim()) return cleanText(title, 80)
  const alt = el.getAttribute('alt') || el.querySelector('img')?.getAttribute('alt')
  if (alt?.trim()) return cleanText(alt, 80)
  const nameAttr = el.getAttribute('name')
  if (nameAttr?.trim()) return cleanText(nameAttr, 60)
  return ''
}

function roleKind(el: HTMLElement): string {
  if (el.hasAttribute('data-ai-drop')) return 'vùng thả'
  const role = el.getAttribute('role')?.toLowerCase()
  if (role) return role
  const tag = el.tagName.toLowerCase()
  if (tag === 'a') return 'link'
  if (tag === 'button') return 'button'
  if (tag === 'select') return 'combobox'
  if (tag === 'textarea') return 'textbox'
  if (tag === 'input') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase()
    if (type === 'checkbox' || type === 'radio') return type
    if (type === 'submit' || type === 'button' || type === 'reset') return 'button'
    if (type === 'file') return 'file-upload'
    if (type === 'search') return 'searchbox'
    if (type === 'range') return 'slider'
    return 'textbox'
  }
  if (el.isContentEditable) return 'textbox'
  return 'clickable'
}

export function isDraggableElement(el: HTMLElement): boolean {
  return el.getAttribute('draggable') === 'true' || el.hasAttribute('data-ai-drag')
}

function findActiveDialog(): { dialog: HTMLElement; title: string } | null {
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], dialog[open], [aria-modal="true"]'))
    .filter(d => !isInsideAiUi(d) && isVisibleElement(d) && !isHiddenByStyle(d))
  if (!dialogs.length) return null
  const top = dialogs[dialogs.length - 1]
  const heading = top.querySelector<HTMLElement>('h1, h2, h3, [role="heading"]')
  return { dialog: top, title: cleanText(top.getAttribute('aria-label') || heading?.innerText || 'Hộp thoại', 70) }
}

/** Menu/popover nổi (Dropdown, Popover) render ra body — phải nằm trong phạm vi quét dù đang có hộp thoại. */
function floatingPanels(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-floating]'))
    .filter(p => !isInsideAiUi(p) && !p.querySelector('[role="dialog"]') && isVisibleElement(p) && !isHiddenByStyle(p))
}

function collectInteractive(roots: HTMLElement[]): HTMLElement[] {
  const seen = new Set<HTMLElement>()
  const ordered: HTMLElement[] = []
  const accept = (el: HTMLElement) => {
    if (seen.has(el) || isInsideAiUi(el)) return false
    if (el.closest(OPAQUE_SELECTOR)) return false
    if (!isVisibleElement(el) || isHiddenByStyle(el)) return false
    // phần tử con nằm trong một trình soạn thảo đã đăng ký: chỉ liệt kê chính gốc trình soạn thảo
    const editor = findEditorFor(el)
    if (editor && editor.root !== el) return false
    return true
  }

  for (const root of roots) {
    for (const el of Array.from(root.querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR))) {
      if (!accept(el)) continue
      seen.add(el); ordered.push(el)
    }
  }
  for (const { root } of listEditors()) {
    if (roots.some(r => r.contains(root)) && accept(root)) { seen.add(root); ordered.push(root) }
  }
  // div/li/tr gắn onClick (cursor: pointer) nhưng không bọc phần tử tương tác con
  for (const root of roots) {
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('div, li, span, article, section, td, tr'))) {
      if (seen.has(el) || !accept(el)) continue
      if (window.getComputedStyle(el).cursor !== 'pointer') continue
      // chữ/biểu tượng nằm trong nút, liên kết hay thẻ đã liệt kê chỉ thừa hưởng cursor: pointer — không liệt kê lại
      if (el.parentElement?.closest(CONTAINER_SELECTOR)) continue
      // chỉ lấy phần tử ngoài cùng của một vùng bấm được (hàng bảng, thẻ); con cháu thừa hưởng con trỏ thì bỏ
      if (el.parentElement && window.getComputedStyle(el.parentElement).cursor === 'pointer') continue
      if (!elementName(el)) continue
      seen.add(el); ordered.push(el)
    }
  }

  const vh = window.innerHeight || 900
  const inView: HTMLElement[] = []
  const offView: HTMLElement[] = []
  for (const el of ordered) {
    const r = el.getBoundingClientRect()
    if (r.bottom >= 0 && r.top <= vh) inView.push(el)
    else offView.push(el)
  }
  return [...inView, ...offView]
}

function formatLine(ref: number, el: HTMLElement): string {
  const editor = findEditorFor(el)
  if (editor && editor.root === el) {
    const name = editor.adapter.label() || elementName(el) || 'không nhãn'
    const parts = [`[${ref}] ${editor.adapter.kind} "${cleanText(name, 80)}"`, `nội dung="${cleanText(editor.adapter.getText(), 100)}"`]
    if (editor.adapter.writable && !editor.adapter.writable()) parts.push('chỉ đọc')
    if (editor.adapter.hint) parts.push(`(${editor.adapter.hint})`)
    return parts.join(' ')
  }

  const kind = roleKind(el)
  const name = elementName(el) || 'không nhãn'
  const sensitive = sensitiveKindOf(el)
  const parts: string[] = [`[${ref}] ${kind} "${name}"`]

  if (sensitive === 'password' || sensitive === 'otp') parts.push('value="[ĐÃ CHE - NHẠY CẢM]"')
  else if (sensitive === 'file') parts.push('[không cho AI tải file]')
  else if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox' || el.type === 'radio') parts.push(el.checked ? 'checked' : 'unchecked')
    else parts.push(`value="${cleanText(el.value, 60)}"`)
  } else if (el instanceof HTMLTextAreaElement) parts.push(`value="${cleanText(el.value, 60)}"`)
  else if (el instanceof HTMLSelectElement) parts.push(`value="${cleanText(el.options[el.selectedIndex]?.text || el.value, 60)}"`)
  else if (el.isContentEditable) parts.push(`nội dung="${cleanText(el.innerText, 80)}"`)

  if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') parts.push('disabled')
  if (el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'page') parts.push('selected')
  if (el.getAttribute('aria-checked') === 'true') parts.push('checked')
  const expanded = el.getAttribute('aria-expanded')
  if (expanded === 'true' || expanded === 'false') parts.push(`expanded=${expanded}`)
  if (el.hasAttribute('required') || el.getAttribute('aria-required') === 'true') parts.push('bắt buộc')
  if (isDraggableElement(el) && !el.hasAttribute('data-ai-drop')) {
    const hint = el.getAttribute('data-ai-drag-hint')
    parts.push(hint ? `kéo được (${hint})` : 'kéo được')
  }
  return parts.join(' ')
}

function readableSummary(roots: HTMLElement[]): string {
  const chunks: string[] = []
  let total = 0
  for (const root of roots) {
    for (const node of Array.from(root.querySelectorAll<HTMLElement>('h1, h2, h3, p, li, [data-ai-summary]'))) {
      if (isInsideAiUi(node) || node.closest(OPAQUE_SELECTOR) || isHiddenByStyle(node) || !isVisibleElement(node)) continue
      const text = cleanText(node.getAttribute('data-ai-summary') || node.innerText, 180)
      if (!text || chunks[chunks.length - 1] === text) continue
      chunks.push(text)
      total += text.length + 1
      if (total >= 1000) return chunks.join('\n')
    }
  }
  return chunks.join('\n')
}

function alertsText(): string {
  const alerts: string[] = []
  for (const node of Array.from(document.querySelectorAll<HTMLElement>('[role="alert"], [role="status"], [aria-live="assertive"], [data-toast]'))) {
    if (isInsideAiUi(node) || isHiddenByStyle(node) || !isVisibleElement(node)) continue
    const t = cleanText(node.innerText, 140)
    if (t && !alerts.includes(t)) alerts.push(t)
    if (alerts.length >= 4) break
  }
  return alerts.join(' | ')
}

export function capturePageSnapshot(): PageSnapshot {
  const url = `${window.location.pathname}${window.location.search}`
  const title = cleanText(document.title || 'DNTU TeamWorkspace', 80)
  const dialog = findActiveDialog()
  const roots = dialog ? [dialog.dialog, ...floatingPanels().filter(p => !dialog.dialog.contains(p))] : [document.body]

  const elements = collectInteractive(roots)
  const nextMap = new Map<number, HTMLElement>()
  versionCounter += 1
  const version = versionCounter

  const lines: string[] = [`URL: ${url} | Tiêu đề: ${title} | Phiên bản ảnh: #${version}`]
  if (dialog) lines.push(`[hộp thoại đang mở: "${dialog.title}" — chỉ thao tác trong hộp thoại này cho tới khi nó đóng]`)
  for (const surface of listSurfaces()) {
    const line = surface.describe?.()
    if (line) lines.push(line)
  }

  const limit = Math.min(elements.length, MAX_ELEMENTS)
  for (let i = 0; i < limit; i += 1) {
    nextMap.set(i + 1, elements[i])
    lines.push(formatLine(i + 1, elements[i]))
  }

  const body = readableSummary(roots)
  if (body) { lines.push('--- nội dung ---'); lines.push(body) }
  const alerts = alertsText()
  if (alerts) { lines.push('--- thông báo ---'); lines.push(alerts) }

  let output = lines.join('\n')
  let clipped = elements.length > MAX_ELEMENTS
  if (output.length > MAX_SNAPSHOT_CHARS) { output = `${output.slice(0, MAX_SNAPSHOT_CHARS - 60)}\n...`; clipped = true }
  const moreBelow = window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 40
  if (clipped || moreBelow) output += '\ncòn nữa: cuộn xuống (ui_scroll) để xem thêm'

  refMap = nextMap
  return { text: output, version, elementCount: limit, url, title }
}

export type ResolvedRef = { ok: true; element: HTMLElement; label: string } | { ok: false; error: string }

export function resolveRef(ref: number): ResolvedRef {
  if (!Number.isInteger(ref) || ref <= 0) return { ok: false, error: `Số thứ tự [${ref}] không hợp lệ.` }
  const el = refMap.get(ref)
  if (!el || !el.isConnected || !isVisibleElement(el) || isHiddenByStyle(el)) {
    return { ok: false, error: `Phần tử [${ref}] không còn hiển thị hoặc ảnh chụp đã cũ — dùng số từ ảnh chụp mới bên dưới.` }
  }
  return { ok: true, element: el, label: elementName(el) || `[${ref}]` }
}

/** Ngữ cảnh ngắn gửi kèm tin nhắn đầu tiên (đưa vào system prompt ở backend). */
export function captureContextSummary(maxChars = 1800): string {
  const snap = capturePageSnapshot()
  return snap.text.length > maxChars ? `${snap.text.slice(0, maxChars)}\n...` : snap.text
}

export { AI_UI_SELECTOR }
