import { create } from 'zustand'
import { get, post, loadTokens, saveTokens } from '../lib/api'
import type { Me } from '../lib/types'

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

export const useAuth = create<AuthState>((set, getState) => ({
  me: null, loading: false, ready: false,

  async login(identifier, password) {
    set({ loading: true })
    try {
      const tokens = await post<{ accessToken: string; refreshToken: string; expiresAt: string }>('/api/v1/auth/login', { email: identifier, password })
      saveTokens(tokens)
      await getState().loadMe()
    } finally { set({ loading: false }) }
  },

  async loginWithGoogle(credential) {
    set({ loading: true })
    try {
      const tokens = await post<any>('/api/v1/auth/google', { credential })
      saveTokens(tokens)
      await getState().loadMe()
    } finally { set({ loading: false }) }
  },

  async consumeMagic(token) {
    const tokens = await post<any>('/api/v1/auth/magic-link/verify', { refreshToken: token })
    saveTokens(tokens)
    await getState().loadMe()
  },

  async logout() {
    const t = loadTokens()
    try { if (t?.refreshToken) await post('/api/v1/auth/logout', { refreshToken: t.refreshToken }) } catch { /* ignore */ }
    saveTokens(null)
    set({ me: null })
  },

  async loadMe() {
    try {
      const r = await get<any>('/api/v1/auth/me')
      const me: Me = {
        id: r.id, email: r.email, displayName: r.displayName, avatarUrl: r.avatarUrl,
        kind: r.accountKind, studentCode: r.studentCode, lecturerCode: r.lecturerCode,
        theme: r.profile?.theme ?? 'system', language: r.profile?.language ?? 'vi', timezone: r.profile?.timezone ?? 'Asia/Ho_Chi_Minh',
        isOnboarded: r.profile?.isOnboarded ?? false, isSystemAdmin: r.isSystemAdmin,
      }
      set({ me, ready: true })
    } catch {
      set({ me: null, ready: true })
    }
  },

  setMe: (me) => set({ me }),
}))

// theme helper
export function applyTheme(theme: string) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}
