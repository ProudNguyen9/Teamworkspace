import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { authApi } from '../../api'
import { useAuth } from '../../stores/auth'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: { client_id: string; callback: (res: { credential: string }) => void }) => void
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void
        }
      }
    }
  }
}

let gisPromise: Promise<void> | null = null
function loadGis(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve()
  gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Không tải được Google Sign-In'))
    document.head.appendChild(s)
  })
  return gisPromise
}

// Nút đăng nhập Google — chỉ hiện khi backend cấu hình Google:ClientId.
// Render bằng Google Identity Services chính thức, credential gửi thẳng về API.
export function GoogleLoginButton({ destination = '/' }: { destination?: string }) {
  const nav = useNavigate()
  const { loginWithGoogle } = useAuth()
  const hostRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')

  const { data: providers } = useQuery({
    queryKey: ['auth-providers'],
    queryFn: authApi.providers,
    staleTime: Infinity,
  })

  useEffect(() => {
    if (!providers?.googleEnabled || !providers.googleClientId || !hostRef.current) return
    let cancelled = false
    loadGis()
      .then(() => {
        if (cancelled || !hostRef.current || !window.google) return
        window.google.accounts.id.initialize({
          client_id: providers.googleClientId!,
          callback: async ({ credential }) => {
            try {
              await loginWithGoogle(credential)
              nav(destination, { replace: true })
            } catch {
              setError('Đăng nhập Google thất bại — thử lại hoặc dùng mật khẩu.')
            }
          },
        })
        window.google.accounts.id.renderButton(hostRef.current, {
          type: 'standard', theme: 'outline', size: 'large', width: 320, text: 'signin_with', locale: 'vi',
        })
      })
      .catch(() => { if (!cancelled) setError('Không tải được Google Sign-In.') })
    return () => { cancelled = true }
  }, [providers, loginWithGoogle, nav, destination])

  if (!providers?.googleEnabled) return null

  return (
    <div className="space-y-3">
      <div className="flex justify-center [&>div]:w-full" ref={hostRef} />
      {error && <div className="rounded-lg bg-dntu-50 px-3.5 py-2.5 text-[13px] font-medium text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300">{error}</div>}
      <div className="flex items-center gap-3 text-xs text-3">
        <span className="h-px flex-1 bg-ink-200 dark:bg-ink-700" />
        hoặc đăng nhập bằng mật khẩu
        <span className="h-px flex-1 bg-ink-200 dark:bg-ink-700" />
      </div>
    </div>
  )
}
