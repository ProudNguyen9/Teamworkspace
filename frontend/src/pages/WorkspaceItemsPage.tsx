import { useState } from 'react'
import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import { useParams, Link } from 'react-router-dom'
import { ArrowUpDown, Bookmark, BookmarkPlus, Check, ChevronDown, ChevronLeft, ChevronRight, CircleDashed, Download, FileJson, FileSpreadsheet, Flag, FolderKanban, ListChecks, Search, Trash2, X } from 'lucide-react'
import { Avatar, Dropdown, EmptyState, MenuItem, PriorityIcon, SelectChip, StateIcon, toast, cx } from '../components/ui'
import { downloadFile } from '../lib/api'
import { dueState, fmtDate, priorityMeta } from '../lib/utils'
import type { PagedResult, SavedView, WsItem } from '../lib/types'

const STATE_GROUPS = [
  { value: 'Backlog', label: 'Tồn đọng', color: '#8a93a5' }, { value: 'Unstarted', label: 'Chưa làm', color: '#5d6779' },
  { value: 'Started', label: 'Đang làm', color: '#f5a524' }, { value: 'Completed', label: 'Hoàn thành', color: '#00a57d' }, { value: 'Cancelled', label: 'Đã hủy', color: '#e5484d' },
]
const SORTS = [
  { value: 'updated', label: 'Mới cập nhật' }, { value: 'created', label: 'Mới tạo trước' }, { value: 'due', label: 'Hạn gần nhất' },
  { value: 'priority', label: 'Ưu tiên cao' }, { value: 'title', label: 'Tên A-Z' },
]
const PAGE_SIZE = 50
/* cột bảng: mã | tiêu đề | project | trạng thái | ưu tiên | phụ trách | hạn */
const GRID = 'md:grid md:grid-cols-[72px_minmax(0,1fr)_170px_128px_112px_76px_92px] md:items-center md:gap-4'

interface Filters { projectId: string; stateGroup: string; priority: string; q: string; sort: string }

/** Công việc toàn workspace (F56) — duyệt/lọc trên mọi project + saved views + export XLSX/JSON (F59). */
export function WorkspaceItemsPage() {
  const { slug = '' } = useParams()
  const [f, setF] = useState<Filters>({ projectId: '', stateGroup: '', priority: '', q: '', sort: 'updated' })
  const [page, setPage] = useState(1)
  const [saveOpen, setSaveOpen] = useState(false)
  const [viewName, setViewName] = useState('')

  const { data: projects } = useQuery({ queryKey: ['projects', slug], queryFn: () => tw.getApiV1WorkspacesSlugProjects(slug) })
  const { data: views, refetch: refetchViews } = useQuery({ queryKey: ['ws-views', slug], queryFn: () => tw.getApiV1WorkspacesSlugViews(slug) })
  const params = {
    ...(f.projectId ? { projectId: f.projectId } : {}),
    ...(f.stateGroup ? { stateGroup: f.stateGroup } : {}),
    ...(f.priority ? { priority: f.priority } : {}),
    ...(f.q.trim() ? { q: f.q.trim() } : {}),
    sort: f.sort, sortDesc: false, page, pageSize: PAGE_SIZE,
  }
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['ws-items', slug, params], queryFn: () => tw.getApiV1WorkspacesSlugItems(slug, params) })
  const items = (data as PagedResult<WsItem> | undefined)?.items ?? []
  const total = (data as PagedResult<WsItem> | undefined)?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const filtered = !!(f.projectId || f.stateGroup || f.priority || f.q)

  const set = (patch: Partial<Filters>) => { setF(s => ({ ...s, ...patch })); setPage(1) }

  function applyView(v: SavedView) {
    try {
      const parsed = JSON.parse(v.filtersJson || '{}')
      const display = JSON.parse(v.displayJson || '{}')
      set({ projectId: parsed.projectId ?? '', stateGroup: parsed.stateGroup ?? '', priority: parsed.priority ?? '', q: parsed.q ?? '', ...(display.sort ? { sort: display.sort } : {}) })
    } catch { toast.err('View lỗi định dạng.') }
  }

  async function saveView() {
    if (!viewName.trim()) return
    try {
      await tw.postApiV1WorkspacesSlugViews(slug, {
        name: viewName.trim(),
        filtersJson: JSON.stringify({ projectId: f.projectId || undefined, stateGroup: f.stateGroup || undefined, priority: f.priority || undefined, q: f.q || undefined }),
        displayJson: JSON.stringify({ sort: f.sort }),
        isShared: true,
      })
      setViewName(''); setSaveOpen(false); refetchViews(); toast.ok('Đã lưu view.')
    } catch { toast.err('Không lưu được view.') }
  }

  async function exportAs(format: 'xlsx' | 'json') {
    const qs = new URLSearchParams({ format })
    if (f.projectId) qs.set('projectId', f.projectId)
    if (f.stateGroup) qs.set('stateGroup', f.stateGroup)
    if (f.priority) qs.set('priority', f.priority)
    if (f.q.trim()) qs.set('q', f.q.trim())
    try {
      await downloadFile(`/api/v1/workspaces/${slug}/items/export?${qs}`, `cong-viec-${slug}.${format}`)
      toast.ok(format === 'xlsx' ? 'Đã tải file Excel.' : 'Đã tải file JSON.')
    } catch { toast.err('Xuất thất bại.') }
  }

  const ghostBtn = 'inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-2 transition-colors hover:bg-app hover:text-1'

  return (
    <div className="flex h-full flex-col">
      {/* tiêu đề + thao tác */}
      <div className="flex items-center gap-2.5 border-b border-app bg-surface px-4 py-2.5 sm:px-6">
        <ListChecks size={18} className="shrink-0 text-dntu-600" />
        <h1 className="font-display text-lg font-bold text-1">Công việc</h1>
        <span className="hidden text-[12.5px] text-3 sm:inline">
          {isLoading ? 'Đang tải…' : `${total} việc · ${projects?.length ?? 0} project`}
        </span>
        <div className="flex-1" />
        <Dropdown align="right" width={250} trigger={
          <button type="button" className={ghostBtn}>
            <Bookmark size={14} className="text-3" /><span className="max-sm:hidden">View đã lưu</span>
            {!!views?.length && <span className="rounded bg-ink-100 px-1 text-[11px] font-semibold text-2 dark:bg-ink-800">{views.length}</span>}
            <ChevronDown size={13} className="opacity-60" />
          </button>}>
          {close => (
            <>
              {!saveOpen ? <MenuItem label="Lưu bộ lọc hiện tại…" icon={<BookmarkPlus size={14} />} onClick={() => setSaveOpen(true)} /> : (
                <div className="flex items-center gap-1 p-1">
                  <input className="input h-7 py-0 text-xs" placeholder="Tên view" value={viewName} onChange={e => setViewName(e.target.value)} autoFocus
                    onKeyDown={e => { if (e.key === 'Enter') void saveView(); if (e.key === 'Escape') setSaveOpen(false) }} />
                  <button type="button" className="rounded p-1 text-mint-600 hover:bg-app" title="Lưu" onClick={() => void saveView()}><Check size={14} /></button>
                  <button type="button" className="rounded p-1 text-3 hover:bg-app" title="Hủy" onClick={() => setSaveOpen(false)}><X size={14} /></button>
                </div>
              )}
              <div className="my-1 border-t border-app" />
              {views?.length ? views.map(v => (
                <div key={v.id} className="group flex items-center">
                  <div className="min-w-0 flex-1"><MenuItem label={v.name} icon={<Bookmark size={14} />} onClick={() => { close(); applyView(v) }} /></div>
                  <button type="button" className="mr-1 rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 group-hover:opacity-100" title="Xóa view" onClick={async () => {
                    try { await tw.deleteApiV1WorkspacesSlugViewsVid(slug, v.id); refetchViews() } catch { toast.err('Chỉ chủ view mới xóa được.') }
                  }}><Trash2 size={12} /></button>
                </div>
              )) : <div className="px-2 py-1.5 text-xs text-3">Chưa có view nào.</div>}
            </>
          )}
        </Dropdown>
        <Dropdown align="right" width={220} trigger={
          <button type="button" className="btn btn-outline btn-sm h-8"><Download size={13} /><span className="max-sm:hidden">Xuất</span></button>}>
          {close => [
            <MenuItem key="x" label="Excel (.xlsx) theo bộ lọc" icon={<FileSpreadsheet size={14} />} onClick={() => { close(); void exportAs('xlsx') }} />,
            <MenuItem key="j" label="JSON theo bộ lọc" icon={<FileJson size={14} />} onClick={() => { close(); void exportAs('json') }} />,
          ]}
        </Dropdown>
      </div>

      {/* thanh lọc */}
      <div className="flex flex-wrap items-center gap-0.5 border-b border-app bg-surface px-3 py-2 sm:px-5">
        <label className="relative mr-1 flex h-8 w-full items-center sm:w-52">
          <Search size={14} className="pointer-events-none absolute left-2.5 text-3" />
          <input className="no-focus-ring h-8 w-full rounded-md border border-app bg-surface pl-8 pr-7 text-[13px] text-1 outline-none transition-colors placeholder:text-3 hover:border-ink-300 focus:border-dntu-600 focus:shadow-[0_0_0_3px_color-mix(in_srgb,#ab1f24_12%,transparent)] dark:hover:border-ink-600"
            placeholder="Tìm theo tiêu đề…" value={f.q} onChange={e => set({ q: e.target.value })} />
          {f.q && <button type="button" aria-label="Xóa tìm kiếm" className="absolute right-1.5 rounded p-0.5 text-3 hover:text-1" onClick={() => set({ q: '' })}><X size={13} /></button>}
        </label>
        <SelectChip icon={<FolderKanban size={14} />} label="Project" allLabel="Mọi project" value={f.projectId} onChange={v => set({ projectId: v })} width={240}
          options={(projects ?? []).map(p => ({ value: p.id, label: p.name }))} />
        <SelectChip icon={<CircleDashed size={14} />} label="Trạng thái" allLabel="Mọi nhóm trạng thái" value={f.stateGroup} onChange={v => set({ stateGroup: v })}
          options={STATE_GROUPS.map(g => ({ value: g.value, label: g.label, icon: <StateIcon group={g.value} color={g.color} size={14} /> }))} />
        <SelectChip icon={<Flag size={14} />} label="Ưu tiên" allLabel="Mọi độ ưu tiên" value={f.priority} onChange={v => set({ priority: v })}
          options={['Urgent', 'High', 'Medium', 'Low', 'None'].map(p => ({ value: p, label: priorityMeta(p).label, icon: <PriorityIcon value={p} /> }))} />
        <SelectChip icon={<ArrowUpDown size={14} />} label="Sắp xếp" value={f.sort} onChange={v => set({ sort: v })} options={SORTS} />
        {filtered && (
          <button type="button" className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[12.5px] font-medium text-dntu-600 transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950"
            onClick={() => set({ projectId: '', stateGroup: '', priority: '', q: '' })}><X size={13} /> Xóa lọc</button>
        )}
      </div>

      {/* bảng */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cx(GRID, 'sticky top-0 z-[1] hidden border-b border-app bg-app px-6 py-2 text-[11px] font-semibold uppercase tracking-wide text-3')}>
          <span>Mã</span><span>Tiêu đề</span><span>Project</span><span>Trạng thái</span><span>Ưu tiên</span><span>Phụ trách</span><span className="text-right">Hạn</span>
        </div>

        {isLoading && Array.from({ length: 8 }).map((_, k) => (
          <div key={k} className="flex h-11 items-center gap-4 border-b border-app px-4 sm:px-6">
            <span className="h-3 w-12 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />
            <span className="h-3 animate-pulse rounded bg-ink-100 dark:bg-ink-800" style={{ width: `${30 + (k * 17) % 35}%` }} />
          </div>
        ))}

        {isError && (
          <EmptyState artwork="error" title="Không tải được danh sách công việc" hint="Kiểm tra kết nối rồi thử lại."
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => refetch()}>Thử lại</button>} />
        )}

        {!isLoading && !isError && !items.length && (
          <EmptyState artwork="empty" title={filtered ? 'Không có công việc nào khớp bộ lọc' : 'Workspace chưa có công việc nào'}
            hint={filtered ? 'Thử nới điều kiện lọc hoặc xóa lọc để xem tất cả.' : 'Tạo công việc trong một project để chúng xuất hiện ở đây.'} />
        )}

        {items.map(i => {
          const over = dueState(i.dueDate, i.stateGroup === 'Completed' || i.stateGroup === 'Cancelled') === 'over'
          const pr = priorityMeta(i.priority)
          return (
            <Link key={i.id} to={`/${slug}/projects/${i.projectId}/items/${i.id}`}
              className={cx(GRID, 'group block border-b border-app px-4 py-2.5 transition-colors hover:bg-ink-50 sm:px-6 md:h-11 md:py-0 dark:hover:bg-ink-800/40')}>
              <span className="hidden font-mono text-[11.5px] text-3 md:block">{i.key}</span>
              <span className="flex min-w-0 items-center gap-2">
                <span className="flex md:hidden"><StateIcon group={i.stateGroup} color={i.stateColor} size={14} /></span>
                <span className="truncate text-[13.5px] font-medium text-1 group-hover:text-dntu-700 dark:group-hover:text-dntu-200">{i.title}</span>
              </span>
              {/* meta gọn cho mobile */}
              <span className="mt-1 flex min-w-0 items-center gap-1.5 pl-[22px] text-[11.5px] text-3 md:hidden">
                <span className="shrink-0 font-mono">{i.key}</span><span>·</span><span className="truncate">{i.projectName}</span>
                {i.priority !== 'None' && <><span>·</span><span className="shrink-0" style={{ color: pr.color }}>{pr.label}</span></>}
                {i.dueDate && <><span>·</span><span className={cx('shrink-0 tabular-nums', over && 'font-semibold text-dntu-600')}>{fmtDate(i.dueDate)}</span></>}
              </span>
              <span className="hidden min-w-0 items-center gap-2 md:flex">
                <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: i.projectColor || 'var(--color-ink-400)' }} />
                <span className="truncate text-[12.5px] text-2">{i.projectName}</span>
              </span>
              <span className="hidden min-w-0 items-center gap-1.5 md:flex">
                <StateIcon group={i.stateGroup} color={i.stateColor} size={14} />
                <span className="truncate text-[12.5px] text-2">{i.stateName}</span>
              </span>
              <span className="hidden items-center gap-1.5 md:flex">
                {i.priority !== 'None' ? <><PriorityIcon value={i.priority} /><span className="text-[12.5px] text-2">{pr.label}</span></> : <span className="text-[12.5px] text-3">—</span>}
              </span>
              <span className="hidden items-center md:flex">
                {i.assignees.length ? (
                  <span className="flex -space-x-1.5" title={i.assignees.map(a => a.displayName).join(', ')}>
                    {i.assignees.slice(0, 3).map(a => <span key={a.id} className="rounded-full ring-2 ring-[var(--tw-surface)]"><Avatar name={a.displayName} src={a.avatarUrl} size={20} /></span>)}
                    {i.assignees.length > 3 && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink-100 text-[10px] font-semibold text-2 ring-2 ring-[var(--tw-surface)] dark:bg-ink-800">+{i.assignees.length - 3}</span>}
                  </span>
                ) : <span className="text-[12.5px] text-3">—</span>}
              </span>
              <span className={cx('hidden text-right text-[12.5px] tabular-nums md:block', over ? 'font-semibold text-dntu-600' : i.dueDate ? 'text-2' : 'text-3')}>
                {i.dueDate ? fmtDate(i.dueDate) : '—'}
              </span>
            </Link>
          )
        })}

        {total > PAGE_SIZE && (
          <div className="flex items-center justify-between gap-2 px-4 py-3 text-[12.5px] text-3 sm:px-6">
            <span>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} / {total} việc</span>
            <span className="flex items-center gap-1">
              <button type="button" className="btn btn-outline btn-sm h-7 px-1.5" aria-label="Trang trước" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={14} /></button>
              <span className="px-2 tabular-nums">Trang {page} / {pages}</span>
              <button type="button" className="btn btn-outline btn-sm h-7 px-1.5" aria-label="Trang sau" disabled={page >= pages} onClick={() => setPage(p => p + 1)}><ChevronRight size={14} /></button>
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
