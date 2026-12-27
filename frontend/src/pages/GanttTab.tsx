import { useEffect, useMemo, useRef, useState } from 'react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '../components/ui'
import type { ItemSummary } from '../lib/types'
import { ItemPeek } from './ItemPeek'

// Timeline đơn giản — thanh ngang theo ngày bắt đầu/hạn hoàn thành
export function GanttTab({ slug, pid }: { slug: string; pid: string }) {
  const qclient = useQueryClient()
  const [peekId, setPeekId] = useState<string | null>(null)
  const [dragVisual, setDragVisual] = useState<{ id: string; dx: number; mode: 'move' | 'start' | 'end' } | null>(null)
  const { data } = useQuery({
    queryKey: ['items-gantt', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { pageSize: 200 }),
  })
  const { data: relations } = useQuery({
    queryKey: ['project-relations', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidRelations(slug, pid),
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

  const todayOff = (Date.now() - start.getTime()) / 86400000
  const ROW_H = 36
  const LABEL_W = 180

  // fit: bề rộng 1 ngày co giãn theo khung nhìn, tránh cuộn ngang; zoom cho phép phóng to lại
  const viewRef = useRef<HTMLDivElement>(null)
  const [viewW, setViewW] = useState(0)
  const [zoom, setZoom] = useState(1)
  useEffect(() => {
    const el = viewRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setViewW(el.clientWidth))
    ro.observe(el)
    setViewW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const fitDay = viewW ? Math.max(3, Math.min(40, (viewW - LABEL_W) / totalDays)) : 18
  const DAY = fitDay * zoom
  // bước nhãn trục tự động: tuần / 2 tuần / tháng sao cho nhãn không chồng lên
  const tickStep = DAY * 7 >= 44 ? 7 : DAY * 14 >= 44 ? 14 : 30

  const weeks = useMemo(() => {
    const out: { label: string; left: number }[] = []
    const d = new Date(start)
    for (let i = 0; i < totalDays; i += tickStep) {
      out.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, left: i })
      d.setDate(d.getDate() + tickStep)
    }
    return out
  }, [start, totalDays, tickStep])


  function shiftIso(iso: string, days: number) {
    const d = new Date(iso + 'T00:00:00')
    d.setDate(d.getDate() + days)
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
  }

  async function applyDateShift(item: ItemSummary, days: number) {
    try {
      await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, item.id, {
        startDate: item.startDate ? shiftIso(item.startDate, days) : undefined,
        dueDate: item.dueDate ? shiftIso(item.dueDate, days) : undefined,
      })
      qclient.invalidateQueries({ queryKey: ['items-gantt', pid] })
      toast.ok('Đã cập nhật mốc thời gian.')
    } catch { toast.err('Không cập nhật được timeline.') }
  }

  function beginDragBar(e: React.PointerEvent, item: ItemSummary) {
    if (e.button !== 0) return
    e.preventDefault()
    const startX = e.clientX
    let dx = 0
    const move = (ev: PointerEvent) => {
      dx = ev.clientX - startX
      setDragVisual({ id: item.id, dx, mode: 'move' })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setDragVisual(null)
      if (Math.abs(dx) < 4) { setPeekId(item.id); return }
      const days = Math.round(dx / DAY)
      if (days !== 0) void applyDateShift(item, days)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  async function applyDateResize(item: ItemSummary, edge: 'start' | 'end', days: number) {
    const baseStart = item.startDate ?? item.dueDate
    const baseEnd = item.dueDate ?? item.startDate
    if (!baseStart || !baseEnd) return
    const next = edge === 'start' ? shiftIso(baseStart, days) : shiftIso(baseEnd, days)
    if (edge === 'start' && next > baseEnd) { toast.err('Ngày bắt đầu không thể sau hạn hoàn thành.'); return }
    if (edge === 'end' && next < baseStart) { toast.err('Hạn hoàn thành không thể trước ngày bắt đầu.'); return }
    try {
      await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, item.id, edge === 'start' ? { startDate: next } : { dueDate: next })
      qclient.invalidateQueries({ queryKey: ['items-gantt', pid] })
      toast.ok(edge === 'start' ? 'Đã đổi ngày bắt đầu.' : 'Đã đổi hạn hoàn thành.')
    } catch { toast.err('Không cập nhật được timeline.') }
  }

  function beginResizeBar(e: React.PointerEvent, item: ItemSummary, edge: 'start' | 'end') {
    if (e.button !== 0) return
    e.preventDefault(); e.stopPropagation()
    const startX = e.clientX
    let dx = 0
    const move = (ev: PointerEvent) => {
      dx = ev.clientX - startX
      setDragVisual({ id: item.id, dx, mode: edge })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setDragVisual(null)
      const days = Math.round(dx / DAY)
      if (days !== 0) void applyDateResize(item, edge, days)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  // dependencies: mũi tên từ item chặn (blocking) sang item bị chặn
  const depArrows = useMemo(() => {
    if (!relations?.length) return []
    const pos = new Map(rows.map((r, idx) => [r.item.id, { idx, left: r.left, width: r.width }]))
    return relations.filter(r => r.type === 'Blocking').flatMap(r => {
      const a = pos.get(r.itemId), b = pos.get(r.otherItemId)
      if (!a || !b) return []
      return [{
        id: r.id,
        x1: LABEL_W + (a.left + a.width) * DAY - 4, y1: a.idx * ROW_H + ROW_H / 2,
        x2: LABEL_W + b.left * DAY, y2: b.idx * ROW_H + ROW_H / 2,
      }]
    })
  }, [relations, rows])

  return (
    <div ref={viewRef} className="flex h-full flex-col overflow-auto p-4">
      {!rows.length ? (
        <div className="py-10 text-center text-sm text-3">Chưa có công việc nào có ngày bắt đầu/hạn hoàn thành. Đặt ngày cho công việc để xem timeline.</div>
      ) : (
        <div className="relative" style={{ width: totalDays * DAY + LABEL_W }}>
          {/* toolbar zoom */}
          <div className="sticky left-0 z-10 mb-2 flex items-center gap-1.5">
            {([['÷', 0.7, 'Thu nhỏ'], ['+', 1.4, 'Phóng to']] as const).map(([txt, f, title]) => (
              <button key={txt} title={title}
                className="grid h-6 w-6 place-items-center rounded-md border border-app text-[12px] font-semibold text-2 hover:bg-app"
                onClick={() => setZoom(z => Math.max(0.4, Math.min(6, z * f)))}>{txt}</button>
            ))}
            <button className="ml-0.5 h-6 rounded-md border border-app px-2 text-[11px] font-medium text-2 hover:bg-app"
              onClick={() => setZoom(1)}>Vừa khung</button>
            {zoom !== 1 && <span className="text-[10.5px] tabular-nums text-3">{Math.round(zoom * 100)}%</span>}
          </div>
          {/* header tuần */}
          <div className="sticky top-0 z-10 mb-1 flex h-7 items-end bg-surface" style={{ paddingLeft: LABEL_W }}>
            {weeks.map(w => (
              <span key={w.left} className="absolute text-[10px] font-medium text-3" style={{ left: LABEL_W + w.left * DAY }}>{w.label}</span>
            ))}
          </div>
          <div className="relative">
            {/* grid dọc */}
            {weeks.map(w => (
              <div key={w.left} className="absolute top-0 bottom-0 border-l border-app" style={{ left: LABEL_W + w.left * DAY }} />
            ))}
            {/* hôm nay */}
            {todayOff >= 0 && todayOff <= totalDays && (
              <div className="absolute top-0 bottom-0 w-0.5 bg-dntu-500/70" style={{ left: LABEL_W + todayOff * DAY }} />
            )}
            {rows.map(({ item, left, width }) => {
              const visual = dragVisual?.id === item.id ? dragVisual : null
              const resizingStart = visual?.mode === 'start'
              const resizingEnd = visual?.mode === 'end'
              const moving = visual?.mode === 'move'
              const barLeft = LABEL_W + left * DAY + (resizingStart ? visual.dx : 0)
              const barWidth = Math.max(10, width * DAY - 4 + (resizingStart ? -visual.dx : resizingEnd ? visual.dx : 0))
              return (
              <div key={item.id} className="relative flex h-9 items-center border-b border-app/50">
                <button className="sticky left-0 z-10 w-[180px] shrink-0 truncate bg-surface pr-2 text-left text-[12px] font-medium text-1 hover:text-dntu-600"
                  onClick={() => setPeekId(item.id)}>
                  <span className="mr-1 font-mono text-[10px] text-3">{item.key}</span>{item.title}
                </button>
                <div className="absolute h-5 cursor-grab touch-none rounded-md shadow-sm transition-transform hover:scale-y-110 active:cursor-grabbing"
                  style={{
                    left: barLeft, width: barWidth, background: item.stateColor,
                    opacity: item.stateGroup === 'Completed' ? 0.45 : 0.9,
                    transform: moving && visual ? `translateX(${visual.dx}px)` : undefined,
                    zIndex: dragVisual?.id === item.id ? 20 : undefined,
                  }}
                  title={`${item.title} (${item.startDate ?? ''} → ${item.dueDate ?? ''}) — kéo để dời ngày`}
                  aria-label={`Thanh Timeline: ${item.title} (${item.startDate ?? '?'} → ${item.dueDate ?? '?'})`}
                  data-ai-drag="pointer" data-ai-drag-hint={`dời ngày bằng dx, ${Math.round(DAY)}px = 1 ngày`}
                  onPointerDown={e => beginDragBar(e, item)}>
                  <span className="absolute inset-y-0 left-0 w-2 cursor-ew-resize rounded-l-md bg-black/15 opacity-40 transition-opacity hover:opacity-100" title="Kéo đổi ngày bắt đầu" data-ai-drag={`Đổi ngày bắt đầu: ${item.title}`} data-ai-drag-hint={`dx, ${Math.round(DAY)}px = 1 ngày`} onPointerDown={e => beginResizeBar(e, item, 'start')} />
                  <span className="absolute inset-y-0 right-0 w-2 cursor-ew-resize rounded-r-md bg-black/15 opacity-40 transition-opacity hover:opacity-100" title="Kéo đổi hạn hoàn thành" data-ai-drag={`Đổi hạn hoàn thành: ${item.title}`} data-ai-drag-hint={`dx, ${Math.round(DAY)}px = 1 ngày`} onPointerDown={e => beginResizeBar(e, item, 'end')} />
                </div>
              </div>
              )
            })}
            {/* dependency arrows */}
            {depArrows.length > 0 && (
              <svg className="pointer-events-none absolute left-0 top-0 z-[5]" width={totalDays * DAY + LABEL_W} height={rows.length * ROW_H}>
                <defs>
                  <marker id="dep-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M0,0 L8,4 L0,8 z" fill="var(--color-dntu-500)" />
                  </marker>
                </defs>
                {depArrows.map(a => (
                  <path key={a.id}
                    d={`M ${a.x1} ${a.y1} C ${a.x1 + 18} ${a.y1}, ${a.x2 - 18} ${a.y2}, ${a.x2 - 3} ${a.y2}`}
                    fill="none" stroke="var(--color-dntu-500)" strokeWidth="1.4" strokeDasharray="1 0" opacity="0.75" markerEnd="url(#dep-arrow)" />
                ))}
              </svg>
            )}
          </div>
        </div>
      )}
      {peekId && <ItemPeek slug={slug} pid={pid} itemId={peekId} onClose={() => setPeekId(null)}
        onChanged={() => qclient.invalidateQueries({ queryKey: ['items-gantt', pid] })} onOpenFull={() => {}} />}
    </div>
  )
}
