import { useQuery } from '@tanstack/react-query'
import { BarChart3, CheckCircle2, Clock3, Layers, RefreshCw, Zap } from 'lucide-react'
import { useParams } from 'react-router-dom'
import type { ReactNode } from 'react'
import { tw } from '../api'
import type { AnalyticsResult, WorkspaceAnalyticsResponse } from '../api/generated'
import { priorityMeta } from '../lib/utils'
import { Avatar, EmptyState } from '../components/ui'
import { ChartCard, ColumnChart, Donut, Gauge, HBar } from '../components/charts'

type Analytics = AnalyticsResult & Partial<Pick<WorkspaceAnalyticsResponse, 'totalProjects' | 'members' | 'perProject'>>

const PRIORITY_ORDER = ['Urgent', 'High', 'Medium', 'Low', 'None']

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

  const pct = data.totalItems ? Math.round((data.completed / data.totalItems) * 100) : 0
  const priorities = [...data.byPriority].sort((a, b) => {
    const ia = PRIORITY_ORDER.indexOf(a.priority), ib = PRIORITY_ORDER.indexOf(b.priority)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-xl font-bold text-1">
            <BarChart3 size={20} className="ink-accent" /> Phân tích
          </h1>
          <p className="mt-1 text-[12.5px] text-3">
            {pid ? 'Số liệu tổng hợp của project' : `Số liệu tổng hợp toàn workspace${data.totalProjects != null ? ` · ${data.totalProjects} project` : ''}${data.members != null ? ` · ${data.members} thành viên` : ''}`}
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} /> Làm mới
        </button>
      </div>

      {/* 1 — tổng quan: 4 chỉ số cốt lõi */}
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={<Layers size={15} />} label="Tổng công việc" value={data.totalItems} color="#5d9cec"
          hint={`${data.byState.length} trạng thái`} />
        <Stat icon={<CheckCircle2 size={15} />} label="Hoàn thành" value={data.completed} color="#00a57d"
          hint={`${pct}% tổng việc`} bar={pct} />
        <Stat icon={<Clock3 size={15} />} label="Quá hạn" value={data.overdue} color="#e5484d"
          hint={data.overdue ? 'cần xử lý ngay' : 'không có việc trễ'} />
        <Stat icon={<Zap size={15} />} label="Sprint đang chạy" value={data.activeSprints} color="#ab1f24" />
      </div>

      {/* 2 — sức khỏe: cung tiến độ + tỉ lệ dẫn xuất (không lặp KPI) */}
      {!!data.totalItems && (() => {
        const urgentShare = Math.round(((priorities.find(p => p.priority === 'Urgent')?.count ?? 0) + (priorities.find(p => p.priority === 'High')?.count ?? 0)) / data.totalItems * 100)
        const lateShare = Math.round(data.overdue / data.totalItems * 100)
        const openPerMember = data.workload.length ? ((data.totalItems - data.completed) / data.workload.length).toFixed(1) : '—'
        const healthMetrics: { label: string; value: string; hint: string; tone: string }[] = [
          { label: 'Ưu tiên cao/khẩn', value: `${urgentShare}%`, hint: 'tỉ trọng trong tổng việc', tone: urgentShare > 40 ? '#e5484d' : '#e8833a' },
          { label: 'Tỉ lệ quá hạn', value: `${lateShare}%`, hint: data.overdue ? `${data.overdue} việc cần xử lý` : 'không có việc trễ', tone: lateShare ? '#e5484d' : '#00a57d' },
          { label: 'Việc mở / người', value: String(openPerMember), hint: data.workload.length ? `${data.workload.length} người có việc` : 'chưa phân công', tone: '#5d9cec' },
        ]
        return (
          <div className="card mb-4 flex flex-col items-center gap-5 p-5 sm:flex-row sm:gap-8">
            <div className="shrink-0">
              <Gauge value={pct} label="hoàn thành" caption={`${data.completed}/${data.totalItems} công việc`} />
            </div>
            <div className="h-px w-full bg-app sm:h-16 sm:w-px" />
            <div className="grid w-full flex-1 grid-cols-2 gap-x-8 gap-y-4 lg:grid-cols-3">
              {healthMetrics.map(m => (
                <div key={m.label} className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-3">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.tone }} />
                    {m.label}
                  </div>
                  <div className="font-display mt-1 text-[20px] font-bold leading-none text-1">{m.value}</div>
                  <div className="mt-1 text-[11px] text-3">{m.hint}</div>
                </div>
              ))}
            </div>
          </div>
        )
      })()}

      {/* 3 — phân bổ: trạng thái & độ ưu tiên */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Theo trạng thái" caption="Phân bổ công việc theo nhóm trạng thái">
          {!data.byState.length ? <ChartEmpty text="Chưa có công việc nào." /> : (
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <Donut
                data={data.byState.map(s => ({ label: s.name, value: s.count, color: s.color }))}
                center={<>
                  <span className="font-display text-[26px] font-bold leading-none text-1">{data.totalItems}</span>
                  <span className="mt-1 text-[10.5px] font-medium uppercase tracking-wide text-3">công việc</span>
                </>}
              />
              <ul className="min-w-[180px] flex-1 space-y-2">
                {data.byState.map((s, i) => (
                  <li key={s.name + '-' + i} className="flex items-center gap-2.5 text-[12px]">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
                    <span className="min-w-0 flex-1 truncate font-medium text-2">{s.name}</span>
                    <span className="font-semibold tabular-nums text-1">{s.count}</span>
                    <span className="w-9 text-right tabular-nums text-3">{data.totalItems ? Math.round((s.count / data.totalItems) * 100) : 0}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Theo độ ưu tiên" caption="Số việc đang mở ở từng mức ưu tiên">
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
              color: '#00a57d',
              icon: <Avatar name={w.name} size={20} />,
            }))} />
          )}
        </ChartCard>
      </div>

      {/* 5 — chi tiết: tiến độ từng project */}
      {!!data.perProject?.length && (
        <div className="card mt-4 overflow-hidden">
          <div className="flex items-baseline justify-between px-5 pt-4 pb-3">
            <h2 className="text-[14px] font-bold text-1">Tiến độ từng project</h2>
            <span className="text-[11.5px] text-3">{data.totalProjects} project · {data.members} thành viên</span>
          </div>
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="border-y border-app text-left text-[10.5px] font-semibold uppercase tracking-wide text-3">
                <th className="px-5 py-2 font-semibold">Project</th>
                <th className="px-3 py-2 font-semibold">Tiến độ</th>
                <th className="w-24 px-3 py-2 text-right font-semibold">Hoàn thành</th>
                <th className="w-16 px-5 py-2 text-right font-semibold">Tỉ lệ</th>
              </tr>
            </thead>
            <tbody>
              {data.perProject.map(p => (
                <tr key={p.id} className="border-b border-app last:border-0 hover:bg-app/60">
                  <td className="px-5 py-2.5">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="flex h-5 w-8 shrink-0 items-center justify-center rounded font-mono text-[9px] font-bold text-white" style={{ background: p.color }}>{p.key}</span>
                      <span className="truncate font-medium text-1">{p.name}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="h-[7px] rounded-[3px] bg-ink-100 dark:bg-ink-800">
                      <div className="h-full rounded-[3px]" style={{ width: `${p.rate}%`, background: p.color }} />
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-2">{p.done}/{p.total}</td>
                  <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-1">{p.rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ---------- Thẻ KPI ----------

function Stat({ icon, label, value, hint, color, bar }: {
  icon: ReactNode; label: string; value: ReactNode; hint?: string; color: string; bar?: number
}) {
  return (
    <div className="card flex items-start gap-3 p-4">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
        style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, color }}>
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-3">{label}</div>
        <div className="font-display mt-1 text-[22px] font-bold leading-none text-1">{value}</div>
        {bar != null ? (
          <div className="mt-2 flex items-center gap-2">
            <div className="h-[5px] w-16 rounded-full bg-ink-100 dark:bg-ink-800">
              <div className="h-full rounded-full" style={{ width: `${bar}%`, background: color }} />
            </div>
            <span className="text-[11px] text-3">{hint}</span>
          </div>
        ) : hint ? <div className="mt-1.5 text-[11px] text-3">{hint}</div> : null}
      </div>
    </div>
  )
}

function ChartEmpty({ text }: { text: string }) {
  return (
    <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-app px-4 py-10 text-[12px] text-3">
      {text}
    </div>
  )
}

// ---------- Skeleton tải ----------

function AnalyticsSkeleton() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse px-4 py-8 sm:px-6">
      <div className="mb-6 space-y-2">
        <div className="h-6 w-32 rounded bg-ink-100 dark:bg-ink-800" />
        <div className="h-3.5 w-56 rounded bg-ink-100 dark:bg-ink-800" />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="card flex items-start gap-3 p-4">
            <div className="h-8 w-8 rounded-md bg-ink-100 dark:bg-ink-800" />
            <div className="flex-1 space-y-2 pt-0.5">
              <div className="h-2.5 w-20 rounded bg-ink-100 dark:bg-ink-800" />
              <div className="h-5 w-12 rounded bg-ink-100 dark:bg-ink-800" />
            </div>
          </div>
        ))}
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
