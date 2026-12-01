// API client: fetch wrapper + tự refresh token khi 401, lỗi chuẩn hoá theo envelope backend.
import type { AuthTokens } from './types'

const TOKEN_KEY = 'tw.tokens'
const WS_KEY = 'tw.lastWorkspace'

export function loadTokens(): AuthTokens | null {
  try { const raw = localStorage.getItem(TOKEN_KEY); return raw ? JSON.parse(raw) : null } catch { return null }
}
export function saveTokens(t: AuthTokens | null) {
  if (t) localStorage.setItem(TOKEN_KEY, JSON.stringify(t)); else localStorage.removeItem(TOKEN_KEY)
}
export const lastWorkspace = {
  get: () => localStorage.getItem(WS_KEY) ?? '',
  set: (slug: string) => localStorage.setItem(WS_KEY, slug),
}

export class ApiError extends Error {
  code: string; status: number; errors?: Record<string, string[]>
  constructor(status: number, code: string, message: string, errors?: Record<string, string[]>) {
    super(message); this.status = status; this.code = code; this.errors = errors
  }
}

let refreshing: Promise<boolean> | null = null
async function tryRefresh(): Promise<boolean> {
  const t = loadTokens()
  if (!t?.refreshToken) return false
  refreshing ??= (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: t.refreshToken }),
      })
      if (!res.ok) { saveTokens(null); return false }
      const json = await res.json()
      saveTokens(json.data ?? json)
      return true
    } catch { return false } finally { setTimeout(() => { refreshing = null }, 500) }
  })()
  return refreshing
}

async function raw<T>(method: string, url: string, body?: unknown, form?: FormData): Promise<T> {
  const t = loadTokens()
  const headers: Record<string, string> = {}
  if (t?.accessToken) headers.Authorization = `Bearer ${t.accessToken}`
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json'
  const res = await fetch(url, { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) })
  if (res.status === 204) return undefined as T
  const text = await res.text()
  let json: any = null
  try { json = text ? JSON.parse(text) : null } catch { /* ignore */ }
  if (!res.ok) throw new ApiError(res.status, json?.code ?? 'error', json?.message ?? `Lỗi ${res.status}`, json?.errors)
  return (json && 'data' in json ? json.data : json) as T
}

export async function api<T>(method: string, url: string, body?: unknown, form?: FormData): Promise<T> {
  try {
    return await raw<T>(method, url, body, form)
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && !url.includes('/auth/')) {
      if (await tryRefresh()) return raw<T>(method, url, body, form)
      saveTokens(null)
      window.dispatchEvent(new Event('tw:logout'))
    }
    throw e
  }
}

export const get = <T>(url: string) => api<T>('GET', url)
export const post = <T>(url: string, body?: unknown) => api<T>('POST', url, body)
export const patch = <T>(url: string, body?: unknown) => api<T>('PATCH', url, body)
export const put = <T>(url: string, body?: unknown) => api<T>('PUT', url, body)
export const del = <T>(url: string) => api<T>('DELETE', url)
export const upload = <T>(url: string, form: FormData) => api<T>('POST', url, undefined, form)

export function qs(params: Record<string, unknown>): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== '' && v !== false) sp.set(k, String(v))
  const s = sp.toString()
  return s ? `?${s}` : ''
}
