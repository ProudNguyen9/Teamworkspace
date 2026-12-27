import { useEffect, useMemo, useRef, useState } from 'react'
import ReactGridLayout, { useContainerWidth, type Layout } from 'react-grid-layout'
import 'react-grid-layout/css/styles.css'
import 'react-resizable/css/styles.css'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { Check, FolderKanban, Grid2x2, Gauge, Lock, Pencil, Plus, RefreshCw, Share2, Trash2 } from 'lucide-react'
import { Confirm, Dropdown, EmptyState, Field, Modal, ModalFooter, SelectChip, Spinner, toast, cx } from '../components/ui'
import { timeAgo } from '../lib/utils'
import { useAuth } from '../stores/auth'
import type { Dashboard } from '../lib/types'
import { COLS, KPI_METRICS, ROW, WIDGET_TYPES, WidgetCard, typeOf, type ProjectLite, type Widget } from './dashboardWidgets'

/** đọc bố cục; widget chưa có tọa độ (dữ liệu cũ) được xếp tự động theo hàng 3 cột */
function parseWidgets(json: string): Widget[] {
  let raw: Widget[] = [], v = 1
  try { const l = JSON.parse(json || '{}'); raw = Array.isArray(l.widgets) ? l.widgets : []; v = l.v ?? 1 } catch { raw = [] }
  /* v1 dùng hàng cao 52px; v2 dùng hàng 26px nên quy đổi cho bố cục cũ */
  const up = (n: number) => (v >= 2 ? n : Math.round((n * 66) / 40))
  return raw.map((w, n) => {
    const t = typeOf(w.type)
    const hasPos = w.x != null && w.y != null && w.w != null && w.h != null
    return hasPos
      ? { ...w, y: up(w.y!), h: Math.max(t.minH, up(w.h!)) }
      : { ...w, w: w.w ?? t.w, h: w.h ?? t.h, x: w.x ?? (n * 4) % COLS, y: w.y ?? Math.floor((n * 4) / COLS) * 8 }
  })
}
const toLayout = (ws: Widget[]): Layout => ws.map(w => ({ i: w.i, x: w.x ?? 0, y: w.y ?? 0, w: w.w ?? 4, h: w.h ?? 3, minW: typeOf(w.type).minW, minH: typeOf(w.type).minH }))

/** Dashboard tùy chỉnh (F57) — canvas widget số liệu, kéo thả và đổi cỡ bằng lưới 12 cột. */
export function DashboardsPage() {
  const { slug = '' } = useParams()
  const qc = useQueryClient()
  const { data: items, isLoading } = useQuery({ queryKey: ['dashboards', slug], queryFn: () => tw.getApiV1WorkspacesSlugDashboards(slug) })
  const { data: projects } = useQuery({ queryKey: ['projects', slug], queryFn: () => tw.getApiV1WorkspacesSlugProjects(slug) })
  const { me } = useAuth()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['dashboards', slug] })
  const active = items?.find(d => d.id === activeId) ?? items?.[0] ?? null

  async function create() {
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      const d = await tw.postApiV1WorkspacesSlugDashboards(slug, { name: name.trim(), layoutJson: JSON.stringify({ v: 2, widgets: [] }) })
      setName(''); setOpen(false); await refresh(); setActiveId(d); toast.ok('Đã tạo dashboard — bấm "Chỉnh sửa bố cục" để thêm widget.')
    } catch { toast.err('Không tạo được dashboard.') }
    finally { setBusy(false) }
  }

  return (
    <div className="mx-auto w-full max-w-[1480px] px-4 pb-14 pt-5 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-auto">
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-1"><Grid2x2 size={20} className="text-dntu-600" /> Dashboards</h1>
          <p className="mt-0.5 text-[13px] text-3">Theo dõi tiến độ, khối lượng và rủi ro của công việc trên các project.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Dashboard mới</button>
      </div>

      {isLoading && <div className="flex justify-center py-16"><Spinner size={24} /></div>}
      {!isLoading && !items?.length && (
        <div className="card"><EmptyState artwork="empty" title="Chưa có dashboard nào"
          hint="Tạo dashboard rồi thêm widget để theo dõi số liệu theo cách riêng của bạn."
          action={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Tạo dashboard</button>} /></div>
      )}

      {!!items?.length && (
        <div role="tablist" className="mb-3 flex items-center gap-5 overflow-x-auto border-b border-app">
          {items.map(d => (
            <button key={d.id} type="button" role="tab" aria-selected={active?.id === d.id} onClick={() => setActiveId(d.id)}
              className={cx('inline-flex shrink-0 items-center gap-1.5 border-b-2 pb-2 pt-1 text-[13px] font-medium transition-colors',
                active?.id === d.id ? 'border-dntu-600 text-1' : 'border-transparent text-3 hover:text-1')}>
              {d.name}
              {d.isShared ? <Share2 size={11} className="text-mint-600" /> : <Lock size={11} className="text-3" />}
            </button>
          ))}
        </div>
      )}

      {active && <DashboardView key={active.id} slug={slug} d={active} meId={me?.id ?? ''} projects={projects ?? []} onDone={refresh} />}

      <Modal open={open} onClose={() => setOpen(false)} title="Dashboard mới" description="Đặt tên rồi thêm widget sau.">
        <Field label="Tên dashboard"><input className="input" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void create() }} placeholder="Ví dụ: Tổng quan đồ án nhóm 7" autoFocus /></Field>
        <ModalFooter>
          <button className="btn btn-outline" onClick={() => setOpen(false)}>Hủy</button>
          <button className="btn btn-primary" disabled={busy || name.trim().length < 2} onClick={create}><Check size={14} /> Tạo</button>
        </ModalFooter>
      </Modal>
    </div>
  )
}

function DashboardView({ slug, d, meId, projects, onDone }: {
  slug: string; d: Dashboard; meId: string; projects: ProjectLite[]; onDone: () => void
}) {
  const isOwner = d.ownerId === meId
  const [editMode, setEditMode] = useState(false)
  const editing = isOwner && editMode
  const [widgets, setWidgets] = useState<Widget[]>(() => parseWidgets(d.layoutJson))
  const [shared, setShared] = useState(d.isShared)
  const [scope, setScope] = useState('')
  const qc = useQueryClient()
  const [spin, setSpin] = useState(false)
  const [cfg, setCfg] = useState<{ widget: Widget | null; type: string } | null>(null)
  const { width, containerRef, mounted } = useContainerWidth()
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latest = useRef(widgets)
  latest.current = widgets

  useEffect(() => () => clearTimeout(saveTimer.current), [])

  async function persist(next: Widget[]) {
    try { await tw.patchApiV1WorkspacesSlugDashboardsDid(slug, d.id, { layoutJson: JSON.stringify({ v: 2, widgets: next }) }); onDone() }
    catch { toast.err('Không lưu được bố cục — chỉ chủ dashboard mới sửa được.') }
  }
  function commit(next: Widget[], delay = 0) {
    setWidgets(next)
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => void persist(next), delay)
  }

  function onLayoutChange(layout: Layout) {
    if (!editing) return
    const cur = latest.current
    let changed = false
    const next = cur.map(w => {
      const l = layout.find(x => x.i === w.i)
      if (!l) return w
      if (l.x === w.x && l.y === w.y && l.w === w.w && l.h === w.h) return w
      changed = true
      return { ...w, x: l.x, y: l.y, w: l.w, h: l.h }
    })
    if (changed) commit(next, 500)
  }

  function saveWidget(patch: { title?: string; projectId?: string; metric?: string }, type: string, existing: Widget | null) {
    if (existing) { commit(widgets.map(w => w.i === existing.i ? { ...w, ...patch } : w)); return }
    const t = typeOf(type)
    const colBottom = (x: number) => widgets.filter(w => (w.x ?? 0) < x + t.w && (w.x ?? 0) + (w.w ?? 0) > x).reduce((m, w) => Math.max(m, (w.y ?? 0) + (w.h ?? 0)), 0)
    const xs = Array.from({ length: COLS - t.w + 1 }, (_, k) => k).filter(k => k % 4 === 0)
    const x = xs.reduce((best, k) => (colBottom(k) < colBottom(best) ? k : best), xs[0] ?? 0)
    commit([...widgets, { i: `w${Date.now()}`, type, ...patch, x, y: colBottom(x), w: t.w, h: t.h }])
  }

  const layout = useMemo(() => toLayout(widgets), [widgets])
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <div>
      <Confirm open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Xóa dashboard" confirmLabel="Xóa dashboard"
        message={<>Xóa dashboard <b>{d.name}</b> cùng toàn bộ widget? Thao tác này không hoàn tác được.</>}
        onConfirm={async () => { await tw.deleteApiV1WorkspacesSlugDashboardsDid(slug, d.id); onDone(); toast.ok('Đã xóa dashboard.') }} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1 text-[12.5px] text-3">{editing
          ? <span className="font-medium text-dntu-700 dark:text-dntu-300">Đang chỉnh sửa bố cục — kéo thanh tiêu đề để di chuyển, kéo cạnh hoặc góc để đổi kích thước. Tự động lưu.</span>
          : <>{d.ownerName} · {widgets.length} widget · cập nhật {timeAgo(d.updatedAt)}</>}</div>
        <SelectChip outline icon={<FolderKanban size={14} />} label="Project" value={scope} onChange={setScope} allLabel="Tất cả project" width={230} title="Lọc toàn bộ dashboard theo project"
          options={projects.map(p => ({ value: p.id, label: p.name, icon: <span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} /> }))} />
        <button type="button" className="btn btn-outline btn-sm" title="Tải lại số liệu" onClick={async () => { setSpin(true); await qc.invalidateQueries({ queryKey: ['widget-items', slug] }); setTimeout(() => setSpin(false), 600) }}>
          <RefreshCw size={13} className={spin ? 'animate-spin' : ''} /> Làm mới
        </button>
        {isOwner && editing && (
          <Dropdown width={300} align="right" maxHeight={460} trigger={<button type="button" className="btn btn-outline btn-sm"><Plus size={13} /> Thêm widget</button>}>
            {close => (
              <div>
                {(['kpi', 'chart', 'list'] as const).map(g => (
                  <div key={g}>
                    <div className="px-2.5 pb-0.5 pt-2 text-[10.5px] font-semibold uppercase tracking-wide text-3">{g === 'kpi' ? 'Chỉ số' : g === 'chart' ? 'Biểu đồ' : 'Danh sách'}</div>
                    {WIDGET_TYPES.filter(t => t.group === g).map(t => (
                      <button key={t.type} type="button" className="flex w-full items-start gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950" onClick={() => { close(); setCfg({ widget: null, type: t.type }) }}>
                        <t.Icon size={16} className="mt-0.5 shrink-0 text-3" />
                        <span className="min-w-0"><span className="block text-[13px] font-medium text-1">{t.label}</span><span className="block text-[11.5px] text-3">{t.desc}</span></span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </Dropdown>
        )}
        {isOwner && (
          <button type="button" className={cx('btn btn-sm', editing ? 'btn-primary' : 'btn-outline')} onClick={() => setEditMode(e => !e)}>
            {editing ? <><Check size={13} /> Hoàn tất</> : <><Pencil size={13} /> Chỉnh sửa bố cục</>}
          </button>
        )}
        {isOwner && !editing && (<>
          <button type="button" className="btn btn-outline btn-sm" onClick={async () => {
            try { await tw.patchApiV1WorkspacesSlugDashboardsDid(slug, d.id, { isShared: !shared }); setShared(!shared); onDone(); toast.ok(!shared ? 'Dashboard đã chia sẻ với workspace.' : 'Dashboard đã chuyển riêng tư.') }
            catch { toast.err('Chỉ chủ dashboard mới đổi được chia sẻ.') }
          }}>{shared ? <><Lock size={13} /> Hủy chia sẻ</> : <><Share2 size={13} /> Chia sẻ</>}</button>
          <button type="button" className="inline-flex h-8 w-8 items-center justify-center rounded-md text-3 transition-colors hover:bg-dntu-50 hover:text-dntu-600 dark:hover:bg-dntu-950" title="Xóa dashboard" onClick={() => setConfirmDelete(true)}><Trash2 size={14} /></button>
        </>)}
      </div>


      <div ref={containerRef} className={cx('dash-canvas rounded-lg', editing && 'is-editing')}>
        {mounted && widgets.length > 0 && (
          <ReactGridLayout width={width} layout={layout} onLayoutChange={onLayoutChange}
            gridConfig={{ cols: COLS, rowHeight: ROW, margin: [14, 14], containerPadding: [0, 0], maxRows: Infinity }}
            dragConfig={{ enabled: editing, handle: '.dash-handle', bounded: false, threshold: 3 }}
            resizeConfig={{ enabled: editing, handles: ['se', 'sw', 'ne', 'nw', 'e', 'w', 'n', 's'] }}>
            {widgets.map(w => (
              <div key={w.i}>
                <WidgetCard slug={slug} w={w} projects={projects} scopeProject={scope} editing={editing}
                  onEdit={() => setCfg({ widget: w, type: w.type })}
                  onRemove={() => commit(widgets.filter(x => x.i !== w.i))} />
              </div>
            ))}
          </ReactGridLayout>
        )}
        {!widgets.length && (
          <div className="card">
            <EmptyState artwork="empty" title="Dashboard trống"
              hint={isOwner ? 'Bấm Chỉnh sửa bố cục, rồi Thêm widget để bắt đầu.' : 'Chủ dashboard chưa thêm widget nào.'} />
          </div>
        )}
      </div>

      <WidgetModal cfg={cfg} projects={projects} onClose={() => setCfg(null)} onSave={(patch) => { if (cfg) saveWidget(patch, cfg.type, cfg.widget); setCfg(null) }} />
    </div>
  )
}

function WidgetModal({ cfg, projects, onClose, onSave }: {
  cfg: { widget: Widget | null; type: string } | null; projects: ProjectLite[]; onClose: () => void
  onSave: (patch: { title?: string; projectId?: string; metric?: string }) => void
}) {
  const [title, setTitle] = useState('')
  const [projectId, setProjectId] = useState('')
  const [metric, setMetric] = useState('total')
  useEffect(() => { if (cfg) { setTitle(cfg.widget?.title ?? ''); setProjectId(cfg.widget?.projectId ?? ''); setMetric(cfg.widget?.metric ?? 'total') } }, [cfg])
  const t = typeOf(cfg?.type ?? 'stat')
  return (
    <Modal open={!!cfg} onClose={onClose} size="sm" title={cfg?.widget ? `Cấu hình ${t.label.toLowerCase()}` : `Thêm ${t.label.toLowerCase()}`} description={t.desc}>
      <div className="space-y-3">
        {cfg?.type === 'kpi' && (
          <Field label="Chỉ số">
            <SelectChip compact outline icon={<Gauge size={14} />} label="Chỉ số" value={metric} onChange={setMetric} width={260} options={KPI_METRICS} />
          </Field>
        )}
        <Field label="Dữ liệu từ">
          <SelectChip compact outline icon={<Grid2x2 size={14} />} label="Dữ liệu" value={projectId} onChange={setProjectId} width={260}
            options={[{ value: '', label: 'Toàn workspace' }, ...projects.map(p => ({ value: p.id, label: p.name, icon: <span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} /> }))]} />
        </Field>
        <Field label="Tiêu đề" optional><input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder={cfg?.type === 'kpi' ? (KPI_METRICS.find(m => m.value === metric)?.label ?? t.label) : t.label} /></Field>
      </div>
      <ModalFooter>
        <button className="btn btn-outline" onClick={onClose}>Hủy</button>
        <button className="btn btn-primary" onClick={() => onSave({ title: title.trim() || undefined, projectId: projectId || undefined, ...(cfg?.type === 'kpi' ? { metric } : {}) })}><Check size={14} /> {cfg?.widget ? 'Lưu' : 'Thêm'}</button>
      </ModalFooter>
    </Modal>
  )
}
