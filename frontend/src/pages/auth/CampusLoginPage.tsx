import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, ArrowRight } from 'lucide-react'
import { useAuth } from '../../stores/auth'
import { authApi } from '../../api/auth'
import type { IntegrationMode } from '../../api/sb-mode'
import { ApiError } from '../../lib/api'
import { GoogleLoginButton } from './GoogleButton'

function Emblem({ className = '' }: { className?: string }) {
  const url = 'url(/dntu-emblem.png)'
  return (
    <span aria-hidden className={`block bg-[#ab1f24] ${className}`}
      style={{ maskImage: url, WebkitMaskImage: url, maskSize: 'contain', WebkitMaskSize: 'contain', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat', maskPosition: 'center', WebkitMaskPosition: 'center' }} />
  )
}

function Brand() {
  return (
    <div className="flex items-center justify-center gap-3" aria-label="DNTU – Đại học Công nghệ Đồng Nai">
      <Emblem className="h-11 w-[19px]" />
      <span className="h-9 w-px bg-[#e4d6d7]" aria-hidden />
      <span className="flex flex-col gap-1.5 leading-none" aria-hidden>
        <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#ab1f24]">Dong Nai Technology University</span>
        <span className="text-[14px] font-medium text-[#40343a]">Team Workspace</span>
      </span>
    </div>
  )
}

const field = 'h-12 w-full rounded-lg border border-[#e4d6d7] bg-white pl-10 pr-10 text-[15px] text-[#1b1d21] outline-none focus-visible:outline-none transition placeholder:text-[#a2a4a9] focus:border-[#ab1f24]'

export default function CampusLoginPage() {
  const { login, loading } = useAuth()
  const nav = useNavigate()
  const from = useLocation().state?.from
  const destination = typeof from === 'string' && /^\/(?![\\/])/.test(from) ? from : '/'
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<IntegrationMode>('Standalone')

  useEffect(() => {
    void authApi.providers().then(p => setMode(p.mode))
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await login(identifier.trim(), password)
      nav(destination, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Đăng nhập thất bại, thử lại sau.')
    }
  }

  return (
    <div className="dntu-auth relative z-10 h-screen w-screen overflow-x-hidden overflow-y-auto bg-[#fdfafa] text-[#1b1d21]">
      <img src="/dntu-entrance-banner.jpg" alt="Cổng chính Đại học Công nghệ Đồng Nai" className="dntu-auth-backdrop" />
      <div className="dntu-auth-hero relative h-56 shrink-0 overflow-hidden sm:h-72">
        <img src="/dntu-entrance-banner.jpg" alt="" className="h-full w-full object-cover object-[18%_70%]" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-[#fdfafa]" />
      </div>

      <main className="dntu-auth-panel mx-auto w-full max-w-[26rem] px-6 pb-12 pt-2 sm:px-0">
        <Brand />
        <div className="flex w-full flex-col items-center justify-center pb-4 pt-6">
          <div className="flex w-full flex-col gap-6">
            <div className="flex flex-col items-center gap-2 pt-2 text-center">
              <h1 className="dntu-auth-heading leading-[1.2] text-[#17181b]">Chào mừng trở lại.</h1>
              <p className="max-w-[21rem] text-[14px] leading-relaxed text-[#6b6d73]">Đăng nhập để tiếp tục công việc cùng nhóm của bạn.</p>
            </div>

            <GoogleLoginButton destination={destination} />

            <form onSubmit={submit} className="flex flex-col gap-4">
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-[#40343a]">Email hoặc mã sinh viên</span>
                <span className="relative block">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-[#a2a4a9]" />
                  <input className={field} value={identifier} onChange={e => { setIdentifier(e.target.value); setError('') }}
                    placeholder="ten@dntu.edu.vn hoặc MSSV" autoComplete="username" autoFocus required />
                </span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-[#40343a]">Mật khẩu</span>
                <span className="relative block">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-[#a2a4a9]" />
                  <input className={field} type={show ? 'text' : 'password'} value={password} onChange={e => { setPassword(e.target.value); setError('') }}
                    placeholder="Nhập mật khẩu" autoComplete="current-password" required />
                  <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-3 top-1/2 grid size-5 -translate-y-1/2 place-items-center text-[#a2a4a9] hover:text-[#6b6d73]">
                    {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </span>
              </label>
              <Link to="/forgot-password" className="w-fit text-[13px] font-medium leading-none text-[#ab1f24] hover:underline">Quên mật khẩu?</Link>
              {error && <p className="text-[13px] font-medium text-[#b42125]" role="alert">{error}</p>}
              <button type="submit" disabled={loading || !identifier || !password}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#ab1f24] text-[15px] font-semibold tracking-[0.01em] text-white transition-colors hover:bg-[#911c24] disabled:cursor-not-allowed disabled:bg-[#f3e6e7] disabled:text-[#b88d90]">
                {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
                {!loading && <ArrowRight className="size-4" />}
              </button>
            </form>
            {import.meta.env.DEV && mode === 'SkillBridge' && (
              <div className="space-y-2 rounded-lg border border-[#efe3e4] bg-[#faf6f6] p-3 text-center text-xs">
                <div className="font-medium text-[#6b6d73]">Đăng nhập nhanh SkillBridge (DEV)</div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {([
                    { label: 'SV', email: 'student1.test@skillbridge.local', primary: true },
                    { label: 'SV2', email: 'student2.test@skillbridge.local', primary: false },
                    { label: 'SV3', email: 'student3.test@skillbridge.local', primary: false },
                    { label: 'GV', email: 'lecturer.test@skillbridge.local', primary: false },
                    { label: 'DN', email: 'company1.test@skillbridge.local', primary: false },
                    { label: 'Super', email: 'superadmin.test@skillbridge.local', primary: false },
                  ] as const).map(acc => (
                    <button
                      key={acc.label}
                      type="button"
                      onClick={() => {
                        setIdentifier(acc.email)
                        setPassword('SkillBridge.Test#2026')
                        setError('')
                        void login(acc.email, 'SkillBridge.Test#2026').then(() => nav(destination, { replace: true })).catch(e => setError((e as Error).message))
                      }}
                      className={acc.primary
                        ? 'rounded bg-[#ab1f24] px-2.5 py-1 font-semibold text-white hover:bg-[#8e191e]'
                        : 'rounded bg-[#f3e6e7] px-2.5 py-1 font-medium text-[#40343a] hover:bg-[#ecd5d6]'}
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {import.meta.env.DEV && mode !== 'SkillBridge' && (
              <div className="text-center text-xs text-[#8a8c91]">
                Tài khoản thử nghiệm:{' '}
                <button type="button" onClick={() => { setIdentifier('admin@teamworkspace.local'); setPassword('TeamWorkspace.Test#2026'); setError('') }}
                  className="rounded bg-[#f3e6e7] px-1.5 py-0.5 font-mono text-[#40343a] hover:bg-[#ecd5d6]">admin@teamworkspace.local</button>
                {' / '}
                <code className="rounded bg-[#f3e6e7] px-1.5 py-0.5 text-[#40343a]">TeamWorkspace.Test#2026</code>
              </div>
            )}
          </div>
        </div>
        <p className="border-t border-[#efe3e4] pt-5 text-center text-[13px] text-[#6b6d73]">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="whitespace-nowrap font-semibold text-[#ab1f24] underline-offset-4 hover:underline">Tạo tài khoản</Link>
        </p>
      </main>

      <footer className="dntu-auth-hero px-6 pb-6 text-center text-[12px] text-[#8a8c91]">
        © {new Date().getFullYear()} Đại học Công nghệ Đồng Nai
      </footer>
    </div>
  )
}
