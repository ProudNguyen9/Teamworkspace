import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { tw } from '../api'
import { useInfiniteQuery } from '@tanstack/react-query'
import {
  Activity as ActivityIcon, Archive, ArchiveRestore, ArrowRight, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, CircleDot, Flag, FolderKanban, MessageSquare, Pencil, Plus, Search, UserRound, X, XCircle,
  type LucideIcon,
} from 'lucide-react'
import { Avatar, EmptyState, SelectChip, Spinner, cx } from '../components/ui'
import { fmtActivityDate, priorityMeta } from '../lib/utils'
import type { WorkspaceActivityResponse } from '../api/generated'

type Row = WorkspaceActivityResponse & { itemTitle?: string | null; projectName?: string | null; projectColor?: string | null; oldDisplay?: string | null; newDisplay?: string | null }

const FILTERS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'created', label: 'Tạo mới' },
  { value: 'state', label: 'Trạng thái' },
  { value: 'commented', label: 'Bình luận' },
  { value: 'other', label: 'Khác' },
]
const kindOf = (a: Row) => a.action === 'created' ? 'created' : a.action === 'commented' ? 'commented' : a.field === 'state' ? 'state' : 'other'

function verb(a: Row) {
  if (a.action === 'created') return 'đã tạo'
  if (a.action === 'commented') return 'đã bình luận trong'
  if (a.action === 'archived') return 'đã lưu trữ'
  if (a.action === 'restored') return 'đã khôi phục'
  if (a.field === 'state') return 'đã đổi trạng thái của'
  if (a.field === 'assignees') return 'đã đổi người thực hiện của'
  if (a.field === 'priority') return 'đã đổi độ ưu tiên của'
  if (a.field === 'dueDate') return 'đã đổi hạn của'
  if (a.field === 'sprint') return 'đã đổi sprint của'
  if (a.field === 'title') return 'đã đổi tiêu đề của'
  if (a.field === 'description') return 'đã sửa mô tả của'
  return 'đã cập nhật'
}
const FIELD_LABEL: Record<string, string> = { state: 'Trạng thái', assignees: 'Phụ trách', priority: 'Ưu tiên', dueDate: 'Hạn', sprint: 'Sprint', title: 'Tiêu đề' }

/** huy hiệu nhỏ gắn ở góc avatar cho biết loại sự kiện */
function badgeOf(a: Row): { Icon: LucideIcon; color: string } {
  if (a.action === 'created') return { Icon: Plus, color: '#00a57d' }
  if (a.action === 'commented') return { Icon: MessageSquare, color: '#5d9cec' }
  if (a.action === 'archived') return { Icon: Archive, color: '#8a93a5' }
  if (a.action === 'restored') return { Icon: ArchiveRestore, color: '#8a93a5' }
  if (a.field === 'state') {
    const n = (a.newDisplay ?? '').toLowerCase()
    if (n.includes('hoàn thành')) return { Icon: CheckCircle2, color: '#00a57d' }
    if (n.includes('hủy')) return { Icon: XCircle, color: '#e5484d' }
    return { Icon: CircleDot, color: '#f5a524' }
  }
  if (a.field === 'priority') return { Icon: Flag, color: '#e8833a' }
  if (a.field === 'dueDate') return { Icon: CalendarClock, color: '#8b5cf6' }
  if (a.field === 'assignees') return { Icon: UserRound, color: '#0e7490' }
  return { Icon: Pencil, color: '#8a93a5' }
}

function showValue(a: Row, v?: string | null, display?: string | null): ReactNode {
  if (a.field === 'priority') return v ? priorityMeta(v).label : 'Không'
  if (a.field === 'dueDate') return v && v !== 'set' ? fmtActivityDate(v) : 'Không có'
  return display ?? v ?? 'Trống'
}

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function dayLabel(d: Date) {
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const diff = Math.round((+t0 - +new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000)
  if (diff === 0) return 'Hôm nay'
  if (diff === 1) return 'Hôm qua'
  const wd = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][d.getDay()]
  return `${wd}, ${d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}`
}

/* ---------- bản đồ nhiệt hoạt động (màu GitHub) ---------- */
const WEEKS = 32
const PITCH = 17
const HEAT = [
  'bg-[#ebedf0] dark:bg-[#161b22]', 'bg-[#9be9a8] dark:bg-[#0e4429]', 'bg-[#40c463] dark:bg-[#006d32]', 'bg-[#30a14e] dark:bg-[#26a641]', 'bg-[#216e39] dark:bg-[#39d353]',
]
function Heatmap({ rows, day, onPick }: { rows: Row[]; day: string; onPick: (k: string) => void }) {
  const { cols, max, months } = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of rows) { const k = dayKey(new Date(a.createdAt)); counts.set(k, (counts.get(k) ?? 0) + 1) }
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7) - 7 * (WEEKS - 1))
    const cols = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => {
      const dt = new Date(monday); dt.setDate(monday.getDate() + w * 7 + d)
      return { dt, key: dayKey(dt), n: counts.get(dayKey(dt)) ?? 0, future: dt > today }
    }))
    const months: { w: number; label: string }[] = []
    cols.forEach((c, w) => { if (w === 0 || c[0].dt.getMonth() !== cols[w - 1][0].dt.getMonth()) months.push({ w, label: `Th${c[0].dt.getMonth() + 1}` }) })
    return { cols, max: Math.max(1, ...[...counts.values()]), months }
  }, [rows])
  const level = (n: number) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)))

  return (
    <div className="min-w-0">
      <div className="relative mb-1 flex h-4 text-[10.5px] text-2" style={{ paddingLeft: 26 }}>
        {months.map(m => <span key={m.w} className="absolute" style={{ left: 26 + m.w * PITCH }}>{m.label}</span>)}
      </div>
      <div className="flex gap-[3px]">
        <div className="mr-1 flex w-[22px] flex-col justify-between py-px text-[10px] text-2">
          {['T2', '', 'T4', '', 'T6', '', 'CN'].map((l, i) => <span key={i} className="h-[14px] leading-[14px]">{l}</span>)}
        </div>
        <div className="relative flex gap-[3px]">
          {cols.map((c, w) => (
            <div key={w} className="flex flex-col gap-[3px]">
              {c.map(cell => cell.future
                ? <span key={cell.key} className="h-[14px] w-[14px]" />
                : <button key={cell.key} type="button" title={`${cell.n} hoạt động · ${cell.dt.toLocaleDateString('vi-VN')}`} onClick={() => cell.n && onPick(day === cell.key ? '' : cell.key)}
                    className={cx('h-[14px] w-[14px] rounded-[3px] outline outline-1 -outline-offset-1 outline-black/5 transition-transform hover:scale-125 dark:outline-white/5', HEAT[level(cell.n)], day === cell.key && 'ring-2 ring-ink-900 ring-offset-1 dark:ring-ink-100', !cell.n && 'cursor-default')} />)}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[10.5px] text-2">
        Ít {HEAT.map((b, i) => <span key={i} className={cx('h-[11px] w-[11px] rounded-[3px] outline outline-1 -outline-offset-1 outline-black/5 dark:outline-white/5', b)} />)} Nhiều
      </div>
    </div>
  )
}

/** 1 … 4 5 [6] 7 8 … 20 */
function pageList(cur: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const out: (number | '…')[] = [1]
  const from = Math.max(2, cur - 1), to = Math.min(total - 1, cur + 1)
  if (from > 2) out.push('…')
  for (let i = from; i <= to; i++) out.push(i)
  if (to < total - 1) out.push('…')
  out.push(total)
  return out
}

// Nhật ký hoạt động toàn workspace — audit trail
export function ActivityPage() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const [kind, setKind] = useState('all')
  const [project, setProject] = useState('')
  const [day, setDay] = useState('')
  const [text, setText] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const q = useInfiniteQuery({
    queryKey: ['ws-activity', slug],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => tw.getApiV1WorkspacesSlugActivity(slug, { page: pageParam }) as Promise<Row[]>,
    getNextPageParam: (last, all) => (last.length >= 50 ? all.length + 1 : undefined),
  })
  /* nạp dần toàn bộ (tối đa 1000 sự kiện) để tìm kiếm, bản đồ nhiệt và phân trang chạy trên đủ dữ liệu */
  useEffect(() => { if (q.hasNextPage && !q.isFetchingNextPage && (q.data?.pages.length ?? 0) < 20) void q.fetchNextPage() }, [q.hasNextPage, q.isFetchingNextPage, q.data?.pages.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo(() => (q.data?.pages.flat() ?? []) as Row[], [q.data])
  const projects = useMemo(() => {
    const m = new Map<string, { name: string; color: string }>()
    for (const a of all) if (a.projectId && a.projectName) m.set(a.projectId, { name: a.projectName, color: a.projectColor ?? '#8a93a5' })
    return [...m.entries()]
  }, [all])
  const scoped = all.filter(a => !project || a.projectId === project)
  const needle = text.trim().toLowerCase()
  const matches = (a: Row) => !needle || [a.actor, a.itemKey, a.itemTitle, a.projectName, a.oldDisplay ?? a.oldValue, a.newDisplay ?? a.newValue].some(v => (v ?? '').toLowerCase().includes(needle))
  const filtered = scoped.filter(a => (kind === 'all' || kindOf(a) === kind) && (!day || dayKey(new Date(a.createdAt)) === day) && matches(a))
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const cur = Math.min(page, pages)
  const rows = filtered.slice((cur - 1) * pageSize, cur * pageSize)
  const counts = (k: string) => scoped.filter(a => k === 'all' || kindOf(a) === k).length
  const people = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of scoped) m.set(a.actor, (m.get(a.actor) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [scoped])

  const groups = useMemo(() => {
    const g: { label: string; rows: Row[] }[] = []
    for (const a of rows) {
      const label = dayLabel(new Date(a.createdAt))
      const last = g[g.length - 1]
      if (last && last.label === label) last.rows.push(a)
      else g.push({ label, rows: [a] })
    }
    return g
  }, [rows])

  if (q.isLoading) return <div className="flex h-full items-center justify-center"><Spinner size={26} /></div>

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 pb-14 pt-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-1"><ActivityIcon size={20} className="text-dntu-600" /> Hoạt động</h1>
          <p className="mt-0.5 text-[13px] text-2">Mọi thay đổi trên công việc trong các project bạn có quyền xem.</p>
        </div>
        {projects.length > 1 && (
          <SelectChip outline icon={<FolderKanban size={14} />} label="Project" value={project} onChange={v => { setProject(v); setPage(1) }} allLabel="Tất cả project" width={230}
            options={projects.map(([id, p]) => ({ value: id, label: p.name, icon: <span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} /> }))} />
        )}
      </div>

      <div className="mb-5 grid gap-3 lg:grid-cols-[1fr_270px]">
        <div className="card overflow-x-auto p-4" style={{ borderRadius: 6 }}>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[13px] font-semibold text-1">{scoped.length} hoạt động gần đây</h2>
            <span className="text-[11.5px] text-2">{WEEKS} tuần gần nhất</span>
          </div>
          <Heatmap rows={scoped} day={day} onPick={k => { setDay(k); setPage(1) }} />
        </div>
        <div className="card p-4" style={{ borderRadius: 6 }}>
          <h2 className="mb-3 text-[13px] font-semibold text-1">Người hoạt động nhiều nhất</h2>
          <ul className="space-y-2.5">
            {people.map(([name, n]) => (
              <li key={name} className="flex items-center gap-2.5 text-[12.5px]">
                <Avatar name={name} size={26} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate font-medium text-1" title={name}>{name}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-1">{n}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-dntu-50 dark:bg-ink-800"><div className="h-full rounded-full bg-dntu-600" style={{ width: `${(n / people[0][1]) * 100}%` }} /></div>
                </div>
              </li>
            ))}
            {!people.length && <li className="text-[12.5px] text-2">Chưa có dữ liệu.</li>}
          </ul>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-app">
        <div role="tablist" className="flex min-w-0 items-center gap-5 overflow-x-auto">
          {FILTERS.map(f => (
            <button key={f.value} type="button" role="tab" aria-selected={kind === f.value} onClick={() => { setKind(f.value); setPage(1) }}
              className={cx('inline-flex shrink-0 items-center gap-1.5 border-b-2 pb-2 pt-1 text-[13px] font-medium transition-colors', kind === f.value ? 'border-dntu-600 text-1' : 'border-transparent text-2 hover:text-1')}>
              {f.label}<span className="tabular-nums text-[11.5px] text-2">{counts(f.value)}</span>
            </button>
          ))}
        </div>
        <label className="relative mb-1.5 ml-auto w-full sm:w-[260px]">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-2" />
          <input value={text} onChange={e => { setText(e.target.value); setPage(1) }} placeholder="Tìm người, mã việc, tiêu đề…" className="input h-8 py-0 pl-8 pr-7 text-[13px]" />
          {text && <button type="button" aria-label="Xóa tìm kiếm" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-2 hover:text-1" onClick={() => { setText(''); setPage(1) }}><X size={12} /></button>}
        </label>
        {day && (
          <button type="button" onClick={() => { setDay(''); setPage(1) }} className="mb-1.5 inline-flex items-center gap-1.5 rounded-md bg-dntu-50 px-2 py-1 text-[12px] font-medium text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200">
            Ngày {new Date(day + 'T00:00:00').toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })} <X size={12} />
          </button>
        )}
      </div>

      {!rows.length && <div className="card"><EmptyState title="Chưa có hoạt động" hint={all.length ? 'Không có hoạt động nào khớp bộ lọc.' : 'Mọi thay đổi trong workspace sẽ hiện ở đây.'} /></div>}

      <div className="space-y-6">
        {groups.map(g => (
          <section key={g.label}>
            <h2 className="mb-3 flex items-center gap-2 text-[12.5px] font-semibold text-1">{g.label}<span className="rounded bg-dntu-50 px-1.5 py-px text-[11px] font-semibold tabular-nums text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200">{g.rows.length}</span></h2>
            <ol className="relative ml-[12px] border-l border-dntu-200 dark:border-ink-700">
              {g.rows.map(a => {
                const changed = a.field && a.action !== 'created' && a.action !== 'commented' && ['state', 'assignees', 'priority', 'dueDate', 'sprint', 'title'].includes(a.field) && (a.oldValue != null || a.newValue != null)
                const { Icon: BIcon, color } = badgeOf(a)
                return (
                  <li key={a.id} className="relative pb-1.5 pl-9 last:pb-0">
                    <span className="absolute -left-[12px] top-2.5 rounded-full ring-4 ring-[var(--tw-surface)]">
                      <Avatar name={a.actor} size={24} />
                      <span className="absolute -bottom-1 -right-1 flex h-[13px] w-[13px] items-center justify-center rounded-full border-2 border-[var(--tw-surface)] text-white" style={{ background: color }}><BIcon size={7} strokeWidth={3} /></span>
                    </span>
                    <button type="button" onClick={() => a.projectId && nav(`/${slug}/projects/${a.projectId}/items/${a.itemId}`)}
                      className="flex w-full items-start gap-4 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] leading-snug text-1">
                          <b className="font-semibold text-1">{a.actor}</b> {verb(a)}{' '}
                          <span className="rounded bg-dntu-50 px-1.5 py-px font-mono text-[11.5px] font-semibold text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200">{a.itemKey}</span>
                          {a.itemTitle && <span className="font-medium text-1"> {a.itemTitle}</span>}
                        </div>
                        {changed && (
                          <div className="mt-1 text-[12.5px] text-2">
                            {FIELD_LABEL[a.field!]}:{' '}
                            {a.oldValue != null && <><span>{showValue(a, a.oldValue, a.oldDisplay)}</span> <ArrowRight size={11} className="mx-0.5 inline align-[-1px]" /> </>}
                            <span className="rounded px-1.5 py-px font-medium text-1" style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}>{showValue(a, a.newValue, a.newDisplay)}</span>
                          </div>
                        )}
                      </div>
                      <div className="shrink-0 pt-0.5 text-right text-[12px] tabular-nums text-2">{new Date(a.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</div>
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        ))}
      </div>

      {q.isFetchingNextPage || q.hasNextPage ? <p className="mt-4 flex items-center justify-center gap-2 text-[12px] text-2"><Spinner size={12} /> Đang nạp thêm hoạt động…</p> : null}

      {filtered.length > 0 && (
        <nav className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-app pt-4" aria-label="Phân trang">
          <div className="text-[12.5px] text-2">Hiển thị <b className="font-semibold tabular-nums text-1">{(cur - 1) * pageSize + 1}–{Math.min(cur * pageSize, filtered.length)}</b> trong <b className="font-semibold tabular-nums text-1">{filtered.length}</b> hoạt động</div>
          <div className="flex items-center gap-1">
            <button type="button" className="inline-flex h-8 w-8 items-center justify-center rounded-md text-2 transition-colors hover:bg-app disabled:opacity-40" disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Trang trước"><ChevronLeft size={16} /></button>
            {pageList(cur, pages).map((p, i) => p === '…'
              ? <span key={'e' + i} className="px-1 text-[13px] text-2">…</span>
              : <button key={p} type="button" onClick={() => setPage(p)} aria-current={p === cur ? 'page' : undefined}
                  className={cx('inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-[13px] font-medium tabular-nums transition-colors', p === cur ? 'bg-dntu-600 text-white' : 'text-2 hover:bg-app')}>{p}</button>)}
            <button type="button" className="inline-flex h-8 w-8 items-center justify-center rounded-md text-2 transition-colors hover:bg-app disabled:opacity-40" disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label="Trang sau"><ChevronRight size={16} /></button>
          </div>
          <SelectChip outline compact icon={<span className="text-[12px] text-2">Hiển thị</span>} label="Số dòng" value={String(pageSize)} onChange={v => { setPageSize(Number(v)); setPage(1) }} width={120}
            options={['25', '50', '100'].map(v => ({ value: v, label: v + ' dòng' }))} />
        </nav>
      )}
    </div>
  )
}
