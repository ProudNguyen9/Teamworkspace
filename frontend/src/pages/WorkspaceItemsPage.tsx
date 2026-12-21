import { useState } from 'react'
import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import { useParams, Link } from 'react-router-dom'
import { ArrowUpDown, Bookmark, BookmarkPlus, Check, ChevronDown, ChevronLeft, ChevronRight, CircleDashed, Download, FileJson, FileSpreadsheet, Flag, FolderKanban, Search, Trash2, X } from 'lucide-react'
import { Avatar, Dropdown, EmptyState, PriorityIcon, SelectChip, StateIcon, toast, cx } from '../components/ui'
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
      {/* thanh lọc */}
      <div className="flex flex-nowrap items-center gap-0.5 overflow-x-auto border-b border-app bg-surface px-3 py-2 sm:px-5">
        <label className="relative mr-1 flex h-8 w-44 min-w-[6.5rem] shrink items-center">
          <Search size={14} className="pointer-events-none absolute left-2.5 text-3" />
          <input className="no-focus-ring h-8 w-full rounded-md border border-app bg-surface pl-8 pr-7 text-[13px] text-1 outline-none transition-colors placeholder:text-3 hover:border-ink-300 focus:border-dntu-600 dark:hover:border-ink-600"
            placeholder="Tìm theo tiêu đề…" value={f.q} onChange={e => set({ q: e.target.value })} />
          {f.q && <button type="button" aria-label="Xóa tìm kiếm" className="absolute right-1.5 rounded p-0.5 text-3 hover:text-1" onClick={() => set({ q: '' })}><X size={13} /></button>}
        </label>
        <SelectChip compact icon={<FolderKanban size={14} />} label="Project" allLabel="Mọi project" value={f.projectId} onChange={v => set({ projectId: v })} width={240}
          options={(projects ?? []).map(p => ({ value: p.id, label: p.name }))} />
        <SelectChip compact icon={<CircleDashed size={14} />} label="Trạng thái" allLabel="Mọi nhóm trạng thái" value={f.stateGroup} onChange={v => set({ stateGroup: v })}
          options={STATE_GROUPS.map(g => ({ value: g.value, label: g.label, icon: <StateIcon group={g.value} color={g.color} size={14} /> }))} />
        <SelectChip compact icon={<Flag size={14} />} label="Ưu tiên" allLabel="Mọi độ ưu tiên" value={f.priority} onChange={v => set({ priority: v })}
          options={['Urgent', 'High', 'Medium', 'Low', 'None'].map(p => ({ value: p, label: priorityMeta(p).label, icon: <PriorityIcon value={p} /> }))} />
        <SelectChip compact icon={<ArrowUpDown size={14} />} label="Sắp xếp" value={f.sort} onChange={v => set({ sort: v })} options={SORTS} />
        {filtered && (
          <button type="button" title="Xóa lọc" className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 text-[12.5px] font-medium text-dntu-600 transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950"
            onClick={() => set({ projectId: '', stateGroup: '', priority: '', q: '' })}><X size={13} /><span className="max-2xl:hidden">Xóa lọc</span></button>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-0.5 pl-2">
          <span className="hidden text-[12.5px] tabular-nums text-3 2xl:inline">
            {isLoading ? 'Đang tải…' : `${total} việc`}
          </span>
          <Dropdown align="right" width={250} trigger={
            <button type="button" title="View đã lưu" className={ghostBtn}>
              <Bookmark size={14} className="text-3" /><span className="max-2xl:hidden">View đã lưu</span>
              {!!views?.length && <span className="rounded bg-dntu-50 px-1 text-[11px] font-semibold text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200">{views.length}</span>}
              <ChevronDown size={13} className="opacity-60" />
            </button>}>
            {close => (
              <div role="listbox">
                {!saveOpen ? (
                  <button type="button" className={cx('flex w-full items-center gap-2.5 rounded-[5px] px-2 py-1.5 text-left text-[13px] transition-colors', 'text-2 hover:bg-dntu-50 hover:text-1 dark:hover:bg-dntu-950')} onClick={() => setSaveOpen(true)}>
                    <span className="flex w-4 shrink-0 justify-center"><BookmarkPlus size={14} /></span>
                    <span className="min-w-0 flex-1 truncate">Lưu bộ lọc hiện tại…</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1 px-1 py-0.5">
                    <input className="input h-7 min-w-0 flex-1 py-0 text-[13px]" placeholder="Tên view" value={viewName} onChange={e => setViewName(e.target.value)} autoFocus
                      onKeyDown={e => { if (e.key === 'Enter') void saveView(); if (e.key === 'Escape') setSaveOpen(false) }} />
                    <button type="button" className="rounded p-1 text-dntu-600 hover:bg-dntu-50 dark:hover:bg-dntu-950" title="Lưu" onClick={() => void saveView()}><Check size={14} /></button>
                    <button type="button" className="rounded p-1 text-3 hover:bg-dntu-50 dark:hover:bg-dntu-950" title="Hủy" onClick={() => setSaveOpen(false)}><X size={14} /></button>
                  </div>
                )}
                <div className="my-1 border-t border-app" />
                {views?.length ? views.map(v => (
                  <div key={v.id} className="group flex items-center rounded-[5px] hover:bg-dntu-50 dark:hover:bg-dntu-950">
                    <button type="button" role="option" aria-selected={false} title={v.name}
                      className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 text-left text-[13px] text-2 transition-colors group-hover:text-1"
                      onClick={() => { close(); applyView(v) }}>
                      <span className="flex w-4 shrink-0 justify-center"><Bookmark size={14} /></span>
                      <span className="min-w-0 flex-1 truncate">{v.name}</span>
                    </button>
                    <button type="button" className="mr-1 rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 focus:opacity-100 group-hover:opacity-100" title="Xóa view" onClick={async () => {
                      try { await tw.deleteApiV1WorkspacesSlugViewsVid(slug, v.id); refetchViews() } catch { toast.err('Chỉ chủ view mới xóa được.') }
                    }}><Trash2 size={12} /></button>
                  </div>
                )) : <div className="px-2 py-1.5 text-[13px] text-3">Chưa có view nào.</div>}
              </div>
            )}
          </Dropdown>
          <Dropdown align="right" width={220} trigger={
            <button type="button" title="Xuất dữ liệu" className={ghostBtn}><Download size={14} className="text-3" /><span className="max-2xl:hidden">Xuất</span><ChevronDown size={13} className="opacity-60" /></button>}>
            {close => (
              <div role="listbox">
                <button type="button" className="flex w-full items-center gap-2.5 rounded-[5px] px-2 py-1.5 text-left text-[13px] text-2 transition-colors hover:bg-dntu-50 hover:text-1 dark:hover:bg-dntu-950" onClick={() => { close(); void exportAs('xlsx') }}>
                  <span className="flex w-4 shrink-0 justify-center"><FileSpreadsheet size={14} /></span><span className="min-w-0 flex-1 truncate">Excel (.xlsx) theo bộ lọc</span>
                </button>
                <button type="button" className="flex w-full items-center gap-2.5 rounded-[5px] px-2 py-1.5 text-left text-[13px] text-2 transition-colors hover:bg-dntu-50 hover:text-1 dark:hover:bg-dntu-950" onClick={() => { close(); void exportAs('json') }}>
                  <span className="flex w-4 shrink-0 justify-center"><FileJson size={14} /></span><span className="min-w-0 flex-1 truncate">JSON theo bộ lọc</span>
                </button>
              </div>
            )}
          </Dropdown>
        </div>
      </div>

      {/* bảng */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cx(GRID, 'sticky top-0 z-[1] hidden border-b border-dntu-700 bg-dntu-600 px-6 py-2 text-[11px] font-semibold uppercase tracking-wide text-white')}>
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
              className={cx(GRID, 'group block border-b border-app px-4 py-2.5 transition-colors hover:bg-dntu-50 sm:px-6 md:h-11 md:py-0 dark:hover:bg-dntu-950')}>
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
