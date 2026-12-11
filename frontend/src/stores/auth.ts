import { create } from 'zustand'
import { saveTokens } from '../lib/api'
import { authApi } from '../api/auth'
import { useWorkspace } from './workspace'
import type { Me } from '../lib/types'
import type { MeResponse } from '../api/generated'

interface AuthState {
  me: Me | null
  loading: boolean
  ready: boolean
  login: (identifier: string, password: string) => Promise<void>
  loginWithGoogle: (credential: string) => Promise<void>
  consumeMagic: (token: string) => Promise<void>
  logout: () => Promise<void>
  loadMe: () => Promise<void>
  setMe: (me: Me | null) => void
}

function toMe(r: MeResponse): Me {
  const p = (r as any).profile
  return {
    id: r.id, email: r.email, displayName: r.displayName, avatarUrl: r.avatarUrl,
    kind: (r as any).accountKind, studentCode: r.studentCode, lecturerCode: r.lecturerCode,
    theme: p?.theme ?? 'system', language: p?.language ?? 'vi', timezone: p?.timezone ?? 'Asia/Ho_Chi_Minh',
    isOnboarded: p?.isOnboarded ?? false, isSystemAdmin: (r as any).isSystemAdmin,
  }
}

// dedupe các call loadMe chạy đồng thời (StrictMode dev, nhiều Guard mount cùng lúc)
let inflightMe: Promise<void> | null = null

export const useAuth = create<AuthState>((set, getState) => ({
  me: null, loading: false, ready: false,

  async login(identifier, password) {
    set({ loading: true })
    try {
      saveTokens(await authApi.login(identifier, password))
      await getState().loadMe()
    } finally { set({ loading: false }) }
  },

  async loginWithGoogle(credential) {
    set({ loading: true })
    try {
      saveTokens(await authApi.loginWithGoogle(credential))
      await getState().loadMe()
    } finally { set({ loading: false }) }
  },

  async consumeMagic(token) {
    saveTokens(await authApi.magicLinkVerify(token))
    await getState().loadMe()
  },

  async logout() {
    try { await authApi.logout() } catch { /* ignore */ }
    saveTokens(null)
    set({ me: null })
    useWorkspace.getState().clear()
  },

  async loadMe() {
    if (inflightMe) return inflightMe
    inflightMe = authApi.me()
      .then(r => { set({ me: toMe(r), ready: true }) })
      .catch(() => { set({ me: null, ready: true }) })
      .finally(() => { inflightMe = null })
    return inflightMe
  },

  setMe: (me) => set({ me }),
}))

// theme helper
export function applyTheme(theme: string) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}
