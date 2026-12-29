// Sổ đăng ký trong trang: trình soạn thảo (Quill/Yjs, contentEditable, Monaco) và bề mặt đặc thù (IoT Lab).
// Component tự đăng ký khi mount và gỡ khi unmount; agent chỉ làm việc qua các giao diện này,
// không chạm thẳng vào DOM nội bộ của trình soạn thảo.
import type { AiClientToolCall, AiClientToolResult } from '../assistant.types'

export interface EditorAdapter {
  /** Tên loại hiển thị trong ảnh chụp trang, ví dụ "trình soạn thảo wiki". */
  kind: string
  label: () => string
  getText: () => string
  /** Ghi văn bản qua API của trình soạn thảo (để hoàn tác và đồng bộ cộng tác hoạt động đúng). */
  setText: (text: string, opts: { clearFirst: boolean }) => void | Promise<void>
  /** false = trình soạn thảo chỉ đọc hoặc dùng công cụ riêng (ví dụ Monaco của IoT Lab dùng iot_code). */
  writable?: () => boolean
  hint?: string
}

const editors = new Map<HTMLElement, EditorAdapter>()

export function registerEditor(root: HTMLElement, adapter: EditorAdapter): () => void {
  editors.set(root, adapter)
  return () => { if (editors.get(root) === adapter) editors.delete(root) }
}

/** Tìm adapter của trình soạn thảo chứa `el` (chính nó hoặc tổ tiên gần nhất). */
export function findEditorFor(el: Element | null): { root: HTMLElement; adapter: EditorAdapter } | null {
  let cur: Element | null = el
  while (cur) {
    if (cur instanceof HTMLElement) {
      const adapter = editors.get(cur)
      if (adapter) return { root: cur, adapter }
    }
    cur = cur.parentElement
  }
  return null
}

export function listEditors(): { root: HTMLElement; adapter: EditorAdapter }[] {
  return Array.from(editors.entries())
    .filter(([root]) => root.isConnected)
    .map(([root, adapter]) => ({ root, adapter }))
}

// ---------------------------------------------------------------------------------------------

export interface SurfaceRuntime {
  signal?: AbortSignal
  step: number
  /** Xin người dùng đồng ý một lần cho một nhóm hành động trong lượt chạy hiện tại. */
  requestConsent: (
    key: string,
    title: string,
    detail: string,
    opts?: { always?: boolean; allowLabel?: string; denyLabel?: string; abortOnDeny?: boolean },
  ) => Promise<boolean>
  /** Cho phép các request ghi nằm trong một lô đã được người dùng đồng ý rõ ràng (vẫn chặn vùng cấm). */
  withApprovedBatch: <T>(fn: () => Promise<T>) => Promise<T>
  log: (detail: string) => void
}

export interface AgentSurface {
  /** Tên bề mặt gửi lên backend, ví dụ "iot-lab". */
  name: string
  /** Tiền tố tên công cụ mà bề mặt này xử lý, ví dụ "iot_". */
  toolPrefix: string
  execute: (call: AiClientToolCall, runtime: SurfaceRuntime) => Promise<AiClientToolResult>
  /** Một dòng mô tả đưa vào ảnh chụp trang để model biết phải dùng công cụ nào. */
  describe?: () => string
  onRunStart?: () => void
  onRunEnd?: () => void
}

const surfaces = new Map<string, AgentSurface>()
const surfaceListeners = new Set<() => void>()

export function registerSurface(surface: AgentSurface): () => void {
  surfaces.set(surface.name, surface)
  surfaceListeners.forEach(f => f())
  return () => {
    if (surfaces.get(surface.name) === surface) {
      surfaces.delete(surface.name)
      surfaceListeners.forEach(f => f())
    }
  }
}

export function activeSurfaceNames(): string[] {
  return Array.from(surfaces.keys())
}

export function listSurfaces(): AgentSurface[] {
  return Array.from(surfaces.values())
}

export function findSurfaceForTool(toolName: string): AgentSurface | null {
  for (const s of surfaces.values()) if (toolName.startsWith(s.toolPrefix)) return s
  return null
}

export function subscribeSurfaces(listener: () => void): () => void {
  surfaceListeners.add(listener)
  return () => { surfaceListeners.delete(listener) }
}
