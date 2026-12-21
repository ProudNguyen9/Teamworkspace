import { useQuery } from '@tanstack/react-query'
import { BarChart3, CheckCircle2, Clock3, Layers, RefreshCw, Zap, type LucideIcon } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { tw } from '../api'
import type { AnalyticsResult, WorkspaceAnalyticsResponse } from '../api/generated'
import { priorityMeta } from '../lib/utils'
import { Avatar, EmptyState } from '../components/ui'
import { ChartCard, ColumnChart, Donut, HBar, Radar } from '../components/charts'

type Analytics = AnalyticsResult & Partial<Pick<WorkspaceAnalyticsResponse, 'totalProjects' | 'members' | 'perProject'>>

const PRIORITY_ORDER = ['Urgent', 'High', 'Medium', 'Low', 'None']
const clamp = (n: number) => Math.max(0, Math.min(100, n))

export function AnalyticsPage() {
  const { slug = '', pid = '' } = useParams()
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['analytics', slug, pid],
    queryFn: (): Promise<Analytics> => pid
      ? tw.getApiV1WorkspacesSlugProjectsPidAnalytics(slug!, pid)
      : tw.getApiV1WorkspacesSlugAnalytics(slug!),
  })

  if (isLoading) return <AnalyticsSkeleton />
  if (isError || !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <EmptyState artwork="error" title="Chưa tải được số liệu phân tích"
          hint="Kết nối đang chập chờn hoặc phiên đăng nhập đã hết — thử lại nhé."
          action={<button className="btn btn-outline btn-sm" onClick={() => refetch()}><RefreshCw size={13} /> Thử lại</button>} />
      </div>
    )
  }

  const total = data.totalItems
  const open = Math.max(0, total - data.completed)
  const pct = total ? Math.round((data.completed / total) * 100) : 0
  const priorities = [...data.byPriority].sort((a, b) => {
    const ia = PRIORITY_ORDER.indexOf(a.priority), ib = PRIORITY_ORDER.indexOf(b.priority)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })

  /* hồ sơ sức khỏe: các chỉ số đã chuẩn hóa 0–100 (càng cao càng tốt) */
  const loads = data.workload.map(w => w.open)
  const mean = loads.length ? loads.reduce((a, b) => a + b, 0) / loads.length : 0
  const cv = mean ? Math.sqrt(loads.reduce((a, b) => a + (b - mean) ** 2, 0) / loads.length) / mean : 0
  const hot = (priorities.find(p => p.priority === 'Urgent')?.count ?? 0) + (priorities.find(p => p.priority === 'High')?.count ?? 0)
  const projRates = data.perProject?.filter(p => p.total > 0).map(p => p.rate) ?? []
  const health: { label: string; value: number; hint: string }[] = [
    { label: 'Hoàn thành', value: pct, hint: `${data.completed}/${total} công việc đã xong` },
    { label: 'Đúng hạn', value: open ? clamp(100 - (data.overdue / open) * 100) : 100, hint: data.overdue ? `${data.overdue} việc đang trễ hạn` : 'không có việc trễ' },
    { label: 'Cân bằng tải', value: loads.length ? clamp(100 - cv * 100) : 0, hint: loads.length ? `${loads.length} người đang có việc` : 'chưa phân công' },
    { label: 'Kiểm soát ưu tiên', value: total ? clamp(100 - (hot / total) * 100) : 100, hint: `${hot} việc cao hoặc khẩn` },
    ...(projRates.length ? [{ label: 'Tiến độ project', value: clamp(projRates.reduce((a, b) => a + b, 0) / projRates.length), hint: `trung bình ${projRates.length} project` }] : []),
    { label: 'Nhịp sprint', value: data.velocity.length > 1 ? clamp((data.velocity[data.velocity.length - 1].done / Math.max(1, data.velocity.reduce((a, v) => a + v.done, 0) / data.velocity.length)) * 70) : data.activeSprints ? 70 : 0, hint: data.velocity.length > 1 ? 'so với vận tốc trung bình' : `${data.activeSprints} sprint đang chạy` },
  ]
  const score = Math.round(health.reduce((a, h) => a + h.value, 0) / health.length)
  const tone = (v: number) => (v >= 75 ? '#00a57d' : v >= 50 ? '#f5a524' : '#e5484d')

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-14 pt-6 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-1">
            <BarChart3 size={20} className="ink-accent" /> Phân tích
          </h1>
          <p className="mt-0.5 text-[13px] text-3">
            {pid ? 'Số liệu tổng hợp của project' : `Số liệu tổng hợp toàn workspace${data.totalProjects != null ? ` · ${data.totalProjects} project` : ''}${data.members != null ? ` · ${data.members} thành viên` : ''}`}
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} /> Làm mới
        </button>
      </div>

      {/* 1 — bốn chỉ số cốt lõi (kiểu thẻ project) */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat Icon={Layers} label="Tổng công việc" value={total} color="#5d9cec" hint={`${open} đang mở`} bar={pct} />
        <Stat Icon={CheckCircle2} label="Hoàn thành" value={data.completed} color="#00a57d" hint={`${pct}% tổng việc`} bar={pct} />
        <Stat Icon={Clock3} label="Quá hạn" value={data.overdue} color="#ab1f24" hint={data.overdue ? 'cần xử lý ngay' : 'không có việc trễ'} bar={open ? Math.round((data.overdue / open) * 100) : 0} />
        <Stat Icon={Zap} label="Sprint đang chạy" value={data.activeSprints} color="#f5a524" hint={data.velocity.length ? `${data.velocity.length} sprint đã đo` : 'chưa có sprint hoàn thành'} />
      </div>

      {/* 2 — hồ sơ sức khỏe: biểu đồ radar + điểm từng chiều */}
      {!!total && (
        <ChartCard className="mb-4" title="Hồ sơ sức khỏe" caption="Các chiều đã chuẩn hóa 0–100, vùng càng rộng và đều thì workspace càng khỏe">
          <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,480px)_1fr]">
            <Radar data={health} size={360} unit="%" />
            <div>
              <div className="mb-4 flex items-end gap-3 border-b border-app pb-4">
                <span className="text-[44px] font-semibold leading-none tabular-nums" style={{ color: tone(score), fontVariantNumeric: "lining-nums tabular-nums" }}>{score}</span>
                <div className="pb-1"><div className="text-[13.5px] font-semibold text-1">Điểm sức khỏe</div><div className="text-[12px] text-2">{score >= 75 ? 'Tốt' : score >= 50 ? 'Cần theo dõi' : 'Cần cải thiện'} · trung bình {health.length} chiều</div></div>
              </div>
              <ul className="space-y-3">
                {health.map(h => (
                  <li key={h.label}>
                    <div className="mb-1 flex items-baseline gap-2 text-[12.5px]">
                      <span className="font-semibold text-1">{h.label}</span>
                      <span className="min-w-0 flex-1 truncate text-[11.5px] text-2">{h.hint}</span>
                      <span className="font-semibold tabular-nums" style={{ color: tone(h.value) }}>{Math.round(h.value)}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-dntu-50 dark:bg-ink-800"><div className="h-full rounded-full" style={{ width: `${h.value}%`, background: tone(h.value) }} /></div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </ChartCard>
      )}

      {/* 3 — phân bổ: trạng thái & độ ưu tiên */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Theo trạng thái" caption="Phân bổ công việc theo nhóm trạng thái">
          {!data.byState.length ? <ChartEmpty text="Chưa có công việc nào." /> : (
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <Donut
                data={data.byState.map(s => ({ label: s.name, value: s.count, color: s.color }))}
                center={<>
                  <span className="font-display text-[26px] font-bold leading-none text-1">{total}</span>
                  <span className="mt-1 text-[11px] font-medium text-2">công việc</span>
                </>}
              />
              <ul className="min-w-[180px] flex-1 space-y-2">
                {data.byState.map((s, i) => (
                  <li key={s.name + '-' + i} className="flex items-center gap-2.5 text-[12.5px]">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
                    <span className="min-w-0 flex-1 truncate font-medium text-1">{s.name}</span>
                    <span className="font-semibold tabular-nums text-1">{s.count}</span>
                    <span className="w-9 text-right tabular-nums text-2">{total ? Math.round((s.count / total) * 100) : 0}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Theo độ ưu tiên" caption="Số việc ở từng mức ưu tiên">
          {!priorities.length ? <ChartEmpty text="Chưa có công việc nào." /> : (
            <HBar rows={priorities.map(p => ({
              key: p.priority,
              label: priorityMeta(p.priority).label,
              value: p.count,
              color: priorityMeta(p.priority).color,
            }))} />
          )}
        </ChartCard>
      </div>

      {/* 4 — nhịp độ: vận tốc sprint & khối lượng thành viên */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Vận tốc sprint" caption="Số việc hoàn thành mỗi sprint">
          {!data.velocity.length ? <ChartEmpty text="Chưa có sprint nào hoàn thành." /> : (
            <ColumnChart data={data.velocity.map(v => ({ label: v.sprint, value: v.done }))} />
          )}
        </ChartCard>

        <ChartCard title="Khối lượng theo thành viên" caption="Việc đang mở được giao cho từng người">
          {!data.workload.length ? <ChartEmpty text="Chưa có công việc được giao." /> : (
            <HBar rows={data.workload.slice(0, 8).map((w, i) => ({
              key: w.name + '-' + i,
              label: w.name,
              value: w.open,
              color: '#5d9cec',
              icon: <Avatar name={w.name} size={20} />,
            }))} />
          )}
        </ChartCard>
      </div>

      {/* 5 — chi tiết: tiến độ từng project */}
      {!!data.perProject?.length && (
        <section className="mt-6">
          <div className="mb-2.5 flex items-baseline justify-between">
            <h2 className="text-[14px] font-bold text-1">Tiến độ từng project</h2>
            <span className="text-[12px] text-2">{data.totalProjects} project · {data.members} thành viên</span>
          </div>
          <div className="card overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-y border-dntu-700 bg-dntu-600 text-left text-[11.5px] font-semibold uppercase tracking-wide text-white">
                <th className="whitespace-nowrap px-5 py-1.5 font-semibold">Project</th>
                <th className="whitespace-nowrap px-3 py-1.5 font-semibold">Tiến độ</th>
                <th className="w-28 whitespace-nowrap px-3 py-1.5 text-right font-semibold">Hoàn thành</th>
                <th className="w-20 whitespace-nowrap px-5 py-1.5 text-right font-semibold">Tỉ lệ</th>
              </tr>
            </thead>
            <tbody>
              {data.perProject.map(p => (
                <tr key={p.id} className="border-b border-app transition-colors last:border-0 hover:bg-dntu-50 dark:hover:bg-dntu-950">
                  <td className="px-5 py-3">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} />
                      <span className="truncate font-medium text-1">{p.name}</span>
                      <span className="shrink-0 font-mono text-[11px] text-2">{p.key}</span>
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="h-2 overflow-hidden rounded-full bg-dntu-50 dark:bg-ink-800">
                      <div className="h-full rounded-full" style={{ width: `${p.rate}%`, background: p.color }} />
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-2">{p.done}/{p.total}</td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums text-1">{p.rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      )}
    </div>
  )
}

// ---------- Thẻ KPI: dựng theo kiểu thẻ project ----------

function Stat({ Icon, label, value, hint, color, bar }: {
  Icon: LucideIcon; label: string; value: number; hint?: string; color: string; bar?: number
}) {
  return (
    <div className="flex flex-col rounded-[4px] border bg-surface px-4 py-3.5 shadow-[0_1px_2px_rgb(14_16_19/0.05)]" style={{ borderColor: `color-mix(in srgb, ${color} 55%, transparent)` }}>
      <div className="flex items-center gap-2">
        <Icon size={16} strokeWidth={1.75} className="shrink-0" style={{ color }} />
        <h3 className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-1">{label}</h3>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-[30px] font-semibold leading-none tracking-tight tabular-nums text-1" style={{ fontVariantNumeric: 'lining-nums tabular-nums', color: label === 'Quá hạn' && value ? color : undefined }}>{value}</span>
        {hint && <span className="min-w-0 truncate text-[12px] text-2">{hint}</span>}
      </div>
      {bar != null && (
        <div className="mt-3 flex items-center gap-2.5">
          <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full rounded-full transition-all" style={{ width: `${bar}%`, background: color }} /></div>
          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-1">{bar}%</span>
        </div>
      )}
    </div>
  )
}

function ChartEmpty({ text }: { text: string }) {
  return (
    <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-app px-4 py-10 text-[12.5px] text-2">
      {text}
    </div>
  )
}

// ---------- Skeleton tải ----------

function AnalyticsSkeleton() {
  return (
    <div className="mx-auto max-w-[1180px] animate-pulse px-4 py-8 sm:px-6">
      <div className="mb-6 space-y-2">
        <div className="h-6 w-32 rounded bg-ink-100 dark:bg-ink-800" />
        <div className="h-3.5 w-56 rounded bg-ink-100 dark:bg-ink-800" />
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map(i => <div key={i} className="card h-[104px]" />)}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="card p-5">
            <div className="mb-4 h-4 w-36 rounded bg-ink-100 dark:bg-ink-800" />
            <div className="h-36 rounded bg-ink-100 dark:bg-ink-800" />
          </div>
        ))}
      </div>
    </div>
  )
}
