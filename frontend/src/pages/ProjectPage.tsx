import { createPortal } from 'react-dom'
import { useEffect, useMemo, useRef, useState, type FormEvent, Suspense, lazy } from 'react'
import { tw } from '../api'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Archive, ArrowRight, ArrowRightLeft, CalendarDays, Check, CheckSquare, ChevronRight, Download, Flag, Layers, Plus, Square, Star, Upload, X,
  Bookmark, BookmarkPlus, CircleDashed, FileClock, Search, Tag, UsersRound,
  Settings2, SlidersHorizontal, Columns3, ListTodo, Table2, CalendarRange, ChartGantt, Zap, BookOpen,
} from 'lucide-react'
import { downloadFile } from '../lib/api'
import { Avatar, Confirm, DateChip, Dropdown, EmptyState, MenuItem, Modal, ModalFooter, PriorityBadge, PresenceStack, PriorityIcon, SelectChip, Spinner, StateIcon, toast } from '../components/ui'
import { cx, fmtDate, priorityMeta, dueState, PRIORITIES } from '../lib/utils'
import type { ItemSummary, State, Sprint } from '../lib/types'
import { ItemPeek } from './ItemPeek'
import { KanbanBoard } from './KanbanBoard'
import { ItemCreateModal } from '../components/ItemCreateModal'
import { useAuth } from '../stores/auth'
import { useBoardPresence } from '../lib/realtime'
import { SkillBridgeProjectCard, useSkillBridgeCard } from '../features/skillbridge/SkillBridgeProjectCard'

// lazy-load các tab nặng — đặc biệt PagesTab kéo theo Quill/Yjs ~300kB,
// chỉ tải khi người dùng thực sự mở tab đó thay vì chặn màn board mặc định
const PagesTab = lazy(() => import('./PagesTab').then(m => ({ default: m.PagesTab })))
const ProjectSettingsTab = lazy(() => import('./ProjectSettingsTab').then(m => ({ default: m.ProjectSettingsTab })))
const CalendarTab = lazy(() => import('./CalendarTab').then(m => ({ default: m.CalendarTab })))
const TableTab = lazy(() => import('./TableTab').then(m => ({ default: m.TableTab })))
const GanttTab = lazy(() => import('./GanttTab').then(m => ({ default: m.GanttTab })))
const PlanningTab = lazy(() => import('./PlanningTab').then(m => ({ default: m.PlanningTab })))

const TAB_KEYS = ['kanban', 'list', 'table', 'calendar', 'gantt', 'sprints', 'planning', 'pages', 'settings'] as const
type Tab = (typeof TAB_KEYS)[number]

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
  // tab lạ trong URL (link cũ, intake workspace…) → về Kanban thay vì trang trắng
  const requested = params.get('tab')
  const tab: Tab = TAB_KEYS.includes(requested as Tab) ? (requested as Tab) : 'kanban'
  const { data: project, isLoading, refetch } = useProject(slug, pid)
  const { data: card } = useSkillBridgeCard(slug, pid, !!project)
  const { data: states } = useQuery({ queryKey: ['states', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid), enabled: !!project })

  const setTab = (t: Tab) => setParams(p => { p.set('tab', t); return p }, { replace: true })

  useEffect(() => {
    if (project) tw.postApiV1WorkspacesSlugRecents(slug, { targetType: 'project', targetId: project.id }).catch(() => {})
  }, [project?.id]) // eslint-disable-line

  if (isLoading) return <div className="flex h-full items-center justify-center"><Spinner size={26} /></div>
  if (!project) return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-2">
      Không mở được dự án. Hãy kiểm tra tài khoản và quyền truy cập của bạn.
      <div className="flex gap-2">
        <button className="btn btn-outline" onClick={() => void refetch()}>Thử lại</button>
        <Link className="btn btn-primary" to={`/${slug}/projects`}>Xem dự án của tôi</Link>
      </div>
    </div>
  )
  if (project.kind === 'Iot') return <Navigate to={`/${slug}/projects/${pid}/iot`} replace />
  if (project.kind === 'Network') return <Navigate to={`/${slug}/projects/${pid}/network`} replace />

  const tabs: { key: Tab; label: string; icon: React.ReactNode; hidden?: boolean }[] = [
    { key: 'kanban', label: 'Kanban', icon: <Columns3 size={15} /> },
    { key: 'list', label: 'Danh sách', icon: <ListTodo size={15} /> },
    { key: 'table', label: 'Bảng', icon: <Table2 size={15} /> },
    { key: 'calendar', label: 'Lịch', icon: <CalendarRange size={15} /> },
    { key: 'gantt', label: 'Timeline', icon: <ChartGantt size={15} /> },
    { key: 'sprints', label: 'Sprints', icon: <Zap size={15} />, hidden: !project.cyclesEnabled },
    { key: 'planning', label: 'Mốc', icon: <Flag size={15} /> },
    { key: 'pages', label: 'Wiki', icon: <BookOpen size={15} />, hidden: !project.pagesEnabled },
    { key: 'settings', label: 'Cài đặt', icon: <Settings2 size={15} /> },
  ]

  return (
    <div className="flex h-full flex-col">
      <div className="px-3 pt-2 sm:px-5"><SkillBridgeProjectCard slug={slug} projectId={pid} /></div>
      {/* header: một hàng — project, tab, thanh lọc, thao tác */}
      <div className="border-b border-app bg-surface px-3 py-2 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:flex-nowrap">
          <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
            {tabs.filter(t => !t.hidden).map(t => (
              <button key={t.key} onClick={() => setTab(t.key)} title={t.label}
                className={cx('flex items-center gap-1.5 whitespace-nowrap border-x-0 border-t-0 border-b-2 px-3 pb-1.5 pt-1 text-[13px] font-medium outline-none transition-colors',
                  tab === t.key ? 'border-dntu-600 text-dntu-600' : 'border-transparent text-2 hover:text-1')}>
                {t.icon}<span className={tab === t.key ? '' : 'hidden lg:inline'}>{t.label}</span>
              </button>
            ))}
          </nav>
          <div id="project-toolbar-slot" className="flex shrink-0 items-center justify-end gap-0.5" />
          <div className="flex shrink-0 items-center gap-1">
            <ImportCsvButton slug={slug!} pid={pid!} />
            <button className="btn btn-ghost btn-sm px-2" title="Xuất CSV công việc" onClick={async () => {
              try { await downloadFile(`/api/v1/workspaces/${slug}/projects/${pid}/export`, `${project.key}-export.csv`); toast.ok('Đã tải file CSV.') }
              catch { toast.err('Không xuất được CSV.') }
            }}><Download size={15} /></button>
            <FavoriteStar slug={slug!} projectId={pid!} />
            {!project.archivedAt && card?.canCreateTasks !== false && ['kanban', 'list', 'table', 'calendar', 'gantt'].includes(tab) && <ItemCreateButton slug={slug!} pid={pid!} />}
            <div id="project-action-slot" className="flex items-center" />
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {(tab === 'kanban' || tab === 'list') && <ItemsView key={tab} mode={tab} slug={slug!} pid={pid!} states={states ?? []} />}
        <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
          {tab === 'table' && <TableTab slug={slug!} pid={pid!} />}
          {tab === 'calendar' && <CalendarTab slug={slug!} pid={pid!} />}
          {tab === 'gantt' && <GanttTab slug={slug!} pid={pid!} />}
          {tab === 'sprints' && <SprintsTab slug={slug!} pid={pid!} />}
          {tab === 'planning' && <PlanningTab slug={slug!} pid={pid!} />}
          {tab === 'pages' && <PagesTab slug={slug!} pid={pid!} />}
          {tab === 'settings' && <ProjectSettingsTab slug={slug!} pid={pid!} project={project} />}
        </Suspense>
      </div>
    </div>
  )
}

// ================= items view (kanban + list) =================
const STATE_GROUPS = [
  { value: 'Backlog', label: 'Tồn đọng', color: '#8a93a5' }, { value: 'Unstarted', label: 'Chưa làm', color: '#5d6779' },
  { value: 'Started', label: 'Đang làm', color: '#f5a524' }, { value: 'Completed', label: 'Hoàn thành', color: '#00a57d' }, { value: 'Cancelled', label: 'Đã hủy', color: '#e5484d' },
]
function ItemsView({ mode, slug, pid, states }: { mode: 'kanban' | 'list'; slug: string; pid: string; states: State[] }) {
  const nav = useNavigate()
  const [peekId, setPeekId] = useState<string | null>(null)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => { setSlot(document.getElementById('project-toolbar-slot')) }, [])
  const [filter, setFilter] = useState({ q: '', priority: '', stateGroup: '', sort: 'created', labelId: '', teamId: '', drafts: false })
  const [groupBy, setGroupBy] = useState<'state' | 'priority' | 'assignee' | 'team'>('state')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [dragId, setDragId] = useState<string | null>(null)
  const activeFilters = [filter.q, filter.priority, filter.stateGroup, filter.labelId, filter.teamId].filter(Boolean).length + (filter.drafts ? 1 : 0)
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
    refetchOnWindowFocus: 'always',
  })
  const items = useMemo(() => data?.items ?? [], [data])

  // realtime Kanban: người đang xem, con trỏ, thẻ đang bị kéo; người khác đổi dữ liệu → tải lại (gộp trong 300ms)
  const { me } = useAuth()
  const refetchTimer = useRef<number | undefined>(undefined)
  const board = useBoardPresence(mode === 'kanban' ? pid : null, me, () => {
    window.clearTimeout(refetchTimer.current)
    refetchTimer.current = window.setTimeout(() => { void refetch() }, 300)
  })
  useEffect(() => () => window.clearTimeout(refetchTimer.current), [])
  const setBoardDragId = (id: string | null) => { setDragId(id); if (mode === 'kanban') board.sendDragging(id) }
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
    return states.map(s => ({ id: s.id, name: s.name, color: s.color, groupKey: s.id, kind: 'state' as const, group: s.group, items: byState.get(s.id) ?? [] }))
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
    setDragId(null)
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

  async function saveView() {
    const name = prompt('Tên view cho bộ lọc hiện tại:')
    if (!name?.trim()) return
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidViews(slug, pid, { name: name.trim(), filtersJson: JSON.stringify(filter), displayJson: '{}', isShared: true })
      refetchViews()
      toast.ok('Đã lưu view.')
    } catch { toast.err('Không lưu được view.') }
  }

  const openItem = (id: string) => setPeekId(id)

  return (
    <div className="flex h-full flex-col">
      {/* filter bar: nằm cùng hàng với các tab (qua slot), không có slot thì tự vẽ hàng riêng */}
      {(() => { const bar = (<>
        <Dropdown width={264} maxHeight={520} trigger={
          <button type="button" title="Bộ lọc & hiển thị" className={cx('inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] transition-colors',
            activeFilters ? 'bg-dntu-50 font-semibold text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200' : 'text-2 hover:bg-app hover:text-1')}>
            <SlidersHorizontal size={14} className={activeFilters ? '' : 'text-3'} /> Bộ lọc
            {activeFilters > 0 && <span className="rounded-full bg-dntu-600 px-1.5 text-[10.5px] font-bold text-white">{activeFilters}</span>}
          </button>}>
          {close => (
            <div className="space-y-2.5 p-1 [&_button]:w-full [&_button]:justify-start [&_button>svg:last-child]:ml-auto">
              <label className="relative block">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-3" />
                <input className="input h-8 w-full py-0 pl-8 pr-7 text-[13px]" placeholder="Tìm theo tiêu đề…" value={filter.q} onChange={e => setFilter(f2 => ({ ...f2, q: e.target.value }))} />
                {filter.q && <button type="button" aria-label="Xóa tìm kiếm" className="!w-auto absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-3 hover:text-1" onClick={() => setFilter(f2 => ({ ...f2, q: '' }))}><X size={13} /></button>}
              </label>

              <section>
                <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-3">Lọc theo</div>
                <div className="grid grid-cols-2 gap-1">
                  <SelectChip outline icon={<Flag size={14} />} label="Ưu tiên" allLabel="Mọi độ ưu tiên" value={filter.priority} onChange={v => setFilter(f2 => ({ ...f2, priority: v }))} width={170}
                    options={['Urgent', 'High', 'Medium', 'Low', 'None'].map(p => ({ value: p, label: priorityMeta(p).label, icon: <PriorityIcon value={p} /> }))} />
                  <SelectChip outline icon={<Tag size={14} />} label="Nhãn" allLabel="Mọi nhãn" value={filter.labelId} onChange={v => setFilter(f2 => ({ ...f2, labelId: v }))} width={190}
                    options={(filterLabels ?? []).map(l => ({ value: l.id, label: l.name, icon: <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} /> }))} />
                  <SelectChip outline icon={<CircleDashed size={14} />} label="Trạng thái" allLabel="Mọi nhóm trạng thái" value={filter.stateGroup} onChange={v => setFilter(f2 => ({ ...f2, stateGroup: v }))} width={190}
                    options={STATE_GROUPS.map(g => ({ value: g.value, label: g.label, icon: <StateIcon group={g.value} color={g.color} size={14} /> }))} />
                  {!!teams?.length && (
                    <SelectChip outline icon={<UsersRound size={14} />} label="Team" allLabel="Mọi team" value={filter.teamId} onChange={v => setFilter(f2 => ({ ...f2, teamId: v }))} width={190}
                      options={teams.map(t => ({ value: t.id, label: t.name, icon: <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} /> }))} />
                  )}
                  <button type="button" aria-pressed={filter.drafts} title="Chỉ hiện bản nháp chưa xuất bản" onClick={() => setFilter(f2 => ({ ...f2, drafts: !f2.drafts }))}
                    className={cx('inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[12.5px] transition-colors',
                      filter.drafts ? 'border-dntu-600/50 bg-dntu-50 font-semibold text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200' : 'border-app text-2 hover:bg-app')}>
                    <FileClock size={14} className={filter.drafts ? '' : 'text-3'} /><span>Bản nháp</span>
                  </button>
                </div>
              </section>

              <section>
                <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-3">Hiển thị</div>
                <div className="mb-1.5 text-[12px] text-2">{mode === 'kanban' ? 'Nhóm cột theo' : 'Sắp xếp theo'}</div>
                <div className="flex flex-wrap gap-1">
                  {(mode === 'kanban'
                    ? [{ v: 'state', l: 'Trạng thái' }, { v: 'priority', l: 'Ưu tiên' }, { v: 'assignee', l: 'Người làm' }, ...(teams?.length ? [{ v: 'team', l: 'Team' }] : [])]
                    : [{ v: 'created', l: 'Mới tạo' }, { v: 'updated', l: 'Cập nhật' }, { v: 'due', l: 'Hạn gần' }, { v: 'priority', l: 'Ưu tiên' }, { v: 'title', l: 'Tên A-Z' }]
                  ).map(o => {
                    const on = mode === 'kanban' ? groupBy === o.v : filter.sort === o.v
                    return (
                      <button key={o.v} type="button" aria-pressed={on}
                        onClick={() => mode === 'kanban' ? setGroupBy(o.v as typeof groupBy) : setFilter(f2 => ({ ...f2, sort: o.v }))}
                        className={cx('!w-auto h-7 rounded-md border px-2.5 text-[12.5px] transition-colors outline-none',
                          on ? 'border-dntu-600/50 bg-dntu-50 font-semibold text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200' : 'border-app text-2 hover:bg-app')}>
                        {o.l}
                      </button>
                    )
                  })}
                </div>
              </section>

              <section>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-3">View đã lưu</span>
                  <button type="button" className="!w-auto inline-flex items-center gap-1 text-[12px] font-medium text-dntu-600 hover:underline" onClick={() => { close(); void saveView() }}><BookmarkPlus size={13} /> Lưu view này</button>
                </div>
                {(views ?? []).length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {(views ?? []).map(v => (
                      <button key={v.id} type="button" className="!w-auto inline-flex h-7 items-center gap-1.5 rounded-md border border-app px-2 text-[12.5px] text-2 transition-colors hover:bg-dntu-50 hover:text-dntu-700 dark:hover:bg-dntu-950"
                        onClick={() => { close(); try { setFilter(f2 => ({ ...f2, ...JSON.parse(v.filtersJson || '{}') })) } catch { /* ignore */ } }}>
                        <Bookmark size={12} className="text-3" />{v.name}
                      </button>
                    ))}
                  </div>
                ) : <div className="text-[12px] text-3">Chưa có view nào.</div>}
              </section>
            </div>
          )}
        </Dropdown>
        <div className="flex-1" />
        {mode === 'kanban' && board.users.length > 0 && (
          <PresenceStack users={board.users} me={me?.id} />
        )}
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
      </>)
        return slot ? createPortal(bar, slot) : <div className="flex flex-wrap items-center gap-0.5 border-b border-app bg-surface px-4 py-2">{bar}</div>
      })()}

      {/* kanban */}
      {mode === 'kanban' && (
        <div className="min-h-0 flex-1">
          <KanbanBoard slug={slug} pid={pid} columns={columns} dragId={dragId} setDragId={setBoardDragId} onDrop={onDrop} onOpen={openItem} onCreated={refetch}
            live={{ cursors: board.cursors, dragging: board.dragging, sendCursor: board.sendCursor, sendChat: board.sendChat, myColor: board.myColor, myName: me?.displayName }} />
        </div>
      )}

      {/* list */}
      {mode === 'list' && (
        <div className="h-full overflow-auto">
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-surface">
              <tr className="border-b border-app text-xs text-3">
                <th className="w-8 px-3 py-2"><button type="button" aria-label="Chọn hoặc bỏ chọn tất cả công việc" onClick={() => setSelected(sel => sel.size === items.length ? new Set() : new Set(items.map(i => i.id)))}><CheckSquare size={14} /></button></th>
                <th className="px-3 py-2 font-medium">Công việc</th>
                <th className="w-36 px-3 py-2 font-medium">Trạng thái</th>
                <th className="w-28 px-3 py-2 font-medium">Ưu tiên</th>
                <th className="w-28 px-3 py-2 font-medium">Hạn</th>
                <th className="w-32 px-3 py-2 font-medium">Người làm</th>
              </tr>
            </thead>
            <tbody>
              {items.map(i => (
                <tr key={i.id} aria-label={`Công việc ${i.key}: ${i.title} — ${i.stateName}`} className="group cursor-pointer border-b border-app transition-colors hover:bg-ink-50 dark:hover:bg-ink-800/40" onClick={() => openItem(i.id)}>
                  <td className="px-3 py-2" onClick={e => e.stopPropagation()}>
                    <button type="button" role="checkbox" aria-checked={selected.has(i.id)} aria-label={`Chọn công việc ${i.key}`} onClick={() => setSelected(sel => { const n = new Set(sel); n.has(i.id) ? n.delete(i.id) : n.add(i.id); return n })}>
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

function ItemCreateButton({ slug, pid }: { slug: string; pid: string }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'c') { e.preventDefault(); setOpen(true) }
    }
    const open = () => setOpen(true)
    window.addEventListener('keydown', h)
    window.addEventListener('tw:create-item', open)
    return () => { window.removeEventListener('keydown', h); window.removeEventListener('tw:create-item', open) }
  }, [])
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (params.get('new') !== '1') return
    setOpen(true)
    setParams(p => { p.delete('new'); return p }, { replace: true })
  }, [params]) // eslint-disable-line

  return (
    <>
      <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)} title="Phím tắt: C"><Plus size={14} /> Công việc mới</button>
      <ItemCreateModal open={open} onClose={() => setOpen(false)} slug={slug} projectId={pid} />
    </>
  )
}

// ================= sprints =================
function SprintsTab({ slug, pid }: { slug: string; pid: string }) {
  const qclient = useQueryClient()
  const { data: sprints, refetch } = useQuery({ queryKey: ['sprints', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidSprints(slug, pid) })
  const [open, setOpen] = useState(false)
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null)
  useEffect(() => { setActionSlot(document.getElementById('project-action-slot')) }, [])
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
      </div>
      {actionSlot && createPortal(<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Sprint mới</button>, actionSlot)}
      {!sprints?.length && <EmptyState title="Chưa có sprint" hint="Sprint giúp nhóm công việc theo tuần/giai đoạn — ví dụ Sprint tuần 1, Sprint review giữa kỳ." />}
      {!!sprints?.length && <BacklogPanel slug={slug} pid={pid} sprints={sprints} onDone={refetch} />}
      <div className="space-y-3">
        {sprints?.map(s => {
          const st = status(s)
          const pct = s.totalItems ? Math.round(s.doneItems * 100 / s.totalItems) : 0
          return (
            <div key={s.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <button onClick={() => setExpanded(x => x === s.id ? null : s.id)}><ChevronRight size={15} className={cx('text-3 transition-transform', expanded === s.id && 'rotate-90')} /></button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-bold text-1">{s.name}</span>
                    <span className="chip shrink-0 whitespace-nowrap" style={{ background: color[st] + '1c', color: color[st] }}>{label[st]}</span>
                <SprintTransfer slug={slug} pid={pid} sprint={s} sprints={sprints ?? []} onDone={refetch} />
                  </div>
                  <div className="mt-0.5 text-xs text-3">{fmtDate(s.startDate)} → {fmtDate(s.endDate)} · {s.doneItems}/{s.totalItems} hoàn thành</div>
                </div>
                <div className="w-full sm:w-36">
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

      <Modal open={open} onClose={() => setOpen(false)} title="Sprint mới" lead={<span className="flex h-7 w-7 items-center justify-center rounded-md bg-dntu-50 text-dntu-600 dark:bg-dntu-950 dark:text-dntu-200"><Layers size={15} /></span>}>
        <form onSubmit={create}>
          <input className="input h-10 text-[14.5px] font-medium" placeholder="Tên sprint — ví dụ: Sprint 3 · Hoàn thiện báo cáo giữa kỳ" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required autoFocus />
          <textarea className="input mt-3 min-h-[84px] resize-y text-[14px]" placeholder="Mục tiêu sprint — nhóm cam kết hoàn thành gì khi kết thúc?" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <DateChip variant="outline" icon={<CalendarDays size={13} className="text-3" />} placeholder="Ngày bắt đầu" value={form.startDate || null} onChange={v => setForm(f => ({ ...f, startDate: v ?? '' }))} />
            <ArrowRight size={13} className="text-3" />
            <DateChip variant="outline" icon={<CalendarDays size={13} className="text-3" />} placeholder="Ngày kết thúc" min={form.startDate || undefined} value={form.endDate || null} onChange={v => setForm(f => ({ ...f, endDate: v ?? '' }))} />
            {sprintSpan(form.startDate, form.endDate)}
          </div>
          <ModalFooter left={<span className="text-[12px] text-3">Sprint 1–2 tuần là vừa cho nhóm đồ án.</span>}>
            <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Hủy</button>
            <button className="btn btn-primary" disabled={!form.name.trim() || (!!form.startDate && !!form.endDate && form.endDate < form.startDate)}>Tạo sprint</button>
          </ModalFooter>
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
      <Modal open={open} onClose={() => { setOpen(false); setResult(null) }} size="lg" title="Nhập công việc từ CSV"
        description="Tạo nhiều công việc một lúc từ bảng tính. Tương thích file CSV xuất từ project khác.">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-3">
            Thứ tự cột:
            {['tiêu đề*', 'trạng thái', 'ưu tiên', 'bắt đầu', 'hạn'].map((c, i) => (
              <span key={c} className="inline-flex items-center gap-1.5">
                {i > 0 && <span className="text-ink-300">,</span>}
                <code className={cx('rounded border px-1.5 py-px font-mono text-[11.5px]', i === 0 ? 'border-dntu-200 bg-dntu-50 text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200' : 'border-app bg-app text-2')}>{c}</code>
              </span>
            ))}
          </div>

          <label className={cx('flex cursor-pointer items-center gap-3 rounded-lg border border-dashed px-4 py-3.5 transition-colors hover:border-dntu-400 hover:bg-app', csv ? 'border-mint-500/60' : 'border-ink-300 dark:border-ink-600')}>
            <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-md', csv ? 'bg-mint-50 text-mint-700 dark:bg-mint-500/15 dark:text-mint-100' : 'bg-app text-2')}>{csv ? <Check size={17} /> : <Upload size={17} />}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium text-1">{csv ? `Đã nạp ${csvRows(csv)} dòng` : 'Chọn file .csv từ máy'}</span>
              <span className="block text-[12px] text-3">{csv ? 'Kiểm tra lại nội dung bên dưới trước khi nhập' : 'hoặc dán nội dung trực tiếp vào ô bên dưới'}</span>
            </span>
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={pickFile} />
          </label>

          <textarea className="input min-h-36 resize-y font-mono text-[12px] leading-relaxed" spellCheck={false}
            placeholder={'Viết thiết kế CSDL,Đang làm,High,2026-01-05,2026-01-20\nLàm slide báo cáo,,Medium,,2026-01-25'} value={csv} onChange={e => setCsv(e.target.value)} />

          {result && (
            <div className={cx('rounded-lg border px-3.5 py-3 text-[13px]', result.errors.length ? 'border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10' : 'border-mint-500/40 bg-mint-50 dark:bg-mint-500/10')}>
              <div className="flex items-center gap-2 font-medium text-1"><Check size={15} className="text-mint-600" /> Đã tạo {result.created} công việc{result.errors.length ? `, ${result.errors.length} dòng lỗi` : ''}</div>
              {!!result.errors.length && (
                <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto pl-6 text-[12.5px] text-amber-800 dark:text-amber-100">
                  {result.errors.map((er, i) => <li key={i} className="list-disc">{er}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>
        <ModalFooter>
          <button className="btn btn-outline" onClick={() => { setOpen(false); setResult(null) }}>Đóng</button>
          <button className="btn btn-primary" disabled={!csv.trim() || busy} onClick={submit}>{busy ? 'Đang nhập…' : csv.trim() ? `Nhập ${csvRows(csv)} công việc` : 'Nhập'}</button>
        </ModalFooter>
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

/** Độ dài sprint hiển thị cạnh khoảng ngày, hoặc cảnh báo khi ngày kết thúc trước ngày bắt đầu. */
function sprintSpan(start: string, end: string) {
  if (!start || !end) return null
  const days = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000) + 1
  if (days < 1) return <span className="text-[12px] font-medium text-dntu-600">Ngày kết thúc phải sau ngày bắt đầu</span>
  const label = days % 7 === 0 ? `${days / 7} tuần` : `${days} ngày`
  return <span className="rounded bg-app px-1.5 py-0.5 text-[12px] tabular-nums text-2">{label}</span>
}

function csvRows(csv: string) {
  const lines = csv.split(/\r?\n/).filter(l => l.trim())
  const first = lines[0]?.split(',')[0]?.trim().replace(/^"|"$/g, '').toLowerCase()
  return first === 'title' || first === 'key' ? lines.length - 1 : lines.length
}
