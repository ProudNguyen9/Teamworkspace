// Kết nối realtime SignalR — nhận thông báo đẩy, invalidate query và toast nhẹ.
import { useEffect, useRef, useState } from 'react'
import * as signalR from '@microsoft/signalr'
import { useQueryClient } from '@tanstack/react-query'
import { loadTokens } from './api'
import { toast } from '../components/ui'

let connection: signalR.HubConnection | null = null
let startPromise: Promise<void> | null = null

function createConnection() {
  const token = loadTokens()?.accessToken
  if (!token) return null
  connection ??= new signalR.HubConnectionBuilder()
    .withUrl(`/hubs/notifications?access_token=${encodeURIComponent(token)}`)
    .withAutomaticReconnect()
    .build()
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
