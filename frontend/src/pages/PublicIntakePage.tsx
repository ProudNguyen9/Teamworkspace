import { useEffect, useState, type FormEvent } from 'react'
import { useParams, Link } from 'react-router-dom'
import { CheckCircle2, Send } from 'lucide-react'
import { OwlMark } from './auth/AuthLayout'
import { Spinner, Field } from '../components/ui'
import { tw } from '../api'
import { ApiError } from '../lib/api'
import type { PublicIntakeFormDto } from '../api/generated'

// Form intake công khai (F53) — người ngoài (giảng viên, đối tác, sinh viên khác nhóm)
// nạp yêu cầu vào project qua liên kết, không cần tài khoản.
export function PublicIntakePage() {
  const { token = '' } = useParams()
  const [form, setForm] = useState<PublicIntakeFormDto | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [done, setDone] = useState(false)

  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [email, setEmail] = useState('')
  const [priority, setPriority] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitErr, setSubmitErr] = useState('')

  useEffect(() => {
    let alive = true
    tw.getApiPublicIntakeToken(token)
      .then(d => { if (alive) { setForm(d); setLoading(false) } })
      .catch(err => {
        if (!alive) return
        if (err instanceof ApiError && err.status === 404) setError('Liên kết nạp yêu cầu không tồn tại, đã tắt hoặc đã được tạo lại.')
        else if (err instanceof ApiError) setError('Không tải được biểu mẫu.')
        else setError('Không kết nối được máy chủ.')
        setLoading(false)
      })
    return () => { alive = false }
  }, [token])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true); setSubmitErr('')
    try {
      await tw.postApiPublicIntakeToken(token, {
        title: title.trim(),
        descriptionText: desc.trim() || undefined,
        email: email.trim() || undefined,
        priority: priority || undefined,
      })
      setDone(true)
    } catch (err) {
      setSubmitErr(err instanceof ApiError && err.status === 404 ? 'Liên kết đã hết hạn — xin liên kết mới từ nhóm dự án.' : 'Không gửi được yêu cầu — thử lại sau.')
    } finally { setBusy(false) }
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-app"><Spinner size={28} /></div>
  if (error) return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-app p-6 text-center">
      <OwlMark size={54} />
      <h1 className="font-display mt-4 text-xl font-bold text-1">Không mở được biểu mẫu</h1>
      <p className="mt-2 max-w-sm text-sm text-2">{error}</p>
      <Link to="/" className="btn btn-outline btn-sm mt-5">Về DNTU TeamWorkspace</Link>
    </div>
  )

  return (
    <div className="min-h-screen bg-app">
      <header className="border-b border-app bg-surface">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-5 py-3">
          <OwlMark size={34} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-bold text-1">DNTU TeamWorkspace</div>
            <div className="truncate text-[11px] text-3">{form?.workspaceName}</div>
          </div>
          <span className="chip text-[11px] text-2" style={{ background: `${form?.projectColor}1f`, color: form?.projectColor }}>{form?.projectName}</span>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-5 py-10">
        {done ? (
          <div className="card flex flex-col items-center p-8 text-center">
            <CheckCircle2 size={44} className="text-mint-600" />
            <h1 className="font-display mt-3 text-xl font-bold text-1">Đã gửi yêu cầu</h1>
            <p className="mt-2 max-w-sm text-sm text-2">Yêu cầu đã chuyển vào hộp nạp của project <b>{form?.projectName}</b>. Nhóm sẽ xem xét và chuyển thành công việc chính thức.</p>
            <button className="btn btn-outline btn-sm mt-5" onClick={() => { setDone(false); setTitle(''); setDesc('') }}>Gửi yêu cầu khác</button>
          </div>
        ) : (
          <div className="card p-6 sm:p-8">
            <h1 className="font-display text-2xl font-bold text-1">Nạp yêu cầu cho {form?.projectName}</h1>
            <p className="mb-6 mt-1.5 text-sm text-2">Gửi ý kiến, báo lỗi hoặc đề xuất — yêu cầu sẽ nằm trong hộp nạp chờ nhóm duyệt.</p>
            <form onSubmit={submit} className="space-y-4">
              <Field label="Tiêu đề yêu cầu">
                <input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Tóm tắt ngắn gọn yêu cầu…" autoFocus maxLength={200} />
              </Field>
              <Field label="Mô tả chi tiết" optional>
                <textarea className="input" rows={5} value={desc} onChange={e => setDesc(e.target.value)} placeholder="Bối cảnh, bước tái hiện lỗi, kỳ vọng…" />
              </Field>
              {form?.requireEmail && (
                <Field label="Email liên hệ">
                  <input type="email" required className="input" value={email} onChange={e => setEmail(e.target.value)} placeholder="ban@dntu.edu.vn" />
                </Field>
              )}
              {!form?.requireEmail && (
                <Field label="Email liên hệ" optional>
                  <input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} placeholder="Để nhóm phản hồi kết quả" />
                </Field>
              )}
              {form?.allowPriority && (
                <Field label="Mức độ quan trọng" optional>
                  <select className="input" value={priority} onChange={e => setPriority(e.target.value)}>
                    <option value="">— Để nhóm tự xếp —</option>
                    <option value="low">Thấp</option><option value="medium">Trung bình</option>
                    <option value="high">Cao</option><option value="urgent">Khẩn cấp</option>
                  </select>
                </Field>
              )}
              {submitErr && <p className="text-[12.5px] text-dntu-600">{submitErr}</p>}
              <button className="btn btn-primary w-full" disabled={busy || title.trim().length < 3}>
                {busy ? <Spinner size={14} /> : <Send size={14} />} Gửi yêu cầu
              </button>
            </form>
          </div>
        )}
        <footer className="mt-8 text-center text-[11px] text-3">Biểu mẫu nạp yêu cầu của hệ thống quản lý đồ án và học tập DNTU.</footer>
      </main>
    </div>
  )
}
