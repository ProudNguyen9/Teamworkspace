// Kết nối realtime SignalR — nhận thông báo đẩy, invalidate query và toast nhẹ.
import { useCallback, useEffect, useRef, useState } from 'react'
import * as signalR from '@microsoft/signalr'
import { useQueryClient } from '@tanstack/react-query'
import { loadTokens } from './api'
import { toast } from '../components/ui'

let connection: signalR.HubConnection | null = null
let startPromise: Promise<void> | null = null
const reconnectListeners = new Set<() => void>()

function createConnection() {
  const token = loadTokens()?.accessToken
  if (!token) return null
  connection ??= new signalR.HubConnectionBuilder()
    .withUrl(`/hubs/notifications?access_token=${encodeURIComponent(token)}`)
    .withAutomaticReconnect()
    .build()
  connection.onreconnected(() => reconnectListeners.forEach(f => f()))
  return connection
}

async function ensureStarted() {
  const c = createConnection()
  if (!c) return null
  if (c.state === signalR.HubConnectionState.Connected) return c
  if (c.state === signalR.HubConnectionState.Disconnected) {
    startPromise ??= c.start().catch(() => {}).finally(() => { startPromise = null })
    await startPromise
  }
  return (c.state as signalR.HubConnectionState) === signalR.HubConnectionState.Connected ? c : null
}

export function useRealtime(enabled: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!enabled) return
    const c = createConnection()
    if (!c) return

    const handler = (kind: string, payload: any) => {
      if (kind === 'notification') {
        qc.invalidateQueries({ queryKey: ['unread-count'] })
        qc.invalidateQueries({ queryKey: ['notifications'] })
        if (payload?.title) toast.ok(payload.title)
      }
    }
    c.on('event', handler)
    void ensureStarted()

    return () => { c.off('event', handler) }
  }, [enabled]) // eslint-disable-line
}

// Subscribe thấp-level vào realtime stream chung — CollaborativePageEditor tự lọc theo pageId.
export function subscribeRealtime(handler: (kind: string, payload: any) => void) {
  const c = createConnection()
  if (!c) return () => {}
  c.on('event', handler)
  void ensureStarted()
  return () => c.off('event', handler)
}

export async function sendPageUpdate(pageId: string, updateBase64: string) {
  const c = await ensureStarted()
  if (c?.state === signalR.HubConnectionState.Connected) await c.invoke('BroadcastPageUpdate', pageId, updateBase64).catch(() => {})
}

export async function requestPageSync(pageId: string, stateVectorBase64: string) {
  const c = await ensureStarted()
  if (c?.state === signalR.HubConnectionState.Connected) await c.invoke('RequestPageSync', pageId, stateVectorBase64).catch(() => {})
}

export async function sendPageSync(pageId: string, updateBase64: string) {
  const c = await ensureStarted()
  if (c?.state === signalR.HubConnectionState.Connected) await c.invoke('SendPageSync', pageId, updateBase64).catch(() => {})
}

export async function sendPageCursor(pageId: string, anchor: string | null, head: string | null) {
  const c = await ensureStarted()
  if (c?.state === signalR.HubConnectionState.Connected) await c.invoke('PageCursor', pageId, anchor, head).catch(() => {})
}

export type PresenceUser = { userId: string; displayName: string; avatarUrl?: string | null }

// Presence cho trang Wiki — server giữ roster theo connection và broadcast cho người cùng xem.
export function usePagePresence(pageId: string | null, me?: { id: string; displayName: string; avatarUrl?: string | null } | null, onPageEvent?: (kind: string, payload: any) => void) {
  const [users, setUsers] = useState<PresenceUser[]>([])
  const eventRef = useRef(onPageEvent)
  useEffect(() => { eventRef.current = onPageEvent })

  useEffect(() => {
    if (!pageId || !me) return
    let alive = true
    let joined = false
    let c: signalR.HubConnection | null = null

    const handler = (kind: string, payload: any) => {
      if (!alive || payload?.pageId !== pageId) return
      if (kind === 'page-presence') setUsers(payload.users ?? [])
      else if (kind.startsWith('page-')) eventRef.current?.(kind, payload)
    }

    void (async () => {
      c = await ensureStarted()
      if (!c || !alive) return
      c.on('event', handler)
      await c.invoke('JoinPage', pageId, me.displayName, me.avatarUrl ?? null).catch(() => {})
      joined = true
    })()

    return () => {
      alive = false
      if (!c) return
      c.off('event', handler)
      if (joined) void c.invoke('LeavePage', pageId).catch(() => {})
    }
  }, [pageId, me?.id]) // eslint-disable-line

  return users.filter(u => u.userId !== me?.id)
}

export type BoardUser = PresenceUser & { color: string }
export type BoardCursor = { userId: string; displayName: string; color: string; x: number; y: number; at: number; chat?: string; msgs?: ChatMsg[] }
export type ChatMsg = { id: number; text: string; at: number }
export const CHAT_MSG_TTL = 8000
let chatSeq = 0
export const nextChatId = () => ++chatSeq
export type BoardDrag = { userId: string; displayName: string; color: string; itemId: string }

const CURSOR_TTL = 5000

// Presence Kanban — roster người đang xem, con trỏ chuột, thẻ đang bị kéo, và báo khi dữ liệu bảng đổi.
export function useBoardPresence(projectId: string | null, me: { id: string; displayName: string; avatarUrl?: string | null } | null | undefined, onChanged?: () => void) {
  const [users, setUsers] = useState<BoardUser[]>([])
  const [cursors, setCursors] = useState<Record<string, BoardCursor>>({})
  const [dragging, setDragging] = useState<Record<string, BoardDrag>>({})
  const changedRef = useRef(onChanged)
  useEffect(() => { changedRef.current = onChanged })
  const connRef = useRef<signalR.HubConnection | null>(null)
  const lastSent = useRef(0)

  useEffect(() => {
    if (!projectId || !me) return
    let alive = true
    let joined = false
    let c: signalR.HubConnection | null = null
    let timer: number | undefined

    const join = async () => {
      if (!c || !alive) return
      const ok = await c.invoke('JoinBoard', projectId, me.displayName, me.avatarUrl ?? null).catch(() => false)
      joined = !!ok
    }
    const rejoin = () => { void join() }

    const handler = (kind: string, p: any) => {
      if (!alive || p?.projectId !== projectId) return
      if (kind === 'board-presence') {
        const list: BoardUser[] = p.users ?? []
        setUsers(list)
        const ids = new Set(list.map(u => u.userId))
        setCursors(cur => Object.fromEntries(Object.entries(cur).filter(([id]) => ids.has(id))))
        setDragging(cur => Object.fromEntries(Object.entries(cur).filter(([id]) => ids.has(id))))
      } else if (kind === 'board-cursor') {
        if (p.userId === me.id) return
        setCursors(cur => ({ ...cur, [p.userId]: { ...cur[p.userId], userId: p.userId, displayName: p.displayName, color: p.color, x: p.x, y: p.y, at: Date.now() } }))
      } else if (kind === 'board-chat') {
        if (p.userId === me.id) return
        setCursors(cur => {
          const prev = cur[p.userId] ?? { userId: p.userId, displayName: p.displayName, color: p.color, x: 0, y: 0, at: Date.now() }
          const now = Date.now()
          const msgs = (prev.msgs ?? []).filter(m => now - m.at < CHAT_MSG_TTL)
          if (p.commit) return { ...cur, [p.userId]: { ...prev, chat: undefined, msgs: p.text ? [...msgs, { id: nextChatId(), text: p.text, at: now }].slice(-4) : msgs, at: now } }
          return { ...cur, [p.userId]: { ...prev, chat: p.text || undefined, msgs, at: now } }
        })
      } else if (kind === 'board-drag') {
        if (p.userId === me.id) return
        setDragging(cur => {
          if (!p.itemId) { if (!(p.userId in cur)) return cur; const { [p.userId]: _, ...rest } = cur; return rest }
          return { ...cur, [p.userId]: { userId: p.userId, displayName: p.displayName, color: p.color, itemId: p.itemId } }
        })
      } else if (kind === 'board-changed') {
        if (p.by && p.by === me.id) return
        changedRef.current?.()
      }
    }

    void (async () => {
      c = await ensureStarted()
      if (!c || !alive) return
      connRef.current = c
      c.on('event', handler)
      reconnectListeners.add(rejoin)
      await join()
    })()

    timer = window.setInterval(() => {
      const now = Date.now()
      setCursors(cur => {
        const keep = Object.entries(cur).filter(([, v]) => now - v.at < CURSOR_TTL || v.chat || v.msgs?.some(m => now - m.at < CHAT_MSG_TTL))
        const pruned = keep.map(([id, v]) => [id, v.msgs?.some(m => now - m.at >= CHAT_MSG_TTL) ? { ...v, msgs: v.msgs.filter(m => now - m.at < CHAT_MSG_TTL) } : v] as const)
        return pruned.length === Object.keys(cur).length && pruned.every(([id, v]) => v === cur[id]) ? cur : Object.fromEntries(pruned)
      })
    }, 1000)

    return () => {
      alive = false
      window.clearInterval(timer)
      reconnectListeners.delete(rejoin)
      connRef.current = null
      setUsers([]); setCursors({}); setDragging({})
      if (!c) return
      c.off('event', handler)
      if (joined) void c.invoke('LeaveBoard', projectId).catch(() => {})
    }
  }, [projectId, me?.id]) // eslint-disable-line

  const sendCursor = useCallback((x: number, y: number) => {
    const c = connRef.current
    const now = performance.now()
    if (!projectId || !c || c.state !== signalR.HubConnectionState.Connected || now - lastSent.current < 50) return
    lastSent.current = now
    void c.invoke('MoveCursor', projectId, x, y).catch(() => {})
  }, [projectId])

  const sendChat = useCallback((text: string, commit = false) => {
    const c = connRef.current
    if (!projectId || !c || c.state !== signalR.HubConnectionState.Connected) return
    void c.invoke('CursorChat', projectId, text, commit).catch(() => {})
  }, [projectId])

  const sendDragging = useCallback((itemId: string | null) => {
    const c = connRef.current
    if (!projectId || !c || c.state !== signalR.HubConnectionState.Connected) return
    void c.invoke('SetDragging', projectId, itemId).catch(() => {})
  }, [projectId])

  const myColor = users.find(u => u.userId === me?.id)?.color
  return { users: users.filter(u => u.userId !== me?.id), myColor, cursors, dragging, sendCursor, sendChat, sendDragging }
}
