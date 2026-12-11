import { useState } from 'react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams, Link } from 'react-router-dom'
import { Check, Grid2x2, Lock, Plus, Share2, Trash2, X } from 'lucide-react'
import { EmptyState, Field, Modal, ModalFooter, Spinner, toast, cx } from '../components/ui'
import { timeAgo } from '../lib/utils'
import { useAuth } from '../stores/auth'
import type { Dashboard } from '../lib/types'

interface Widget { i: string; type: string; title?: string; projectId?: string; stateGroup?: string }
interface Layout { widgets: Widget[] }

const WIDGET_TYPES = [
  { type: 'stat', label: 'Thẻ số liệu', desc: 'Tổng/xong/đang làm theo bộ lọc' },
  { type: 'progress', label: 'Tiến độ project', desc: 'Thanh tiến độ của một project' },
  { type: 'priority', label: 'Phân bố ưu tiên', desc: 'Số việc theo mức ưu tiên' },
  { type: 'overdue', label: 'Việc quá hạn', desc: 'Liệt kê công việc trễ hạn' },
]

function parseLayout(json: string): Layout {
  try { const l = JSON.parse(json || '{}'); return { widgets: Array.isArray(l.widgets) ? l.widgets : [] } } catch { return { widgets: [] } }
}

/** Dashboard tùy chỉnh (F57) — canvas widget số liệu do người dùng cấu hình. */
export function DashboardsPage() {
  const { slug = '' } = useParams()
  const qc = useQueryClient()
  const { data: items, isLoading } = useQuery({ queryKey: ['dashboards', slug], queryFn: () => tw.getApiV1WorkspacesSlugDashboards(slug) })
  const { data: projects } = useQuery({ queryKey: ['projects', slug], queryFn: () => tw.getApiV1WorkspacesSlugProjects(slug) })
  const { me } = useAuth()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['dashboards', slug] })

  async function create() {
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      const d = await tw.postApiV1WorkspacesSlugDashboards(slug, { name: name.trim(), layoutJson: JSON.stringify({ widgets: [] }) })
      setName(''); setOpen(false); refresh(); setExpanded(d); toast.ok('Đã tạo dashboard — thêm widget để bắt đầu.')
    } catch { toast.err('Không tạo được dashboard.') }
    finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-4xl overflow-y-auto p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-auto">
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-1"><Grid2x2 size={20} className="text-dntu-600" /> Dashboards</h1>
          <p className="mt-0.5 text-[13px] text-3">Bảng số liệu tự thiết kế — gom thẻ thống kê từ nhiều project.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Dashboard mới</button>
      </div>

      {isLoading && <div className="flex justify-center py-16"><Spinner size={24} /></div>}
      {!isLoading && !items?.length && (
        <div className="card"><EmptyState artwork="empty" title="Chưa có dashboard nào"
          hint="Tạo dashboard và thêm widget để theo dõi số liệu cách riêng của bạn."
          action={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Tạo dashboard</button>} /></div>
      )}

      <div className="space-y-3">
        {items?.map(d => (
          <DashboardCard key={d.id} slug={slug} d={d} expanded={expanded === d.id} meId={me?.id ?? ''}
            onToggle={() => setExpanded(e => e === d.id ? null : d.id)}
            projects={projects ?? []} onDone={refresh} />
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Dashboard mới" description="Đặt tên rồi thêm widget sau.">
        <Field label="Tên dashboard"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Ví dụ: Tổng quan đồ án nhóm 7" autoFocus /></Field>
        <ModalFooter>
          <button className="btn btn-outline" onClick={() => setOpen(false)}>Hủy</button>
          <button className="btn btn-primary" disabled={busy || name.trim().length < 2} onClick={create}><Check size={14} /> Tạo</button>
        </ModalFooter>
      </Modal>
    </div>
  )
}

function DashboardCard({ slug, d, expanded, onToggle, projects, onDone, meId }: {
  slug: string; d: Dashboard; expanded: boolean; onToggle: () => void
  projects: { id: string; name: string; color: string }[]; onDone: () => void; meId: string
}) {
  const layout = parseLayout(d.layoutJson)
  const isOwner = d.ownerId === meId
  const [shared, setShared] = useState(d.isShared)

  async function saveLayout(widgets: Widget[]) {
    try {
      await tw.patchApiV1WorkspacesSlugDashboardsDid(slug, d.id, { layoutJson: JSON.stringify({ widgets }) })
      onDone()
    } catch { toast.err('Không lưu được bố cục — chỉ chủ dashboard mới sửa được.') }
  }

  return (
    <div className="card">
      <div className="flex items-center gap-3 px-4 py-3">
        <button className="min-w-0 flex-1 text-left" onClick={onToggle}>
          <div className="flex items-center gap-2">
            <span className="truncate text-[14px] font-semibold text-1">{d.name}</span>
            {shared ? <Share2 size={12} className="shrink-0 text-mint-600" /> : <Lock size={12} className="shrink-0 text-3" />}
          </div>
          <div className="mt-0.5 text-[12px] text-3">{d.ownerName} · {layout.widgets.length} widget · cập nhật {timeAgo(d.updatedAt)}</div>
        </button>
        {isOwner && (<>
          <button className="text-xs text-3 hover:text-1" onClick={async () => {
            try { await tw.patchApiV1WorkspacesSlugDashboardsDid(slug, d.id, { isShared: !shared }); setShared(!shared); onDone(); toast.ok(!shared ? 'Dashboard đã chia sẻ với workspace.' : 'Dashboard đã chuyển riêng tư.') }
            catch { toast.err('Chỉ chủ dashboard mới đổi được chia sẻ.') }
          }}>{shared ? 'Hủy chia sẻ' : 'Chia sẻ'}</button>
          <button className="text-3 hover:text-dntu-600" onClick={async () => {
            try { await tw.deleteApiV1WorkspacesSlugDashboardsDid(slug, d.id); onDone(); toast.ok('Đã xóa dashboard.') }
            catch { toast.err('Chỉ chủ dashboard mới xóa được.') }
          }}><Trash2 size={14} /></button>
        </>)}
      </div>

      {expanded && (
        <div className="border-t border-app p-4">
          {isOwner && <WidgetPalette widgets={layout.widgets} projects={projects} save={saveLayout} />}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {layout.widgets.map((w, idx) => (
              <WidgetCell key={w.i} slug={slug} w={w} projects={projects} onRemove={isOwner ? () => saveLayout(layout.widgets.filter((_, i2) => i2 !== idx)) : undefined} />
            ))}
          </div>
          {!layout.widgets.length && <EmptyState artwork="empty" title="Dashboard trống" hint="Chọn loại widget ở trên để thêm thẻ số liệu." />}
        </div>
      )}
    </div>
  )
}

function WidgetPalette({ widgets, projects, save }: {
  widgets: Widget[]
  projects: { id: string; name: string; color: string }[]; save: (w: Widget[]) => Promise<void>
}) {
  const [type, setType] = useState('stat')
  const [projectId, setProjectId] = useState('')
  const [title, setTitle] = useState('')
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-app p-2.5">
      <span className="text-[12px] font-medium text-2">Thêm widget:</span>
      <select className="input w-auto py-1 text-xs" value={type} onChange={e => setType(e.target.value)}>
        {WIDGET_TYPES.map(w => <option key={w.type} value={w.type} title={w.desc}>{w.label}</option>)}
      </select>
      <select className="input w-auto py-1 text-xs" value={projectId} onChange={e => setProjectId(e.target.value)}>
        <option value="">Toàn workspace</option>
        {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <input className="input w-36 py-1 text-xs" placeholder="Tiêu đề (tùy chọn)" value={title} onChange={e => setTitle(e.target.value)} />
      <button className="btn btn-outline btn-sm" onClick={() => {
        save([...widgets, { i: `w${Date.now()}`, type, title: title.trim() || undefined, projectId: projectId || undefined }])
        setTitle('')
      }}><Plus size={12} /> Thêm</button>
    </div>
  )
}

function WidgetCell({ slug, w, projects, onRemove }: {
  slug: string; w: Widget; projects: { id: string; name: string; color: string }[]; onRemove?: () => void
}) {
  const { data } = useQuery({
    queryKey: ['widget', slug, w.type, w.projectId],
    queryFn: () => tw.getApiV1WorkspacesSlugItems(slug, { ...(w.projectId ? { projectId: w.projectId } : {}), pageSize: 200 }),
  })
  const items = (data as any)?.items ?? []
  const total = items.length
  const done = items.filter((i: any) => i.stateGroup === 'Completed').length
  const started = items.filter((i: any) => i.stateGroup === 'Started').length
  const overdue = items.filter((i: any) => i.dueDate && new Date(i.dueDate) < new Date() && i.stateGroup !== 'Completed' && i.stateGroup !== 'Cancelled')
  const pname = w.projectId ? projects.find(p => p.id === w.projectId)?.name ?? 'Project' : 'Toàn workspace'
  const label = w.title ?? `${WIDGET_TYPES.find(t => t.type === w.type)?.label ?? 'Widget'} — ${pname}`

  return (
    <div className="card relative p-3.5">
      {onRemove && <button className="absolute right-2 top-2 text-3 hover:text-dntu-600" onClick={onRemove}><X size={13} /></button>}
      <div className="mb-2 truncate pr-5 text-[11.5px] font-medium uppercase tracking-wide text-3">{label}</div>
      {w.type === 'stat' && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div><div className="font-display text-2xl font-bold text-1">{total}</div><div className="text-[10.5px] text-3">Tổng</div></div>
          <div><div className="font-display text-2xl font-bold text-amber-600">{started}</div><div className="text-[10.5px] text-3">Đang làm</div></div>
          <div><div className="font-display text-2xl font-bold text-mint-600">{done}</div><div className="text-[10.5px] text-3">Xong</div></div>
        </div>
      )}
      {w.type === 'progress' && (
        <div>
          <div className="mb-1 flex justify-between text-[12px]"><span className="text-3">{done}/{total} việc</span><span className="font-semibold text-1">{total ? Math.round(done / total * 100) : 0}%</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-ink-200 dark:bg-ink-700"><div className="h-full bg-mint-500" style={{ width: `${total ? done / total * 100 : 0}%` }} /></div>
        </div>
      )}
      {w.type === 'priority' && (
        <div className="space-y-1">
          {[['urgent', 'Khẩn cấp', 'bg-dntu-600'], ['high', 'Cao', 'bg-amber-500'], ['medium', 'Trung bình', 'bg-gold-400'], ['low', 'Thấp', 'bg-ink-300'], ['none', 'Không', 'bg-ink-200 dark:bg-ink-700']].map(([v, l, c]) => {
            const n = items.filter((i: any) => i.priority === v).length
            return (
              <div key={v} className="flex items-center gap-2 text-[12px]">
                <span className="w-16 text-3">{l}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className={cx('h-full', c)} style={{ width: `${total ? n / total * 100 : 0}%` }} /></div>
                <span className="w-6 text-right tabular-nums text-2">{n}</span>
              </div>
            )
          })}
        </div>
      )}
      {w.type === 'overdue' && (
        <div>
          {overdue.slice(0, 4).map((i: any) => (
            <Link key={i.id} to={`/${slug}/projects/${i.projectId}/items/${i.id}`} className="block truncate py-0.5 text-[12.5px] text-1 hover:text-dntu-600">
              <span className="font-mono text-[11px] text-3">{i.key}</span> {i.title}
            </Link>
          ))}
          {!overdue.length && <div className="py-2 text-center text-[12px] text-mint-600">Không có việc quá hạn</div>}
          {overdue.length > 4 && <div className="pt-1 text-[11px] text-3">+{overdue.length - 4} việc khác</div>}
        </div>
      )}
    </div>
  )
}
