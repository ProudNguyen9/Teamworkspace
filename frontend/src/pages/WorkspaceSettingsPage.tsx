import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { del, get, patch, post } from '../lib/api'
import { useWorkspace } from '../stores/workspace'
import { Confirm, toast } from '../components/ui'

type WebhookInfo = { id: string; url: string; isActive: boolean; onItemCreated: boolean; onItemUpdated: boolean; onItemDeleted: boolean; onComment: boolean; createdAt: string }
const EVENT_FLAGS = [
  ['onItemCreated', 'Công việc tạo mới'],
  ['onItemUpdated', 'Công việc cập nhật'],
  ['onItemDeleted', 'Công việc bị xóa'],
  ['onComment', 'Bình luận mới'],
] as const

export function WorkspaceSettingsPage() {
  const { slug } = useParams()
  const nav = useNavigate()
  const { current, loadWorkspaces } = useWorkspace()
  const qc = useQueryClient()
  const [name, setName] = useState(current?.name ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [hookUrl, setHookUrl] = useState('')
  const [hookFlags, setHookFlags] = useState<Record<string, boolean>>({ onItemCreated: true, onItemUpdated: true })
  const [newSecret, setNewSecret] = useState('')
  const isAdmin = current?.role === 'Owner' || current?.role === 'Admin'

  const { data: hooks, refetch } = useQuery({
    queryKey: ['webhooks', slug],
    queryFn: () => get<WebhookInfo[]>(`/api/v1/workspaces/${slug}/webhooks`),
  })

  const save = useMutation({
    mutationFn: () => patch(`/api/v1/workspaces/${slug}`, { name }),
    onSuccess: async () => { toast.ok('Đã lưu workspace.'); await loadWorkspaces(); qc.invalidateQueries({ queryKey: ['workspaces'] }) },
    onError: (e: any) => toast.err(e.message),
  })

  async function createHook(e: FormEvent) {
    e.preventDefault()
    try {
      const res = await post<{ secret: string }>(`/api/v1/workspaces/${slug}/webhooks`, { url: hookUrl, ...hookFlags })
      setNewSecret(res.secret)
      setHookUrl('')
      refetch()
      toast.ok('Đã thêm webhook.')
    } catch (err: any) { toast.err(err.message) }
  }

  if (!current) return null

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <h1 className="font-display mb-6 text-xl font-bold text-1">Cài đặt workspace</h1>

      <section className="card mb-6 p-5">
        <h2 className="mb-4 text-[14px] font-bold text-1">Thông tin chung</h2>
        <form onSubmit={e => { e.preventDefault(); save.mutate() }} className="space-y-3">
          <div>
            <span className="mb-1 block text-[13px] font-medium text-2">Tên workspace</span>
            <input className="input" value={name} onChange={e => setName(e.target.value)} disabled={!isAdmin} />
          </div>
          <div>
            <span className="mb-1 block text-[13px] font-medium text-2">Slug</span>
            <input className="input font-mono text-xs" value={current.slug} disabled />
          </div>
          {isAdmin && <button className="btn btn-primary btn-sm" disabled={save.isPending || !name.trim()}>Lưu thay đổi</button>}
        </form>
      </section>

      {isAdmin && (
        <section className="card mb-6 p-5">
          <h2 className="mb-1 text-[14px] font-bold text-1">Webhooks</h2>
          <p className="mb-4 text-xs text-3">Gửi sự kiện workspace tới server của bạn theo thời gian thực.</p>
          <form onSubmit={createHook} className="mb-4 space-y-2">
            <input className="input font-mono text-xs" value={hookUrl} onChange={e => setHookUrl(e.target.value)} placeholder="https://example.com/hook" type="url" required />
            <div className="flex flex-wrap gap-3">
              {EVENT_FLAGS.map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-1 text-xs text-2">
                  <input type="checkbox" checked={!!hookFlags[key]} onChange={e => setHookFlags(prev => ({ ...prev, [key]: e.target.checked }))} />
                  {label}
                </label>
              ))}
            </div>
            <button className="btn btn-primary btn-sm">Thêm webhook</button>
          </form>
          {newSecret && (
            <div className="mb-4 rounded-lg border p-3" style={{ background: '#ecfbf5', borderColor: '#00c29255' }}>
              <div className="mb-1 text-xs font-semibold" style={{ color: '#00755c' }}>Secret ký chữ ký webhook — copy ngay, không hiện lại:</div>
              <code className="block select-all break-all font-mono text-xs text-1">{newSecret}</code>
            </div>
          )}
          {(hooks ?? []).map(h => {
            const events = EVENT_FLAGS.filter(([k]) => (h as any)[k]).map(([, l]) => l)
            return (
              <div key={h.id} className="flex items-center gap-3 border-b border-app py-2 last:border-0">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: h.isActive ? '#00c292' : '#9ca3af' }} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-[12px] text-1">{h.url}</div>
                  <div className="text-[10px] text-3">{events.join(', ') || 'Không có sự kiện'}</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={async () => { await post(`/api/v1/workspaces/${slug}/webhooks/${h.id}/toggle`); refetch() }}>{h.isActive ? 'Tắt' : 'Bật'}</button>
                <button className="btn btn-ghost btn-sm" onClick={async () => {
                  const r = await post<{ secret: string }>(`/api/v1/workspaces/${slug}/webhooks/${h.id}/regenerate-secret`, {})
                  setNewSecret(r.secret)
                }}>Secret mới</button>
                <button className="btn btn-ghost btn-sm text-dntu-600" onClick={async () => { await del(`/api/v1/workspaces/${slug}/webhooks/${h.id}`); refetch() }}>Xóa</button>
              </div>
            )
          })}
        </section>
      )}

      {current.role === 'Owner' && (
        <section className="card border-dntu-300 p-5">
          <h2 className="mb-1 text-[14px] font-bold text-dntu-600">Vùng nguy hiểm</h2>
          <p className="mb-4 text-xs text-3">Xóa workspace sẽ xóa vĩnh viễn mọi project, công việc và dữ liệu bên trong.</p>
          <button className="btn btn-outline btn-sm text-dntu-600" onClick={() => setConfirmDelete(true)}>Xóa workspace</button>
        </section>
      )}

      <Confirm open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Xóa workspace vĩnh viễn?"
        message={`Mọi dữ liệu của "${current.name}" sẽ mất và không thể khôi phục.`}
        confirmLabel="Xóa vĩnh viễn"
        onConfirm={async () => { await del(`/api/v1/workspaces/${slug}`); await loadWorkspaces(); nav('/') }} />
    </div>
  )
}
