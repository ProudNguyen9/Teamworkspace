// Facade auth/me — tên hàm theo domain, che tên kỹ thuật của generated client.
// Chỉ unwrap envelope {data} ở các endpoint auth dùng envelope; còn lại trả đúng contract.
import { getTeamWorkspaceApiV1 } from './generated'
import { unwrapEnvelope } from './instance'
import { sbInstance } from './sb-instance'
import { getProviders, isSkillBridgeMode } from './sb-mode'
import type { AuthTokens, MeResponse } from './generated'

export interface SessionInfo { id: string; device?: string | null; userAgent?: string | null; ip?: string | null; createdAt: string; expiresAt: string; revokedAt?: string | null; isCurrent: boolean }
export interface SessionPage { items: SessionInfo[]; total: number; page: number; pageSize: number }
export type SessionStatus = 'active' | 'ended' | 'all'

const api = () => getTeamWorkspaceApiV1()
const ensureSb = async () => (await getProviders()).mode === 'SkillBridge'
const sbAuth = <T>(url: string, method: 'GET' | 'POST' | 'DELETE', data?: unknown, params?: Record<string, unknown>) =>
  sbInstance<T>({ url: `/api/v1/auth${url}`, method, data, params })

export const authApi = {
  providers: () => getProviders(),
  register: async (body: { email: string; password: string; displayName: string; accountType: string; studentCode?: string; lecturerCode?: string; companyName?: string; taxCode?: string; phoneNumber?: string }) =>
    (await ensureSb()) ? sbAuth('/register', 'POST', body) : api().postApiV1AuthRegister(body),
  login: async (email: string, password: string): Promise<AuthTokens> =>
    (await ensureSb())
      ? sbAuth<AuthTokens>('/login', 'POST', { email, password })
      : unwrapEnvelope<AuthTokens>(await api().postApiV1AuthLogin({ email, password })),
  loginWithGoogle: async (credential: string): Promise<AuthTokens> =>
    (await ensureSb())
      ? sbAuth<AuthTokens>('/google', 'POST', { credential, targetRole: null })
      : unwrapEnvelope<AuthTokens>(await api().postApiV1AuthGoogle({ credential, targetRole: null })),
  refresh: async (refreshToken: string): Promise<AuthTokens> =>
    (await ensureSb())
      ? sbAuth<AuthTokens>('/refresh', 'POST', { refreshToken })
      : unwrapEnvelope<AuthTokens>(await api().postApiV1AuthRefresh({ refreshToken })),
  verifyEmail: async (email: string, otp: string): Promise<AuthTokens> =>
    (await ensureSb())
      ? sbAuth<AuthTokens>('/verify-email', 'POST', { email, otp })
      : unwrapEnvelope<AuthTokens>(await api().postApiV1AuthVerifyEmail({ email, otp })),
  magicLinkVerify: async (refreshToken: string): Promise<AuthTokens> =>
    unwrapEnvelope<AuthTokens>(await api().postApiV1AuthMagicLinkVerify({ refreshToken })),
  logout: async () => (await ensureSb()) ? sbAuth('/logout', 'POST') : api().postApiV1AuthLogout(),
  logoutAll: async () => (await ensureSb()) ? sbAuth('/logout-all', 'POST') : api().postApiV1AuthLogoutAll(),
  logoutOthers: async () => (await ensureSb()) ? sbAuth('/logout-others', 'POST') : api().postApiV1AuthLogoutOthers(),
  me: async (): Promise<MeResponse> => {
    await getProviders()
    return unwrapEnvelope<MeResponse>(await api().getApiV1AuthMe())
  },
  sessions: async (params?: { status?: SessionStatus; q?: string; page?: number; pageSize?: number }): Promise<SessionPage> =>
    (await ensureSb())
      ? sbAuth<SessionPage>('/sessions', 'GET', undefined, params as Record<string, unknown>)
      : unwrapEnvelope<SessionPage>(await api().getApiV1AuthSessions(params) as unknown),
  revokeSession: async (id: string) => (await ensureSb()) ? sbAuth(`/sessions/${id}`, 'DELETE') : api().deleteApiV1AuthSessionsId(id),
  forgotPassword: async (email: string) => (await ensureSb()) ? sbAuth('/forgot-password', 'POST', { email }) : api().postApiV1AuthForgotPassword({ email }),
  resendVerification: async (email: string) => (await ensureSb()) ? sbAuth('/resend-verification', 'POST', { email }) : api().postApiV1AuthResendVerification({ email }),
  resetPassword: async (token: string, newPassword: string) => (await ensureSb()) ? sbAuth('/reset-password', 'POST', { token, newPassword }) : api().postApiV1AuthResetPassword({ token, newPassword }),
  changePassword: async (currentPassword: string, newPassword: string) =>
    (await ensureSb()) ? sbAuth('/change-password', 'POST', { currentPassword, newPassword }) : api().postApiV1AuthChangePassword({ currentPassword, newPassword }),
  updateProfile: (displayName: string) => {
    if (isSkillBridgeMode()) return Promise.reject(new Error('Vui lòng chỉnh sửa hồ sơ trên SkillBridge.'))
    return api().patchApiV1MeProfile({ displayName })
  },
  updatePreferences: (body: { theme?: string; locale?: string; timeZone?: string; density?: string }) =>
    api().patchApiV1MePreferences(body),
  completeOnboarding: (useCase: string, goals: string[]) =>
    api().postApiV1MeOnboarding({ useCase, goals, completed: true }),
}
