import { sbInstance } from '../../api/sb-instance'
import type { ChatAttachmentDto, ChatMessageDto, ChatPersonDto, ConversationDto } from './chat.types'

interface PagedResult<T> {
  items: T[]
  page?: { totalCount?: number; hasNextPage?: boolean; page?: number; pageSize?: number }
  totalCount?: number
  hasMore?: boolean
}

function asArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[]
  if (val && typeof val === 'object' && 'items' in val && Array.isArray((val as { items: unknown }).items)) {
    return (val as { items: T[] }).items
  }
  return []
}

type WireMessage = ChatMessageDto & {
  senderDisplayName?: string
  replyToPreview?: string
  attachmentViewUrl?: string
  metadataJson?: string
}

function toMessage(m: WireMessage): ChatMessageDto {
  const result = { ...m, senderName: m.senderDisplayName, replyPreview: m.replyToPreview }
  if (!m.isDeleted && m.attachmentViewUrl && m.metadataJson && /^(IMAGE|FILE)$/.test(m.messageType ?? '')) {
    try {
      const metadata = JSON.parse(m.metadataJson)
      result.attachments = [{ ...metadata, url: m.attachmentViewUrl, contentType: metadata.mimeType || 'application/octet-stream' }]
    } catch { /* Legacy metadata may be malformed; keep the message text. */ }
  }
  return result
}

export const chatApi = {
  async listConversations(params?: { filter?: string; search?: string; page?: number; pageSize?: number }): Promise<ConversationDto[]> {
    const res = await sbInstance<PagedResult<ConversationDto> | ConversationDto[]>({
      url: '/api/v1/chat/conversations',
      method: 'GET',
      params: { tab: params?.filter?.toUpperCase(), search: params?.search, page: params?.page, pageSize: params?.pageSize },
    })
    return asArray<ConversationDto>(res).map(c => ({
      ...c, participants: c.otherParticipant ? [c.otherParticipant] : c.participants,
      lastMessagePreview: c.lastMessage?.preview, isPendingRequest: c.requestStatus === 'PENDING_REQUEST',
    }))
  },

  async unreadCount(): Promise<number> {
    const res = await sbInstance<number | { count?: number; unreadCount?: number }>({
      url: '/api/v1/chat/conversations/unread-count',
      method: 'GET',
    })
    if (typeof res === 'number') return res
    return res?.unreadCount ?? res?.count ?? 0
  },

  getConversation: (id: string) =>
    sbInstance<ConversationDto>({ url: `/api/v1/chat/conversations/${id}`, method: 'GET' }),

  openDirect: (targetUserId: string, contextCard?: Record<string, unknown>) =>
    sbInstance<ConversationDto>({
      url: '/api/v1/chat/conversations/direct',
      method: 'POST',
      data: { targetUserId, contextCard },
    }),

  openCompany: (companyId: string) =>
    sbInstance<ConversationDto>({
      url: `/api/v1/chat/conversations/company/${companyId}`, data: {},
      method: 'POST',
    }),

  openProject: (projectId: string) =>
    sbInstance<ConversationDto>({
      url: `/api/v1/chat/conversations/project/${projectId}`,
      method: 'POST',
    }),

  async listMessages(conversationId: string, params?: { beforeMessageId?: string; pageSize?: number }): Promise<ChatMessageDto[]> {
    const res = await sbInstance<{ messages: WireMessage[] }>({
      url: `/api/v1/chat/conversations/${conversationId}/messages`,
      method: 'GET',
      params: { limit: params?.pageSize ?? 40, before: params?.beforeMessageId },
    })
    return res.messages.map(toMessage)
  },

  sendMessage: (
    conversationId: string,
    payload: { content: string; replyToMessageId?: string | null; attachments?: ChatAttachmentDto[]; contextCard?: Record<string, unknown> | null },
  ) => {
    const file = payload.attachments?.[0]
    const messageType = file ? (file.contentType.startsWith('image/') ? 'IMAGE' : 'FILE') : 'TEXT'
    return sbInstance<ChatMessageDto>({
      url: `/api/v1/chat/conversations/${conversationId}/messages`,
      method: 'POST',
      data: {
        messageType, content: payload.content, replyToMessageId: payload.replyToMessageId,
        metadataJson: file ? JSON.stringify({ storageKey: file.storageKey, fileName: file.fileName, sizeBytes: file.sizeBytes, mimeType: file.contentType }) : null,
      },
    })
  },

  editMessage: (messageId: string, content: string) =>
    sbInstance<ChatMessageDto>({
      url: `/api/v1/chat/messages/${messageId}`,
      method: 'PATCH',
      data: { content },
    }),

  deleteMessage: (messageId: string) =>
    sbInstance<void>({
      url: `/api/v1/chat/messages/${messageId}`,
      method: 'DELETE',
    }),

  toggleReaction: (messageId: string, emoji: string) =>
    sbInstance<void>({
      url: `/api/v1/chat/messages/${messageId}/reactions`,
      method: 'POST',
      data: { emoji },
    }),

  pinMessage: (conversationId: string, messageId: string) =>
    sbInstance<void>({
      url: `/api/v1/chat/conversations/${conversationId}/messages/${messageId}/pin`,
      method: 'POST',
    }),

  unpinMessage: (conversationId: string) =>
    sbInstance<void>({ url: `/api/v1/chat/conversations/${conversationId}/pin-message`, method: 'DELETE' }),

  async searchMessages(conversationId: string, q: string): Promise<ChatMessageDto[]> {
    const res = await sbInstance<PagedResult<ChatMessageDto> | ChatMessageDto[]>({
      url: `/api/v1/chat/conversations/${conversationId}/messages/search`,
      method: 'GET',
      params: { q },
    })
    return asArray<WireMessage>(res).map(toMessage).reverse()
  },

  markRead: (conversationId: string, messageId?: string) =>
    sbInstance<void>({
      url: `/api/v1/chat/conversations/${conversationId}/read`,
      method: 'POST',
      data: { messageId: messageId ?? null },
    }),

  acceptRequest: (conversationId: string) =>
    sbInstance<void>({ url: `/api/v1/chat/conversations/${conversationId}/accept`, method: 'POST' }),

  declineRequest: (conversationId: string) =>
    sbInstance<void>({ url: `/api/v1/chat/conversations/${conversationId}/decline`, method: 'POST' }),

  pinConversation: (conversationId: string, pinned: boolean) =>
    sbInstance<void>({ url: `/api/v1/chat/conversations/${conversationId}/pin`, method: 'POST', data: { value: pinned } }),

  muteConversation: (conversationId: string, muted: boolean) =>
    sbInstance<void>({ url: `/api/v1/chat/conversations/${conversationId}/mute`, method: 'POST', data: { value: muted } }),

  async searchPeople(q?: string): Promise<ChatPersonDto[]> {
    const res = await sbInstance<PagedResult<ChatPersonDto> | ChatPersonDto[]>({
      url: '/api/v1/chat/people',
      method: 'GET',
      params: { q },
    })
    return asArray<ChatPersonDto>(res)
  },

  async uploadAttachment(file: File): Promise<ChatAttachmentDto> {
    const info = { fileName: file.name, contentType: file.type || 'application/octet-stream', sizeBytes: file.size }
    const upload = await sbInstance<{ uploadUrl: string; storageKey: string; viewUrl: string }>({
      url: '/api/v1/chat/attachments/upload-url', method: 'POST', data: info,
    })
    const headers = { 'Content-Type': info.contentType }
    if (upload.uploadUrl.startsWith('/api/')) {
      await sbInstance<void>({ url: upload.uploadUrl, method: 'PUT', data: file, headers })
    } else {
      // Never send the SkillBridge bearer token to signed storage URLs.
      const response = await fetch(upload.uploadUrl, { method: 'PUT', headers, body: file, credentials: 'omit' })
      if (!response.ok) throw new Error('Tải tệp đính kèm thất bại.')
    }
    return { ...info, storageKey: upload.storageKey, url: upload.viewUrl }
  },

  reportMessage: (messageId: string, reason: string, details?: string) =>
    sbInstance<void>({
      url: '/api/v1/chat/reports',
      method: 'POST',
      data: { messageId, reason, details },
    }),

  blockUser: (targetUserId: string) =>
    sbInstance<void>({ url: `/api/v1/social/blocks/${targetUserId}`, method: 'POST' }),

  unblockUser: (targetUserId: string) =>
    sbInstance<void>({ url: `/api/v1/social/blocks/${targetUserId}`, method: 'DELETE' }),
}
