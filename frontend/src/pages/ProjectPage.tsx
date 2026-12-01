import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Archive, ArrowRightLeft, CalendarDays, CheckSquare, ChevronRight, FileText, Inbox, KanbanSquare, List, Plus, Repeat, Settings, Square, Star, Target, X,
} from 'lucide-react'
import { del, get, patch, post, qs } from '../lib/api'
import { Avatar, Confirm, Dropdown, EmptyState, MenuItem, Modal, PriorityBadge, Spinner, toast } from '../components/ui'
import { cx, fmtDate, priorityMeta, dueState } from '../lib/utils'
import type { ItemSummary, PagedResult, Project, State, Label, Sprint, Module } from '../lib/types'
import { ItemPeek } from './ItemPeek'
import { PagesTab } from './PagesTab'
import { IntakeTab } from './IntakeTab'
import { ProjectSettingsTab } from './ProjectSettingsTab'
import { CalendarTab } from './CalendarTab'
import { TableTab } from './TableTab'
import { GanttTab } from './GanttTab'

type Tab = 'kanban' | 'list' | 'table' | 'calendar' | 'gantt' | 'sprints' | 'modules' | 'pages' | 'intake' | 'settings'

export function useProject(slug?: string, pid?: string) {
  return useQuery({
    queryKey: ['project', slug, pid],
    queryFn: async () => {
      const list = await get<Project[]>(`/api/v1/workspaces/${slug}/projects?includeArchived=true`)
      const p = list.find(x => x.id === pid)
      if (!p) throw new Error('Project không tồn tại')
      return p
    },
    enabled: !!slug && !!pid,
  })
}

export function ProjectPage() {
  const { slug, pid } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'kanban'
  const { data: project, isLoading } = useProject(slug, pid)
  const { data: states } = useQuery({ queryKey: ['states', pid], queryFn: () => get<State[]>(`/api/v1/workspaces/${slug}/projects/${pid}/states`), enabled: !!pid })

  const setTab = (t: Tab) => setParams(p => { p.set('tab', t); return p }, { replace: true })

  useEffect(() => {
    if (project) post(`/api/v1/workspaces/${slug}/recents`, { targetType: 'project', targetId: project.id }).catch(() => {})
  }, [project?.id]) // eslint-disable-line

  if (isLoading || !project) return <div className="flex h-full items-center justify-center"><Spinner size={26} /></div>

  const tabs: { key: Tab; label: string; icon: React.ReactNode; hidden?: boolean }[] = [
    { key: 'kanban', label: 'Kanban', icon: <KanbanSquare size={15} /> },
    { key: 'list', label: 'Danh sách', icon: <List size={15} /> },
    { key: 'table', label: 'Bảng', icon: <CheckSquare size={15} /> },
    { key: 'calendar', label: 'Lịch', icon: <CalendarDays size={15} /> },
    { key: 'gantt', label: 'Timeline', icon: <ChevronRight size={15} /> },
    { key: 'sprints', label: 'Sprints', icon: <Repeat size={15} />, hidden: !project.cyclesEnabled },
    { key: 'modules', label: 'Modules', icon: <Target size={15} />, hidden: !project.modulesEnabled },
    { key: 'pages', label: 'Wiki', icon: <FileText size={15} />, hidden: !project.pagesEnabled },
    { key: 'intake', label: 'Intake', icon: <Inbox size={15} />, hidden: !project.intakeEnabled },
    { key: 'settings', label: 'Cài đặt', icon: <Settings size={15} /> },
  ]

  return (
    <div className="flex h-full flex-col">
      {/* header */}
      <div className="border-b border-app bg-surface px-5 pb-0 pt-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg text-[11px] font-bold text-white" style={{ background: project.color }}>{project.key}</span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-bold text-1">{project.name} {!!project.archivedAt && <span className="chip bg-ink-200 text-3 ml-1">Đã lưu trữ</span>}</h1>
            <div className="text-xs text-3">{project.itemCount} công việc · {project.memberCount} thành viên{project.isPrivate ? ' · Riêng tư' : ''}</div>
          </div>
          <FavoriteStar slug={slug!} projectId={pid!} />
          <ItemCreateButton slug={slug!} pid={pid!} states={states ?? []} />
        </div>
        <div className="mt-3 flex gap-1 overflow-x-auto">
          {tabs.filter(t => !t.hidden).map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={cx('flex items-center gap-1.5 whitespace-nowrap rounded-t-lg border-b-2 px-3 py-2 text-[13px] font-medium transition-colors',
                tab === t.key ? 'border-dntu-600 text-dntu-600' : 'border-transparent text-2 hover:text-1')}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {(tab === 'kanban' || tab === 'list') && <ItemsView key={tab} mode={tab} slug={slug!} pid={pid!} states={states ?? []} />}
        {tab === 'table' && <TableTab slug={slug!} pid={pid!} />}
        {tab === 'calendar' && <CalendarTab slug={slug!} pid={pid!} />}
        {tab === 'gantt' && <GanttTab slug={slug!} pid={pid!} />}
        {tab === 'sprints' && <SprintsTab slug={slug!} pid={pid!} />}
        {tab === 'modules' && <ModulesTab slug={slug!} pid={pid!} />}
        {tab === 'pages' && <PagesTab slug={slug!} pid={pid!} />}
        {tab === 'intake' && <IntakeTab slug={slug!} pid={pid!} />}
        {tab === 'settings' && <ProjectSettingsTab slug={slug!} pid={pid!} project={project} />}
      </div>
    </div>
  )
}

// ================= items view (kanban + list) =================
function ItemsView({ mode, slug, pid, states }: { mode: 'kanban' | 'list'; slug: string; pid: string; states: State[] }) {
  const nav = useNavigate()
  const [peekId, setPeekId] = useState<string | null>(null)
  const [filter, setFilter] = useState({ q: '', priority: '', stateGroup: '' })
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [dragId, setDragId] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const { data: views, refetch: refetchViews } = useQuery({
    queryKey: ['views', pid],
    queryFn: () => get<{ id: string; name: string; filtersJson: string }[]>(`/api/v1/workspaces/${slug}/projects/${pid}/views`),
  })

  const query = qs({ q: filter.q, priority: filter.priority, stateGroup: filter.stateGroup, sort: mode === 'list' ? 'created' : '', pageSize: 200 })
  const { data, refetch } = useQuery({
    queryKey: ['items', pid, filter],
    queryFn: () => get<PagedResult<ItemSummary>>(`/api/v1/workspaces/${slug}/projects/${pid}/items${query}`),
  })
  const items = useMemo(() => data?.items ?? [], [data])
  const byState = useMemo(() => {
    const m = new Map<string, ItemSummary[]>()
    for (const s of states) m.set(s.id, [])
    for (const i of items) m.get(i.stateId)?.push(i)
    for (const [, v] of m) v.sort((a, b) => a.sortOrder - b.sortOrder)
    return m
  }, [items, states])

  async function move(itemId: string, stateId: string, sortOrder?: number) {
    try {
      await post(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}/move`, { stateId, sortOrder })
      refetch()
    } catch { toast.err('Không di chuyển được.') }
  }

  function onDrop(stateId: string) {
    if (!dragId) return
    const col = byState.get(stateId) ?? []
    const item = items.find(i => i.id === dragId)
    if (item?.stateId === stateId) { setDragId(null); return }
    const top = col.length ? Math.min(...col.map(i => i.sortOrder)) : 65535
    move(dragId, stateId, top - 1024)
    setDragId(null); setDragOver(null)
  }

  async function bulk(action: string, value?: string) {
    if (!selected.size) return
    try {
      await post(`/api/v1/workspaces/${slug}/projects/${pid}/items/bulk`, { ids: [...selected], action, value })
      toast.ok(`Đã cập nhật ${selected.size} công việc.`)
      setSelected(new Set())
      refetch()
    } catch { toast.err('Thao tác hàng loạt thất bại.') }
  }

  const openItem = (id: string) => setPeekId(id)

  return (
    <div className="flex h-full flex-col">
      {/* filter bar */}
      <div className="flex items-center gap-2 border-b border-app bg-surface px-4 py-2">
        <input className="input max-w-56 py-1.5 text-[13px]" placeholder="Lọc theo tiêu đề…" value={filter.q}
          onChange={e => setFilter(f => ({ ...f, q: e.target.value }))} />
        <select className="input w-auto py-1.5 text-[13px]" value={filter.priority} onChange={e => setFilter(f => ({ ...f, priority: e.target.value }))}>
          <option value="">Mọi độ ưu tiên</option>
          {['Urgent', 'High', 'Medium', 'Low', 'None'].map(p => <option key={p} value={p}>{priorityMeta(p).label}</option>)}
        </select>
        <select className="input w-auto py-1.5 text-[13px]" value={filter.stateGroup} onChange={e => setFilter(f => ({ ...f, stateGroup: e.target.value }))}>
          <option value="">Mọi nhóm trạng thái</option>
          <option value="Backlog">Tồn đọng</option><option value="Unstarted">Chưa làm</option>
          <option value="Started">Đang làm</option><option value="Completed">Hoàn thành</option><option value="Cancelled">Đã hủy</option>
        </select>
        <Dropdown trigger={<button className="btn btn-ghost btn-sm px-2 text-xs">Views</button>}>
          {close => <>
            {(views ?? []).map(v => (
              <MenuItem key={v.id} label={v.name} onClick={() => {
                close()
                try { setFilter(f => ({ ...f, ...JSON.parse(v.filtersJson || '{}') })) } catch { /* ignore */ }
              }} />
            ))}
            {!(views ?? []).length && <div className="px-2.5 py-2 text-xs text-3">Chưa có view nào</div>}
          </>}
        </Dropdown>
        <button className="btn btn-ghost btn-sm px-2 text-xs" onClick={async () => {
          const name = prompt('Tên view cho bộ lọc hiện tại:')
          if (!name?.trim()) return
          try {
            await post(`/api/v1/workspaces/${slug}/projects/${pid}/views`, { name: name.trim(), filtersJson: JSON.stringify(filter), displayJson: '{}', isShared: true })
            refetchViews()
            toast.ok('Đã lưu view.')
          } catch { toast.err('Không lưu được view.') }
        }}>+ Lưu view</button>
        <div className="flex-1" />
        {mode === 'list' && selected.size > 0 && (
          <div className="anim-fade flex items-center gap-2">
            <span className="text-xs font-medium text-2">{selected.size} đã chọn</span>
            <Dropdown trigger={<button className="btn btn-outline btn-sm">Trạng thái</button>}>
              {close => states.map(s => <MenuItem key={s.id} label={s.name} onClick={() => { close(); bulk('state', s.id) }} />)}
            </Dropdown>
            <button className="btn btn-outline btn-sm" onClick={() => bulk('archive')}><Archive size={13} /> Lưu trữ</button>
            <button className="btn btn-outline btn-sm text-dntu-600" onClick={() => bulk('delete')}>Xóa</button>
          </div>
        )}
        <span className="text-xs text-3">{data?.total ?? 0} công việc</span>
      </div>

      {/* kanban */}
      {mode === 'kanban' && (
        <div className="flex h-full gap-3 overflow-x-auto p-4">
          {states.map(s => {
            const col = byState.get(s.id) ?? []
            return (
              <div key={s.id}
                className={cx('kanban-col flex w-72 shrink-0 flex-col rounded-xl border border-transparent transition-colors', dragOver === s.id && 'border-dntu-400 bg-dntu-50/50 dark:bg-dntu-950/30')}
                onDragOver={e => { e.preventDefault(); setDragOver(s.id) }} onDragLeave={() => setDragOver(null)} onDrop={() => onDrop(s.id)}>
                <div className="flex items-center gap-2 px-3 pb-1.5 pt-3">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                  <span className="text-[13px] font-bold text-1">{s.name}</span>
                  <span className="rounded-full bg-surface px-1.5 text-[11px] font-semibold text-3">{col.length}</span>
                  <div className="flex-1" />
                  <QuickAdd slug={slug} pid={pid} stateId={s.id} onDone={refetch} />
                </div>
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
                  {col.map(i => <KanbanCard key={i.id} item={i} onOpen={() => openItem(i.id)} dragId={dragId} setDragId={setDragId} />)}
                  {!col.length && <div className="rounded-lg border border-dashed border-app py-6 text-center text-xs text-3">Kéo công việc vào đây</div>}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* list */}
      {mode === 'list' && (
        <div className="h-full overflow-y-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-surface">
              <tr className="border-b border-app text-xs text-3">
                <th className="w-8 px-3 py-2"><button onClick={() => setSelected(sel => sel.size === items.length ? new Set() : new Set(items.map(i => i.id)))}><CheckSquare size={14} /></button></th>
                <th className="px-3 py-2 font-medium">Công việc</th>
                <th className="w-36 px-3 py-2 font-medium">Trạng thái</th>
                <th className="w-28 px-3 py-2 font-medium">Ưu tiên</th>
                <th className="w-28 px-3 py-2 font-medium">Hạn</th>
                <th className="w-32 px-3 py-2 font-medium">Người làm</th>
              </tr>
            </thead>
            <tbody>
              {items.map(i => (
                <tr key={i.id} className="group cursor-pointer border-b border-app transition-colors hover:bg-ink-50 dark:hover:bg-ink-800/40" onClick={() => openItem(i.id)}>
                  <td className="px-3 py-2" onClick={e => e.stopPropagation()}>
                    <button onClick={() => setSelected(sel => { const n = new Set(sel); n.has(i.id) ? n.delete(i.id) : n.add(i.id); return n })}>
                      {selected.has(i.id) ? <CheckSquare size={15} className="text-dntu-600" /> : <Square size={15} className="text-3" />}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="chip shrink-0 bg-ink-100 font-mono text-[10px] text-3 dark:bg-ink-800">{i.key}</span>
                      <span className="min-w-0 truncate font-medium text-1">{i.title}</span>
                      {!!i.subtaskCount && <span className="text-[10px] text-3">{i.subtaskCount} việc con</span>}
                      {!!i.commentCount && <span className="text-[10px] text-3">· {i.commentCount} bình luận</span>}
                    </div>
                  </td>
                  <td className="px-3 py-2"><span className="chip" style={{ background: i.stateColor + '1c', color: i.stateColor }}>{i.stateName}</span></td>
                  <td className="px-3 py-2"><PriorityBadge value={i.priority} /></td>
                  <td className={cx('px-3 py-2 text-xs', dueState(i.dueDate, i.stateGroup === 'Completed') === 'over' ? 'font-semibold text-dntu-600' : 'text-2')}>{fmtDate(i.dueDate)}</td>
                  <td className="px-3 py-2">
                    <div className="flex -space-x-1.5">
                      {i.assignees.slice(0, 3).map(a => <Avatar key={a.id} name={a.displayName} src={a.avatarUrl} size={22} />)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <EmptyState title="Không có công việc nào" hint="Tạo công việc mới hoặc thay đổi bộ lọc." />}
        </div>
      )}

      {peekId && <ItemPeek slug={slug} pid={pid} itemId={peekId} onClose={() => setPeekId(null)}
        onChanged={() => refetch()} onOpenFull={id => nav(`/${slug}/projects/${pid}/items/${id}`)} />}
    </div>
  )
}

function KanbanCard({ item, onOpen, dragId, setDragId }: { item: ItemSummary; onOpen: () => void; dragId: string | null; setDragId: (id: string | null) => void }) {
  const due = dueState(item.dueDate, item.stateGroup === 'Completed')
  return (
    <div draggable onDragStart={() => setDragId(item.id)} onDragEnd={() => setDragId(null)} onClick={onOpen}
      className={cx('card cursor-pointer p-3 transition-all hover:shadow-md active:cursor-grabbing', dragId === item.id && 'opacity-40')}>
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-1">{item.title}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="chip bg-ink-100 font-mono text-[9.5px] text-3 dark:bg-ink-800">{item.key}</span>
        <PriorityBadge value={item.priority} />
        {item.labels.slice(0, 2).map(l => <span key={l.id} className="chip" style={{ background: l.color + '1c', color: l.color }}>{l.name}</span>)}
        <div className="flex-1" />
        {item.dueDate && <span className={cx('text-[10.5px] font-medium', due === 'over' ? 'text-dntu-600' : due === 'soon' ? 'text-[#e8833a]' : 'text-3')}>{fmtDate(item.dueDate)}</span>}
        <div className="flex -space-x-1.5">
          {item.assignees.slice(0, 2).map(a => <Avatar key={a.id} name={a.displayName} src={a.avatarUrl} size={20} />)}
        </div>
      </div>
    </div>
  )
}

function QuickAdd({ slug, pid, stateId, onDone }: { slug: string; pid: string; stateId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    try {
      await post(`/api/v1/workspaces/${slug}/projects/${pid}/items`, { title: title.trim(), stateId })
      setTitle(''); setOpen(false); onDone()
    } catch { toast.err('Không tạo được công việc.') }
  }
  if (!open) return <button className="rounded p-0.5 text-3 hover:bg-surface hover:text-1" onClick={() => setOpen(true)}><Plus size={14} /></button>
  return (
    <form onSubmit={submit} className="absolute z-20 mt-6 w-56" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false) }}>
      <div className="card anim-pop p-2 shadow-xl">
        <input autoFocus className="input py-1.5 text-xs" placeholder="Tên công việc…" value={title} onChange={e => setTitle(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }} />
        <button className="btn btn-primary btn-sm mt-1.5 w-full">Thêm nhanh</button>
      </div>
    </form>
  )
}

function ItemCreateButton({ slug, pid, states }: { slug: string; pid: string; states: State[] }) {
  const [open, setOpen] = useState(false)
  const qclient = useQueryClient()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [stateId, setStateId] = useState('')
  const [priority, setPriority] = useState('None')
  const [dueDate, setDueDate] = useState('')
  const { data: labels } = useQuery({ queryKey: ['labels', pid], queryFn: () => get<Label[]>(`/api/v1/workspaces/${slug}/projects/${pid}/labels`) })
  const [labelIds, setLabelIds] = useState<string[]>([])

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await post(`/api/v1/workspaces/${slug}/projects/${pid}/items`, {
        title: title.trim(), stateId: stateId || undefined, priority,
        dueDate: dueDate || undefined, descriptionHtml: description ? `<p>${description.replace(/\n/g, '<br/>')}</p>` : undefined,
        labelIds,
      })
      toast.ok('Đã tạo công việc.')
      setTitle(''); setDescription(''); setPriority('None'); setDueDate(''); setLabelIds([])
      setOpen(false)
      qclient.invalidateQueries({ queryKey: ['items', pid] })
    } catch { toast.err('Không tạo được công việc.') }
  }

  return (
    <>
      <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Công việc mới</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Công việc mới" wide>
        <form onSubmit={submit} className="space-y-4">
          <input className="input text-[15px] font-medium" placeholder="Tên công việc — ví dụ: Thiết kế trang đăng nhập" value={title} onChange={e => setTitle(e.target.value)} required autoFocus />
          <textarea className="input" rows={4} placeholder="Mô tả chi tiết (không bắt buộc)…" value={description} onChange={e => setDescription(e.target.value)} />
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-2">Trạng thái</span>
              <select className="input py-2 text-[13px]" value={stateId} onChange={e => setStateId(e.target.value)}>
                <option value="">Mặc định</option>
                {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-2">Ưu tiên</span>
              <select className="input py-2 text-[13px]" value={priority} onChange={e => setPriority(e.target.value)}>
                {['None', 'Low', 'Medium', 'High', 'Urgent'].map(p => <option key={p} value={p}>{priorityMeta(p).label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-2">Hạn hoàn thành</span>
              <input type="date" className="input py-2 text-[13px]" value={dueDate} onChange={e => setDueDate(e.target.value)} />
            </label>
          </div>
          {!!labels?.length && (
            <div>
              <span className="mb-1.5 block text-xs font-medium text-2">Nhãn</span>
              <div className="flex flex-wrap gap-1.5">
                {labels.map(l => (
                  <button type="button" key={l.id} onClick={() => setLabelIds(ids => ids.includes(l.id) ? ids.filter(x => x !== l.id) : [...ids, l.id])}
                    className={cx('chip border transition-all', labelIds.includes(l.id) ? 'border-current' : 'border-transparent opacity-60 hover:opacity-100')}
                    style={{ background: l.color + '1c', color: l.color }}>
                    {l.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 border-t border-app pt-4">
            <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Hủy</button>
            <button className="btn btn-primary" disabled={!title.trim()}>Tạo công việc</button>
          </div>
        </form>
      </Modal>
    </>
  )
}

// ================= sprints =================
function SprintsTab({ slug, pid }: { slug: string; pid: string }) {
  const qclient = useQueryClient()
  const { data: sprints, refetch } = useQuery({ queryKey: ['sprints', pid], queryFn: () => get<Sprint[]>(`/api/v1/workspaces/${slug}/projects/${pid}/sprints`) })
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', startDate: '', endDate: '', description: '' })
  const [expanded, setExpanded] = useState<string | null>(null)

  async function create(e: FormEvent) {
    e.preventDefault()
    try {
      await post(`/api/v1/workspaces/${slug}/projects/${pid}/sprints`, {
        name: form.name.trim(), description: form.description || undefined,
        startDate: form.startDate || undefined, endDate: form.endDate || undefined,
      })
      toast.ok('Đã tạo sprint.')
      setOpen(false); setForm({ name: '', startDate: '', endDate: '', description: '' })
      refetch(); qclient.invalidateQueries({ queryKey: ['sprints'] })
    } catch { toast.err('Không tạo được sprint.') }
  }

  const now = new Date().toISOString().slice(0, 10)
  const status = (s: Sprint) => s.archived ? 'archived' : s.startDate && s.endDate && s.startDate <= now && s.endDate >= now ? 'active' : s.startDate && s.startDate > now ? 'upcoming' : s.endDate && s.endDate < now ? 'done' : 'nodate'
  const label: Record<string, string> = { active: 'Đang chạy', upcoming: 'Sắp tới', done: 'Đã kết thúc', archived: 'Lưu trữ', nodate: 'Chưa xếp lịch' }
  const color: Record<string, string> = { active: '#00a57d', upcoming: '#5d9cec', done: '#8a93a5', archived: '#c3c9d4', nodate: '#f5a524' }

  return (
    <div className="h-full overflow-y-auto p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[15px] font-bold text-1">Sprints — chu kỳ làm việc</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Sprint mới</button>
      </div>
      {!sprints?.length && <EmptyState title="Chưa có sprint" hint="Sprint giúp nhóm công việc theo tuần/giai đoạn — ví dụ Sprint tuần 1, Sprint review giữa kỳ." />}
      <div className="space-y-3">
        {sprints?.map(s => {
          const st = status(s)
          const pct = s.totalItems ? Math.round(s.doneItems * 100 / s.totalItems) : 0
          return (
            <div key={s.id} className="card p-4">
              <div className="flex items-center gap-3">
                <button onClick={() => setExpanded(x => x === s.id ? null : s.id)}><ChevronRight size={15} className={cx('text-3 transition-transform', expanded === s.id && 'rotate-90')} /></button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-1">{s.name}</span>
                    <span className="chip" style={{ background: color[st] + '1c', color: color[st] }}>{label[st]}</span>
                <SprintTransfer slug={slug} pid={pid} sprint={s} sprints={sprints ?? []} onDone={refetch} />
                  </div>
                  <div className="mt-0.5 text-xs text-3">{fmtDate(s.startDate)} → {fmtDate(s.endDate)} · {s.doneItems}/{s.totalItems} hoàn thành</div>
                </div>
                <div className="w-36">
                  <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                    <div className="h-full rounded-full bg-mint-500 transition-all" style={{ width: pct + '%' }} />
                  </div>
                  <div className="mt-1 text-right text-[11px] font-medium text-3">{pct}%</div>
                </div>
                <Dropdown align="right" trigger={<button className="btn btn-ghost btn-sm px-1.5">•••</button>}>
                  {close => (
                    <>
                      {!s.archived && <MenuItem label="Lưu trữ sprint" onClick={async () => { close(); await post(`/api/v1/workspaces/${slug}/projects/${pid}/sprints/${s.id}/archive`); refetch() }} />}
                      <MenuItem label="Xóa sprint" danger onClick={async () => { close(); await del(`/api/v1/workspaces/${slug}/projects/${pid}/sprints/${s.id}`); refetch(); toast.ok('Đã xóa sprint.') }} />
                    </>
                  )}
                </Dropdown>
              </div>
              {expanded === s.id && <SprintItems slug={slug} pid={pid} sprintId={s.id} />}
            </div>
          )
        })}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Sprint mới">
        <form onSubmit={create} className="space-y-4">
          <input className="input" placeholder="Tên sprint — ví dụ: Sprint tuần 1" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="mb-1 block text-xs font-medium text-2">Bắt đầu</span>
              <input type="date" className="input" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} /></label>
            <label className="block"><span className="mb-1 block text-xs font-medium text-2">Kết thúc</span>
              <input type="date" className="input" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} /></label>
          </div>
          <textarea className="input" rows={2} placeholder="Mục tiêu sprint…" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Hủy</button>
            <button className="btn btn-primary" disabled={!form.name.trim()}>Tạo sprint</button></div>
        </form>
      </Modal>
    </div>
  )
}

function SprintItems({ slug, pid, sprintId }: { slug: string; pid: string; sprintId: string }) {
  const { data } = useQuery({
    queryKey: ['sprint-items', sprintId],
    queryFn: () => get<PagedResult<ItemSummary>>(`/api/v1/workspaces/${slug}/projects/${pid}/items${qs({ sprintId, pageSize: 100 })}`),
  })
  return (
    <div className="mt-3 space-y-1 border-t border-app pt-3">
      {!data?.items.length && <div className="py-2 text-xs text-3">Chưa có công việc nào trong sprint — gán từ trang chi tiết công việc.</div>}
      {data?.items.map(i => (
        <div key={i.id} className="flex items-center gap-2 text-[13px]">
          <span className="h-2 w-2 rounded-full" style={{ background: i.stateColor }} />
          <span className="chip bg-ink-100 font-mono text-[10px] text-3 dark:bg-ink-800">{i.key}</span>
          <span className="min-w-0 flex-1 truncate text-2">{i.title}</span>
        </div>
      ))}
    </div>
  )
}

// ================= modules =================
function ModulesTab({ slug, pid }: { slug: string; pid: string }) {
  const { data: modules, refetch } = useQuery({ queryKey: ['modules', pid], queryFn: () => get<Module[]>(`/api/v1/workspaces/${slug}/projects/${pid}/modules`) })
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const statusColor: Record<string, string> = { Backlog: '#8a93a5', Planned: '#5d9cec', InProgress: '#f5a524', Paused: '#e8833a', Completed: '#00a57d', Cancelled: '#e5484d' }
  const statusLabel: Record<string, string> = { Backlog: 'Tồn đọng', Planned: 'Đã lên kế hoạch', InProgress: 'Đang làm', Paused: 'Tạm dừng', Completed: 'Hoàn thành', Cancelled: 'Đã hủy' }

  async function create(e: FormEvent) {
    e.preventDefault()
    await post(`/api/v1/workspaces/${slug}/projects/${pid}/modules`, { name: name.trim() })
    toast.ok('Đã tạo module.')
    setName(''); setOpen(false); refetch()
  }

  return (
    <div className="h-full overflow-y-auto p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[15px] font-bold text-1">Modules — nhóm tính năng/mốc lớn</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Module mới</button>
      </div>
      {!modules?.length && <EmptyState title="Chưa có module" hint="Module nhóm các công việc theo tính năng lớn — ví dụ: Xác thực, Báo cáo, API công khai." />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules?.map(m => {
          const pct = m.totalItems ? Math.round(m.doneItems * 100 / m.totalItems) : 0
          return (
            <div key={m.id} className="card p-4">
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-bold text-1">{m.name}</span>
                <span className="chip" style={{ background: (statusColor[m.status] ?? '#8a93a5') + '1c', color: statusColor[m.status] }}>{statusLabel[m.status] ?? m.status}</span>
              </div>
              {m.description && <p className="mt-1.5 line-clamp-2 text-xs text-2">{m.description}</p>}
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                <div className="h-full bg-mint-500" style={{ width: pct + '%' }} />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] text-3">
                <span>{m.doneItems}/{m.totalItems} việc</span>
                {m.targetDate && <span>Hạn {fmtDate(m.targetDate)}</span>}
              </div>
              <div className="mt-3 flex gap-1.5">
                <select className="input py-1 text-xs" value={m.status} onChange={async e => { await patch(`/api/v1/workspaces/${slug}/projects/${pid}/modules/${m.id}`, { status: e.target.value }); refetch() }}>
                  {Object.keys(statusLabel).map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}
                </select>
                <button className="btn btn-ghost btn-sm px-1.5 text-dntu-600" onClick={async () => { await del(`/api/v1/workspaces/${slug}/projects/${pid}/modules/${m.id}`); refetch() }}><X size={13} /></button>
              </div>
            </div>
          )
        })}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Module mới">
        <form onSubmit={create} className="space-y-4">
          <input className="input" placeholder="Tên module — ví dụ: Xác thực & phân quyền" value={name} onChange={e => setName(e.target.value)} required autoFocus />
          <div className="flex justify-end gap-2"><button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Hủy</button>
            <button className="btn btn-primary" disabled={!name.trim()}>Tạo module</button></div>
        </form>
      </Modal>
    </div>
  )
}

export { Confirm }


// tim favorite project — lưu trong workspace favorites
function FavoriteStar({ slug, projectId }: { slug: string; projectId: string }) {
  const { data: favs, refetch } = useQuery({
    queryKey: ['favorites', slug],
    queryFn: () => get<{ targetType: string; targetId: string }[]>(`/api/v1/workspaces/${slug}/favorites`),
  })
  const fav = favs?.some((f: any) => f.targetType === 'project' && f.targetId === projectId) ?? false
  async function toggle() {
    if (fav) await del(`/api/v1/workspaces/${slug}/favorites?targetType=project&targetId=${projectId}`)
    else await post(`/api/v1/workspaces/${slug}/favorites`, { targetType: 'project', targetId: projectId })
    refetch()
  }
  return (
    <button onClick={toggle} title={fav ? 'Bỏ yêu thích' : 'Yêu thích'}
      className={cx('rounded-lg p-1.5 transition-colors', fav ? 'text-amber-500' : 'text-3 hover:text-amber-500')}>
      <Star size={17} fill={fav ? 'currentColor' : 'none'} />
    </button>
  )
}


// chuyển việc chưa xong sang sprint khác
function SprintTransfer({ slug, pid, sprint, sprints, onDone }: { slug: string; pid: string; sprint: Sprint; sprints: Sprint[]; onDone: () => void }) {
  const others = sprints.filter(x => x.id !== sprint.id && !x.archived)
  if (!others.length || !sprint.totalItems) return null
  return (
    <Dropdown trigger={<button className="btn btn-ghost btn-sm px-1.5" title="Chuyển việc chưa xong sang sprint khác"><ArrowRightLeft size={13} /></button>}>
      {close => others.map(o => (
        <MenuItem key={o.id} label={`→ ${o.name}`} onClick={async () => {
          close()
          await post(`/api/v1/workspaces/${slug}/projects/${pid}/sprints/${sprint.id}/transfer`, { targetSprintId: o.id })
          toast.ok(`Đã chuyển việc chưa xong sang ${o.name}.`)
          onDone()
        }} />
      ))}
    </Dropdown>
  )
}
