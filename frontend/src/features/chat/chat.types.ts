export type ConversationType = 'DIRECT' | 'COMPANY' | 'PROJECT_GROUP' | 'GROUP'
export type ChatTab = 'all' | 'unread' | 'groups' | 'requests' | 'directory'

export interface ChatParticipantDto {
  userId: string
  displayName: string
  avatarUrl?: string | null
  role?: string | null
  isOnline?: boolean
  lastReadAt?: string | null
  lastReadMessageId?: string | null
}

export interface ChatAttachmentDto {
  id?: string
  url: string
  storageKey?: string
  fileName: string
  contentType: string
  sizeBytes: number
}

export interface ChatReactionDto {
  emoji: string
  count: number
  reactedByMe: boolean
  userIds?: string[]
}

export interface ChatMessageDto {
  id: string
  conversationId: string
  senderUserId: string
  senderName?: string
  senderAvatarUrl?: string | null
  content: string
  messageType?: string
  replyToMessageId?: string | null
  replyPreview?: string | null
  attachments?: ChatAttachmentDto[]
  reactions?: ChatReactionDto[]
  isPinned?: boolean
  isEdited?: boolean
  isDeleted?: boolean
  createdAt: string
  updatedAt?: string | null
  contextCard?: Record<string, unknown> | null
  optimistic?: boolean
}

export interface ConversationDto {
  id: string
  type: ConversationType | string
  title?: string | null
  avatarUrl?: string | null
  projectId?: string | null
  companyId?: string | null
  otherParticipant?: ChatParticipantDto | null
  lastMessage?: { preview: string } | null
  requestStatus?: string | null
  pinnedMessageId?: string | null
  lastMessagePreview?: string | null
  lastMessageAt?: string | null
  unreadCount: number
  isPinned?: boolean
  isMuted?: boolean
  isPendingRequest?: boolean
  isBlocked?: boolean
  participants?: ChatParticipantDto[]
  pinnedMessage?: ChatMessageDto | null
}

export interface ChatPersonDto {
  userId: string
  displayName: string
  email?: string | null
  avatarUrl?: string | null
  role?: string | null
  subtitle?: string | null
  isOnline?: boolean
  isBlocked?: boolean
}
