import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../lib/api'
import { useWorkspace } from '../stores/workspace'
import { Field, Modal, ModalFooter, toast } from '../components/ui'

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
      const ws = await tw.postApiV1Workspaces({ name: name.trim(), description: description.trim() || undefined })
      await loadWorkspaces(true)
      toast.ok('Đã tạo workspace mới.')
      setName(''); setDescription('')
      onClose()
      nav(`/${ws.slug}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tạo được workspace.')
    } finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Tạo workspace mới"
      description={<>Workspace là không gian chung cho một khoa, phòng ban hoặc khóa — ví dụ <em>Khoa CNTT</em>, <em>Đồ án tốt nghiệp K21</em>.</>}>
      <form onSubmit={submit}>
        <div className="flex items-center gap-3 rounded-lg border border-app bg-app/60 px-3.5 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[16px] font-bold text-white ring-1 ring-inset ring-black/10"
            style={{ background: 'linear-gradient(160deg, #ab1f24, #8e191e)' }}>{(name.trim()[0] ?? 'W').toUpperCase()}</span>
          <div className="min-w-0">
            <div className="truncate text-[14px] font-semibold text-1">{name.trim() || 'Tên workspace'}</div>
            <div className="truncate text-[12.5px] text-3">{description.trim() || 'Bạn sẽ là chủ sở hữu workspace này'}</div>
          </div>
        </div>
        <div className="mt-4 space-y-4">
          <Field label="Tên workspace" hint="Tối thiểu 2 ký tự. Đường dẫn được tạo tự động từ tên.">
            <input className="input h-9" value={name} onChange={e => setName(e.target.value)} placeholder="Khoa Công nghệ thông tin" required autoFocus minLength={2} maxLength={80} />
          </Field>
          <Field label="Mô tả" optional>
            <textarea className="input resize-y" rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Không gian làm việc chung của…" />
          </Field>
        </div>
        {error && <div className="mt-4 rounded-md border border-dntu-200 bg-dntu-50 px-3.5 py-2.5 text-[13px] text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200">{error}</div>}
        <ModalFooter>
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={busy || name.trim().length < 2}>{busy ? 'Đang tạo…' : 'Tạo workspace'}</button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
