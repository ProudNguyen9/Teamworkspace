import { useEffect, useMemo, useState, type FormEvent, Suspense, lazy } from 'react'
import { tw } from '../api'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Archive, ArrowRightLeft, CalendarDays, CheckSquare, ChevronRight, Download, FileText, Inbox, KanbanSquare, Layers, List, Plus, Repeat, Settings, Square, Star, Target, Upload, X,
} from 'lucide-react'
import { downloadFile } from '../lib/api'
import { Avatar, Confirm, Dropdown, EmptyState, MenuItem, Modal, PriorityBadge, Spinner, toast } from '../components/ui'
import { cx, fmtDate, priorityMeta, dueState, PRIORITIES } from '../lib/utils'
import type { ItemSummary, State, Sprint } from '../lib/types'
import { ItemPeek } from './ItemPeek'
import { ModuleDetailDrawer } from './ModuleDetailDrawer'

// lazy-load các tab nặng — đặc biệt PagesTab kéo theo Quill/Yjs ~300kB,
// chỉ tải khi người dùng thực sự mở tab đó thay vì chặn màn board mặc định
const PagesTab = lazy(() => import('./PagesTab').then(m => ({ default: m.PagesTab })))
const IntakeTab = lazy(() => import('./IntakeTab').then(m => ({ default: m.IntakeTab })))
const ProjectSettingsTab = lazy(() => import('./ProjectSettingsTab').then(m => ({ default: m.ProjectSettingsTab })))
const CalendarTab = lazy(() => import('./CalendarTab').then(m => ({ default: m.CalendarTab })))
const TableTab = lazy(() => import('./TableTab').then(m => ({ default: m.TableTab })))
const GanttTab = lazy(() => import('./GanttTab').then(m => ({ default: m.GanttTab })))
const EpicsTab = lazy(() => import('./EpicsTab').then(m => ({ default: m.EpicsTab })))

type Tab = 'kanban' | 'list' | 'table' | 'calendar' | 'gantt' | 'sprints' | 'modules' | 'epics' | 'pages' | 'intake' | 'settings'

export function useProject(slug?: string, pid?: string) {
  return useQuery({
    queryKey: ['project', slug, pid],
    queryFn: async () => {
      const list = await tw.getApiV1WorkspacesSlugProjects(slug!, { includeArchived: true })
      const p = list.find(x => x.id === pid)
      if (!p) throw new Error('Project không tồn tại')
      return p
    },
    enabled: !!slug && !!pid,
  })
}

export function ProjectPage() {
  const { slug = '', pid = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'kanban'
  const { data: project, isLoading } = useProject(slug, pid)
  const { data: states } = useQuery({ queryKey: ['states', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid), enabled: !!pid })

  const setTab = (t: Tab) => setParams(p => { p.set('tab', t); return p }, { replace: true })

  useEffect(() => {
    if (project) tw.postApiV1WorkspacesSlugRecents(slug, { targetType: 'project', targetId: project.id }).catch(() => {})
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
    { key: 'epics', label: 'Epics', icon: <Layers size={15} /> },
    { key: 'pages', label: 'Wiki', icon: <FileText size={15} />, hidden: !project.pagesEnabled },
    { key: 'intake', label: 'Intake', icon: <Inbox size={15} />, hidden: !project.intakeEnabled },
    { key: 'settings', label: 'Cài đặt', icon: <Settings size={15} /> },
  ]

  return (
    <div className="flex h-full flex-col">
      {/* header */}
      <div className="border-b border-app bg-surface px-3 pb-0 pt-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg text-[11px] font-bold text-white" style={{ background: project.color }}>{project.key}</span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-bold text-1">{project.name} {!!project.archivedAt && <span className="chip bg-ink-200 text-3 ml-1">Đã lưu trữ</span>}</h1>
            <div className="text-xs text-3">{project.itemCount} công việc · {project.memberCount} thành viên{project.isPrivate ? ' · Riêng tư' : ''}</div>
          </div>
          <ImportCsvButton slug={slug!} pid={pid!} />
          <button className="btn btn-ghost btn-sm px-2" title="Xuất CSV công việc" onClick={async () => {
            try { await downloadFile(`/api/v1/workspaces/${slug}/projects/${pid}/export`, `${project.key}-export.csv`); toast.ok('Đã tải file CSV.') }
            catch { toast.err('Không xuất được CSV.') }
          }}><Download size={15} /></button>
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
        <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
          {tab === 'table' && <TableTab slug={slug!} pid={pid!} />}
          {tab === 'calendar' && <CalendarTab slug={slug!} pid={pid!} />}
          {tab === 'gantt' && <GanttTab slug={slug!} pid={pid!} />}
          {tab === 'sprints' && <SprintsTab slug={slug!} pid={pid!} />}
          {tab === 'modules' && <ModulesTab slug={slug!} pid={pid!} />}
          {tab === 'epics' && <EpicsTab slug={slug!} pid={pid!} />}
          {tab === 'pages' && <PagesTab slug={slug!} pid={pid!} />}
          {tab === 'intake' && <IntakeTab slug={slug!} pid={pid!} />}
          {tab === 'settings' && <ProjectSettingsTab slug={slug!} pid={pid!} project={project} />}
        </Suspense>
      </div>
    </div>
  )
}

// ================= items view (kanban + list) =================
function ItemsView({ mode, slug, pid, states }: { mode: 'kanban' | 'list'; slug: string; pid: string; states: State[] }) {
  const nav = useNavigate()
  const [peekId, setPeekId] = useState<string | null>(null)
  const [filter, setFilter] = useState({ q: '', priority: '', stateGroup: '', sort: 'created', labelId: '', teamId: '', drafts: false })
  const [groupBy, setGroupBy] = useState<'state' | 'priority' | 'assignee' | 'team'>('state')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [dragId, setDragId] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const { data: views, refetch: refetchViews } = useQuery({
    queryKey: ['views', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidViews(slug, pid),
  })
  const { data: filterLabels } = useQuery({
    queryKey: ['labels', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidLabels(slug, pid),
  })
  const { data: projectMembers } = useQuery({
    queryKey: ['project-members', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidMembers(slug, pid),
    enabled: mode === 'kanban',
  })

  const { data: teams } = useQuery({
    queryKey: ['teams', slug],
    queryFn: () => tw.getApiV1WorkspacesSlugTeams(slug),
  })

  const itemParams = { q: filter.q, priority: filter.priority, stateGroup: filter.stateGroup, labelId: filter.labelId, teamId: filter.teamId, drafts: filter.drafts, sort: mode === 'list' ? filter.sort : '', pageSize: 200 }
  const { data, refetch } = useQuery({
    queryKey: ['items', pid, filter],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, itemParams),
  })
  const items = useMemo(() => data?.items ?? [], [data])
  const byState = useMemo(() => {
    const m = new Map<string, ItemSummary[]>()
    for (const s of states) m.set(s.id, [])
    for (const i of items) m.get(i.stateId)?.push(i)
    for (const [, v] of m) v.sort((a, b) => a.sortOrder - b.sortOrder)
    return m
  }, [items, states])

  // cột kanban thống nhất: theo state hoặc theo priority
  const columns = useMemo(() => {
    if (groupBy === 'priority') {
      return PRIORITIES.map(pr => ({
        id: 'pr-' + pr.value, name: pr.label, color: pr.color, groupKey: pr.value, kind: 'priority' as const,
        items: items.filter(i => i.priority === pr.value).sort((a, b) => a.sortOrder - b.sortOrder),
      }))
    }
    if (groupBy === 'assignee') {
      const memberCols = (projectMembers ?? []).map(m => ({
        id: 'as-' + m.userId, name: m.displayName, color: '#5d9cec', groupKey: m.userId, kind: 'assignee' as const,
        items: items.filter(i => i.assignees[0]?.id === m.userId).sort((a, b) => a.sortOrder - b.sortOrder),
      }))
      return [{
        id: 'as-none', name: 'Chưa giao', color: '#9ca3af', groupKey: '', kind: 'assignee' as const,
        items: items.filter(i => !i.assignees.length).sort((a, b) => a.sortOrder - b.sortOrder),
      }, ...memberCols]
    }
    if (groupBy === 'team') {
      const teamCols = (teams ?? []).map(t => ({
        id: 'tm-' + t.id, name: t.name, color: t.color, groupKey: t.id, kind: 'team' as const,
        items: items.filter(i => i.teamId === t.id).sort((a, b) => a.sortOrder - b.sortOrder),
      }))
      return [{
        id: 'tm-none', name: 'Không thuộc team', color: '#9ca3af', groupKey: '', kind: 'team' as const,
        items: items.filter(i => !i.teamId).sort((a, b) => a.sortOrder - b.sortOrder),
      }, ...teamCols]
    }
    return states.map(s => ({ id: s.id, name: s.name, color: s.color, groupKey: s.id, kind: 'state' as const, items: byState.get(s.id) ?? [] }))
  }, [groupBy, states, byState, items, projectMembers, teams])

  async function move(itemId: string, stateId: string, sortOrder?: number) {
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItemsIidMove(slug, pid, itemId, { stateId, sortOrder })
      refetch()
    } catch { toast.err('Không di chuyển được.') }
  }

  async function onDrop(col: { groupKey: string; kind: 'state' | 'priority' | 'assignee' | 'team' }) {
    if (!dragId) return
    const item = items.find(i => i.id === dragId)
    if (col.kind === 'state') {
      const colItems = byState.get(col.groupKey) ?? []
      if (item?.stateId === col.groupKey) { setDragId(null); return }
      const top = colItems.length ? Math.min(...colItems.map(i => i.sortOrder)) : 65535
      move(dragId, col.groupKey, top - 1024)
    } else if (col.kind === 'priority' && item && item.priority !== col.groupKey) {
      try {
        await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, dragId, { priority: col.groupKey })
        refetch()
      } catch { toast.err('Không đổi được độ ưu tiên.') }
    } else if (col.kind === 'assignee' && item && (item.assignees[0]?.id ?? '') !== col.groupKey) {
      try {
        await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, dragId, { assigneeIds: col.groupKey ? [col.groupKey] : [] })
        refetch()
      } catch { toast.err('Không đổi được người thực hiện.') }
    } else if (col.kind === 'team' && item && (item.teamId ?? '') !== col.groupKey) {
      try {
        await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, dragId, col.groupKey ? { teamId: col.groupKey } : { clearTeam: true })
        refetch()
      } catch { toast.err('Không đổi được team.') }
    }
    setDragId(null); setDragOver(null)
  }

  async function bulk(action: string, value?: string) {
    if (!selected.size) return
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItemsBulk(slug, pid, { ids: [...selected], action, value })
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
        <select className="input w-auto py-1.5 text-[13px]" value={filter.labelId} onChange={e => setFilter(f => ({ ...f, labelId: e.target.value }))} title="Lọc theo nhãn">
          <option value="">Mọi nhãn</option>
          {(filterLabels ?? []).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        {!!teams?.length && (
          <select className="input w-auto py-1.5 text-[13px]" value={filter.teamId} onChange={e => setFilter(f => ({ ...f, teamId: e.target.value }))} title="Lọc theo team">
            <option value="">Mọi team</option>
            {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
        <select className="input w-auto py-1.5 text-[13px]" value={filter.stateGroup} onChange={e => setFilter(f => ({ ...f, stateGroup: e.target.value }))}>
          <option value="">Mọi nhóm trạng thái</option>
          <option value="Backlog">Tồn đọng</option><option value="Unstarted">Chưa làm</option>
          <option value="Started">Đang làm</option><option value="Completed">Hoàn thành</option><option value="Cancelled">Đã hủy</option>
        </select>
        {mode === 'list' && (
          <select className="input w-auto py-1.5 text-[13px]" value={filter.sort} onChange={e => setFilter(f => ({ ...f, sort: e.target.value }))} title="Sắp xếp theo">
            <option value="created">Mới tạo trước</option>
            <option value="updated">Mới cập nhật</option>
            <option value="due">Hạn gần nhất</option>
            <option value="priority">Ưu tiên cao</option>
            <option value="title">Tên A-Z</option>
          </select>
        )}
        {mode === 'kanban' && (
          <select className="input w-auto py-1.5 text-[13px]" value={groupBy} onChange={e => setGroupBy(e.target.value as 'state' | 'priority' | 'assignee' | 'team')} title="Nhóm cột theo">
            <option value="state">Nhóm: trạng thái</option>
            <option value="priority">Nhóm: độ ưu tiên</option>
            <option value="assignee">Nhóm: người thực hiện</option>
            {!!teams?.length && <option value="team">Nhóm: team</option>}
          </select>
        )}
        {(filter.q || filter.priority || filter.stateGroup || filter.labelId || filter.teamId) && (
          <button className="btn btn-ghost btn-sm px-2 text-xs" title="Xóa bộ lọc" onClick={() => setFilter(f => ({ ...f, q: '', priority: '', stateGroup: '', labelId: '', teamId: '', drafts: false }))}>Xóa lọc</button>
        )}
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
            await tw.postApiV1WorkspacesSlugProjectsPidViews(slug, pid, { name: name.trim(), filtersJson: JSON.stringify(filter), displayJson: '{}', isShared: true })
            refetchViews()
            toast.ok('Đã lưu view.')
          } catch { toast.err('Không lưu được view.') }
        }}>+ Lưu view</button>
        <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-2" title="Chỉ hiện bản nháp chưa xuất bản">
          <input type="checkbox" className="h-3.5 w-3.5 accent-dntu-600" checked={filter.drafts} onChange={e => setFilter(f => ({ ...f, drafts: e.target.checked }))} />
          Bản nháp
        </label>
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
          {columns.map(col => {
            return (
              <div key={col.id}
                className={cx('kanban-col flex w-72 shrink-0 flex-col rounded-xl border border-transparent transition-colors', dragOver === col.id && 'border-dntu-400 bg-dntu-50/50 dark:bg-dntu-950/30')}
                onDragOver={e => { e.preventDefault(); setDragOver(col.id) }} onDragLeave={() => setDragOver(null)} onDrop={() => onDrop(col)}>
                <div className="flex items-center gap-2 px-3 pb-1.5 pt-3">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.color }} />
                  <span className="text-[13px] font-bold text-1">{col.name}</span>
                  <span className="rounded-full bg-surface px-1.5 text-[11px] font-semibold text-3">{col.items.length}</span>
                  <div className="flex-1" />
                  {col.kind === 'state' && <QuickAdd slug={slug} pid={pid} stateId={col.groupKey} onDone={refetch} />}
                </div>
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
                  {col.items.map(i => <KanbanCard key={i.id} item={i} onOpen={() => openItem(i.id)} dragId={dragId} setDragId={setDragId} />)}
                  {!col.items.length && <div className="rounded-lg border border-dashed border-app py-6 text-center text-xs text-3">Kéo công việc vào đây</div>}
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
        {item.kindName && <span className="chip bg-ink-100 text-2 dark:bg-ink-800">{item.kindName}</span>}
        {item.teamName && <span className="chip" style={{ background: (item.teamColor ?? '#9ca3af') + '1c', color: item.teamColor ?? '#9ca3af' }}>{item.teamName}</span>}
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
      await tw.postApiV1WorkspacesSlugProjectsPidItems(slug, pid, { title: title.trim(), stateId })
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

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'c') { e.preventDefault(); setOpen(true) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [stateId, setStateId] = useState('')
  const [kindId, setKindId] = useState('')
  const [priority, setPriority] = useState('None')
  const [dueDate, setDueDate] = useState('')
  const { data: labels } = useQuery({ queryKey: ['labels', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidLabels(slug, pid) })
  const { data: kinds } = useQuery({ queryKey: ['kinds', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidKinds(slug, pid) })
  const [labelIds, setLabelIds] = useState<string[]>([])
  const [isDraft, setIsDraft] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItems(slug, pid, {
        title: title.trim(), stateId: stateId || undefined, kindId: kindId || undefined, priority,
        dueDate: dueDate || undefined, descriptionHtml: description ? `<p>${description.replace(/\n/g, '<br/>')}</p>` : undefined,
        labelIds, isDraft,
      })
      toast.ok('Đã tạo công việc.')
      setTitle(''); setDescription(''); setKindId(''); setPriority('None'); setDueDate(''); setLabelIds([]); setIsDraft(false)
      setOpen(false)
      qclient.invalidateQueries({ queryKey: ['items', pid] })
    } catch { toast.err('Không tạo được công việc.') }
  }

  return (
    <>
      <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)} title="Phím tắt: C"><Plus size={14} /> Công việc mới</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Công việc mới" wide>
        <form onSubmit={submit} className="space-y-4">
          <input className="input text-[15px] font-medium" placeholder="Tên công việc — ví dụ: Thiết kế trang đăng nhập" value={title} onChange={e => setTitle(e.target.value)} required autoFocus />
          <textarea className="input" rows={4} placeholder="Mô tả chi tiết (không bắt buộc)…" value={description} onChange={e => setDescription(e.target.value)} />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-2">Trạng thái</span>
              <select className="input py-2 text-[13px]" value={stateId} onChange={e => setStateId(e.target.value)}>
                <option value="">Mặc định</option>
                {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-2">Loại</span>
              <select className="input py-2 text-[13px]" value={kindId} onChange={e => setKindId(e.target.value)}>
                <option value="">Mặc định</option>
                {(kinds ?? []).map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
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
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-2">
            <input type="checkbox" className="h-4 w-4 accent-dntu-600" checked={isDraft} onChange={e => setIsDraft(e.target.checked)} />
            Lưu làm bản nháp — chưa hiện trong backlog chính
          </label>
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
  const { data: sprints, refetch } = useQuery({ queryKey: ['sprints', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidSprints(slug, pid) })
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', startDate: '', endDate: '', description: '' })
  const [expanded, setExpanded] = useState<string | null>(null)

  async function create(e: FormEvent) {
    e.preventDefault()
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidSprints(slug, pid, {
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
      {!!sprints?.length && <BacklogPanel slug={slug} pid={pid} sprints={sprints} onDone={refetch} />}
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
                      {!s.archived && <MenuItem label="Lưu trữ sprint" onClick={async () => { close(); await tw.postApiV1WorkspacesSlugProjectsPidSprintsSidArchive(slug, pid, s.id); refetch() }} />}
                      <MenuItem label="Xóa sprint" danger onClick={async () => { close(); await tw.deleteApiV1WorkspacesSlugProjectsPidSprintsSid(slug, pid, s.id); refetch(); toast.ok('Đã xóa sprint.') }} />
                    </>
                  )}
                </Dropdown>
              </div>
              {expanded === s.id && (
                <>
                  <BurndownChart slug={slug} pid={pid} sprintId={s.id} hasDates={!!s.startDate && !!s.endDate} />
                  <SprintItems slug={slug} pid={pid} sprintId={s.id} />
                </>
              )}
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

function BacklogPanel({ slug, pid, sprints, onDone }: { slug: string; pid: string; sprints: Sprint[]; onDone: () => void }) {
  const { data, refetch } = useQuery({
    queryKey: ['backlog-items', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { pageSize: 200 }),
  })
  const backlog = (data?.items ?? []).filter(i => !i.sprintId && !i.archived && i.stateGroup !== 'Completed' && i.stateGroup !== 'Cancelled')
  if (!backlog.length) return null
  const activeSprints = sprints.filter(s => !s.archived)
  async function assign(itemId: string, sprintId: string) {
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidSprintsSidItems(slug, pid, sprintId, { add: [itemId], remove: [] })
      toast.ok('Đã đưa công việc vào sprint.')
      refetch(); onDone()
    } catch { toast.err('Không gán được vào sprint.') }
  }
  return (
    <div className="card mb-4 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[13px] font-bold text-1">Backlog chưa xếp sprint</h3>
        <span className="text-xs text-3">{backlog.length} việc</span>
      </div>
      <div className="space-y-1">
        {backlog.slice(0, 8).map(i => (
          <div key={i.id} className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-[13px] hover:bg-ink-50 dark:hover:bg-ink-800/40">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: i.stateColor }} />
            <span className="chip shrink-0 bg-ink-100 font-mono text-[10px] text-3 dark:bg-ink-800">{i.key}</span>
            <span className="min-w-0 flex-1 truncate text-2">{i.title}</span>
            <Dropdown align="right" trigger={<button className="btn btn-outline btn-sm px-2 py-0.5 text-[11px]">+ Sprint</button>}>
              {close => activeSprints.length ? activeSprints.map(sp => (
                <MenuItem key={sp.id} label={sp.name} onClick={() => { close(); assign(i.id, sp.id) }} />
              )) : <div className="p-2 text-xs text-3">Chưa có sprint nào.</div>}
            </Dropdown>
          </div>
        ))}
        {backlog.length > 8 && <div className="px-1 pt-1 text-[11px] text-3">+ {backlog.length - 8} việc khác trong backlog.</div>}
      </div>
    </div>
  )
}

function BurndownChart({ slug, pid, sprintId, hasDates }: { slug: string; pid: string; sprintId: string; hasDates: boolean }) {
  const { data } = useQuery({
    queryKey: ['burndown', sprintId],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidSprintsSidBurndown(slug, pid, sprintId),
    enabled: hasDates,
  })
  if (!hasDates) return <div className="mt-3 border-t border-app pt-3 text-xs text-3">Đặt ngày bắt đầu/kết thúc sprint để xem biểu đồ burndown.</div>
  if (!data?.days?.length) return null
  const W = 560, H = 160, PAD = 28
  const maxV = Math.max(1, ...data.days.map(d => Math.max(d.ideal, d.remaining ?? 0)))
  const x = (i: number) => PAD + (i / Math.max(1, data.days.length - 1)) * (W - PAD * 2)
  const y = (v: number) => H - PAD - (v / maxV) * (H - PAD * 2)
  const idealPts = data.days.map((d, i) => `${x(i)},${y(d.ideal)}`).join(' ')
  const actual = data.days.filter(d => d.remaining !== null)
  const actualPts = actual.map(d => `${x(data.days.indexOf(d))},${y(d.remaining ?? 0)}`).join(' ')
  return (
    <div className="mt-3 border-t border-app pt-3">
      <div className="mb-1 flex items-center gap-3 text-[11px] text-3">
        <span>Hoàn thành <b className="text-1">{data.completed}/{data.total}</b> việc</span>
        <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-4 bg-dntu-500" /> thực tế</span>
        <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-4 bg-ink-300 dark:bg-ink-600" /> lý tưởng</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-xl">
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} className="stroke-ink-200 dark:stroke-ink-700" strokeWidth="1" />
        <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} className="stroke-ink-200 dark:stroke-ink-700" strokeWidth="1" />
        <polyline points={idealPts} fill="none" className="stroke-ink-300 dark:stroke-ink-600" strokeWidth="1.5" strokeDasharray="4 3" />
        {actual.length > 1 && <polyline points={actualPts} fill="none" className="stroke-dntu-500" strokeWidth="2" />}
        {actual.map((d) => { const i = data.days.indexOf(d); return <circle key={i} cx={x(i)} cy={y(d.remaining ?? 0)} r="2.5" className="fill-dntu-500" /> })}
      </svg>
    </div>
  )
}

function SprintItems({ slug, pid, sprintId }: { slug: string; pid: string; sprintId: string }) {
  const { data } = useQuery({
    queryKey: ['sprint-items', sprintId],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { sprintId, pageSize: 100 }),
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
  const { data: modules, refetch } = useQuery({ queryKey: ['modules', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidModules(slug, pid) })
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null)
  const statusColor: Record<string, string> = { Backlog: '#8a93a5', Planned: '#5d9cec', InProgress: '#f5a524', Paused: '#e8833a', Completed: '#00a57d', Cancelled: '#e5484d' }
  const statusLabel: Record<string, string> = { Backlog: 'Tồn đọng', Planned: 'Đã lên kế hoạch', InProgress: 'Đang làm', Paused: 'Tạm dừng', Completed: 'Hoàn thành', Cancelled: 'Đã hủy' }

  async function create(e: FormEvent) {
    e.preventDefault()
    await tw.postApiV1WorkspacesSlugProjectsPidModules(slug, pid, { name: name.trim() })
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
            <div key={m.id} className="card cursor-pointer p-4 transition-shadow hover:shadow-md" onClick={() => setSelectedModuleId(m.id)}>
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
              <div className="mt-3 flex gap-1.5" onClick={e => e.stopPropagation()}>
                <select className="input py-1 text-xs" value={m.status} onChange={async e => { await tw.patchApiV1WorkspacesSlugProjectsPidModulesMid(slug, pid, m.id, { status: e.target.value }); refetch() }}>
                  {Object.keys(statusLabel).map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}
                </select>
                <button className="btn btn-ghost btn-sm px-1.5 text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidModulesMid(slug, pid, m.id); refetch() }}><X size={13} /></button>
              </div>
            </div>
          )
        })}
      </div>
      {selectedModuleId && modules?.find(m => m.id === selectedModuleId) && (
        <ModuleDetailDrawer slug={slug} pid={pid} module={modules.find(m => m.id === selectedModuleId)!} onClose={() => setSelectedModuleId(null)} />
      )}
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
function ImportCsvButton({ slug, pid }: { slug: string; pid: string }) {
  const qclient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [csv, setCsv] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ created: number; errors: string[] } | null>(null)

  async function submit() {
    if (!csv.trim()) return
    setBusy(true)
    try {
      const r = await tw.postApiV1WorkspacesSlugProjectsPidImport(slug, pid, { csv })
      setResult(r)
      if (r.created > 0) {
        toast.ok(`Đã nhập ${r.created} công việc.`)
        qclient.invalidateQueries({ queryKey: ['items'] })
        qclient.invalidateQueries({ queryKey: ['project'] })
      }
      if (!r.errors.length) { setCsv(''); setTimeout(() => { setOpen(false); setResult(null) }, 1200) }
    } catch { toast.err('Không nhập được CSV.') } finally { setBusy(false) }
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => setCsv(String(reader.result ?? ''))
    reader.readAsText(f)
  }

  return (
    <>
      <button className="btn btn-ghost btn-sm px-2" title="Nhập CSV công việc" onClick={() => setOpen(true)}><Upload size={15} /></button>
      <Modal open={open} onClose={() => { setOpen(false); setResult(null) }} title="Nhập công việc từ CSV">
        <div className="space-y-3">
          <p className="text-xs text-2">
            Mỗi dòng một công việc: <code className="rounded bg-ink-100 px-1 dark:bg-ink-800">tiêu đề,trạng thái,ưu tiên,bắt đầu,hạn</code> — chỉ tiêu đề là bắt buộc.
            Tương thích file CSV xuất từ project khác.
          </p>
          <input type="file" accept=".csv,text/csv" className="text-xs text-2" onChange={pickFile} />
          <textarea className="input min-h-32 font-mono text-[11px]" placeholder={'Viết thiết kế CSDL,Đang làm,High,2026-01-05,2026-01-20\nLàm slide báo cáo,,Medium,,2026-01-25'} value={csv} onChange={e => setCsv(e.target.value)} />
          {result && (
            <div className="rounded-lg border border-app p-2 text-xs">
              <span className="font-semibold text-mint-600">Đã tạo {result.created} công việc.</span>
              {result.errors.map((er, i) => <div key={i} className="mt-0.5 text-dntu-600">{er}</div>)}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button className="btn btn-outline btn-sm" onClick={() => { setOpen(false); setResult(null) }}>Đóng</button>
            <button className="btn btn-primary btn-sm" disabled={!csv.trim() || busy} onClick={submit}>{busy ? 'Đang nhập…' : 'Nhập'}</button>
          </div>
        </div>
      </Modal>
    </>
  )
}

function FavoriteStar({ slug, projectId }: { slug: string; projectId: string }) {
  const { data: favs, refetch } = useQuery({
    queryKey: ['favorites', slug],
    queryFn: () => tw.getApiV1WorkspacesSlugFavorites(slug),
  })
  const fav = favs?.some((f: any) => f.targetType === 'project' && f.targetId === projectId) ?? false
  async function toggle() {
    if (fav) await tw.deleteApiV1WorkspacesSlugFavorites(slug, { targetType: 'project', targetId: projectId })
    else await tw.postApiV1WorkspacesSlugFavorites(slug, { targetType: 'project', targetId: projectId })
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
          await tw.postApiV1WorkspacesSlugProjectsPidSprintsSidTransfer(slug, pid, sprint.id, { targetSprintId: o.id })
          toast.ok(`Đã chuyển việc chưa xong sang ${o.name}.`)
          onDone()
        }} />
      ))}
    </Dropdown>
  )
}
