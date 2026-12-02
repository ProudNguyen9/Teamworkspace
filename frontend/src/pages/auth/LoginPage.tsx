import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../stores/auth'
import { ApiError } from '../../lib/api'
import { AuthLayout, Field } from './AuthLayout'
import { GoogleLoginButton } from './GoogleButton'

export default function LoginPage() {
  const { login, loading } = useAuth()
  const nav = useNavigate()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await login(identifier.trim(), password)
      nav('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Đăng nhập thất bại, thử lại sau.')
    }
  }

  return (
    <AuthLayout title="Chào mừng trở lại" subtitle="Đăng nhập bằng email DNTU hoặc mã sinh viên để tiếp tục làm việc.">
      <GoogleLoginButton />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email hoặc mã sinh viên">
          <input className="input" value={identifier} onChange={e => setIdentifier(e.target.value)}
            placeholder="ma.so@dntu.edu.vn hoặc 212111xxxx" autoFocus required />
        </Field>
        <Field label="Mật khẩu">
          <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)}
            placeholder="••••••••" required />
        </Field>
        {error && <div className="rounded-lg bg-dntu-50 px-3.5 py-2.5 text-[13px] font-medium text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300">{error}</div>}
        <button className="btn btn-primary w-full" disabled={loading}>{loading ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
        <div className="flex items-center justify-between text-[13px]">
          <Link to="/forgot-password" className="font-medium text-dntu-600 hover:underline">Quên mật khẩu?</Link>
          <Link to="/register" className="font-medium text-2 hover:text-1">Tạo tài khoản mới</Link>
        </div>
        <div className="pt-2 text-center text-xs text-3">
          Tài khoản thử nghiệm: <code className="rounded bg-ink-100 px-1.5 py-0.5 dark:bg-ink-800">admin@teamworkspace.local</code> / <code className="rounded bg-ink-100 px-1.5 py-0.5 dark:bg-ink-800">TeamWorkspace.Test#2026</code>
        </div>
      </form>
    </AuthLayout>
  )
}
