import { sbInstance } from '../../api/sb-instance'
import { consumeAiSseResponse, uploadSbMultipart, type AiSseEvent } from '../../api/sb-stream'
import type {
  AiBootstrapResponse, AiChatAttachment, AiChatSessionDetail, AiChatSessionSummary,
  AiClientToolResult, UserAiPreference,
} from './assistant.types'

function asArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[]
  if (val && typeof val === 'object' && 'items' in val && Array.isArray((val as { items: unknown }).items)) {
    return (val as { items: T[] }).items
  }
  return []
}

export interface ChatStreamBody {
  sessionId?: string | null
  message: string
  clientRoute?: string
  pageTitle?: string
  scopeType?: string | null
  scopeEntityId?: string | null
  modelProfileId?: string | null
  contextSnapshotJson?: string | null
  attachments?: AiChatAttachment[]
  /** Bề mặt đặc thù đang mở (ví dụ 'iot-lab') — backend chỉ cấp nhóm công cụ tương ứng khi có mặt. */
  clientSurfaces?: string[]
}

export interface RunContinueBody {
  results: AiClientToolResult[]
  clientRoute?: string
  pageTitle?: string
  resolvedPendingActionId?: string | null
  pendingActionApproved?: boolean | null
  clientSurfaces?: string[]
}

export const assistantApi = {
  bootstrap: () =>
    sbInstance<AiBootstrapResponse>({ url: '/api/v1/ai-assistant/bootstrap', method: 'GET' }),

  async listSessions(): Promise<AiChatSessionSummary[]> {
    const res = await sbInstance<AiChatSessionSummary[] | { items: AiChatSessionSummary[] }>({
      url: '/api/v1/ai-assistant/sessions',
      method: 'GET',
    })
    return asArray<AiChatSessionSummary>(res)
  },

  renameSession: (id: string, title: string) =>
    sbInstance<void>({ url: `/api/v1/ai-assistant/sessions/${id}`, method: 'PATCH', data: { title } }),

  deleteSession: (id: string) =>
    sbInstance<void>({ url: `/api/v1/ai-assistant/sessions/${id}`, method: 'DELETE' }),

  /** Chi tiết phiên: thông tin phiên + toàn bộ tin nhắn + thao tác đang chờ xác nhận. */
  getSessionDetail: (sessionId: string) =>
    sbInstance<AiChatSessionDetail>({ url: `/api/v1/ai-assistant/sessions/${sessionId}`, method: 'GET' }),

  streamChat: (body: ChatStreamBody, onEvent: (ev: AiSseEvent) => void, signal?: AbortSignal) =>
    consumeAiSseResponse(
      '/api/v1/ai-assistant/chat/stream',
      { ...body, clientApp: 'teamworkspace' },
      onEvent,
      signal,
    ),

  continueRun: (runId: string, body: RunContinueBody, onEvent: (ev: AiSseEvent) => void, signal?: AbortSignal) =>
    consumeAiSseResponse(
      `/api/v1/ai-assistant/runs/${runId}/continue`,
      { ...body, clientApp: 'teamworkspace' },
      onEvent,
      signal,
    ),

  cancelRun: (runId: string) =>
    sbInstance<void>({ url: `/api/v1/ai-assistant/runs/${runId}/cancel`, method: 'POST' }),

  confirmAction: (actionId: string) =>
    sbInstance<{ status?: string; message?: string }>({ url: `/api/v1/ai-assistant/actions/${actionId}/confirm`, method: 'POST' }),

  cancelAction: (actionId: string) =>
    sbInstance<unknown>({ url: `/api/v1/ai-assistant/actions/${actionId}/cancel`, method: 'POST' }),

  inlineAssist: (body: {
    mode: string
    selectedText: string
    clientRoute?: string
    projectId?: string | null
    modelProfileId?: string | null
  }) =>
    sbInstance<{ resultText: string; mascotMood?: string }>({
      url: '/api/v1/ai-assistant/inline-assist',
      method: 'POST',
      data: { ...body, clientApp: 'teamworkspace' },
    }),

  feedback: (messageId: string, rating: 1 | -1) =>
    sbInstance<void>({
      url: `/api/v1/ai-assistant/messages/${messageId}/feedback`,
      method: 'POST',
      data: { rating },
    }),

  async uploadAttachment(file: File): Promise<AiChatAttachment> {
    const fd = new FormData()
    fd.append('file', file)
    return uploadSbMultipart<AiChatAttachment>('/api/v1/ai-assistant/attachments', fd)
  },

  updatePreferences: (prefs: Partial<UserAiPreference>) =>
    sbInstance<UserAiPreference>({
      url: '/api/v1/ai-assistant/preferences',
      method: 'PUT',
      data: prefs,
    }),
}
