import { useQuery } from '@tanstack/react-query'
import { tw } from '../api'
import { useParams } from 'react-router-dom'
import type { AnalyticsResult, WorkspaceAnalyticsResponse } from '../api/generated'

type Analytics = AnalyticsResult & Partial<Pick<WorkspaceAnalyticsResponse, 'totalProjects' | 'members' | 'perProject'>>

const PRIORITY_COLORS: Record<string, string> = { Urgent: '#e5484d', High: '#e8833a', Medium: '#e8c53a', Low: '#5d9cec', None: '#9ca3af' }

export function AnalyticsPage() {
  const { slug = '', pid = '' } = useParams()
  const { data } = useQuery({ queryKey: ['analytics', slug, pid], queryFn: (): Promise<Analytics> => pid ? tw.getApiV1WorkspacesSlugProjectsPidAnalytics(slug!, pid) : tw.getApiV1WorkspacesSlugAnalytics(slug!) })

  if (!data) return <div className="p-8 text-sm text-3">Đang tải phân tích…</div>
  const maxState = Math.max(1, ...data.byState.map(s => s.count))
  const maxPriority = Math.max(1, ...data.byPriority.map(p => p.count))
  const maxVelocity = Math.max(1, ...data.velocity.map(v => v.done))
  const maxWorkload = Math.max(1, ...data.workload.map(w => w.open))
  const pct = data.totalItems ? Math.round((data.completed / data.totalItems) * 100) : 0

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <h1 className="font-display mb-6 text-xl font-bold text-1">Phân tích</h1>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Tổng công việc', data.totalItems, '#5d9cec'],
          ['Hoàn thành', `${data.completed} (${pct}%)`, '#00a57d'],
          ['Quá hạn', data.overdue, '#e5484d'],
          ['Sprint đang chạy', data.activeSprints, '#ab1f24'],
        ].map(([label, value, color]) => (
          <div key={label as string} className="card p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-3">{label}</div>
            <div className="mt-1 text-2xl font-bold" style={{ color: color as string }}>{value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 text-[14px] font-bold text-1">Theo trạng thái</h2>
          <div className="space-y-2.5">
            {data.byState.map(s => (
              <div key={s.name}>
                <div className="mb-1 flex justify-between text-xs"><span className="font-medium text-2">{s.name}</span><span className="text-3">{s.count}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                  <div className="h-full rounded-full transition-all" style={{ width: `${(s.count / maxState) * 100}%`, background: s.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-[14px] font-bold text-1">Theo độ ưu tiên</h2>
          <div className="space-y-2.5">
            {data.byPriority.map(p => {
              const lbl = { Urgent: 'Khẩn cấp', High: 'Cao', Medium: 'Trung bình', Low: 'Thấp', None: 'Không' }[p.priority] ?? p.priority
              return (
                <div key={p.priority}>
                  <div className="mb-1 flex justify-between text-xs"><span className="font-medium text-2">{lbl}</span><span className="text-3">{p.count}</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                    <div className="h-full rounded-full" style={{ width: `${(p.count / maxPriority) * 100}%`, background: PRIORITY_COLORS[p.priority] ?? '#9ca3af' }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-[14px] font-bold text-1">Vận tốc sprint</h2>
          {!data.velocity.length ? <p className="text-xs text-3">Chưa có sprint nào hoàn thành.</p> : (
            <div className="flex h-36 items-end gap-2">
              {data.velocity.map(v => (
                <div key={v.sprint} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] font-semibold text-2">{v.done}</span>
                  <div className="w-full rounded-t bg-dntu-600/80" style={{ height: `${(v.done / maxVelocity) * 100}%`, minHeight: 4 }} />
                  <span className="max-w-full truncate text-[10px] text-3">{v.sprint}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-[14px] font-bold text-1">Khối lượng theo thành viên</h2>
          {!data.workload.length ? <p className="text-xs text-3">Chưa có công việc được giao.</p> : (
            <div className="space-y-2.5">
              {data.workload.slice(0, 8).map(w => (
                <div key={w.name}>
                  <div className="mb-1 flex justify-between text-xs"><span className="font-medium text-2">{w.name}</span><span className="text-3">{w.open} đang mở</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                    <div className="h-full rounded-full bg-mint-500" style={{ width: `${(w.open / maxWorkload) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {!!data.perProject?.length && (
        <div className="card mt-6 p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-[14px] font-bold text-1">Tiến độ từng project</h2>
            <span className="text-xs text-3">{data.totalProjects} project · {data.members} thành viên</span>
          </div>
          <div className="space-y-3">
            {data.perProject.map(p => (
              <div key={p.id}>
                <div className="mb-1 flex items-center gap-2 text-xs">
                  <span className="flex h-5 w-8 items-center justify-center rounded font-mono text-[9px] font-bold text-white" style={{ background: p.color }}>{p.key}</span>
                  <span className="min-w-0 flex-1 truncate font-medium text-2">{p.name}</span>
                  <span className="text-3">{p.done}/{p.total} · {p.rate}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                  <div className="h-full rounded-full transition-all" style={{ width: `${p.rate}%`, background: p.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
