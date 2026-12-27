import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MessageSquare, Minus, Send, X } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isSkillBridgeMode } from '../../api/sb-mode'
import { useAuth } from '../../stores/auth'
import { chatApi } from './chat.api'
import { joinChatConversation, leaveChatConversation, subscribeChatHub } from './chat-connection'
import { useChatDock } from './chat-dock-store'
import type { ChatMessageDto } from './chat.types'
import { toast } from '../../components/ui'

function MiniChatWindow({ conversationId, title, minimized }: { conversationId: string; title: string; minimized: boolean }) {
  const { me } = useAuth()
  const { closeWindow, toggleMinimize } = useChatDock()
  const qc = useQueryClient()
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  const { data: messages = [] } = useQuery({
    queryKey: ['sb-chat-messages', conversationId],
    queryFn: () => chatApi.listMessages(conversationId, { pageSize: 30 }),
    enabled: !minimized,
  })

  useEffect(() => {
    void joinChatConversation(conversationId)
    return () => { void leaveChatConversation(conversationId) }
  }, [conversationId])

  useEffect(() => {
    if (!minimized) endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, minimized])

  async function handleSend() {
    const content = draft.trim()
    if (!content || sending) return
    setSending(true)
    setDraft('')
    try {
      await chatApi.sendMessage(conversationId, { content })
      await qc.invalidateQueries({ queryKey: ['sb-chat-messages', conversationId] })
      await qc.invalidateQueries({ queryKey: ['sb-chat-conversations'] })
    } catch (e) {
      toast.err((e as Error).message || 'Không gửi được tin nhắn.')
      setDraft(content)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="pointer-events-auto flex w-80 flex-col overflow-hidden rounded-t-xl border border-b-0 border-line bg-surface shadow-xl">
      <div className="flex items-center justify-between bg-[#ab1f24] px-3 py-2 text-white">
        <button type="button" onClick={() => toggleMinimize(conversationId)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-semibold">
          <MessageSquare className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{title}</span>
        </button>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => toggleMinimize(conversationId)} className="rounded p-1 hover:bg-white/20" aria-label="Thu gọn">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => closeWindow(conversationId)} className="rounded p-1 hover:bg-white/20" aria-label="Đóng">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          <div className="flex h-72 flex-col gap-2 overflow-y-auto p-3 text-xs">
            {messages.map((m: ChatMessageDto) => {
              const mine = m.senderUserId === me?.id
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[85%] rounded-lg px-2.5 py-1.5 ${mine ? 'bg-[#ab1f24] text-white' : 'bg-ink-100 text-1 dark:bg-ink-800'}`}>
                    {m.isDeleted ? <em className="opacity-70">Tin nhắn đã thu hồi</em> : m.content}
                  </div>
                </div>
              )
            })}
            <div ref={endRef} />
          </div>
          <div className="flex items-center gap-1.5 border-t border-line p-2">
            <input
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleSend() } }}
              placeholder="Nhập tin nhắn..."
              className="flex-1 rounded border border-line bg-app px-2.5 py-1.5 text-xs text-1 outline-none focus:border-[#ab1f24]"
            />
            <button type="button" onClick={() => void handleSend()} disabled={sending || !draft.trim()}
              className="flex h-7 w-7 items-center justify-center rounded bg-[#ab1f24] text-white disabled:opacity-40" aria-label="Gửi">
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export function ChatDockProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth()
  const loc = useLocation()
  const qc = useQueryClient()
  const { windows, setUnreadTotal, setOnlineSnapshot, setUserOnline } = useChatDock()
  const enabled = Boolean(me) && isSkillBridgeMode()

  useEffect(() => {
    if (!enabled) return
    let request = 0
    const refreshUnread = () => {
      const current = ++request
      void chatApi.unreadCount().then(n => { if (current === request) setUnreadTotal(n) }).catch(() => {})
    }
    refreshUnread()

    const unsubscribe = subscribeChatHub({
      onUnreadCountChanged: () => {
        // Hub counts are per conversation; the dock displays the account total.
        refreshUnread()
      },
      onPresenceSnapshot: p => {
        if (Array.isArray(p)) setOnlineSnapshot(p)
        else if (Array.isArray(p?.onlineUserIds)) setOnlineSnapshot(p.onlineUserIds)
      },
      onPresenceChanged: p => {
        if (p?.userId) setUserOnline(p.userId, Boolean(p.isOnline))
      },
      onMessageCreated: p => {
        refreshUnread()
        if (p?.conversationId) {
          void qc.invalidateQueries({ queryKey: ['sb-chat-messages', p.conversationId] })
        }
        void qc.invalidateQueries({ queryKey: ['sb-chat-conversations'] })
      },
      onMessageUpdated: p => {
        if (p?.conversationId) void qc.invalidateQueries({ queryKey: ['sb-chat-messages', p.conversationId] })
      },
      onMessageDeleted: p => {
        if (p?.conversationId) void qc.invalidateQueries({ queryKey: ['sb-chat-messages', p.conversationId] })
      },
      onReactionToggled: p => {
        if (p?.conversationId) void qc.invalidateQueries({ queryKey: ['sb-chat-messages', p.conversationId] })
      },
      onConversationUpdated: () => {
        void qc.invalidateQueries({ queryKey: ['sb-chat-conversations'] })
      },
    })

    return () => { request++; unsubscribe() }
  }, [enabled, qc, setOnlineSnapshot, setUnreadTotal, setUserOnline])

  const hideDock = loc.pathname.endsWith('/messages') || loc.pathname.includes('/iot')

  return (
    <>
      {children}
      {enabled && !hideDock && windows.length > 0 && (
        <div className="pointer-events-none fixed bottom-0 right-24 z-40 flex items-end gap-3">
          {windows.map(w => (
            <MiniChatWindow key={w.conversationId} conversationId={w.conversationId} title={w.title} minimized={w.minimized} />
          ))}
        </div>
      )}
    </>
  )
}
