// Bộ điều khiển lượt chạy của Cú Trí Tuệ — sống ngoài cây component (store module-level) nên lượt chạy
// không đứt khi agent điều hướng sang trang khác hay khi người dùng đóng khung chat.
// Luồng: chat/stream → (client_tool_calls → thực thi trên trình duyệt → runs/{id}/continue)* → done.
import { create } from 'zustand'
import { setAgentHttpGate } from '../../../api/sb-mode'
import { toast } from '../../../components/ui'
import { assistantApi, type ChatStreamBody, type RunContinueBody } from '../assistant.api'
import {
  describeWriteRequest, isAutoApprovedRequest, isForbiddenApiRequest, isMutatingMethod,
} from '../agent-safety'
import type {
  AgentStep, AiAwaitingConfirmationEvent, AiChatAttachment, AiChatMessage, AiClientToolCallsEvent,
  AiInteractiveCard, AiUiActionCommand, MascotMood,
} from '../assistant.types'
import { hideCursor } from './cursor'
import { executeClientToolCalls, type ExecRuntime } from './executor'
import { activeSurfaceNames, listSurfaces } from './registry'
import { captureContextSummary } from './snapshot'

export type PromptChoice = 'allow' | 'always' | 'deny'

export interface AgentPrompt {
  id: number
  kind: 'http' | 'consent'
  title: string
  detail: string
  /** cho phép chọn "không hỏi lại trong lượt này" */
  allowAlways: boolean
  allowLabel?: string
  denyLabel?: string
}

export interface PendingServerAction {
  runId: string
  pendingActionId: string
  title: string
  summary: string
}

interface SendOptions {
  attachments?: AiChatAttachment[]
  modelProfileId?: string | null
}

interface AssistantRunState {
  sessionId: string | null
  messages: AiChatMessage[]
  loadingSession: boolean
  streaming: boolean
  streamingText: string
  mood: MascotMood
  statusLabel: string
  /** id lượt chạy agent đang hoạt động (có thao tác trên trình duyệt) */
  runId: string | null
  /** đang thực thi công cụ trên trình duyệt */
  executing: boolean
  stepInfo: { step: number; max: number } | null
  steps: AgentStep[]
  liveCards: AiInteractiveCard[]
  liveActions: AiUiActionCommand[]
  suggestions: string[]
  prompt: AgentPrompt | null
  serverAction: PendingServerAction | null
  /** dự án SkillBridge gắn với trang đang xem (nếu là project liên kết) */
  scopeProjectId: string | null
  /** tăng mỗi khi danh sách phiên cần tải lại */
  sessionsVersion: number

  send: (text: string, opts?: SendOptions) => Promise<void>
  stop: (reason?: string) => void
  newSession: () => void
  openSession: (id: string) => Promise<void>
  answerPrompt: (choice: PromptChoice) => void
  answerServerAction: (approved: boolean) => void
  setScopeProjectId: (id: string | null) => void
}

// ---- trạng thái không cần render ----
let navigator: ((path: string) => void) | null = null
let abortCtrl: AbortController | null = null
let promptResolver: ((c: PromptChoice) => void) | null = null
let actionResolver: ((approved: boolean) => void) | null = null
let promptSeq = 0
let grants = new Set<string>()
let lastGateOutcome: { blocked: boolean; reason: string } | null = null
let lastExecEndedAt = 0
let approvedBatchDepth = 0
const GATE_GRACE_MS = 2500

export function setAgentNavigator(fn: ((path: string) => void) | null) {
  navigator = fn
}

function parseProblem(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '')
  try {
    const obj = JSON.parse(raw) as { detail?: string; title?: string; message?: string }
    return obj.detail || obj.message || obj.title || raw
  } catch {
    return raw
  }
}

function localMessage(role: 'USER' | 'ASSISTANT', content: string, sessionId: string | null, attachments?: AiChatAttachment[]): AiChatMessage {
  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sessionId: sessionId ?? '',
    role,
    content,
    createdAt: new Date().toISOString(),
    attachments: attachments?.length ? attachments : undefined,
  }
}

function normalizeMood(raw: unknown): MascotMood {
  const s = String(raw ?? '')
  return (['idle', 'thinking', 'searching', 'happy', 'celebrating', 'warning', 'guardrail_refusal', 'speaking'] as const)
    .find(m => m === s) ?? 'speaking'
}

export const useAssistantRun = create<AssistantRunState>((set, get) => {
  function ask(
    kind: AgentPrompt['kind'],
    title: string,
    detail: string,
    allowAlways: boolean,
    labels?: { allowLabel?: string; denyLabel?: string },
  ): Promise<PromptChoice> {
    // một lúc chỉ có một hộp xác nhận; hộp cũ (nếu còn) coi như bị từ chối
    promptResolver?.('deny')
    promptSeq += 1
    const id = promptSeq
    set({ prompt: { id, kind, title, detail, allowAlways, allowLabel: labels?.allowLabel, denyLabel: labels?.denyLabel } })
    return new Promise<PromptChoice>(resolve => {
      promptResolver = choice => {
        promptResolver = null
        if (get().prompt?.id === id) set({ prompt: null })
        resolve(choice)
      }
    })
  }

  async function requestConsent(
    key: string,
    title: string,
    detail: string,
    opts?: { always?: boolean; allowLabel?: string; denyLabel?: string; abortOnDeny?: boolean },
  ): Promise<boolean> {
    if (!opts?.always && grants.has(key)) return true
    const choice = await ask('consent', title, detail, false, { allowLabel: opts?.allowLabel, denyLabel: opts?.denyLabel })
    if (choice === 'deny') {
      if (opts?.abortOnDeny !== false && !abortCtrl?.signal.aborted) get().stop('Bạn đã từ chối. Cú đã dừng thao tác.')
      return false
    }
    if (!opts?.always) grants.add(key)
    return true
  }

  /** Cổng xác nhận trước mọi request ghi phát sinh do agent thao tác (gắn vào cả /api lẫn /sb). */
  async function httpGate(method: string, url: string, body?: unknown) {
    const s = get()
    const runId = s.runId
    const agentActing = !!runId && (s.executing || Date.now() - lastExecEndedAt < GATE_GRACE_MS)
    if (!agentActing) return { allow: true }

    if (isForbiddenApiRequest(method, url)) {
      const reason = `API "${url.split('?')[0]}" thuộc vùng cấm của trợ lý AI.`
      lastGateOutcome = { blocked: true, reason }
      return { allow: false, runId: runId!, reason }
    }
    if (!isMutatingMethod(method)) return { allow: true, runId: runId! }
    if (approvedBatchDepth > 0) return { allow: true, runId: runId! }
    if (isAutoApprovedRequest(method, url) || grants.has('http:all')) return { allow: true, runId: runId! }

    const choice = await ask('http', 'Cú muốn ghi dữ liệu', describeWriteRequest(method, url, body), true)
    if (choice === 'deny') {
      const reason = 'Người dùng đã từ chối thao tác ghi này.'
      if (!abortCtrl?.signal.aborted) get().stop('Bạn đã từ chối. Cú đã dừng và không gửi yêu cầu ghi này.')
      lastGateOutcome = { blocked: true, reason }
      return { allow: false, runId: runId!, reason }
    }
    if (choice === 'always') grants.add('http:all')
    return { allow: true, runId: runId! }
  }
  setAgentHttpGate(httpGate)

  function pushStep(step: AgentStep) {
    set(s => ({ steps: [...s.steps.slice(-59), step] }))
  }
  function patchStep(id: string, patch: Partial<AgentStep>) {
    set(s => ({ steps: s.steps.map(x => (x.id === id ? { ...x, ...patch } : x)) }))
  }

  async function withApprovedBatch<T>(fn: () => Promise<T>): Promise<T> {
    approvedBatchDepth += 1
    try {
      return await fn()
    } finally {
      approvedBatchDepth = Math.max(0, approvedBatchDepth - 1)
    }
  }

  function execRuntime(step: number, signal: AbortSignal): ExecRuntime {
    return {
      navigate: path => navigator?.(path),
      step,
      signal,
      startStep: (id, toolName, label) => {
        set({ statusLabel: label })
        pushStep({ id, step, toolName, label, status: 'running' })
      },
      updateStep: (id, patch) => patchStep(id, patch),
      requestConsent,
      withApprovedBatch,
      isPaused: () => !!get().prompt,
      consumeGateOutcome: () => { const g = lastGateOutcome; lastGateOutcome = null; return g },
    }
  }

  async function runLoop(firstBody: ChatStreamBody) {
    const ctrl = new AbortController()
    abortCtrl = ctrl
    grants = new Set()
    lastGateOutcome = null
    approvedBatchDepth = 0
    let surfacesNotified = false

    type Next = { kind: 'chat'; body: ChatStreamBody } | { kind: 'continue'; runId: string; body: RunContinueBody }
    let next: Next | null = { kind: 'chat', body: firstBody }
    const acc = { text: '' }

    try {
      while (next && !ctrl.signal.aborted) {
        let calls: AiClientToolCallsEvent | null = null
        let awaiting: AiAwaitingConfirmationEvent | null = null

        const onEvent = (ev: { event: string; data: unknown }) => {
          const d = (ev.data ?? {}) as Record<string, any>
          switch (ev.event) {
            case 'session': {
              const sid = d.session?.id ?? d.sessionId
              if (sid) set({ sessionId: sid })
              break
            }
            case 'token': {
              acc.text += typeof ev.data === 'string' ? ev.data : String(d.delta ?? d.text ?? '')
              set({ streamingText: acc.text })
              break
            }
            case 'mascot_state':
              set(s => ({ mood: d.state ? normalizeMood(d.state) : s.mood, statusLabel: d.label ? String(d.label) : s.statusLabel }))
              break
            case 'interactive_card':
              if (d.cardType) set(s => ({ liveCards: [...s.liveCards, d as AiInteractiveCard] }))
              break
            case 'ui_action':
              if (d.actionType) set(s => ({ liveActions: [...s.liveActions, d as AiUiActionCommand] }))
              break
            case 'suggestions':
              set({ suggestions: Array.isArray(d.items) ? (d.items as string[]).slice(0, 4) : [] })
              break
            case 'client_tool_calls':
              if (d.runId && Array.isArray(d.calls)) calls = d as AiClientToolCallsEvent
              break
            case 'awaiting_confirmation':
              if (d.runId && d.pendingActionId) awaiting = d as AiAwaitingConfirmationEvent
              break
            case 'done': {
              const sid = d.session?.id as string | undefined
              // Phản hồi bị chặn (guardrail, hết hạn mức) chỉ có token + done{blocked}: giữ phần chữ đã stream làm câu trả lời
              const msg = (d.message as AiChatMessage | undefined)
                ?? (acc.text.trim() ? localMessage('ASSISTANT', acc.text.trim(), sid ?? get().sessionId) : undefined)
              set(s => ({
                sessionId: sid ?? s.sessionId,
                messages: msg ? [...s.messages, { ...msg, uiActions: msg.uiActions?.length ? msg.uiActions : s.liveActions }] : s.messages,
                streamingText: '',
                liveCards: [],
                liveActions: [],
                mood: msg?.mascotMood ? normalizeMood(msg.mascotMood) : d.blocked ? 'guardrail_refusal' : s.mood,
                sessionsVersion: s.sessionsVersion + 1,
              }))
              acc.text = ''
              break
            }
            case 'error': {
              const message = String(d.message ?? 'Trợ lý AI gặp sự cố.')
              set(s => ({
                mood: 'warning',
                messages: [...s.messages, localMessage('ASSISTANT', `⚠️ ${message}`, s.sessionId)],
                streamingText: '',
              }))
              acc.text = ''
              break
            }
          }
        }

        if (next.kind === 'chat') await assistantApi.streamChat(next.body, onEvent, ctrl.signal)
        else await assistantApi.continueRun(next.runId, next.body, onEvent, ctrl.signal)
        next = null
        if (ctrl.signal.aborted) break

        // TS không theo dõi được phép gán trong callback nên ép kiểu tường minh
        const pendingCalls = calls as AiClientToolCallsEvent | null
        const pendingConfirm = awaiting as AiAwaitingConfirmationEvent | null

        if (pendingCalls) {
          if (!surfacesNotified) { listSurfaces().forEach(s => s.onRunStart?.()); surfacesNotified = true }
          // phần chữ model nói trước khi gọi công cụ được giữ lại như một dòng trạng thái, không phải câu trả lời cuối
          if (acc.text.trim()) set({ statusLabel: acc.text.trim().slice(0, 140) })
          acc.text = ''
          set({
            runId: pendingCalls.runId,
            sessionId: pendingCalls.sessionId ?? get().sessionId,
            executing: true,
            streamingText: '',
            stepInfo: { step: pendingCalls.step, max: pendingCalls.maxSteps },
            mood: 'searching',
          })
          let results
          try {
            results = await executeClientToolCalls(pendingCalls.calls, execRuntime(pendingCalls.step, ctrl.signal))
          } finally {
            lastExecEndedAt = Date.now()
            set({ executing: false })
          }
          if (ctrl.signal.aborted) break
          set({ mood: 'thinking', statusLabel: 'Cú đang suy nghĩ bước tiếp theo…' })
          next = {
            kind: 'continue',
            runId: pendingCalls.runId,
            body: {
              results,
              clientRoute: `${window.location.pathname}${window.location.search}`,
              pageTitle: document.title,
              clientSurfaces: activeSurfaceNames(),
            },
          }
        } else if (pendingConfirm) {
          set({
            runId: pendingConfirm.runId,
            mood: 'warning',
            statusLabel: 'Chờ bạn xác nhận…',
            serverAction: {
              runId: pendingConfirm.runId,
              pendingActionId: pendingConfirm.pendingActionId,
              title: pendingConfirm.title,
              summary: pendingConfirm.summary,
            },
          })
          const approved = await new Promise<boolean>(resolve => { actionResolver = resolve })
          actionResolver = null
          set({ serverAction: null })
          if (ctrl.signal.aborted) break
          if (approved) {
            try { await assistantApi.confirmAction(pendingConfirm.pendingActionId) }
            catch (e) { toast.err(parseProblem(e) || 'Không thực hiện được thao tác đã xác nhận.') }
          }
          set({ mood: 'thinking', statusLabel: 'Cú đang tiếp tục…' })
          next = {
            kind: 'continue',
            runId: pendingConfirm.runId,
            body: {
              results: [],
              resolvedPendingActionId: pendingConfirm.pendingActionId,
              pendingActionApproved: approved,
              clientRoute: `${window.location.pathname}${window.location.search}`,
              pageTitle: document.title,
              clientSurfaces: activeSurfaceNames(),
            },
          }
        }
      }
    } catch (err) {
      if (!ctrl.signal.aborted && (err as Error)?.name !== 'AbortError') {
        const message = parseProblem(err) || 'Không kết nối được Cú Trí Tuệ.'
        set(s => ({ mood: 'warning', messages: [...s.messages, localMessage('ASSISTANT', `⚠️ ${message}`, s.sessionId)] }))
      }
    } finally {
      // luồng kết thúc mà không có sự kiện done (mất kết nối giữa chừng): không bỏ rơi phần chữ đã nhận
      if (acc.text.trim() && !ctrl.signal.aborted) {
        const partial = acc.text.trim()
        set(s => ({ messages: [...s.messages, localMessage('ASSISTANT', partial, s.sessionId)] }))
      }
      if (surfacesNotified) listSurfaces().forEach(s => s.onRunEnd?.())
      if (abortCtrl === ctrl) abortCtrl = null
      promptResolver?.('deny')
      hideCursor()
      set(s => ({
        streaming: false,
        streamingText: '',
        executing: false,
        runId: null,
        stepInfo: null,
        prompt: null,
        serverAction: null,
        statusLabel: '',
        mood: s.mood === 'thinking' || s.mood === 'searching' ? 'idle' : s.mood,
        sessionsVersion: s.sessionsVersion + 1,
      }))
    }
  }

  return {
    sessionId: null,
    messages: [],
    loadingSession: false,
    streaming: false,
    streamingText: '',
    mood: 'idle',
    statusLabel: '',
    runId: null,
    executing: false,
    stepInfo: null,
    steps: [],
    liveCards: [],
    liveActions: [],
    suggestions: [],
    prompt: null,
    serverAction: null,
    scopeProjectId: null,
    sessionsVersion: 0,

    async send(text, opts) {
      const content = text.trim()
      if (!content || get().streaming) return
      const s = get()
      set({
        streaming: true,
        streamingText: '',
        steps: [],
        liveCards: [],
        liveActions: [],
        suggestions: [],
        mood: 'thinking',
        statusLabel: 'Đang suy nghĩ…',
        messages: [...s.messages, localMessage('USER', content, s.sessionId, opts?.attachments)],
      })
      await runLoop({
        sessionId: s.sessionId,
        message: content,
        clientRoute: `${window.location.pathname}${window.location.search}`,
        pageTitle: document.title,
        scopeType: s.scopeProjectId ? 'PROJECT' : null,
        scopeEntityId: s.scopeProjectId,
        modelProfileId: opts?.modelProfileId ?? null,
        contextSnapshotJson: captureContextSummary(),
        attachments: opts?.attachments?.length ? opts.attachments : undefined,
        clientSurfaces: activeSurfaceNames(),
      })
    },

    stop(reason) {
      if (abortCtrl?.signal.aborted) return
      const runId = get().runId
      abortCtrl?.abort()
      promptResolver?.('deny')
      actionResolver?.(false)
      if (runId) void assistantApi.cancelRun(runId).catch(() => {})
      hideCursor()
      set(s => ({
        statusLabel: '',
        mood: 'idle',
        messages: s.streaming ? [...s.messages, localMessage('ASSISTANT', reason ?? '_Đã dừng theo yêu cầu của bạn._', s.sessionId)] : s.messages,
      }))
    },

    newSession() {
      if (get().streaming) return
      set({ sessionId: null, messages: [], steps: [], suggestions: [], liveCards: [], liveActions: [], mood: 'idle' })
    },

    async openSession(id) {
      if (get().streaming) return
      set({ sessionId: id, loadingSession: true, steps: [], suggestions: [] })
      try {
        const detail = await assistantApi.getSessionDetail(id)
        if (get().sessionId === id) set({ messages: detail.messages ?? [] })
      } catch (e) {
        toast.err(parseProblem(e) || 'Không tải được phiên trò chuyện.')
      } finally {
        set({ loadingSession: false })
      }
    },

    answerPrompt(choice) {
      promptResolver?.(choice)
    },

    answerServerAction(approved) {
      actionResolver?.(approved)
    },

    setScopeProjectId(id) {
      if (get().scopeProjectId !== id) set({ scopeProjectId: id })
    },
  }
})
