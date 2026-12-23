import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlarmClock, BarChart3, Hourglass, TriangleAlert, Layers, CalendarClock, CircleCheck, Flag, GripVertical, Gauge, LineChart, ListChecks, PieChart, Settings2, Table2, Users, X, FolderKanban,
  type LucideIcon,
} from 'lucide-react'
import { tw } from '../api'
import { Avatar, Spinner, cx } from '../components/ui'
import { STATE_GROUPS } from '../lib/utils'

export interface Widget { i: string; type: string; title?: string; projectId?: string; metric?: string; x?: number; y?: number; w?: number; h?: number }
export interface ProjectLite { id: string; name: string; color: string }

export const COLS = 12
export const ROW = 26
export const KPI_METRICS = [
  { value: 'total', label: 'Tổng công việc' },
  { value: 'done', label: 'Đã hoàn thành' },
  { value: 'active', label: 'Đang thực hiện' },
  { value: 'overdue', label: 'Quá hạn' },
  { value: 'rate', label: 'Tỉ lệ hoàn thành' },
]

type TypeDef = { type: string; label: string; desc: string; Icon: LucideIcon; w: number; h: number; minW: number; minH: number; group: 'kpi' | 'chart' | 'list' }
export const WIDGET_TYPES: TypeDef[] = [
  { type: 'kpi', label: 'Chỉ số (KPI)', desc: 'Một con số quan trọng kèm xu hướng 8 tuần', Icon: Gauge, w: 3, h: 4, minW: 2, minH: 4, group: 'kpi' },
  { type: 'trend', label: 'Xu hướng theo tuần', desc: 'Đường cong mượt: tạo mới, hoàn thành, cập nhật', Icon: LineChart, w: 8, h: 9, minW: 4, minH: 6, group: 'chart' },
  { type: 'weekdays', label: 'Theo thứ trong tuần', desc: 'Cột ghép việc tạo mới và hoàn thành tuần này', Icon: BarChart3, w: 6, h: 10, minW: 4, minH: 7, group: 'chart' },
  { type: 'compare', label: 'Tuần này so với tuần trước', desc: 'Vùng gradient so sánh việc hoàn thành', Icon: LineChart, w: 6, h: 10, minW: 4, minH: 7, group: 'chart' },
  { type: 'target', label: 'Đến hạn so với thực tế', desc: 'Việc đến hạn và việc đã xong theo tháng', Icon: BarChart3, w: 6, h: 11, minW: 4, minH: 8, group: 'chart' },
  { type: 'stacked', label: 'Ưu tiên: xong và còn mở', desc: 'Cột chồng theo mức ưu tiên', Icon: BarChart3, w: 6, h: 10, minW: 4, minH: 7, group: 'chart' },
  { type: 'ranking', label: 'Xếp hạng project', desc: 'Bảng project với thanh khối lượng và nhãn %', Icon: Table2, w: 6, h: 10, minW: 4, minH: 6, group: 'list' },
  { type: 'state', label: 'Cơ cấu trạng thái', desc: 'Biểu đồ tròn theo nhóm trạng thái', Icon: PieChart, w: 4, h: 9, minW: 3, minH: 6, group: 'chart' },
  { type: 'priority', label: 'Cơ cấu ưu tiên', desc: 'Số việc theo mức ưu tiên', Icon: Flag, w: 4, h: 8, minW: 3, minH: 6, group: 'chart' },
  { type: 'workload', label: 'Khối lượng theo người', desc: 'Việc đang mở của từng thành viên', Icon: Users, w: 4, h: 9, minW: 3, minH: 5, group: 'chart' },
  { type: 'projects', label: 'Tiến độ các project', desc: 'Phần trăm hoàn thành từng project', Icon: FolderKanban, w: 4, h: 9, minW: 3, minH: 5, group: 'chart' },
  { type: 'recent', label: 'Công việc mới cập nhật', desc: 'Bảng công việc thay đổi gần nhất', Icon: Table2, w: 12, h: 10, minW: 6, minH: 6, group: 'list' },
  { type: 'overdue', label: 'Việc quá hạn', desc: 'Danh sách việc đã trễ hạn', Icon: AlarmClock, w: 4, h: 9, minW: 3, minH: 4, group: 'list' },
  { type: 'upcoming', label: 'Sắp đến hạn', desc: 'Việc đến hạn trong 7 ngày tới', Icon: CalendarClock, w: 4, h: 9, minW: 3, minH: 4, group: 'list' },
  { type: 'stat', label: 'Thẻ số liệu', desc: 'Tổng, đang làm, đã xong dạng thanh', Icon: BarChart3, w: 4, h: 5, minW: 3, minH: 4, group: 'kpi' },
  { type: 'progress', label: 'Tiến độ', desc: 'Vòng đo phần trăm hoàn thành', Icon: CircleCheck, w: 4, h: 7, minW: 3, minH: 5, group: 'kpi' },
]
export const typeOf = (t: string) => WIDGET_TYPES.find(x => x.type === t) ?? WIDGET_TYPES[0]

const STATE_COLORS: Record<string, string> = { Backlog: '#b4bac6', Unstarted: '#5d9cec', Started: '#f5a524', Completed: '#00a57d', Cancelled: '#e5484d' }
const PRIORITY_ROWS: [string, string, string][] = [['urgent', 'Khẩn cấp', '#e5484d'], ['high', 'Cao', '#e8833a'], ['medium', 'Trung bình', '#f5a524'], ['low', 'Thấp', '#5d9cec'], ['none', 'Không', '#b4bac6']]
const GREEN = '#00a57d', BLUE = '#5d9cec'

/* ---------- dữ liệu ---------- */
type Item = any
const isOpen = (i: Item) => i.stateGroup !== 'Completed' && i.stateGroup !== 'Cancelled'
const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
const weekStart = (d: Date) => { const x = startOfDay(d); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); return x }

/** 8 tuần gần nhất (cũ -> mới): số việc tạo mới / hoàn thành (theo ngày hoàn thành) */
function weekly(items: Item[], n = 8) {
  const cur = weekStart(new Date())
  const starts = Array.from({ length: n }, (_, k) => { const d = new Date(cur); d.setDate(d.getDate() - 7 * (n - 1 - k)); return d })
  const idx = (iso?: string) => { if (!iso) return -1; const t = +weekStart(new Date(iso)); return starts.findIndex(s => +s === t) }
  const created = starts.map(() => 0), done = starts.map(() => 0)
  for (const i of items) {
    const c = idx(i.createdAt); if (c >= 0) created[c]++
    if (i.stateGroup === 'Completed') { const d = idx(i.completedAt ?? i.updatedAt); if (d >= 0) done[d]++ }
  }
  return { starts, created, done }
}

function stats(items: Item[]) {
  const today = startOfDay()
  const dueOf = (i: Item) => (i.dueDate ? new Date(i.dueDate) : null)
  const overdue = items.filter(i => isOpen(i) && dueOf(i) && dueOf(i)! < today).sort((a, b) => +dueOf(a)! - +dueOf(b)!)
  const upcoming = items.filter(i => isOpen(i) && dueOf(i) && dueOf(i)! >= today && dueOf(i)! <= new Date(+today + 7 * 86400000)).sort((a, b) => +dueOf(a)! - +dueOf(b)!)
  const total = items.length
  const done = items.filter(i => i.stateGroup === 'Completed').length
  const started = items.filter(i => i.stateGroup === 'Started').length
  return { today, overdue, upcoming, total, done, started, open: items.filter(isOpen).length }
}

/* ---------- đo kích thước phần tử ---------- */
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current; if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el); setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

/* ---------- khung widget ---------- */
export function WidgetCard({ slug, w, projects, scopeProject, editing, onEdit, onRemove }: {
  slug: string; w: Widget; projects: ProjectLite[]; scopeProject: string; editing: boolean; onEdit: () => void; onRemove: () => void
}) {
  const t = typeOf(w.type)
  const projectId = w.projectId || scopeProject || ''
  const allProjects = w.type === 'projects'
  const { data, isLoading } = useQuery({
    queryKey: ['widget-items', slug, allProjects ? '' : projectId],
    queryFn: () => tw.getApiV1WorkspacesSlugItems(slug, { ...(!allProjects && projectId ? { projectId } : {}), pageSize: 200 }),
  })
  const items: Item[] = (data as any)?.items ?? []
  const proj = projectId && !allProjects ? projects.find(p => p.id === projectId) : undefined
  const s = stats(items)
  const count = w.type === 'overdue' ? s.overdue.length : w.type === 'upcoming' ? s.upcoming.length : null
  const bare = w.type === 'kpi'
  if (bare) return <KpiCard w={w} items={items} loading={isLoading} editing={editing} onEdit={onEdit} onRemove={onRemove} />

  const title = w.title ?? (bare ? KPI_METRICS.find(m => m.value === (w.metric ?? 'total'))?.label : t.label)
  const scopeName = allProjects ? 'Mọi project' : proj?.name

  return (
    <div className="card flex h-full flex-col overflow-hidden" style={{ borderRadius: 4, boxShadow: '0 1px 3px rgba(16,24,40,.06)' }}>
      <div className="flex shrink-0 items-center gap-2 px-5 pt-4">
        {editing && <span className="dash-handle -ml-1.5 cursor-grab text-3 hover:text-1 active:cursor-grabbing" title="Kéo để di chuyển" data-ai-drag={`Widget: ${title ?? w.type}`} data-ai-drag-hint={`dx, dy; vị trí cột ${w.x ?? 0}, hàng ${w.y ?? 0}`}><GripVertical size={15} /></span>}
        <span className="min-w-0 truncate text-[15px] font-semibold text-1">{title}</span>
        {count != null && count > 0 && <span className={cx('rounded px-1.5 py-px text-[11px] font-semibold tabular-nums', w.type === 'overdue' ? 'bg-dntu-600 text-white' : 'bg-ink-100 text-2 dark:bg-ink-800')}>{count}</span>}
        <span className="flex-1" />
        {editing ? (<>
          <button type="button" className="rounded p-1 text-3 hover:bg-app hover:text-1" title="Cấu hình" onClick={onEdit}><Settings2 size={14} /></button>
          <button type="button" className="rounded p-1 text-3 hover:bg-dntu-50 hover:text-dntu-600 dark:hover:bg-dntu-950" title="Gỡ widget" onClick={onRemove}><X size={14} /></button>
        </>) : scopeName && (
          <span className="flex min-w-0 max-w-[50%] items-center gap-1.5 text-[11.5px] text-3">
            {proj && <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: proj.color }} />}<span className="truncate">{scopeName}</span>
          </span>
        )}
      </div>
      <div className={cx('min-h-0 flex-1', w.type === 'recent' ? 'mt-2.5 overflow-hidden border-t border-app' : 'overflow-y-auto px-5 pb-4', w.type !== 'recent' && 'pt-3')}>
        {isLoading ? <div className="flex h-full items-center justify-center"><Spinner size={18} /></div> : (<>
          {w.type === 'kpi' && <KpiBody metric={w.metric ?? 'total'} items={items} />}
          {w.type === 'trend' && <TrendLines items={items} />}
          {w.type === 'weekdays' && <WeekdayBars items={items} />}
          {w.type === 'compare' && <CompareArea items={items} />}
          {w.type === 'target' && <TargetBars items={items} />}
          {w.type === 'stacked' && <StackedPriority items={items} />}
          {w.type === 'ranking' && <RankingTable items={items} projects={projects} />}
          {w.type === 'state' && <StateDonut items={items} total={s.total} />}
          {w.type === 'priority' && <PriorityBars items={items} total={s.total} />}
          {w.type === 'workload' && <WorkloadBars items={items} />}
          {w.type === 'projects' && <ProjectBars items={items} projects={projects} />}
          {w.type === 'recent' && <RecentTable slug={slug} items={items} />}
          {w.type === 'overdue' && <ItemList slug={slug} items={s.overdue} today={s.today} tone="late" empty="Không có việc quá hạn" />}
          {w.type === 'upcoming' && <ItemList slug={slug} items={s.upcoming} today={s.today} tone="soon" empty="Không có việc đến hạn trong 7 ngày" />}
          {w.type === 'stat' && <StatBody total={s.total} started={s.started} done={s.done} />}
          {w.type === 'progress' && <GaugeBody total={s.total} started={s.started} done={s.done} />}
        </>)}
      </div>
    </div>
  )
}

/* ---------- KPI: thẻ theo kiểu thẻ project ---------- */
const KPI_STYLE: Record<string, { color: string; Icon: LucideIcon }> = {
  total: { color: '#5d9cec', Icon: Layers }, done: { color: '#00a57d', Icon: CircleCheck }, active: { color: '#f5a524', Icon: Hourglass },
  overdue: { color: '#ab1f24', Icon: TriangleAlert }, rate: { color: '#0e7490', Icon: Gauge },
}
function KpiCard({ w, items, loading, editing, onEdit, onRemove }: { w: Widget; items: Item[]; loading: boolean; editing: boolean; onEdit: () => void; onRemove: () => void }) {
  const metric = w.metric ?? 'total'
  const s = stats(items)
  const rate = s.total ? Math.round((s.done / s.total) * 100) : 0
  const pctOf = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
  const cfg: Record<string, { value: string; sub: string; pct: number }> = {
    total: { value: String(s.total), sub: `${s.open} đang mở`, pct: rate },
    done: { value: String(s.done), sub: `${rate}% tổng công việc`, pct: rate },
    active: { value: String(s.started), sub: `${s.open - s.started} chưa bắt đầu`, pct: pctOf(s.started, s.open) },
    overdue: { value: String(s.overdue.length), sub: `${s.upcoming.length} sắp đến hạn`, pct: pctOf(s.overdue.length, s.open) },
    rate: { value: `${rate}%`, sub: `${s.done}/${s.total} công việc`, pct: rate },
  }
  const c = cfg[metric] ?? cfg.total
  const st = KPI_STYLE[metric] ?? KPI_STYLE.total
  const title = w.title ?? KPI_METRICS.find(m => m.value === metric)?.label
  return (
    <div className="group flex h-full flex-col rounded-[4px] border bg-surface px-4 py-3.5 shadow-[0_1px_2px_rgb(14_16_19/0.05)]"
      style={{ borderColor: `color-mix(in srgb, ${st.color} 55%, transparent)` }}>
      <div className="flex items-center gap-2.5">
        {editing && <span className="dash-handle -ml-2 cursor-grab text-3 hover:text-1 active:cursor-grabbing" title="Kéo để di chuyển" data-ai-drag={`Widget: ${title ?? w.type}`} data-ai-drag-hint={`dx, dy; vị trí cột ${w.x ?? 0}, hàng ${w.y ?? 0}`}><GripVertical size={15} /></span>}
        <st.Icon size={16} strokeWidth={1.75} className="shrink-0" style={{ color: st.color }} />
        <h3 className="min-w-0 flex-1 truncate text-[13.5px] font-semibold leading-snug text-1">{title}</h3>
        {editing && (<>
          <button type="button" className="rounded p-1 text-3 hover:bg-app hover:text-1" title="Cấu hình" onClick={onEdit}><Settings2 size={14} /></button>
          <button type="button" className="rounded p-1 text-3 hover:bg-dntu-50 hover:text-dntu-600 dark:hover:bg-dntu-950" title="Gỡ widget" onClick={onRemove}><X size={14} /></button>
        </>)}
      </div>
      {loading ? <div className="flex flex-1 items-center justify-center"><Spinner size={16} /></div> : (<>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[30px] font-semibold leading-none tracking-tight tabular-nums" style={{ fontVariantNumeric: 'lining-nums tabular-nums', color: metric === 'overdue' && s.overdue.length ? st.color : undefined }}>{c.value}</span>
          <span className="min-w-0 truncate text-[12px] text-3">{c.sub}</span>
        </div>
        <div className="mt-auto flex items-center gap-2.5 pt-2">
          <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full rounded-full transition-all" style={{ width: `${c.pct}%`, background: st.color }} /></div>
          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-1">{c.pct}%</span>
        </div>
      </>)}
    </div>
  )
}

/* ---------- KPI (cũ) ---------- */
function KpiBody({ metric, items }: { metric: string; items: Item[] }) {
  const s = stats(items)
  const rate = s.total ? Math.round((s.done / s.total) * 100) : 0
  const cfg: Record<string, { value: string; sub: string }> = {
    total: { value: String(s.total), sub: `${s.open} đang mở` },
    done: { value: String(s.done), sub: `${rate}% tổng công việc` },
    active: { value: String(s.started), sub: `${s.open - s.started} chưa bắt đầu` },
    overdue: { value: String(s.overdue.length), sub: `${s.upcoming.length} sắp đến hạn trong 7 ngày` },
    rate: { value: `${rate}%`, sub: `${s.done}/${s.total} công việc` },
  }
  const c = cfg[metric] ?? cfg.total
  return (
    <div className="flex h-full flex-col justify-center pb-1">
      <div className={cx('font-display text-[32px] font-semibold leading-none tracking-tight', metric === 'overdue' && s.overdue.length ? 'text-dntu-600' : 'text-1')}>{c.value}</div>
      <div className="mt-1.5 truncate text-[12px] text-3">{c.sub}</div>
    </div>
  )
}

/* ---------- bộ biểu đồ: cột bo tròn, vùng gradient, đường cong mượt ---------- */
const C_BLUE = '#0095FF', C_GREEN = '#00E096', C_YELLOW = '#FFCF00', C_PURPLE = '#884DFF', C_RED = '#FF5A65', C_ORANGE = '#FF8F0D'
const dm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/** đường cong mượt (monotone cubic) đi qua các điểm, không bị vọt */
function smooth(p: readonly (readonly [number, number])[]) {
  const n = p.length
  if (n < 2) return ''
  const dx: number[] = [], m: number[] = []
  for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0]; m[i] = (p[i + 1][1] - p[i][1]) / dx[i] }
  const t: number[] = [m[0]]
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2
  t[n - 1] = m[n - 2]
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i] }
  }
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`
  for (let i = 0; i < n - 1; i++) {
    d += `C${(p[i][0] + dx[i] / 3).toFixed(1)} ${(p[i][1] + (t[i] * dx[i]) / 3).toFixed(1)} ${(p[i + 1][0] - dx[i] / 3).toFixed(1)} ${(p[i + 1][1] - (t[i + 1] * dx[i]) / 3).toFixed(1)} ${p[i + 1][0].toFixed(1)} ${p[i + 1][1].toFixed(1)}`
  }
  return d
}

type PlotCtx = { X: (k: number) => number; Y: (v: number) => number; slot: number; ih: number; padT: number; hover: number | null }
type Tip = { title: string; rows: { color: string; label: string; value: ReactNode }[] }
/** khung biểu đồ dùng chung: lưới, trục, rê chuột, chú giải nổi */
function Plot({ labels, top, render, tip, band }: { labels: string[]; top: number; render: (c: PlotCtx) => ReactNode; tip: (k: number) => Tip; band?: boolean }) {
  const [ref, size] = useSize<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const n = labels.length
  const padL = 38, padR = 10, padT = 12, padB = 28
  const W = Math.max(0, size.w), H = Math.max(0, size.h)
  const iw = W - padL - padR, ih = H - padT - padB, slot = iw / n
  const X = (k: number) => padL + slot * k + slot / 2
  const Y = (v: number) => padT + ih - (v / top) * ih
  const t = hover != null ? tip(hover) : null
  return (
    <div ref={ref} className="relative h-full min-h-[90px]" onMouseLeave={() => setHover(null)}>
      {W > 0 && H > 0 && (
        <svg width={W} height={H} className="block" onMouseMove={e => {
          const r = (e.currentTarget as SVGElement).getBoundingClientRect()
          const k = Math.floor((e.clientX - r.left - padL) / slot)
          setHover(k >= 0 && k < n ? k : null)
        }}>
          {[0, 1, 2, 3, 4].map(g => {
            const v = (top / 4) * g
            return <g key={g}><line x1={padL} x2={W - padR} y1={Y(v)} y2={Y(v)} stroke="currentColor" className="text-ink-200 dark:text-ink-700" strokeDasharray={g ? '2 5' : undefined} strokeWidth="1" />
              <text x={padL - 10} y={Y(v) + 3.5} textAnchor="end" className="fill-ink-500" fontSize="12" fontWeight="500">{Number.isInteger(v) ? v : v.toFixed(1)}</text></g>
          })}
          {band && hover != null && <rect x={padL + hover * slot + 3} y={padT} width={slot - 6} height={ih} rx="6" className="fill-ink-100 dark:fill-ink-800" opacity=".7" />}
          {!band && hover != null && <line x1={X(hover)} x2={X(hover)} y1={padT} y2={padT + ih} stroke={C_RED} strokeWidth="1" opacity=".5" />}
          {labels.map((l, k) => <text key={k} x={X(k)} y={H - 9} textAnchor="middle" className={hover === k ? 'fill-ink-800 dark:fill-ink-100' : 'fill-ink-500'} fontSize="12" fontWeight="500">{l}</text>)}
          {render({ X, Y, slot, ih, padT, hover })}
        </svg>
      )}
      {t && W > 0 && (
        <div className="pointer-events-none absolute top-0 z-[2] min-w-[124px] rounded-lg border border-app bg-surface px-3 py-2 text-[11.5px] shadow-lg"
          style={{ left: Math.min(Math.max(4, X(hover!) + 14), Math.max(4, W - 150)) }}>
          <div className="mb-1 font-semibold text-1">{t.title}</div>
          {t.rows.map(r => <div key={r.label} className="flex items-center gap-1.5 text-2"><span className="h-2 w-2 rounded-full" style={{ background: r.color }} />{r.label}<b className="ml-auto pl-4 tabular-nums text-1">{r.value}</b></div>)}
        </div>
      )}
    </div>
  )
}

/** chú giải ở dưới biểu đồ, có giá trị tổng */
function LegendBottom({ items }: { items: { color: string; label: string; value?: ReactNode }[] }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 pt-2.5">
      {items.map(i => (
        <span key={i.label} className="inline-flex items-center gap-2 text-[13px] font-medium text-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: i.color }} />{i.label}
          {i.value != null && <b className="text-[14px] font-semibold tabular-nums text-1">{i.value}</b>}
        </span>
      ))}
    </div>
  )
}

function roundBar(cx: number, bw: number, y0: number, h: number, color: string, key: string, r = 7) {
  if (h <= 0) return <rect key={key} x={cx - bw / 2} y={y0 - 2} width={bw} height={2} rx="1" fill={color} opacity=".3" />
  const rr = Math.min(r, h, bw / 2)
  return <path key={key} d={`M${cx - bw / 2} ${y0} V${y0 - h + rr} Q${cx - bw / 2} ${y0 - h} ${cx - bw / 2 + rr} ${y0 - h} H${cx + bw / 2 - rr} Q${cx + bw / 2} ${y0 - h} ${cx + bw / 2} ${y0 - h + rr} V${y0} Z`} fill={color} />
}

function niceTop(max: number) { return Math.max(4, Math.ceil(max / 4) * 4) }

function byWeekday(items: Item[], weekOffset: number) {
  const base = weekStart(new Date()); base.setDate(base.getDate() + 7 * weekOffset)
  const end = new Date(base); end.setDate(end.getDate() + 7)
  const created = Array(7).fill(0), done = Array(7).fill(0)
  const idx = (iso?: string) => { if (!iso) return -1; const d = new Date(iso); return d >= base && d < end ? (d.getDay() + 6) % 7 : -1 }
  for (const i of items) {
    const c = idx(i.createdAt); if (c >= 0) created[c]++
    if (i.stateGroup === 'Completed') { const d = idx(i.completedAt ?? i.updatedAt); if (d >= 0) done[d]++ }
  }
  return { created, done }
}
function byMonth(items: Item[], n = 7) {
  const now = new Date()
  const months = Array.from({ length: n }, (_, k) => new Date(now.getFullYear(), now.getMonth() - (n - 1 - k), 1))
  const key = (d: Date) => d.getFullYear() * 12 + d.getMonth()
  const keys = months.map(key)
  const due = months.map(() => 0), ok = months.map(() => 0)
  for (const i of items) {
    if (!i.dueDate) continue
    const k = keys.indexOf(key(new Date(i.dueDate)))
    if (k < 0) continue
    due[k]++
    if (i.stateGroup === 'Completed') ok[k]++
  }
  return { months, due, ok }
}

/* ---------- xu hướng: ba đường cong mượt ---------- */
function TrendLines({ items }: { items: Item[] }) {
  const wk = weekly(items)
  const top = niceTop(Math.max(...wk.created, ...wk.done))
  const gid = useRef(`t${Math.random().toString(36).slice(2, 8)}`).current
  const series = [
    { name: 'Tạo mới', color: C_BLUE, data: wk.created, id: `${gid}a` }, { name: 'Hoàn thành', color: C_GREEN, data: wk.done, id: `${gid}b` },
  ]
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <Plot labels={wk.starts.map(dm)} top={top} tip={k => ({ title: `Tuần từ ${dm(wk.starts[k])}`, rows: series.map(s => ({ color: s.color, label: s.name, value: s.data[k] })) })}
          render={({ X, Y, hover }) => {
            const pts = (a: number[]) => a.map((v, k) => [X(k), Y(v)] as const)
            return (<>
              <defs>
                {series.map(s => <linearGradient key={s.id} id={s.id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.color} stopOpacity=".24" /><stop offset="1" stopColor={s.color} stopOpacity="0" /></linearGradient>)}
              </defs>
              {series.map(s => <path key={`a${s.name}`} d={`${smooth(pts(s.data))} L${X(s.data.length - 1)} ${Y(0)} L${X(0)} ${Y(0)} Z`} fill={`url(#${s.id})`} />)}
              {series.map(s => <path key={s.name} d={smooth(pts(s.data))} fill="none" stroke={s.color} strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />)}
              {series.map(s => s.data.map((v, k) => <circle key={s.name + k} cx={X(k)} cy={Y(v)} r={hover === k ? 5 : 3} fill="#fff" stroke={s.color} strokeWidth={hover === k ? 2.5 : 2} />))}
            </>)
          }} />
      </div>
      <LegendBottom items={series.map(s => ({ color: s.color, label: s.name, value: s.data.reduce((a, b) => a + b, 0) }))} />
    </div>
  )
}

/* ---------- cột ghép theo thứ trong tuần ---------- */
function WeekdayBars({ items }: { items: Item[] }) {
  const d = byWeekday(items, 0)
  const top = niceTop(Math.max(...d.created, ...d.done))
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <Plot band labels={DAY_LABELS} top={top} tip={k => ({ title: `Thứ ${k === 6 ? 'Chủ nhật' : k + 2}`, rows: [{ color: C_BLUE, label: 'Tạo mới', value: d.created[k] }, { color: C_GREEN, label: 'Hoàn thành', value: d.done[k] }] })}
          render={({ X, Y, slot }) => {
            const bw = Math.max(8, Math.min(24, slot * 0.26))
            return <>{d.created.map((v, k) => (<g key={k}>{roundBar(X(k) - bw / 2 - 2, bw, Y(0), Y(0) - Y(v), C_BLUE, 'c' + k)}{roundBar(X(k) + bw / 2 + 2, bw, Y(0), Y(0) - Y(d.done[k]), C_GREEN, 'd' + k)}</g>))}</>
          }} />
      </div>
      <LegendBottom items={[{ color: C_BLUE, label: 'Tạo mới', value: d.created.reduce((a, b) => a + b, 0) }, { color: C_GREEN, label: 'Hoàn thành', value: d.done.reduce((a, b) => a + b, 0) }]} />
    </div>
  )
}

/* ---------- vùng gradient so sánh tuần này / tuần trước ---------- */
function CompareArea({ items }: { items: Item[] }) {
  const cur = byWeekday(items, 0).done, prev = byWeekday(items, -1).done
  const top = niceTop(Math.max(...cur, ...prev))
  const gid = useRef(`g${Math.random().toString(36).slice(2, 8)}`).current
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <Plot labels={DAY_LABELS} top={top} tip={k => ({ title: `Thứ ${k === 6 ? 'Chủ nhật' : k + 2}`, rows: [{ color: C_GREEN, label: 'Tuần này', value: cur[k] }, { color: C_BLUE, label: 'Tuần trước', value: prev[k] }] })}
          render={({ X, Y, hover }) => {
            const pts = (a: number[]) => a.map((v, k) => [X(k), Y(v)] as const)
            const area = (a: number[]) => `${smooth(pts(a))} L${X(a.length - 1)} ${Y(0)} L${X(0)} ${Y(0)} Z`
            return (<>
              <defs>
                <linearGradient id={`${gid}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C_BLUE} stopOpacity=".28" /><stop offset="1" stopColor={C_BLUE} stopOpacity="0" /></linearGradient>
                <linearGradient id={`${gid}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C_GREEN} stopOpacity=".28" /><stop offset="1" stopColor={C_GREEN} stopOpacity="0" /></linearGradient>
              </defs>
              <path d={area(prev)} fill={`url(#${gid}b)`} /><path d={smooth(pts(prev))} fill="none" stroke={C_BLUE} strokeWidth="2.5" strokeLinecap="round" />
              <path d={area(cur)} fill={`url(#${gid}g)`} /><path d={smooth(pts(cur))} fill="none" stroke={C_GREEN} strokeWidth="2.5" strokeLinecap="round" />
              {hover != null && <><circle cx={X(hover)} cy={Y(prev[hover])} r="4.5" fill="#fff" stroke={C_BLUE} strokeWidth="2.5" /><circle cx={X(hover)} cy={Y(cur[hover])} r="4.5" fill="#fff" stroke={C_GREEN} strokeWidth="2.5" /></>}
            </>)
          }} />
      </div>
      <LegendBottom items={[{ color: C_BLUE, label: 'Tuần trước', value: prev.reduce((a, b) => a + b, 0) }, { color: C_GREEN, label: 'Tuần này', value: cur.reduce((a, b) => a + b, 0) }]} />
    </div>
  )
}

/* ---------- đến hạn so với thực tế ---------- */
function TargetBars({ items }: { items: Item[] }) {
  const m = byMonth(items)
  const top = niceTop(Math.max(...m.due, ...m.ok))
  const due = m.due.reduce((a, b) => a + b, 0), ok = m.ok.reduce((a, b) => a + b, 0)
  const row = (color: string, title: string, sub: string, value: number) => (
    <div className="flex items-center gap-3">
      <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: color }} />
      <div className="min-w-0 flex-1"><div className="text-[12.5px] font-semibold text-1">{title}</div><div className="text-[11.5px] text-3">{sub}</div></div>
      <b className="text-[15px] font-semibold tabular-nums" style={{ color }}>{value}</b>
    </div>
  )
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <Plot band labels={m.months.map(d => `T${d.getMonth() + 1}`)} top={top} tip={k => ({ title: `Tháng ${m.months[k].getMonth() + 1}/${m.months[k].getFullYear()}`, rows: [{ color: C_YELLOW, label: 'Đến hạn', value: m.due[k] }, { color: C_GREEN, label: 'Đã xong', value: m.ok[k] }] })}
          render={({ X, Y, slot }) => {
            const bw = Math.max(8, Math.min(24, slot * 0.26))
            return <>{m.due.map((v, k) => (<g key={k}>{roundBar(X(k) - bw / 2 - 2, bw, Y(0), Y(0) - Y(m.ok[k]), C_GREEN, 'o' + k)}{roundBar(X(k) + bw / 2 + 2, bw, Y(0), Y(0) - Y(v), C_YELLOW, 'd' + k)}</g>))}</>
          }} />
      </div>
      <div className="mt-3 space-y-2.5 border-t border-app pt-3">
        {row(C_GREEN, 'Đã xong', 'Việc có hạn, 7 tháng gần nhất', ok)}
        {row(C_YELLOW, 'Đến hạn', 'Tổng việc có hạn', due)}
      </div>
    </div>
  )
}

/* ---------- cột chồng theo mức ưu tiên ---------- */
function StackedPriority({ items }: { items: Item[] }) {
  const rows = PRIORITY_ROWS.map(([v, l]) => {
    const mine = items.filter(i => String(i.priority ?? 'none').toLowerCase() === v)
    const done = mine.filter(i => i.stateGroup === 'Completed').length
    return { l, done, open: mine.length - done }
  })
  const top = niceTop(Math.max(...rows.map(r => r.done + r.open)))
  const open = rows.reduce((a, r) => a + r.open, 0), done = rows.reduce((a, r) => a + r.done, 0)
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <Plot band labels={rows.map(r => r.l)} top={top} tip={k => ({ title: rows[k].l, rows: [{ color: C_GREEN, label: 'Đã xong', value: rows[k].done }, { color: C_BLUE, label: 'Còn mở', value: rows[k].open }] })}
          render={({ X, Y, slot }) => {
            const bw = Math.max(14, Math.min(48, slot * 0.5))
            return <>{rows.map((r, k) => (<g key={k}>
              {roundBar(X(k), bw, Y(0), Y(0) - Y(r.done), C_GREEN, 'd' + k, 0)}
              {roundBar(X(k), bw, Y(r.done), Y(0) - Y(r.open), C_BLUE, 'o' + k)}
            </g>))}</>
          }} />
      </div>
      <LegendBottom items={[{ color: C_BLUE, label: 'Còn mở', value: open }, { color: C_GREEN, label: 'Đã xong', value: done }]} />
    </div>
  )
}

/* ---------- bảng xếp hạng project: thanh độ phổ biến + nhãn % ---------- */
const RANK_COLORS = [C_BLUE, C_GREEN, C_PURPLE, C_ORANGE, C_RED, C_YELLOW]
function RankingTable({ items, projects }: { items: Item[]; projects: ProjectLite[] }) {
  const rows = projects.map(p => {
    const mine = items.filter(i => i.projectId === p.id)
    const done = mine.filter(i => i.stateGroup === 'Completed').length
    return { p, total: mine.length, done, pct: mine.length ? Math.round((done / mine.length) * 100) : 0 }
  }).filter(r => r.total > 0).sort((a, b) => b.total - a.total).slice(0, 8)
  if (!rows.length) return <EmptyBody text="Chưa có project nào có công việc" />
  const max = Math.max(1, ...rows.map(r => r.total))
  return (
    <table className="w-full border-collapse text-[12.5px]">
      <thead>
        <tr className="border-b border-app text-left text-[11.5px] font-medium text-3">
          <th className="w-8 pb-2 font-medium">#</th><th className="pb-2 font-medium">Project</th><th className="w-[34%] pb-2 font-medium">Khối lượng</th><th className="w-16 pb-2 text-right font-medium">Hoàn thành</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ p, total, pct }, k) => {
          const c = RANK_COLORS[k % RANK_COLORS.length]
          return (
            <tr key={p.id} className="border-b border-app last:border-b-0">
              <td className="py-3 tabular-nums text-3">{String(k + 1).padStart(2, '0')}</td>
              <td className="max-w-0 py-3 pr-3"><span className="block truncate font-medium text-1">{p.name}</span></td>
              <td className="py-3 pr-3"><div className="h-1.5 overflow-hidden rounded-full" style={{ background: `color-mix(in srgb, ${c} 20%, transparent)` }}><div className="h-full rounded-full" style={{ width: `${(total / max) * 100}%`, background: c }} /></div></td>
              <td className="py-3 text-right"><span className="inline-block min-w-[44px] rounded-md border px-1.5 py-0.5 text-center text-[11.5px] font-semibold tabular-nums" style={{ color: c, borderColor: c, background: `color-mix(in srgb, ${c} 10%, transparent)` }}>{pct}%</span></td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/* ---------- khối lượng theo người ---------- */
function WorkloadBars({ items }: { items: Item[] }) {
  const open = items.filter(isOpen)
  const map = new Map<string, { name: string; avatar?: string | null; n: number }>()
  for (const i of open) {
    const list: any[] = i.assignees?.length ? i.assignees : [{ id: '_', displayName: 'Chưa phân công' }]
    for (const a of list) { const e = map.get(a.id) ?? { name: a.displayName, avatar: a.avatarUrl, n: 0 }; e.n++; map.set(a.id, e) }
  }
  const rows = [...map.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 7)
  if (!rows.length) return <EmptyBody ok text="Không có việc đang mở" />
  const max = Math.max(1, ...rows.map(r => r[1].n))
  return (
    <ul className="space-y-2.5">
      {rows.map(([id, r]) => (
        <li key={id} className="flex items-center gap-2.5 text-[12.5px]">
          {id === '_' ? <span className="h-5 w-5 shrink-0 rounded-full border border-dashed border-ink-300" /> : <Avatar name={r.name} src={r.avatar} size={20} />}
          <span className="w-[120px] shrink-0 truncate text-2">{r.name}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full rounded-full" style={{ width: `${(r.n / max) * 100}%`, background: id === '_' ? '#b4bac6' : BLUE }} /></div>
          <span className="w-6 text-right font-semibold tabular-nums text-1">{r.n}</span>
        </li>
      ))}
    </ul>
  )
}

/* ---------- tiến độ các project (thanh chồng: xong / đang làm / còn lại) ---------- */
function ProjectBars({ items, projects }: { items: Item[]; projects: ProjectLite[] }) {
  const rows = projects.map(p => {
    const mine = items.filter(i => i.projectId === p.id)
    const done = mine.filter(i => i.stateGroup === 'Completed').length
    return { p, total: mine.length, done, pct: mine.length ? Math.round((done / mine.length) * 100) : 0 }
  }).filter(r => r.total > 0).sort((a, b) => b.total - a.total).slice(0, 7)
  if (!rows.length) return <EmptyBody text="Chưa có project nào có công việc" />
  return (
    <ul className="space-y-3">
      {rows.map(({ p, total, done, pct }) => (
        <li key={p.id}>
          <div className="mb-1 flex items-center gap-2 text-[12.5px]">
            <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: p.color }} />
            <span className="min-w-0 flex-1 truncate text-1">{p.name}</span>
            <span className="text-[11.5px] tabular-nums text-3">{done}/{total}</span>
            <span className="w-9 text-right font-semibold tabular-nums text-1">{pct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: p.color }} /></div>
        </li>
      ))}
    </ul>
  )
}

/* ---------- bảng công việc ---------- */
function RecentTable({ slug, items }: { slug: string; items: Item[] }) {
  const rows = [...items].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)).slice(0, 12)
  if (!rows.length) return <EmptyBody text="Chưa có công việc" />
  const today = startOfDay()
  return (
    <div className="h-full overflow-auto">
      <table className="w-full min-w-[520px] border-collapse text-[12.5px]">
        <thead className="sticky top-0 z-[1] bg-surface">
          <tr className="border-b border-app text-left text-[11px] font-semibold uppercase tracking-wide text-3">
            <th className="w-[80px] px-4 py-2">Mã</th><th className="px-2 py-2">Tiêu đề</th><th className="w-[130px] px-2 py-2">Trạng thái</th>
            <th className="w-[96px] whitespace-nowrap px-2 py-2">Phụ trách</th><th className="w-[84px] px-4 py-2 text-right">Hạn</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(i => {
            const late = i.dueDate && isOpen(i) && new Date(i.dueDate) < today
            return (
              <tr key={i.id} className="border-b border-app last:border-b-0 transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950">
                <td className="px-4 py-2 font-mono text-[11.5px] text-3"><Link to={`/${slug}/projects/${i.projectId}/items/${i.id}`}>{i.key}</Link></td>
                <td className="max-w-0 px-2 py-2"><Link to={`/${slug}/projects/${i.projectId}/items/${i.id}`} className="block truncate text-1 hover:text-dntu-600">{i.title}</Link></td>
                <td className="px-2 py-2"><span className="inline-flex items-center gap-1.5 text-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: i.stateColor || STATE_COLORS[i.stateGroup] }} />{i.stateName}</span></td>
                <td className="px-2 py-2"><span className="flex -space-x-1.5">{(i.assignees ?? []).slice(0, 3).map((a: any) => <span key={a.id} className="rounded-full ring-2 ring-(--tw-surface)"><Avatar name={a.displayName} src={a.avatarUrl} size={20} /></span>)}{!i.assignees?.length && <span className="text-3">—</span>}</span></td>
                <td className={cx('px-4 py-2 text-right tabular-nums', late ? 'font-medium text-dntu-600' : 'text-3')}>{i.dueDate ? new Date(i.dueDate).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/* ---------- các widget cũ ---------- */
function Legend({ color, label, n }: { color: string; label: string; n: number }) {
  return <span className="inline-flex items-center gap-1.5 text-[11.5px] text-3"><span className="h-2 w-2 rounded-full" style={{ background: color }} />{label}<b className="font-semibold tabular-nums text-1">{n}</b></span>
}

function StatBody({ total, started, done }: { total: number; started: number; done: number }) {
  const rest = Math.max(0, total - started - done)
  const pct = (n: number) => (total ? (n / total) * 100 : 0)
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-end gap-2">
        <span className="font-display text-[34px] font-bold leading-none tracking-tight text-1">{total}</span>
        <span className="pb-1 text-[12.5px] text-3">công việc</span>
      </div>
      <div>
        <div className="flex h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
          <div className="h-full bg-mint-500" style={{ width: `${pct(done)}%` }} />
          <div className="h-full bg-amber-400" style={{ width: `${pct(started)}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <Legend color={GREEN} label="Đã xong" n={done} /><Legend color="#fbbf24" label="Đang làm" n={started} /><Legend color="#c9ced8" label="Còn lại" n={rest} />
        </div>
      </div>
    </div>
  )
}

function GaugeBody({ total, started, done }: { total: number; started: number; done: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  const R = 40, C = 2 * Math.PI * R
  return (
    <div className="flex h-full items-center gap-5">
      <div className="relative aspect-square h-full max-h-[120px] shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle cx="50" cy="50" r={R} fill="none" strokeWidth="7" className="stroke-ink-100 dark:stroke-ink-800" />
          <circle cx="50" cy="50" r={R} fill="none" strokeWidth="7" strokeLinecap="round" stroke={GREEN} strokeDasharray={`${(pct / 100) * C} ${C}`} className="transition-all duration-500" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center font-display text-[22px] font-bold text-1">{pct}<span className="text-[13px]">%</span></div>
      </div>
      <dl className="min-w-0 flex-1 space-y-2 text-[12.5px]">
        <div className="flex items-center justify-between"><dt className="text-3">Hoàn thành</dt><dd className="font-semibold tabular-nums text-mint-600">{done}</dd></div>
        <div className="flex items-center justify-between"><dt className="text-3">Đang làm</dt><dd className="font-semibold tabular-nums text-amber-600">{started}</dd></div>
        <div className="flex items-center justify-between border-t border-app pt-2"><dt className="text-3">Tổng cộng</dt><dd className="font-semibold tabular-nums text-1">{total}</dd></div>
      </dl>
    </div>
  )
}

function PriorityBars({ items, total }: { items: Item[]; total: number }) {
  if (!total) return <EmptyBody text="Chưa có công việc" />
  const rows = PRIORITY_ROWS.map(([v, l, c]) => ({ l, c, n: items.filter(i => String(i.priority ?? 'none').toLowerCase() === v).length }))
  const max = Math.max(1, ...rows.map(r => r.n))
  return (
    <div className="flex h-full flex-col justify-center gap-3.5">
      {rows.map(r => (
        <div key={r.l} className="flex items-center gap-3 text-[12.5px]">
          <span className="w-[72px] shrink-0 text-2">{r.l}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${(r.n / max) * 100}%`, background: r.c }} /></div>
          <span className="w-6 text-right font-semibold tabular-nums text-1">{r.n}</span>
        </div>
      ))}
    </div>
  )
}

function EmptyBody({ text, ok }: { text: string; ok?: boolean }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center">
      {ok ? <ListChecks size={20} className="text-mint-500" /> : null}
      <span className="text-[12.5px] text-3">{text}</span>
    </div>
  )
}

function StateDonut({ items, total }: { items: Item[]; total: number }) {
  if (!total) return <EmptyBody text="Chưa có công việc" />
  const groups = Object.keys(STATE_GROUPS).map(g => ({ g, n: items.filter(i => i.stateGroup === g).length })).filter(x => x.n > 0)
  const R = 38, C = 2 * Math.PI * R
  let acc = 0
  return (
    <div className="flex h-full items-center gap-5">
      <div className="relative aspect-square h-full max-h-[150px] shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          {groups.map(({ g, n }) => {
            const len = (n / total) * C
            const seg = Math.max(0, len - 1.5)
            const el = <circle key={g} cx="50" cy="50" r={R} fill="none" strokeWidth="10" stroke={STATE_COLORS[g]} strokeDasharray={`${seg} ${C - seg}`} strokeDashoffset={-acc} />
            acc += len
            return el
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[26px] font-bold leading-none text-1">{total}</span>
          <span className="mt-0.5 text-[12px] text-3">công việc</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {groups.map(({ g, n }) => (
          <li key={g} className="flex items-center gap-2.5 text-[13.5px]">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: STATE_COLORS[g] }} />
            <span className="min-w-0 flex-1 truncate text-2">{STATE_GROUPS[g]}</span>
            <span className="font-semibold tabular-nums text-1">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ItemList({ slug, items, today, tone, empty }: { slug: string; items: Item[]; today: Date; tone: 'late' | 'soon'; empty: string }): ReactNode {
  if (!items.length) return <EmptyBody ok text={empty} />
  return (
    <ul className="-mx-1.5 -my-1">
      {items.map((i: any) => {
        const days = Math.round((+new Date(i.dueDate) - +today) / 86400000)
        const when = tone === 'late' ? `trễ ${Math.max(1, -days)} ngày` : days <= 0 ? 'hôm nay' : `còn ${days} ngày`
        return (
          <li key={i.id}>
            <Link to={`/${slug}/projects/${i.projectId}/items/${i.id}`} className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5 text-[12.5px] transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950">
              <span className="w-[52px] shrink-0 font-mono text-[11px] text-3">{i.key}</span>
              <span className="min-w-0 flex-1 truncate text-1">{i.title}</span>
              <span className={cx('shrink-0 text-[11.5px] tabular-nums', tone === 'late' ? 'font-medium text-dntu-600' : 'text-3')}>{when}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
