import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { post, ApiError } from '../lib/api'
import { useWorkspace } from '../stores/workspace'
import { Modal, toast } from '../components/ui'

export function CreateWorkspaceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate()
  const { loadWorkspaces } = useWorkspace()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const ws = await post<{ slug: string }>('/api/v1/workspaces', { name: name.trim(), description: description.trim() || undefined })
      await loadWorkspaces()
      toast.ok('Đã tạo workspace mới.')
      setName(''); setDescription('')
      onClose()
      nav(`/${ws.slug}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tạo được workspace.')
    } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Tạo workspace mới">
      <p className="mb-4 text-[13px] text-3">Workspace là không gian cho một khoa, phòng ban hoặc nhóm lớn — ví dụ <em>Khoa CNTT</em>, <em>Đồ án tốt nghiệp K21</em>.</p>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Tên workspace</span>
          <input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Khoa Công nghệ thông tin" required autoFocus minLength={2} />
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Mô tả (không bắt buộc)</span>
          <textarea className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Không gian làm việc chung của…" />
        </div>
        {error && <div className="rounded-lg bg-dntu-50 px-3.5 py-2.5 text-[13px] text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300">{error}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={busy || name.trim().length < 2}>{busy ? 'Đang tạo…' : 'Tạo workspace'}</button>
        </div>
      </form>
    </Modal>
  )
}
