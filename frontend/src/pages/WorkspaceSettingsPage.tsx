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
  const [tokenScopes, setTokenScopes] = useState({ read: true, write: true })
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
    onSuccess: async () => { toast.ok('Đã lưu workspace.'); await loadWorkspaces(true); qc.invalidateQueries({ queryKey: ['workspaces'] }) },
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
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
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
        <form className="mb-4 space-y-2" onSubmit={async e => {
          e.preventDefault()
          try {
            const scopes = [tokenScopes.read ? 'read' : '', tokenScopes.write ? 'write' : ''].filter(Boolean)
            const r = await tw.postApiV1WorkspacesSlugApiTokens(slug, { name: tokenName.trim(), expiresInDays: 90, scopes })
            setNewToken(r.token); setTokenName(''); refetchTokens(); toast.ok('Đã tạo API token.')
          } catch (err: any) { toast.err(err.message) }
        }}>
          <div className="flex gap-2">
            <input className="input py-1.5 text-xs" placeholder="Tên token — ví dụ: script đồng bộ" value={tokenName} onChange={e => setTokenName(e.target.value)} />
            <button className="btn btn-primary btn-sm" disabled={tokenName.trim().length < 2 || (!tokenScopes.read && !tokenScopes.write)}>Tạo token</button>
          </div>
          <div className="flex gap-3">
            <label className="flex cursor-pointer items-center gap-1 text-xs text-2">
              <input type="checkbox" checked={tokenScopes.read} onChange={e => setTokenScopes(s => ({ ...s, read: e.target.checked }))} />
              Đọc dữ liệu (read)
            </label>
            <label className="flex cursor-pointer items-center gap-1 text-xs text-2">
              <input type="checkbox" checked={tokenScopes.write} onChange={e => setTokenScopes(s => ({ ...s, write: e.target.checked }))} />
              Tạo/sửa dữ liệu (write)
            </label>
          </div>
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
              {!!t.scopes?.length && (
                <div className="mt-0.5 flex gap-1">
                  {t.scopes.map(s => <span key={s} className="chip bg-ink-100 font-mono text-[9.5px] text-2 dark:bg-ink-800">{s}</span>)}
                </div>
              )}
            </div>
            <button className="btn btn-ghost btn-sm text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugApiTokensTid(slug, t.id); refetchTokens(); toast.ok('Đã thu hồi token.') }}>Thu hồi</button>
          </div>
        ))}
        {!tokens?.length && <div className="text-xs text-3">Chưa có token nào.</div>}
      </section>

      <ApiDocsSection slug={slug} />

      {current.role === 'Owner' && (
        <section className="card border-dntu-300 p-5">
          <h2 className="mb-1 text-[14px] font-bold text-dntu-600">Vùng nguy hiểm</h2>
          <p className="mb-4 text-xs text-3">Xóa workspace sẽ xóa vĩnh viễn mọi project, công việc và dữ liệu bên trong.</p>
          <button className="btn btn-outline btn-sm text-dntu-600" onClick={() => setConfirmDelete(true)}>Xóa workspace</button>
        </section>
      )}

      <Confirm open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Xóa workspace vĩnh viễn?"
        message={`Mọi dữ liệu của "${current.name}" sẽ mất và không thể khôi phục.`}
        confirmLabel="Xóa vĩnh viễn" typeToConfirm={current.name}
        onConfirm={async () => { await tw.deleteApiV1WorkspacesSlug(slug); await loadWorkspaces(true); nav('/') }} />
    </div>
  )
}


// Tài liệu API ngoài cho developer — endpoint, xác thực, ví dụ curl.
// Nội dung khớp với các route thật trong PlatformModule (/openapi/v1/workspaces/{slug}/...).
function ApiDocsSection({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false)
  const base = `${window.location.protocol}//${window.location.hostname}:5215`
  return (
    <section className="card mb-6 p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="mb-1 text-[14px] font-bold text-1">Tài liệu API cho developer</h2>
          <p className="text-xs text-3">Tích hợp hệ thống ngoài qua REST API với token cá nhân.</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => setOpen(o => !o)}>{open ? 'Thu gọn' : 'Xem tài liệu'}</button>
      </div>
      {open && (
        <div className="mt-4 space-y-4 text-[13px] text-2">
          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-3">Xác thực</h3>
            <p className="mb-2">Gửi token trong header <code className="rounded bg-ink-100 px-1 font-mono text-[11px] dark:bg-ink-800">Authorization</code> với mọi request. Token tuân theo scopes read/write đã chọn lúc tạo — thiếu quyền sẽ nhận lỗi 403.</p>
            <pre className="overflow-x-auto rounded-lg bg-ink-900 p-3 font-mono text-[11px] leading-relaxed text-ink-100 dark:bg-ink-950">{`Authorization: Bearer twt_xxxxxxxxxxxx`}</pre>
          </div>
          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-3">Endpoints</h3>
            <div className="overflow-hidden rounded-lg border border-app">
              {[
                ['GET', `/openapi/v1/workspaces/${slug}/work-items?projectId=…`, 'Danh sách công việc (read)'],
                ['POST', `/openapi/v1/workspaces/${slug}/work-items?projectId=…`, 'Tạo công việc mới (write)'],
                ['GET', `/openapi/v1/workspaces/${slug}/states?projectId=…`, 'Danh sách trạng thái workflow (read)'],
                ['GET', `/openapi/v1/workspaces/${slug}/labels?projectId=…`, 'Danh sách nhãn (read)'],
              ].map(([m, p, d]) => (
                <div key={p + m} className="flex flex-wrap items-center gap-2 border-b border-app px-3 py-2 last:border-0">
                  <span className={`chip font-mono text-[10px] font-bold ${m === 'GET' ? 'bg-mint-500/15 text-mint-700 dark:text-mint-300' : 'bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300'}`}>{m}</span>
                  <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-1">{p}</code>
                  <span className="text-[11px] text-3">{d}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-3">Ví dụ</h3>
            <pre className="overflow-x-auto rounded-lg bg-ink-900 p-3 font-mono text-[11px] leading-relaxed text-ink-100 dark:bg-ink-950">{`# Đọc công việc của một project
curl -H "Authorization: Bearer twt_xxx" \\
  "${base}/openapi/v1/workspaces/${slug}/work-items?projectId=<project-id>"

# Tạo công việc mới
curl -X POST -H "Authorization: Bearer twt_xxx" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Việc từ hệ thống ngoài"}' \\
  "${base}/openapi/v1/workspaces/${slug}/work-items?projectId=<project-id>"`}</pre>
          </div>
          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-3">Webhooks</h3>
            <p>Mọi delivery đều kèm chữ ký HMAC-SHA256 trong header <code className="rounded bg-ink-100 px-1 font-mono text-[11px] dark:bg-ink-800">X-TW-Signature</code>, tính trên raw body bằng secret của webhook — server nhận nên kiểm tra chữ ký này trước khi xử lý. Loại sự kiện nằm ở header <code className="rounded bg-ink-100 px-1 font-mono text-[11px] dark:bg-ink-800">X-TW-Event</code>.</p>
          </div>
          <p className="text-xs text-3">Spec OpenAPI đầy đủ của hệ thống: <a className="font-medium text-dntu-600 hover:underline" href={`${base}/openapi/v1.json`} target="_blank" rel="noreferrer">/openapi/v1.json</a></p>
        </div>
      )}
    </section>
  )
}

function WebhookDeliveries({ slug, hookId }: { slug: string; hookId: string }) {
  const qc = useQueryClient()
  const [retrying, setRetrying] = useState<string | null>(null)
  const { data, isLoading } = useQuery({
    queryKey: ['webhook-deliveries', hookId],
    queryFn: () => tw.getApiV1WorkspacesSlugWebhooksWidDeliveries(slug, hookId),
  })

  async function retry(did: string) {
    setRetrying(did)
    try {
      const r = await tw.postApiV1WorkspacesSlugWebhooksWidDeliveriesDidRetry(slug, hookId, did)
      if (r.success) toast.ok('Gửi lại thành công.')
      else toast.err(`Gửi lại vẫn thất bại${r.error ? `: ${r.error}` : ''}`)
      qc.invalidateQueries({ queryKey: ['webhook-deliveries', hookId] })
    } catch (e: any) { toast.err(e.message ?? 'Không gửi lại được.') }
    finally { setRetrying(null) }
  }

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
          {!d.success && (
            <button className="btn btn-ghost btn-sm px-1.5 py-0.5 text-[11px]" disabled={retrying === d.id} onClick={() => retry(d.id)}>
              {retrying === d.id ? 'Đang gửi…' : 'Gửi lại'}
            </button>
          )}
          {d.error && <div className="w-full truncate text-[11px] text-dntu-600" title={d.error}>{d.error}</div>}
        </div>
      ))}
    </div>
  )
}
