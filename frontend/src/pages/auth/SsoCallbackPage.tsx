import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { exchangeSsoCode } from '../../api/sb-mode'
import { Spinner } from '../../components/ui'
import { saveTokens } from '../../lib/api'
import { useAuth } from '../../stores/auth'
import { useWorkspace } from '../../stores/workspace'

function sanitizeRedirectPath(raw?: string | null): string {
  if (!raw) return '/'
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/'
  if (trimmed.includes('\\') || trimmed.includes('\r') || trimmed.includes('\n')) return '/'
  return trimmed
}

export function SsoCallbackPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const startedRef = useRef(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true

    const code = params.get('code')?.trim() ?? ''
    if (!code) {
      setError('Liên kết đăng nhập một lần không hợp lệ.')
      return
    }

    ;(async () => {
      try {
        const data = await exchangeSsoCode(code)
        if (!data?.accessToken || !data?.refreshToken) {
          throw new Error('Phản hồi đăng nhập không hợp lệ.')
        }

        // Clear any previous user session state before switching to the handed-off account.
        saveTokens(null)
        queryClient.clear()
        useAuth.getState().setMe(null)
        useWorkspace.setState({ workspaces: [], current: null } as Partial<ReturnType<typeof useWorkspace.getState>>)

        saveTokens({
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          sessionId: data.sessionId ?? undefined,
        })

        await useAuth.getState().loadMe()
        navigate(sanitizeRedirectPath(data.redirectPath), { replace: true })
      } catch {
        setError('Liên kết đăng nhập đã hết hạn hoặc đã được sử dụng. Vui lòng quay lại SkillBridge và bấm Vào Workspace lại.')
      }
    })()
  }, [params, navigate, queryClient])

  if (error) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-app p-6 text-center">
        <h1 className="text-base font-semibold text-1">Không thể tự động đăng nhập</h1>
        <p className="max-w-md text-sm text-2">{error}</p>
        <button className="btn btn-primary mt-2" onClick={() => navigate('/login', { replace: true })}>
          Đăng nhập thủ công
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-3 bg-app">
      <Spinner size={28} />
      <span className="text-sm text-3">Đang chuyển phiên đăng nhập từ SkillBridge…</span>
    </div>
  )
}
