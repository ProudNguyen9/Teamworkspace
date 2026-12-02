import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../../lib/api'
import { authApi } from '../../api/auth'
import { AuthLayout, Field } from './AuthLayout'
import { GoogleLoginButton } from './GoogleButton'

type Kind = 'student' | 'lecturer' | 'company'

export default function RegisterPage() {
  const nav = useNavigate()
  const [kind, setKind] = useState<Kind>('student')
  const [form, setForm] = useState({ email: '', displayName: '', password: '', confirm: '', studentCode: '', lecturerCode: '', companyName: '', taxCode: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [serverMsg, setServerMsg] = useState('')

  const set = (k: string) => (e: any) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErrors({}); setServerMsg('')
    const errs: Record<string, string> = {}
    if (form.password.length < 12) errs.password = 'Mật khẩu tối thiểu 12 ký tự.'
    if (form.password !== form.confirm) errs.confirm = 'Mật khẩu nhập lại không khớp.'
    if (kind === 'student' && !/^\d{10}$/.test(form.studentCode)) errs.studentCode = 'Mã sinh viên gồm 10 chữ số.'
    if (Object.keys(errs).length) { setErrors(errs); return }
    setBusy(true)
    try {
      await authApi.register({email: form.email.trim(), displayName: form.displayName.trim(), password: form.password, accountType: kind.charAt(0).toUpperCase() + kind.slice(1),
        studentCode: kind === 'student' ? form.studentCode : undefined,
        lecturerCode: kind === 'lecturer' ? form.lecturerCode || undefined : undefined,
        companyName: kind === 'company' ? form.companyName : undefined,
        taxCode: kind === 'company' ? form.taxCode : undefined})
      nav('/verify-email?email=' + encodeURIComponent(form.email.trim()))
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) {
          const mapped: Record<string, string> = {}
          for (const [k, v] of Object.entries(err.errors)) mapped[k] = v[0]
          setErrors(mapped)
        } else setServerMsg(err.message)
      } else setServerMsg('Đăng ký thất bại, thử lại sau.')
    } finally { setBusy(false) }
  }

  const kinds: { key: Kind; label: string; desc: string }[] = [
    { key: 'student', label: 'Sinh viên', desc: 'Email @dntu.edu.vn + mã số 10 số' },
    { key: 'lecturer', label: 'Giảng viên', desc: 'Email @dntu.edu.vn' },
    { key: 'company', label: 'Doanh nghiệp', desc: 'Đối tác thực tập' },
  ]

  return (
    <AuthLayout title="Tạo tài khoản" subtitle="Một tài khoản cho mọi workspace — khoa, nhóm đồ án, CLB.">
      <GoogleLoginButton />
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {kinds.map(k => (
            <button type="button" key={k.key} onClick={() => setKind(k.key)}
              className={`rounded-xl border px-2 py-2.5 text-center transition-all ${kind === k.key ? 'border-dntu-600 bg-dntu-50 dark:bg-dntu-950' : 'border-app bg-surface hover:border-ink-400'}`}>
              <div className={`text-[13px] font-semibold ${kind === k.key ? 'text-dntu-700 dark:text-dntu-300' : 'text-1'}`}>{k.label}</div>
              <div className="mt-0.5 text-[10px] leading-tight text-3">{k.desc}</div>
            </button>
          ))}
        </div>
        <Field label="Họ và tên" error={errors.displayName}>
          <input className="input" value={form.displayName} onChange={set('displayName')} placeholder="Nguyễn Văn A" required />
        </Field>
        <Field label={kind === 'company' ? 'Email công ty' : 'Email DNTU'} error={errors.email}>
          <input className="input" type="email" value={form.email} onChange={set('email')}
            placeholder={kind === 'company' ? 'contact@congty.vn' : 'ma.so@dntu.edu.vn'} required />
        </Field>
        {kind === 'student' && (
          <Field label="Mã số sinh viên" error={errors.studentCode}>
            <input className="input" value={form.studentCode} onChange={set('studentCode')} placeholder="2121110000" maxLength={10} required />
          </Field>
        )}
        {kind === 'lecturer' && (
          <Field label="Mã giảng viên (nếu có)" error={errors.lecturerCode}>
            <input className="input" value={form.lecturerCode} onChange={set('lecturerCode')} placeholder="GV001" />
          </Field>
        )}
        {kind === 'company' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tên công ty" error={errors.companyName}>
              <input className="input" value={form.companyName} onChange={set('companyName')} required />
            </Field>
            <Field label="Mã số thuế" error={errors.taxCode}>
              <input className="input" value={form.taxCode} onChange={set('taxCode')} />
            </Field>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mật khẩu" error={errors.password}>
            <input className="input" type="password" value={form.password} onChange={set('password')} required />
          </Field>
          <Field label="Nhập lại" error={errors.confirm}>
            <input className="input" type="password" value={form.confirm} onChange={set('confirm')} required />
          </Field>
        </div>
        {serverMsg && <div className="rounded-lg bg-dntu-50 px-3.5 py-2.5 text-[13px] font-medium text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300">{serverMsg}</div>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Đang tạo tài khoản…' : 'Đăng ký'}</button>
        <div className="text-center text-[13px] text-2">
          Đã có tài khoản? <Link to="/login" className="font-medium text-dntu-600 hover:underline">Đăng nhập</Link>
        </div>
      </form>
    </AuthLayout>
  )
}
