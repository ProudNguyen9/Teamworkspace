import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { post, ApiError } from '../../lib/api'
import { useAuth } from '../../stores/auth'
import { AuthLayout, Field } from './AuthLayout'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try { await post('/api/v1/auth/forgot-password', { email: email.trim() }); setSent(true) }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Có lỗi xảy ra.') }
    finally { setBusy(false) }
  }

  return (
    <AuthLayout title="Quên mật khẩu" subtitle="Nhập email đã đăng ký — chúng tôi sẽ gửi liên kết đặt lại mật khẩu.">
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-mint-500/30 bg-mint-50 px-4 py-3.5 text-sm text-mint-700 dark:bg-mint-500/10">
            Nếu email tồn tại trong hệ thống, liên kết đặt lại đã được gửi. Kiểm tra hộp thư (kể cả mục spam) trong vài phút tới.
          </div>
          <Link to="/login" className="btn btn-outline w-full">Quay lại đăng nhập</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email">
            <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="ma.so@dntu.edu.vn" required autoFocus />
          </Field>
          {error && <div className="rounded-lg bg-dntu-50 px-3.5 py-2.5 text-[13px] text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300">{error}</div>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}</button>
          <div className="text-center text-[13px]"><Link to="/login" className="font-medium text-dntu-600 hover:underline">Quay lại đăng nhập</Link></div>
        </form>
      )}
    </AuthLayout>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const token = params.get('token') ?? ''

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) { setError('Mật khẩu tối thiểu 8 ký tự.'); return }
    if (password !== confirm) { setError('Mật khẩu nhập lại không khớp.'); return }
    setBusy(true); setError('')
    try {
      await post('/api/v1/auth/reset-password', { token, newPassword: password })
      nav('/login?reset=1')
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Liên kết không hợp lệ hoặc đã hết hạn.') }
    finally { setBusy(false) }
  }

  return (
    <AuthLayout title="Đặt mật khẩu mới" subtitle="Chọn mật khẩu mạnh — tối thiểu 8 ký tự, nên có chữ hoa, số và ký tự đặc biệt.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Mật khẩu mới">
          <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} required autoFocus />
        </Field>
        <Field label="Nhập lại mật khẩu">
          <input className="input" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required />
        </Field>
        {error && <div className="rounded-lg bg-dntu-50 px-3.5 py-2.5 text-[13px] text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300">{error}</div>}
        <button className="btn btn-primary w-full" disabled={busy || !token}>{busy ? 'Đang lưu…' : 'Đặt lại mật khẩu'}</button>
      </form>
    </AuthLayout>
  )
}

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [resent, setResent] = useState(false)
  const email = params.get('email') ?? ''

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const tokens = await post<any>('/api/v1/auth/verify-email', { email, otp: code.trim() })
      const { saveTokens } = await import('../../lib/api')
      saveTokens(tokens)
      nav('/')
    } catch (err) { setError(err instanceof ApiError ? err.message : 'Mã không đúng hoặc đã hết hạn.') }
    finally { setBusy(false) }
  }

  async function resend() {
    try { await post('/api/v1/auth/resend-verification', { email }); setResent(true) } catch { /* ignore */ }
  }

  return (
    <AuthLayout title="Xác nhận email" subtitle={`Nhập mã 6 số đã gửi tới ${email || 'email của bạn'}.`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Mã xác nhận">
          <input className="input text-center text-xl tracking-[.5em] font-semibold" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="––––––" inputMode="numeric" required autoFocus />
        </Field>
        {error && <div className="rounded-lg bg-dntu-50 px-3.5 py-2.5 text-[13px] text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300">{error}</div>}
        <button className="btn btn-primary w-full" disabled={busy || code.length !== 6}>{busy ? 'Đang xác nhận…' : 'Xác nhận'}</button>
        <div className="text-center text-[13px] text-2">
          Chưa nhận được mã?{' '}
          <button type="button" onClick={resend} className="font-medium text-dntu-600 hover:underline">{resent ? 'Đã gửi lại!' : 'Gửi lại mã'}</button>
        </div>
        <div className="rounded-lg bg-ink-100 px-3.5 py-2.5 text-xs text-2 dark:bg-ink-800">
          Môi trường dev: xem mã tại hộp thư ảo <code>/dev/mailbox/{email}</code> trên API.
        </div>
      </form>
    </AuthLayout>
  )
}

export function MagicPage() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { consumeMagic } = useAuth()
  const [error, setError] = useState('')

  useEffect(() => {
    const token = params.get('token')
    if (!token) { setError('Liên kết không hợp lệ.'); return }
    consumeMagic(token).then(() => nav('/', { replace: true })).catch(() => setError('Liên kết đã hết hạn hoặc đã được sử dụng.'))
  }, []) // eslint-disable-line

  return (
    <AuthLayout title="Đang đăng nhập…" subtitle="Chúng tôi đang xác thực liên kết của bạn.">
      {error ? <div className="rounded-lg bg-dntu-50 px-3.5 py-2.5 text-[13px] text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300">{error}</div>
        : <div className="flex items-center gap-3 text-2"><span className="h-5 w-5 animate-spin rounded-full border-2 border-dntu-600 border-t-transparent" />Đang xử lý…</div>}
    </AuthLayout>
  )
}
