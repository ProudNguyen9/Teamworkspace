export type MascotMood = 'idle' | 'thinking' | 'searching' | 'happy' | 'celebrating' | 'warning' | 'guardrail_refusal' | 'speaking'

export interface AiSelectableModel {
  id: string
  provider: string
  modelId: string
  displayName: string
  description?: string | null
  badgeLabel?: string | null
  recommendedTier: string
  supportsToolCalling: boolean
  supportsVision: boolean
}

export interface UserAiPreference {
  assistantName: string
  userHonorific?: string | null
  personaStyle: string
  avatarSkin: string
  preferredModelProfileId?: string | null
  dockSide: string
  bubbleScale: string
  proactiveFrequency: string
  enableActionCursorAnimation: boolean
  enableSelectionPopover: boolean
  enableVoiceAutoSpeak: boolean
  voiceSpeechRate: number
  preferredLanguage: string
  responseLength?: string
  customInstructions?: string | null
}

export interface AiBootstrapResponse {
  isEnabled: boolean
  allowGuestAccess: boolean
  allowUserModelSwitch: boolean
  enableUiActionExecution: boolean
  proactiveNudgesEnabled: boolean
  nudgeCooldownMinutes: number
  actorRole: string
  defaultFastModelProfileId?: string | null
  defaultDeepModelProfileId?: string | null
  selectableModels: AiSelectableModel[]
  preferences: UserAiPreference
  hasAnyActiveKey?: boolean
  enableAgentUiControl?: boolean
  maxAgentSteps?: number
  agentRunTokenBudget?: number
}

export interface AiChatSessionSummary {
  id: string
  title: string
  scopeType: string
  scopeEntityId?: string | null
  modelProfileId?: string | null
  lastMessagePreview?: string | null
  lastMessageAt?: string | null
  isPinned: boolean
  createdAt: string
}

export interface AiInteractiveCard {
  cardType: string
  title: string
  subtitle?: string | null
  data: unknown
}

export interface AiPendingAction {
  id: string
  toolName: string
  title: string
  summary: string
  riskLevel: string
  status: string
  diffPreview: unknown
  expiresAt: string
  agentRunId?: string | null
}

export interface AiChatAttachment {
  url: string
  storageKey: string
  fileName: string
  contentType: string
  sizeBytes: number
}

export interface AiToolTraceEntry {
  step: number
  toolName: string
  summary?: string | null
  success: boolean
  route?: string | null
}

export interface AiChatMessage {
  id: string
  sessionId: string
  role: 'USER' | 'ASSISTANT' | string
  content: string
  mascotMood?: string | null
  providerUsed?: string | null
  modelUsed?: string | null
  interactiveCards?: AiInteractiveCard[]
  suggestions?: string[]
  feedbackRating?: number | null
  createdAt: string
  attachments?: AiChatAttachment[]
  toolTrace?: AiToolTraceEntry[]
  uiActions?: AiUiActionCommand[]
}

export interface AiClientToolCall {
  callId: string
  name: string
  arguments: Record<string, unknown>
}

export interface AiClientToolResult {
  callId: string
  name: string
  success: boolean
  output: string
  summary?: string
}

export interface AiUiActionCommand {
  actionType: string
  targetRoute?: string | null
  selector?: string | null
  label?: string | null
}

export interface AiChatSessionDetail {
  session: AiChatSessionSummary
  messages: AiChatMessage[]
  pendingActions: AiPendingAction[]
}

/** Một bước agent đang/đã thực hiện trên trình duyệt — hiển thị trong nhật ký "Cú đang làm gì". */
export interface AgentStep {
  id: string
  step: number
  toolName: string
  label: string
  status: 'running' | 'done' | 'error' | 'blocked'
  detail?: string
}

/** Sự kiện client_tool_calls từ backend. */
export interface AiClientToolCallsEvent {
  runId: string
  sessionId: string
  step: number
  maxSteps: number
  calls: AiClientToolCall[]
}

/** Sự kiện awaiting_confirmation từ backend (công cụ phía máy chủ cần người dùng đồng ý). */
export interface AiAwaitingConfirmationEvent {
  runId: string
  sessionId: string
  pendingActionId: string
  title: string
  summary: string
  step: number
  maxSteps: number
}
