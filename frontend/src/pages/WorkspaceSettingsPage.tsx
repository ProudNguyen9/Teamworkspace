import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { downloadFile } from '../lib/api'
import { useWorkspace } from '../stores/workspace'
import { Confirm, toast } from '../components/ui'
import { TeamsSection } from './TeamsSection'

const EVENT_FLAGS = [
  ['onItemCreated', 'Công việc tạo mới'],
  ['onItemUpdated', 'Công việc cập nhật'],
  ['onItemDeleted', 'Công việc bị xóa'],
  ['onComment', 'Bình luận mới'],
] as const

export function WorkspaceSettingsPage() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const { current, loadWorkspaces } = useWorkspace()
  const qc = useQueryClient()
  const [name, setName] = useState(current?.name ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [hookUrl, setHookUrl] = useState('')
  const [hookFlags, setHookFlags] = useState<Record<string, boolean>>({ onItemCreated: true, onItemUpdated: true })
  const [newSecret, setNewSecret] = useState('')
  const [tokenName, setTokenName] = useState('')
  const [newToken, setNewToken] = useState('')
  const [deliveryHookId, setDeliveryHookId] = useState<string | null>(null)
  const isAdmin = current?.role === 'Owner' || current?.role === 'Admin'

  const { data: hooks, refetch } = useQuery({
    queryKey: ['webhooks', slug],
    queryFn: () => tw.getApiV1WorkspacesSlugWebhooks(slug),
  })
  const { data: tokens, refetch: refetchTokens } = useQuery({
    queryKey: ['api-tokens', slug],
    queryFn: () => tw.getApiV1WorkspacesSlugApiTokens(slug),
  })

  const save = useMutation({
    mutationFn: () => tw.patchApiV1WorkspacesSlug(slug, { name }),
    onSuccess: async () => { toast.ok('Đã lưu workspace.'); await loadWorkspaces(); qc.invalidateQueries({ queryKey: ['workspaces'] }) },
    onError: (e: any) => toast.err(e.message),
  })

  async function createHook(e: FormEvent) {
    e.preventDefault()
    try {
      const res = await tw.postApiV1WorkspacesSlugWebhooks(slug, { url: hookUrl, ...hookFlags })
      setNewSecret((res as { secret?: string }).secret ?? '')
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

      <section className="card mb-6 p-5">
        <h2 className="mb-1 text-[14px] font-bold text-1">Xuất dữ liệu workspace</h2>
        <p className="mb-4 text-xs text-3">Tải CSV tổng hợp mọi công việc trong các project bạn có quyền xem — phù hợp lưu trữ hoặc phân tích ngoài.</p>
        <button className="btn btn-outline btn-sm" onClick={async () => {
          try { await downloadFile(`/api/v1/workspaces/${slug}/export`, `${slug}-workspace-export.csv`); toast.ok('Đã tải CSV workspace.') }
          catch { toast.err('Không xuất được dữ liệu workspace.') }
        }}>Tải CSV workspace</button>
      </section>

      <TeamsSection slug={slug} isAdmin={isAdmin} />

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
            const expanded = deliveryHookId === h.id
            return (
              <div key={h.id} className="border-b border-app py-2 last:border-0">
                <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-3">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: h.isActive ? '#00c292' : '#9ca3af' }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-[12px] text-1">{h.url}</div>
                    <div className="text-[10px] text-3">{events.join(', ') || 'Không có sự kiện'}</div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button className="btn btn-ghost btn-sm" onClick={() => setDeliveryHookId(expanded ? null : h.id)}>{expanded ? 'Ẩn log' : 'Nhật ký'}</button>
                    <button className="btn btn-ghost btn-sm" onClick={async () => { await tw.postApiV1WorkspacesSlugWebhooksWidToggle(slug, h.id); refetch() }}>{h.isActive ? 'Tắt' : 'Bật'}</button>
                    <button className="btn btn-ghost btn-sm" onClick={async () => {
                      const r = await tw.postApiV1WorkspacesSlugWebhooksWidRegenerateSecret(slug, h.id)
                      setNewSecret(r.secret)
                    }}>Secret mới</button>
                    <button className="btn btn-ghost btn-sm text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugWebhooksWid(slug, h.id); refetch() }}>Xóa</button>
                  </div>
                </div>
                {expanded && <WebhookDeliveries slug={slug!} hookId={h.id} />}
              </div>
            )
          })}
        </section>
      )}

      <section className="card mb-6 p-5">
        <h2 className="mb-1 text-[14px] font-bold text-1">API tokens</h2>
        <p className="mb-4 text-xs text-3">Token cá nhân để truy cập API ngoài (<code className="font-mono">/openapi/v1</code>). Token chỉ hiện một lần khi tạo.</p>
        <form className="mb-4 flex gap-2" onSubmit={async e => {
          e.preventDefault()
          try {
            const r = await tw.postApiV1WorkspacesSlugApiTokens(slug, { name: tokenName.trim(), expiresInDays: 90 })
            setNewToken(r.token); setTokenName(''); refetchTokens(); toast.ok('Đã tạo API token.')
          } catch (err: any) { toast.err(err.message) }
        }}>
          <input className="input py-1.5 text-xs" placeholder="Tên token — ví dụ: script đồng bộ" value={tokenName} onChange={e => setTokenName(e.target.value)} />
          <button className="btn btn-primary btn-sm" disabled={tokenName.trim().length < 2}>Tạo token</button>
        </form>
        {newToken && (
          <div className="mb-4 rounded-lg border p-3" style={{ background: '#ecfbf5', borderColor: '#00c29255' }}>
            <div className="mb-1 text-xs font-semibold" style={{ color: '#00755c' }}>Copy token ngay — hệ thống không hiển thị lại:</div>
            <code className="block select-all break-all font-mono text-xs text-1">{newToken}</code>
          </div>
        )}
        {(tokens ?? []).map(t => (
          <div key={t.id} className="flex items-center gap-3 border-b border-app py-2 last:border-0">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium text-1">{t.name}</div>
              <div className="font-mono text-[11px] text-3">{t.prefix}… {t.expiresAt ? `· hết hạn ${new Date(t.expiresAt).toLocaleDateString('vi-VN')}` : '· không hết hạn'}{t.lastUsedAt ? ` · dùng ${new Date(t.lastUsedAt).toLocaleDateString('vi-VN')}` : ''}</div>
            </div>
            <button className="btn btn-ghost btn-sm text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugApiTokensTid(slug, t.id); refetchTokens(); toast.ok('Đã thu hồi token.') }}>Thu hồi</button>
          </div>
        ))}
        {!tokens?.length && <div className="text-xs text-3">Chưa có token nào.</div>}
      </section>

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
        onConfirm={async () => { await tw.deleteApiV1WorkspacesSlug(slug); await loadWorkspaces(); nav('/') }} />
    </div>
  )
}


function WebhookDeliveries({ slug, hookId }: { slug: string; hookId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['webhook-deliveries', hookId],
    queryFn: () => tw.getApiV1WorkspacesSlugWebhooksWidDeliveries(slug, hookId),
  })
  if (isLoading) return <div className="py-3 text-xs text-3">Đang tải nhật ký gửi…</div>
  if (!data?.length) return <div className="mt-2 rounded-lg border border-dashed border-app px-3 py-3 text-xs text-3">Chưa có lượt gửi nào. Khi sự kiện xảy ra, hệ thống sẽ ghi status code và lỗi tại đây.</div>
  return (
    <div className="mt-2 overflow-hidden rounded-lg border border-app">
      {data.map(d => (
        <div key={d.id} className="flex flex-wrap items-center gap-2 border-b border-app px-3 py-2 text-xs last:border-0">
          <span className={`h-2 w-2 rounded-full ${d.success ? 'bg-mint-500' : 'bg-dntu-600'}`} />
          <span className="font-mono text-1">{d.eventType}</span>
          <span className="text-3">{d.statusCode ?? '—'}</span>
          <span className="ml-auto text-3">{new Date(d.createdAt).toLocaleString('vi-VN')}</span>
          {d.error && <div className="w-full truncate text-[11px] text-dntu-600" title={d.error}>{d.error}</div>}
        </div>
      ))}
    </div>
  )
}
