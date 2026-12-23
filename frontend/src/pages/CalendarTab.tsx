import { useMemo, useState } from 'react'
import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { toast } from '../components/ui'
import { cx } from '../lib/utils'
import type { ItemSummary } from '../lib/types'
import { ItemPeek } from './ItemPeek'
import { useQueryClient } from '@tanstack/react-query'

// Lịch tháng — công việc theo hạn hoàn thành
export function CalendarTab({ slug, pid }: { slug: string; pid: string }) {
  const qclient = useQueryClient()
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d })
  const [peekId, setPeekId] = useState<string | null>(null)
  const [dragItemId, setDragItemId] = useState<string | null>(null)
  const { data } = useQuery({
    queryKey: ['items-cal', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { pageSize: 200 }),
  })

  const days = useMemo(() => {
    const y = cursor.getFullYear(), m = cursor.getMonth()
    const first = new Date(y, m, 1)
    const startDay = (first.getDay() + 6) % 7 // thứ 2 đầu tuần
    const count = new Date(y, m + 1, 0).getDate()
    const cells: (Date | null)[] = Array(startDay).fill(null)
    for (let d = 1; d <= count; d++) cells.push(new Date(y, m, d))
    while (cells.length % 7) cells.push(null)
    return cells
  }, [cursor])

  const byDate = useMemo(() => {
    const m = new Map<string, ItemSummary[]>()
    for (const i of data?.items ?? []) {
      if (!i.dueDate) continue
      const arr = m.get(i.dueDate) ?? []
      arr.push(i)
      m.set(i.dueDate, arr)
    }
    return m
  }, [data])

  async function moveToDate(itemId: string, iso: string) {
    try {
      await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, itemId, { dueDate: iso })
      qclient.invalidateQueries({ queryKey: ['items-cal', pid] })
      toast.ok('Đã đổi hạn công việc.')
    } catch { toast.err('Không đổi được hạn công việc.') }
  }

  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="flex h-full flex-col p-4">
      <div className="mb-3 flex items-center gap-2">
        <button aria-label="Tháng trước" title="Tháng trước" className="btn btn-outline btn-sm px-1.5" onClick={() => setCursor(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))}><ChevronLeft size={14} /></button>
        <h2 className="min-w-40 text-center text-[15px] font-bold text-1">{cursor.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}</h2>
        <button aria-label="Tháng sau" title="Tháng sau" className="btn btn-outline btn-sm px-1.5" onClick={() => setCursor(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))}><ChevronRight size={14} /></button>
        <button className="btn btn-ghost btn-sm" onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Hôm nay</button>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-app bg-ink-200 dark:bg-ink-800" style={{ flex: 1 }}>
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => (
          <div key={d} className="bg-surface px-2 py-1.5 text-center text-[11px] font-semibold text-3">{d}</div>
        ))}
        {days.map((d, idx) => {
          const iso = d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''
          const items = iso ? byDate.get(iso) ?? [] : []
          return (
            <div key={idx} data-ai-drop={d ? `Ngày ${iso}` : undefined} className={cx('min-h-24 bg-surface p-1.5 transition-colors', !d && 'opacity-40')}
              onDragOver={e => { if (d) e.preventDefault() }}
              onDrop={() => { if (d && dragItemId) void moveToDate(dragItemId, iso); setDragItemId(null) }}>
              {d && (
                <>
                  <div className={cx('mb-1 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium', iso === today ? 'bg-dntu-600 text-white' : 'text-2')}>{d.getDate()}</div>
                  <div className="space-y-1">
                    {items.slice(0, 3).map(i => (
                      <button key={i.id} onClick={() => setPeekId(i.id)} draggable
                        onDragStart={e => { setDragItemId(i.id); e.dataTransfer.effectAllowed = 'move' }}
                        onDragEnd={() => setDragItemId(null)}
                        className="block w-full cursor-grab truncate rounded px-1.5 py-0.5 text-left text-[10.5px] font-medium text-white active:cursor-grabbing" style={{ background: i.stateColor }}>
                        {i.title}
                      </button>
                    ))}
                    {items.length > 3 && <div className="px-1 text-[10px] text-3">+{items.length - 3} nữa</div>}
                  </div>
                </>
              )}
            </div>
          )
        })}
      </div>
      {peekId && <ItemPeek slug={slug} pid={pid} itemId={peekId} onClose={() => setPeekId(null)}
        onChanged={() => qclient.invalidateQueries({ queryKey: ['items-cal', pid] })} onOpenFull={() => {}} />}
    </div>
  )
}
