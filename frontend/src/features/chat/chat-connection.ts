import * as signalR from '@microsoft/signalr'
import { loadTokens } from '../../lib/api'
import { isSkillBridgeMode } from '../../api/sb-mode'

export type ChatHubHandlers = {
  onMessageCreated?: (payload: any) => void
  onMessageUpdated?: (payload: any) => void
  onMessageDeleted?: (payload: any) => void
  onReactionToggled?: (payload: any) => void
  onConversationRead?: (payload: any) => void
  onTypingChanged?: (payload: any) => void
  onPresenceSnapshot?: (payload: any) => void
  onPresenceChanged?: (payload: any) => void
  onUnreadCountChanged?: (payload: any) => void
  onConversationUpdated?: (payload: any) => void
}

let connection: signalR.HubConnection | null = null
let starting: Promise<void> | null = null
let refCount = 0
const joined = new Set<string>()
const listeners = new Set<ChatHubHandlers>()

function notify<K extends keyof ChatHubHandlers>(key: K, payload: any) {
  listeners.forEach(h => {
    try { h[key]?.(payload) } catch { /* isolate listener errors */ }
  })
}

export function getChatConnection(): signalR.HubConnection | null {
  if (!isSkillBridgeMode()) return null
  if (connection) return connection

  const conn = new signalR.HubConnectionBuilder()
    .withUrl('/sb/hubs/chat', {
      accessTokenFactory: () => loadTokens()?.accessToken ?? '',
    })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(signalR.LogLevel.Warning)
    .build()

  conn.on('MessageReceived', p => conn === connection && notify('onMessageCreated', p.message))
  conn.on('MessageUpdated', p => conn === connection && notify('onMessageUpdated', p))
  conn.on('MessageDeleted', p => conn === connection && notify('onMessageDeleted', p))
  conn.on('ReactionToggled', p => conn === connection && notify('onReactionToggled', p))
  conn.on('ConversationRead', p => conn === connection && notify('onConversationRead', p))
  conn.on('TypingChanged', p => conn === connection && notify('onTypingChanged', p))
  conn.on('PresenceSnapshot', p => conn === connection && notify('onPresenceSnapshot', p))
  conn.on('PresenceChanged', p => conn === connection && notify('onPresenceChanged', p))
  conn.on('UnreadCountChanged', p => conn === connection && notify('onUnreadCountChanged', p))
  conn.on('ConversationUpserted', p => conn === connection && notify('onConversationUpdated', p))

  conn.onreconnected(() => {
    if (conn === connection) joined.forEach(id => void joinChatConversation(id))
  })
  connection = conn
  return conn
}

export function subscribeChatHub(handlers: ChatHubHandlers): () => void {
  listeners.add(handlers)
  refCount++
  const conn = getChatConnection()
  // React StrictMode mounts and disposes the first subscription in the same tick.
  queueMicrotask(() => {
    if (conn && conn === connection && conn.state === signalR.HubConnectionState.Disconnected) {
      starting = conn.start().then(() => {
        if (conn === connection) joined.forEach(id => void joinChatConversation(id))
      }).catch(() => { /* SignalR logs startup errors */ })
    }
  })
  return () => {
    listeners.delete(handlers)
    refCount = Math.max(0, refCount - 1)
    if (refCount === 0 && connection) {
      const old = connection
      joined.clear()
      connection = null
      // SignalR treats stop() during negotiation as a failed connection.
      const pending = starting
      starting = null
      void Promise.resolve(pending).then(() => old.stop()).catch(() => {})
    }
  }
}

export async function joinChatConversation(conversationId: string): Promise<void> {
  joined.add(conversationId)
  const conn = getChatConnection()
  if (!conn || conn.state !== signalR.HubConnectionState.Connected) return
  try { await conn.invoke('JoinConversation', conversationId) } catch { /* ignore */ }
}

export async function leaveChatConversation(conversationId: string): Promise<void> {
  joined.delete(conversationId)
  const conn = connection
  if (!conn || conn.state !== signalR.HubConnectionState.Connected) return
  try { await conn.invoke('LeaveConversation', conversationId) } catch { /* ignore */ }
}

export async function sendChatTyping(conversationId: string, isTyping: boolean): Promise<void> {
  const conn = getChatConnection()
  if (!conn || conn.state !== signalR.HubConnectionState.Connected) return
  try { await conn.invoke('SendTyping', conversationId, isTyping) } catch { /* ignore */ }
}
