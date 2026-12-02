import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../lib/api'
import { useWorkspace } from '../stores/workspace'
import { toast } from '../components/ui'
import { cx } from '../lib/utils'

const COLORS = ['#ab1f24', '#e8833a', '#f5a524', '#00a57d', '#5d9cec', '#8b5cf6', '#d6336c', '#46505c']

export function ProjectNew() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const { reloadProjects } = useWorkspace()
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [isPrivate, setIsPrivate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  function onName(v: string) {
    setName(v)
    if (!key || /^[A-Z]{2,6}$/.test(key) === false) {
      const auto = v.trim().split(/\s+/).map(w => w[0] ?? '').join('').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4)
      if (auto.length >= 2) setKey(auto)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErrors({})
    try {
      const p = await tw.postApiV1WorkspacesSlugProjects(slug, {
        name: name.trim(), key: key.trim().toUpperCase(), description: description.trim() || undefined, color, isPrivate,
      })
      await reloadProjects()
      toast.ok('Đã tạo project.')
      nav(`/${slug}/projects/${p.id}`)
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const m: Record<string, string> = {}
        for (const [k, v] of Object.entries(err.errors)) m[k] = v[0]
        setErrors(m)
      } else setErrors({ name: err instanceof ApiError ? err.message : 'Không tạo được project.' })
    } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-10">
      <h1 className="font-display text-2xl font-bold text-1">Tạo project mới</h1>
      <p className="mt-1 text-sm text-2">Project là nơi chứa công việc của một đồ án, môn học hoặc team — ví dụ <em>Đồ án tốt nghiệp</em>, <em>Website khoa</em>.</p>
      <form onSubmit={submit} className="card mt-6 space-y-5 p-6">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Tên project</span>
          <input className="input" value={name} onChange={e => onName(e.target.value)} placeholder="Đồ án tốt nghiệp" required autoFocus minLength={2} />
          {errors.name && <span className="mt-1 block text-xs text-dntu-600">{errors.name}</span>}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-2">Mã project</span>
            <input className="input font-mono uppercase" value={key} onChange={e => setKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6))} placeholder="DATN" required minLength={2} />
            <span className="mt-1 block text-xs text-3">Công việc sẽ đánh số {key || 'KEY'}-1, {key || 'KEY'}-2…</span>
            {errors.key && <span className="mt-1 block text-xs text-dntu-600">{errors.key}</span>}
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-2">Màu nhận diện</span>
            <div className="flex flex-wrap gap-2 pt-1">
              {COLORS.map(c => (
                <button type="button" key={c} onClick={() => setColor(c)}
                  className={cx('h-7 w-7 rounded-lg transition-transform', color === c && 'scale-110 ring-2 ring-offset-2 ring-ink-400 dark:ring-offset-ink-900')}
                  style={{ background: c }} />
              ))}
            </div>
          </div>
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Mô tả</span>
          <textarea className="input" rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Mục tiêu, phạm vi của project…" />
        </div>
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} className="h-4 w-4 accent-dntu-600" />
          <span className="text-[13px] text-2"><b className="text-1">Project riêng tư</b> — chỉ thành viên được thêm mới xem được (thay vì toàn bộ workspace).</span>
        </label>
        <div className="flex justify-end gap-2 border-t border-app pt-4">
          <button type="button" className="btn btn-outline" onClick={() => nav(-1)}>Hủy</button>
          <button className="btn btn-primary" disabled={busy || name.trim().length < 2 || key.length < 2}>{busy ? 'Đang tạo…' : 'Tạo project'}</button>
        </div>
      </form>
    </div>
  )
}
