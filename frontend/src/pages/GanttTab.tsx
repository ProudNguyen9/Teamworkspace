import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { get, qs } from '../lib/api'
import type { ItemSummary, PagedResult } from '../lib/types'
import { ItemPeek } from './ItemPeek'

// Timeline đơn giản — thanh ngang theo ngày bắt đầu/hạn hoàn thành
export function GanttTab({ slug, pid }: { slug: string; pid: string }) {
  const qclient = useQueryClient()
  const [peekId, setPeekId] = useState<string | null>(null)
  const { data } = useQuery({
    queryKey: ['items-gantt', pid],
    queryFn: () => get<PagedResult<ItemSummary>>(`/api/v1/workspaces/${slug}/projects/${pid}/items${qs({ pageSize: 200 })}`),
  })

  const { rows, start, totalDays } = useMemo(() => {
    const items = (data?.items ?? []).filter(i => i.startDate || i.dueDate)
    if (!items.length) return { rows: [], start: new Date(), totalDays: 30 }
    const dates = items.flatMap(i => [i.startDate, i.dueDate].filter(Boolean) as string[]).map(d => new Date(d).getTime())
    const min = new Date(Math.min(...dates)); min.setDate(min.getDate() - 2)
    const max = new Date(Math.max(...dates)); max.setDate(max.getDate() + 4)
    const total = Math.max(14, Math.ceil((max.getTime() - min.getTime()) / 86400000))
    const rows = items
      .map(i => {
        const s = i.startDate ? new Date(i.startDate) : new Date(i.dueDate!)
        const e = i.dueDate ? new Date(i.dueDate) : new Date(i.startDate!)
        const left = Math.max(0, (s.getTime() - min.getTime()) / 86400000)
        const width = Math.max(1, (e.getTime() - s.getTime()) / 86400000 + 1)
        return { item: i, left, width }
      })
      .sort((a, b) => a.left - b.left)
    return { rows, start: min, totalDays: total }
  }, [data])

  const weeks = useMemo(() => {
    const out: { label: string; left: number }[] = []
    const d = new Date(start)
    for (let i = 0; i < totalDays; i += 7) {
      out.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, left: i })
      d.setDate(d.getDate() + 7)
    }
    return out
  }, [start, totalDays])

  const todayOff = (Date.now() - start.getTime()) / 86400000
  const DAY = 26 // px mỗi ngày

  return (
    <div className="flex h-full flex-col overflow-auto p-4">
      {!rows.length ? (
        <div className="py-10 text-center text-sm text-3">Chưa có công việc nào có ngày bắt đầu/hạn hoàn thành. Đặt ngày cho công việc để xem timeline.</div>
      ) : (
        <div className="relative" style={{ width: totalDays * DAY + 180 }}>
          {/* header tuần */}
          <div className="sticky top-0 z-10 mb-1 flex h-7 items-end bg-surface pl-[180px]">
            {weeks.map(w => (
              <span key={w.left} className="absolute text-[10px] font-medium text-3" style={{ left: 180 + w.left * DAY }}>{w.label}</span>
            ))}
          </div>
          <div className="relative">
            {/* grid dọc */}
            {weeks.map(w => (
              <div key={w.left} className="absolute top-0 bottom-0 border-l border-app" style={{ left: 180 + w.left * DAY }} />
            ))}
            {/* hôm nay */}
            {todayOff >= 0 && todayOff <= totalDays && (
              <div className="absolute top-0 bottom-0 w-0.5 bg-dntu-500/70" style={{ left: 180 + todayOff * DAY }} />
            )}
            {rows.map(({ item, left, width }) => (
              <div key={item.id} className="relative flex h-9 items-center border-b border-app/50">
                <button className="sticky left-0 z-10 w-[180px] shrink-0 truncate bg-surface pr-2 text-left text-[12px] font-medium text-1 hover:text-dntu-600"
                  onClick={() => setPeekId(item.id)}>
                  <span className="mr-1 font-mono text-[10px] text-3">{item.key}</span>{item.title}
                </button>
                <div className="absolute h-5 cursor-pointer rounded-md shadow-sm transition-transform hover:scale-y-110"
                  style={{ left: 180 + left * DAY, width: width * DAY - 4, background: item.stateColor, opacity: item.stateGroup === 'Completed' ? 0.45 : 0.9 }}
                  title={`${item.title} (${item.startDate ?? ''} → ${item.dueDate ?? ''})`}
                  onClick={() => setPeekId(item.id)} />
              </div>
            ))}
          </div>
        </div>
      )}
      {peekId && <ItemPeek slug={slug} pid={pid} itemId={peekId} onClose={() => setPeekId(null)}
        onChanged={() => qclient.invalidateQueries({ queryKey: ['items-gantt', pid] })} onOpenFull={() => {}} />}
    </div>
  )
}
