import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, Ban, Bell, BellOff, Check, CheckCheck, FileText, Flag, Info, MessageSquare,
  Paperclip, Pencil, Pin, Reply, Search, Send, Smile, Sparkles, Trash2, Users, X,
} from 'lucide-react'
import { useAuth } from '../../stores/auth'
import { isSkillBridgeMode } from '../../api/sb-mode'
import { toast } from '../../components/ui'
import { chatApi } from './chat.api'
import { joinChatConversation, leaveChatConversation, sendChatTyping, subscribeChatHub } from './chat-connection'
import { useChatDock } from './chat-dock-store'
import type { ChatAttachmentDto, ChatMessageDto, ChatTab, ConversationDto } from './chat.types'

const QUICK_EMOJIS = ['👍', '❤️', '😄', '🎉', '👀']

export function ChatInboxView() {
  const { slug } = useParams()
  const nav = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { me } = useAuth()
  const qc = useQueryClient()
  const { onlineUsers } = useChatDock()

  const [tab, setTab] = useState<ChatTab>('all')
  const [query, setQuery] = useState('')
  const [peopleQuery, setPeopleQuery] = useState('')
  const [showDetails, setShowDetails] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const [detailTab, setDetailTab] = useState<'info' | 'files'>('info')
  const [inChatSearch, setInChatSearch] = useState('')
  const [showSearchBar, setShowSearchBar] = useState(false)
  const [draft, setDraft] = useState('')
  const [replyTo, setReplyTo] = useState<ChatMessageDto | null>(null)
  const [editing, setEditing] = useState<ChatMessageDto | null>(null)
  const [attachments, setAttachments] = useState<ChatAttachmentDto[]>([])
  const [uploading, setUploading] = useState(false)
  const [typingByUser, setTypingByUser] = useState<Record<string, boolean>>({})
  const [reportTarget, setReportTarget] = useState<ChatMessageDto | null>(null)
  const [reportReason, setReportReason] = useState('Nội dung không phù hợp')
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const typingTimer = useRef<number | null>(null)

  const activeId = searchParams.get('c')
  const sbEnabled = isSkillBridgeMode()

  const filterParam = tab === 'unread' ? 'unread' : tab === 'groups' ? 'groups' : tab === 'requests' ? 'requests' : undefined

  const { data: conversations = [], isLoading: loadingConvs } = useQuery({
    queryKey: ['sb-chat-conversations', filterParam, query],
    queryFn: () => chatApi.listConversations({ filter: filterParam, search: query || undefined, pageSize: 50 }),
    enabled: sbEnabled && tab !== 'directory',
  })

  const { data: people = [], isLoading: loadingPeople } = useQuery({
    queryKey: ['sb-chat-people', peopleQuery],
    queryFn: () => chatApi.searchPeople(peopleQuery || undefined),
    enabled: sbEnabled && tab === 'directory',
  })

  const { data: activeDetail } = useQuery({
    queryKey: ['sb-chat-conv', activeId],
    queryFn: () => chatApi.getConversation(activeId!),
    enabled: sbEnabled && !!activeId,
  })

  const { data: messages = [], isLoading: loadingMsgs } = useQuery({
    queryKey: ['sb-chat-messages', activeId],
    queryFn: () => chatApi.listMessages(activeId!, { pageSize: 50 }),
    enabled: sbEnabled && !!activeId,
  })

  const { data: searchResults = [] } = useQuery({
    queryKey: ['sb-chat-search', activeId, inChatSearch],
    queryFn: () => chatApi.searchMessages(activeId!, inChatSearch),
    enabled: sbEnabled && !!activeId && showSearchBar && inChatSearch.trim().length > 1,
  })

  useEffect(() => {
    if (!activeId || !sbEnabled) return
    void joinChatConversation(activeId)
    void chatApi.markRead(activeId).catch(() => {})
    const unsub = subscribeChatHub({
      onMessageCreated: p => {
        if (p?.conversationId === activeId && p.senderUserId !== me?.id && !document.hidden) {
          void chatApi.markRead(activeId, p.id).catch(() => {})
        }
      },
      onTypingChanged: p => {
        if (p?.conversationId !== activeId || p?.userId === me?.id) return
        setTypingByUser(prev => ({ ...prev, [p.userId]: Boolean(p.isTyping) }))
      },
      onConversationRead: p => {
        if (p?.conversationId === activeId) {
          void qc.invalidateQueries({ queryKey: ['sb-chat-conv', activeId] })
        }
      },
    })
    return () => {
      unsub()
      setTypingByUser({})
      void leaveChatConversation(activeId)
    }
  }, [activeId, me?.id, qc, sbEnabled])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeId, messages.length])

  const orderedMessages = useMemo(() => {
    const base = showSearchBar && inChatSearch.trim().length > 1 ? searchResults : messages
    return base
  }, [inChatSearch, messages, searchResults, showSearchBar])

  const sharedFiles = useMemo(() => {
    const out: ChatAttachmentDto[] = []
    messages.forEach(m => {
      if (m.attachments?.length) out.push(...m.attachments)
    })
    return out
  }, [messages])

  const summary = conversations.find(c => c.id === activeId)
  const activeConv: ConversationDto | undefined = activeDetail || summary ? {
    ...(summary ?? activeDetail!), ...activeDetail,
    isPendingRequest: activeDetail?.requestStatus ? activeDetail.requestStatus === 'PENDING_REQUEST' : summary?.isPendingRequest,
    pinnedMessage: messages.find(m => m.id === (activeDetail?.pinnedMessageId ?? summary?.pinnedMessageId)),
  } : undefined
  const typingNames = Object.entries(typingByUser)
    .filter(([, v]) => v)
    .map(([uid]) => activeConv?.participants?.find(p => p.userId === uid)?.displayName ?? 'Ai đó')

  async function refreshConversation() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['sb-chat-conversations'] }),
      qc.invalidateQueries({ queryKey: ['sb-chat-conv', activeId] }),
    ])
  }

  function selectConv(id: string) {
    if (id !== activeId) {
      setDraft('')
      setAttachments([])
    }
    setSearchParams({ c: id })
    setReplyTo(null)
    setEditing(null)
    setShowSearchBar(false)
    setInChatSearch('')
  }

  function handleDraftChange(val: string) {
    setDraft(val)
    if (!activeId) return
    void sendChatTyping(activeId, true)
    if (typingTimer.current) window.clearTimeout(typingTimer.current)
    typingTimer.current = window.setTimeout(() => { void sendChatTyping(activeId, false) }, 2000)
  }

  async function handleFilePick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const uploaded = await chatApi.uploadAttachment(file)
      setAttachments(prev => [...prev, uploaded])
    } catch (err) {
      toast.err((err as Error).message || 'Tải tệp thất bại.')
    } finally {
      setUploading(false)
    }
  }

  async function handleSend() {
    if (!activeId) return
    const text = draft.trim()
    if (!text && attachments.length === 0) return

    if (editing) {
      try {
        await chatApi.editMessage(editing.id, text)
        setEditing(null)
        setDraft('')
        await qc.invalidateQueries({ queryKey: ['sb-chat-messages', activeId] })
      } catch (err) {
        toast.err((err as Error).message || 'Không sửa được tin nhắn.')
      }
      return
    }

    const pendingAttachments = [...attachments]
    const pendingReply = replyTo
    setDraft('')
    setReplyTo(null)
    setAttachments([])
    void sendChatTyping(activeId, false)

    try {
      await chatApi.sendMessage(activeId, {
        content: text,
        replyToMessageId: pendingReply?.id ?? null,
        attachments: pendingAttachments.length ? pendingAttachments : undefined,
      })
      await qc.invalidateQueries({ queryKey: ['sb-chat-messages', activeId] })
      await qc.invalidateQueries({ queryKey: ['sb-chat-conversations'] })
    } catch (err) {
      toast.err((err as Error).message || 'Không gửi được tin nhắn (có thể bạn đang bị giới hạn gửi tin hoặc bị cấm chat).')
      setDraft(text)
      setReplyTo(pendingReply)
      setAttachments(pendingAttachments)
    }
  }

  async function handleStartDirect(userId: string) {
    try {
      const conv = await chatApi.openDirect(userId)
      setTab('all')
      await qc.invalidateQueries({ queryKey: ['sb-chat-conversations'] })
      selectConv(conv.id)
    } catch (err) {
      toast.err((err as Error).message || 'Không mở được hội thoại.')
    }
  }

  async function submitReport() {
    if (!reportTarget) return
    try {
      await chatApi.reportMessage(reportTarget.id, reportReason)
      toast.ok('Đã gửi báo cáo tin nhắn.')
      setReportTarget(null)
    } catch (err) {
      toast.err((err as Error).message || 'Không gửi được báo cáo.')
    }
  }

  if (!sbEnabled) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <div className="max-w-md space-y-2 rounded-xl border border-line bg-surface p-6">
          <MessageSquare className="mx-auto h-8 w-8 text-[#ab1f24]" />
          <h2 className="text-base font-semibold text-1">Tin nhắn yêu cầu chế độ SkillBridge</h2>
          <p className="text-sm text-3">Bật <code>Integration:Mode=SkillBridge</code> ở backend để đồng bộ tin nhắn realtime với DNTU SkillBridge.</p>
        </div>
      </div>
    )
  }

  const tabs: { id: ChatTab; label: string }[] = [
    { id: 'all', label: 'Tất cả' },
    { id: 'unread', label: 'Chưa đọc' },
    { id: 'groups', label: 'Nhóm' },
    { id: 'requests', label: 'Chờ' },
    { id: 'directory', label: 'Danh bạ' },
  ]

  const otherParticipant = activeConv?.participants?.find(p => p.userId !== me?.id)

  return (
    <div className="relative flex h-full overflow-hidden bg-app text-1">
      {/* Cột 1: Danh sách hội thoại */}
      <aside className={`${activeId ? 'hidden md:flex' : 'flex'} w-full shrink-0 flex-col border-r border-app bg-surface md:w-80`}>
        <div className="space-y-2.5 border-b border-line p-3">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-semibold">Tin nhắn</h1>
            <button type="button" onClick={() => setTab(tab === 'directory' ? 'all' : 'directory')}
              className="rounded-md border border-line px-2 py-1 text-xs text-2 hover:bg-ink-100 dark:hover:bg-ink-800">
              {tab === 'directory' ? 'Hộp thư' : 'Tìm người'}
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-3" />
            <input
              value={tab === 'directory' ? peopleQuery : query}
              onChange={e => tab === 'directory' ? setPeopleQuery(e.target.value) : setQuery(e.target.value)}
              placeholder={tab === 'directory' ? 'Tìm theo tên, email...' : 'Tìm hội thoại...'}
              className="h-8 w-full rounded-md border border-line bg-app pl-8 pr-3 text-xs outline-none focus:border-[#ab1f24]"
            />
          </div>
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map(t => (
              <button key={t.id} type="button" onClick={() => setTab(t.id)}
                className={`whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium transition ${tab === t.id ? 'bg-[#ab1f24] text-white' : 'text-2 hover:bg-ink-100 dark:hover:bg-ink-800'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Luồng cố định: Hệ thống & Cú Trí Tuệ */}
        {tab === 'all' && !query && (
          <div className="space-y-0.5 border-b border-line p-1.5">
            <button type="button" onClick={() => nav(`/${slug}/notifications`)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-ink-100 dark:hover:bg-ink-800">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/15 text-amber-600"><Bell className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">Thông báo hệ thống</div>
                <div className="truncate text-[11px] text-3">Mở luồng thông báo</div>
              </div>
            </button>
            <button type="button" onClick={() => nav(`/${slug}/assistant`)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-ink-100 dark:hover:bg-ink-800">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ab1f24]/15 text-[#ab1f24]"><Sparkles className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">Cú Trí Tuệ (AI)</div>
                <div className="truncate text-[11px] text-3">Trợ lý dự án thông minh</div>
              </div>
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-1.5">
          {tab === 'directory' ? (
            loadingPeople ? <div className="p-4 text-center text-xs text-3">Đang tìm kiếm...</div> :
              people.length === 0 ? <div className="p-4 text-center text-xs text-3">Không tìm thấy người dùng phù hợp.</div> :
                people.map(person => (
                  <button key={person.userId} type="button" onClick={() => void handleStartDirect(person.userId)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-ink-100 dark:hover:bg-ink-800">
                    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ab1f24]/15 text-xs font-semibold text-[#ab1f24]">
                      {person.displayName.slice(0, 1).toUpperCase()}
                      {(person.isOnline || onlineUsers.has(person.userId)) && (
                        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface bg-emerald-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold">{person.displayName}</div>
                      <div className="truncate text-[11px] text-3">{person.subtitle || person.email || person.role}</div>
                    </div>
                  </button>
                ))
          ) : loadingConvs ? (
            <div className="p-4 text-center text-xs text-3">Đang tải hội thoại...</div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-3">Chưa có hội thoại nào trong mục này.</div>
          ) : (
            conversations.map(c => {
              const other = c.participants?.find(p => p.userId !== me?.id)
              const online = other ? (Boolean(other.isOnline) || onlineUsers.has(other.userId)) : false
              const title = c.title || other?.displayName || 'Hội thoại'
              return (
                <button key={c.id} type="button" onClick={() => selectConv(c.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${c.id === activeId ? 'bg-[#ab1f24]/10 text-[#ab1f24]' : 'hover:bg-ink-100 dark:hover:bg-ink-800'}`}>
                  <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-200 text-xs font-semibold text-1 dark:bg-ink-700">
                    {c.type === 'PROJECT_GROUP' || c.type === 'GROUP' ? <Users className="h-4 w-4" /> : title.slice(0, 1).toUpperCase()}
                    {online && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface bg-emerald-500" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold">{title}</span>
                      <span className="flex shrink-0 items-center gap-1">
                        {c.isPinned && <Pin className="h-3 w-3 text-3" />}
                        {c.isMuted && <BellOff className="h-3 w-3 text-3" />}
                        {c.unreadCount > 0 && (
                          <span className="rounded-full bg-[#ab1f24] px-1.5 py-0.5 text-[10px] font-bold text-white">{c.unreadCount}</span>
                        )}
                      </span>
                    </div>
                    <div className="truncate text-[11px] text-3">{c.lastMessagePreview || 'Bắt đầu trò chuyện'}</div>
                  </div>
                </button>
              )
            })
          )}
        </div>
      </aside>

      {/* Cột 2: Khung trò chuyện */}
      <section className={`${activeId ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col`}>
        {!activeId ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-3">
            <MessageSquare className="h-10 w-10 text-[#ab1f24]/60" />
            <div className="text-sm font-medium text-1">Chọn một hội thoại để bắt đầu</div>
            <div className="text-xs">Mọi tin nhắn được đồng bộ realtime với DNTU SkillBridge.</div>
          </div>
        ) : (
          <>
            <header className="flex h-13 shrink-0 items-center justify-between border-b border-line bg-surface px-4">
              <button type="button" aria-label="Về danh sách hội thoại" className="mr-2 p-2 md:hidden" onClick={() => setSearchParams({})}>
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{activeConv?.title || otherParticipant?.displayName || 'Hội thoại'}</div>
                <div className="text-[11px] text-3">
                  {typingNames.length > 0
                    ? `${typingNames.join(', ')} đang nhập...`
                    : otherParticipant && (otherParticipant.isOnline || onlineUsers.has(otherParticipant.userId))
                      ? 'Đang trực tuyến'
                      : `${activeConv?.participants?.length ?? 0} thành viên`}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setShowSearchBar(v => !v)} className="rounded p-1.5 text-2 hover:bg-ink-100 dark:hover:bg-ink-800" title="Tìm trong hội thoại">
                  <Search className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setShowDetails(v => !v)} className="rounded p-1.5 text-2 hover:bg-ink-100 dark:hover:bg-ink-800" title="Chi tiết">
                  <Info className="h-4 w-4" />
                </button>
              </div>
            </header>

            {showSearchBar && (
              <div className="flex items-center gap-2 border-b border-line bg-surface px-4 py-2">
                <Search className="h-3.5 w-3.5 text-3" />
                <input value={inChatSearch} onChange={e => setInChatSearch(e.target.value)}
                  placeholder="Tìm tin nhắn trong hội thoại..."
                  className="flex-1 bg-transparent text-xs outline-none" autoFocus />
                <button type="button" onClick={() => { setShowSearchBar(false); setInChatSearch('') }}><X className="h-3.5 w-3.5 text-3" /></button>
              </div>
            )}

            {activeConv?.isPendingRequest && (
              <div className="flex items-center justify-between gap-3 border-b border-amber-300/40 bg-amber-50 px-4 py-2 text-xs dark:bg-amber-950/30">
                <span>Đây là tin nhắn chờ. Bạn có muốn chấp nhận?</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => chatApi.acceptRequest(activeId).then(refreshConversation).catch(e => toast.err(e.message))}
                    className="rounded bg-[#ab1f24] px-2.5 py-1 font-medium text-white">Chấp nhận</button>
                  <button type="button" onClick={() => chatApi.declineRequest(activeId).then(() => { setSearchParams({}); void qc.invalidateQueries({ queryKey: ['sb-chat-conversations'] }) })}
                    className="rounded border border-line bg-surface px-2.5 py-1">Từ chối</button>
                </div>
              </div>
            )}

            {activeConv?.pinnedMessage && (
              <div className="flex items-center gap-2 border-b border-line bg-surface/60 px-4 py-1.5 text-xs text-2">
                <Pin className="h-3.5 w-3.5 text-[#ab1f24]" />
                <span className="truncate font-medium">Đã ghim: {activeConv.pinnedMessage.content}</span>
                <button type="button" onClick={() => void chatApi.unpinMessage(activeId).then(refreshConversation).catch(e => toast.err(e.message))}>Bỏ ghim</button>
              </div>
            )}

            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {loadingMsgs ? (
                <div className="py-10 text-center text-xs text-3">Đang tải tin nhắn...</div>
              ) : orderedMessages.length === 0 ? (
                <div className="py-10 text-center text-xs text-3">Chưa có tin nhắn nào. Hãy gửi lời chào đầu tiên!</div>
              ) : (
                orderedMessages.map(m => {
                  const mine = m.senderUserId === me?.id
                  return (
                    <div key={m.id} className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      {!mine && <span className="mb-0.5 text-[10px] font-medium text-3">{m.senderName || 'Thành viên'}</span>}
                      <div className="flex max-w-[75%] items-end gap-1.5">
                        {mine && !m.isDeleted && (
                          <div className="hidden items-center gap-0.5 group-hover:flex">
                            <button type="button" onClick={() => setReplyTo(m)} className="rounded p-1 text-3 hover:bg-ink-100 dark:hover:bg-ink-800" title="Trả lời"><Reply className="h-3 w-3" /></button>
                            <button type="button" onClick={() => { setEditing(m); setDraft(m.content) }} className="rounded p-1 text-3 hover:bg-ink-100 dark:hover:bg-ink-800" title="Sửa"><Pencil className="h-3 w-3" /></button>
                            <button type="button" onClick={() => void chatApi.pinMessage(activeId, m.id).then(refreshConversation).catch(e => toast.err(e.message))} className="rounded p-1 text-3 hover:bg-ink-100 dark:hover:bg-ink-800" title="Ghim"><Pin className="h-3 w-3" /></button>
                            <button type="button" onClick={() => void chatApi.deleteMessage(m.id).then(() => qc.invalidateQueries({ queryKey: ['sb-chat-messages', activeId] }))} className="rounded p-1 text-3 hover:bg-red-100 hover:text-red-600" title="Thu hồi"><Trash2 className="h-3 w-3" /></button>
                          </div>
                        )}
                        <div className={`rounded-xl px-3 py-2 text-[13px] leading-relaxed ${mine ? 'bg-[#ab1f24] text-white' : 'border border-line bg-surface text-1'}`}>
                          {m.replyPreview && (
                            <div className={`mb-1 border-l-2 pl-2 text-[11px] opacity-80 ${mine ? 'border-white/50' : 'border-[#ab1f24]'}`}>{m.replyPreview}</div>
                          )}
                          {m.isDeleted ? <em className="opacity-70">Tin nhắn đã thu hồi</em> : <div className="whitespace-pre-wrap break-words">{m.content}</div>}
                          {m.attachments && m.attachments.length > 0 && (
                            <div className="mt-2 space-y-1.5">
                              {m.attachments.map((att, idx) => (
                                att.contentType?.startsWith('image/')
                                  ? <a key={idx} href={att.url.startsWith('/') ? `/sb${att.url}` : att.url} target="_blank" rel="noopener noreferrer">
                                      <img src={att.url.startsWith('/') ? `/sb${att.url}` : att.url} alt={att.fileName} className="max-h-56 rounded-lg object-cover" />
                                    </a>
                                  : <a key={idx} href={att.url.startsWith('/') ? `/sb${att.url}` : att.url} target="_blank" rel="noopener noreferrer"
                                      className="flex items-center gap-1.5 rounded bg-black/10 px-2 py-1 text-xs underline">
                                      <FileText className="h-3.5 w-3.5" /> {att.fileName}
                                    </a>
                              ))}
                            </div>
                          )}
                          <div className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${mine ? 'text-white/75' : 'text-3'}`}>
                            {m.isEdited && <span>đã sửa</span>}
                            <span>{new Date(m.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                            {mine && (m.optimistic ? <Check className="h-3 w-3" /> : <CheckCheck className="h-3 w-3" />)}
                          </div>
                        </div>
                        {!mine && !m.isDeleted && (
                          <div className="hidden items-center gap-0.5 group-hover:flex">
                            <button type="button" onClick={() => setReplyTo(m)} className="rounded p-1 text-3 hover:bg-ink-100 dark:hover:bg-ink-800" title="Trả lời"><Reply className="h-3 w-3" /></button>
                            <button type="button" onClick={() => void chatApi.toggleReaction(m.id, '👍').then(() => qc.invalidateQueries({ queryKey: ['sb-chat-messages', activeId] }))} className="rounded p-1 text-3 hover:bg-ink-100 dark:hover:bg-ink-800" title="Thích"><Smile className="h-3 w-3" /></button>
                            <button type="button" onClick={() => setReportTarget(m)} className="rounded p-1 text-3 hover:bg-red-100 hover:text-red-600" title="Báo cáo"><Flag className="h-3 w-3" /></button>
                          </div>
                        )}
                      </div>
                      {m.reactions && m.reactions.length > 0 && (
                        <div className="mt-0.5 flex gap-1">
                          {m.reactions.map(r => (
                            <button key={r.emoji} type="button" onClick={() => void chatApi.toggleReaction(m.id, r.emoji).then(() => qc.invalidateQueries({ queryKey: ['sb-chat-messages', activeId] }))}
                              className={`rounded-full border px-1.5 py-0.5 text-[10px] ${r.reactedByMe ? 'border-[#ab1f24] bg-[#ab1f24]/10 text-[#ab1f24]' : 'border-line bg-surface'}`}>
                              {r.emoji} {r.count}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="hidden gap-0.5 pt-0.5 group-hover:flex">
                        {QUICK_EMOJIS.map(em => (
                          <button key={em} type="button" onClick={() => void chatApi.toggleReaction(m.id, em).then(() => qc.invalidateQueries({ queryKey: ['sb-chat-messages', activeId] }))}
                            className="rounded px-1 text-[11px] hover:bg-ink-100 dark:hover:bg-ink-800">{em}</button>
                        ))}
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={endRef} />
            </div>

            <footer className="border-t border-line bg-surface p-3">
              {(replyTo || editing) && (
                <div className="mb-2 flex items-center justify-between rounded bg-app px-2.5 py-1.5 text-xs text-2">
                  <span className="truncate">{editing ? `Đang sửa: ${editing.content}` : `Trả lời: ${replyTo?.content}`}</span>
                  <button type="button" aria-label="Hủy trả lời hoặc chỉnh sửa" onClick={() => { setReplyTo(null); setEditing(null); if (editing) setDraft('') }}><X className="h-3.5 w-3.5" /></button>
                </div>
              )}
              {attachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {attachments.map((att, idx) => (
                    <span key={idx} className="flex items-center gap-1 rounded border border-line bg-app px-2 py-0.5 text-[11px]">
                      <FileText className="h-3 w-3" /> {att.fileName}
                      <button type="button" aria-label="Bỏ tệp đính kèm" onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))}><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2">
                <input ref={fileRef} type="file" className="hidden" onChange={e => void handleFilePick(e)} />
                <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading || attachments.length > 0}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-2 hover:bg-ink-100 dark:hover:bg-ink-800" title="Đính kèm tệp/ảnh">
                  <Paperclip className="h-4 w-4" />
                </button>
                <input
                  value={draft}
                  onChange={e => handleDraftChange(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleSend() } }}
                  placeholder={uploading ? 'Đang tải tệp...' : 'Nhập tin nhắn...'}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-app px-3 text-sm outline-none focus:border-[#ab1f24]"
                />
                <button type="button" onClick={() => void handleSend()} disabled={!draft.trim() && attachments.length === 0}
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-[#ab1f24] px-3.5 text-xs font-semibold text-white hover:bg-[#8e191e] disabled:opacity-40">
                  <Send className="h-3.5 w-3.5" /> Gửi
                </button>
              </div>
            </footer>
          </>
        )}
      </section>

      {/* Cột 3: Chi tiết hội thoại */}
      {activeId && showDetails && (
        <aside className="absolute inset-y-0 right-0 z-10 flex w-64 shrink-0 flex-col border-l border-app bg-surface lg:static">
          <div className="flex border-b border-line">
            <button type="button" aria-label="Đóng chi tiết" className="p-2 lg:hidden" onClick={() => setShowDetails(false)}><X className="h-4 w-4" /></button>
            <button type="button" onClick={() => setDetailTab('info')} className={`flex-1 py-2.5 text-xs font-medium ${detailTab === 'info' ? 'border-b-2 border-[#ab1f24] text-[#ab1f24]' : 'text-3'}`}>Thông tin</button>
            <button type="button" onClick={() => setDetailTab('files')} className={`flex-1 py-2.5 text-xs font-medium ${detailTab === 'files' ? 'border-b-2 border-[#ab1f24] text-[#ab1f24]' : 'text-3'}`}>Tệp ({sharedFiles.length})</button>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto p-3 text-xs">
            {detailTab === 'info' ? (
              <>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => void chatApi.pinConversation(activeId, !activeConv?.isPinned).then(refreshConversation).catch(e => toast.err(e.message))}
                    className="flex flex-1 items-center justify-center gap-1 rounded border border-line py-1.5 hover:bg-ink-100 dark:hover:bg-ink-800">
                    <Pin className="h-3.5 w-3.5" /> {activeConv?.isPinned ? 'Bỏ ghim' : 'Ghim'}
                  </button>
                  <button type="button" onClick={() => void chatApi.muteConversation(activeId, !activeConv?.isMuted).then(refreshConversation).catch(e => toast.err(e.message))}
                    className="flex flex-1 items-center justify-center gap-1 rounded border border-line py-1.5 hover:bg-ink-100 dark:hover:bg-ink-800">
                    {activeConv?.isMuted ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                    {activeConv?.isMuted ? 'Bật' : 'Tắt'}
                  </button>
                </div>
                {otherParticipant && activeConv?.type === 'DIRECT' && (
                  <button type="button" onClick={() => {
                    const op = activeConv.isBlocked ? chatApi.unblockUser(otherParticipant.userId) : chatApi.blockUser(otherParticipant.userId)
                    void op.then(() => { toast.ok(activeConv.isBlocked ? 'Đã bỏ chặn.' : 'Đã chặn người dùng.'); void refreshConversation() }).catch(e => toast.err(e.message))
                  }} className="flex w-full items-center justify-center gap-1 rounded border border-red-300/60 py-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">
                    <Ban className="h-3.5 w-3.5" /> {activeConv.isBlocked ? 'Bỏ chặn' : 'Chặn người này'}
                  </button>
                )}
                <div>
                  <div className="mb-2 font-semibold text-2">Thành viên ({activeConv?.participants?.length ?? 0})</div>
                  <div className="space-y-2">
                    {activeConv?.participants?.map(p => (
                      <div key={p.userId} className="flex items-center gap-2">
                        <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-200 text-[11px] font-semibold dark:bg-ink-700">
                          {p.displayName.slice(0, 1).toUpperCase()}
                          {(p.isOnline || onlineUsers.has(p.userId)) && <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border border-surface bg-emerald-500" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{p.displayName}</div>
                          {p.role && <div className="text-[10px] text-3">{p.role}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : sharedFiles.length === 0 ? (
              <div className="py-6 text-center text-3">Chưa có tệp hoặc ảnh nào.</div>
            ) : (
              <div className="space-y-2">
                {sharedFiles.map((f, i) => (
                  <a key={i} href={f.url.startsWith('/') ? `/sb${f.url}` : f.url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded border border-line p-2 hover:bg-ink-100 dark:hover:bg-ink-800">
                    <FileText className="h-4 w-4 shrink-0 text-[#ab1f24]" />
                    <span className="truncate">{f.fileName}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Modal báo cáo */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-xl border border-line bg-surface p-4 shadow-xl">
            <h3 className="text-sm font-semibold">Báo cáo tin nhắn</h3>
            <input value={reportReason} onChange={e => setReportReason(e.target.value)}
              className="h-9 w-full rounded border border-line bg-app px-3 text-xs outline-none focus:border-[#ab1f24]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportTarget(null)} className="rounded border border-line px-3 py-1.5 text-xs">Hủy</button>
              <button type="button" onClick={() => void submitReport()} className="rounded bg-[#ab1f24] px-3 py-1.5 text-xs font-semibold text-white">Gửi báo cáo</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
