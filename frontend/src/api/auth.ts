// Facade auth/me — tên hàm theo domain, che tên kỹ thuật của generated client.
// Chỉ unwrap envelope {data} ở các endpoint auth dùng envelope; còn lại trả đúng contract.
import { getTeamWorkspaceApiV1 } from './generated'
import { unwrapEnvelope } from './instance'
import type { AuthTokens, MeResponse } from './generated'

export interface SessionInfo { id: string; device?: string | null; userAgent?: string | null; ip?: string | null; createdAt: string; expiresAt: string; revokedAt?: string | null; isCurrent: boolean }
export interface SessionPage { items: SessionInfo[]; total: number; page: number; pageSize: number }
export type SessionStatus = 'active' | 'ended' | 'all'

const api = () => getTeamWorkspaceApiV1()

export const authApi = {
  register: (body: { email: string; password: string; displayName: string; accountType: string; studentCode?: string; lecturerCode?: string; companyName?: string; taxCode?: string; phoneNumber?: string }) =>
    api().postApiV1AuthRegister(body),
  login: async (email: string, password: string): Promise<AuthTokens> =>
    unwrapEnvelope<AuthTokens>(await api().postApiV1AuthLogin({ email, password })),
  loginWithGoogle: async (credential: string): Promise<AuthTokens> =>
    unwrapEnvelope<AuthTokens>(await api().postApiV1AuthGoogle({ credential, targetRole: null })),
  refresh: async (refreshToken: string): Promise<AuthTokens> =>
    unwrapEnvelope<AuthTokens>(await api().postApiV1AuthRefresh({ refreshToken })),
  verifyEmail: async (email: string, otp: string): Promise<AuthTokens> =>
    unwrapEnvelope<AuthTokens>(await api().postApiV1AuthVerifyEmail({ email, otp })),
  magicLinkVerify: async (refreshToken: string): Promise<AuthTokens> =>
    unwrapEnvelope<AuthTokens>(await api().postApiV1AuthMagicLinkVerify({ refreshToken })),
  logout: () => api().postApiV1AuthLogout(),
  logoutAll: () => api().postApiV1AuthLogoutAll(),
  logoutOthers: () => api().postApiV1AuthLogoutOthers(),
  me: async (): Promise<MeResponse> =>
    unwrapEnvelope<MeResponse>(await api().getApiV1AuthMe()),
  sessions: async (params?: { status?: SessionStatus; q?: string; page?: number; pageSize?: number }): Promise<SessionPage> =>
    unwrapEnvelope<SessionPage>(await api().getApiV1AuthSessions(params) as unknown),
  revokeSession: (id: string) => api().deleteApiV1AuthSessionsId(id),
  forgotPassword: (email: string) => api().postApiV1AuthForgotPassword({ email }),
  resendVerification: (email: string) => api().postApiV1AuthResendVerification({ email }),
  resetPassword: (token: string, newPassword: string) => api().postApiV1AuthResetPassword({ token, newPassword }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api().postApiV1AuthChangePassword({ currentPassword, newPassword }),
  updateProfile: (displayName: string) => api().patchApiV1MeProfile({ displayName }),
  updatePreferences: (body: { theme?: string; locale?: string; timeZone?: string; density?: string }) =>
    api().patchApiV1MePreferences(body),
  completeOnboarding: (useCase: string, goals: string[]) =>
    api().postApiV1MeOnboarding({ useCase, goals, completed: true }),
}
