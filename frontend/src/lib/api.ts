// Token storage + lỗi chuẩn hoá dùng chung cho Orval mutator (api/instance.ts) và file download.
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

// Đọc binary (firmware .bin, file đính kèm) với Authorization header — dùng khi cần bytes trong bộ nhớ
// thay vì tải xuống máy (ví dụ nạp flash qua Web Serial).
export async function fetchFileBytes(url: string): Promise<ArrayBuffer> {
  const t = loadTokens()
  const res = await fetch(url, { headers: t?.accessToken ? { Authorization: `Bearer ${t.accessToken}` } : {} })
  if (!res.ok) throw new ApiError(res.status, 'download_failed', `Không tải được file (${res.status})`)
  return res.arrayBuffer()
}

// Tải file CSV/đính kèm với Authorization header — không qua generated client vì đây là binary download.
export async function downloadFile(url: string, fallbackName: string) {
  const t = loadTokens()
  const res = await fetch(url, { headers: t?.accessToken ? { Authorization: `Bearer ${t.accessToken}` } : {} })
  if (!res.ok) throw new ApiError(res.status, 'download_failed', `Không tải được file (${res.status})`)
  const blob = await res.blob()
  const dispo = res.headers.get('content-disposition') ?? ''
  const match = dispo.match(/filename\*?=(?:UTF-8''|\")?([^\";\n]+)/i)
  const name = match ? decodeURIComponent(match[1]) : fallbackName
  const href = URL.createObjectURL(blob)
  const el = document.createElement('a')
  el.href = href; el.download = name
  document.body.appendChild(el); el.click(); el.remove()
  URL.revokeObjectURL(href)
}
