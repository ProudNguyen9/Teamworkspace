import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Check, ChevronsLeft, Clock3, Flag, ListTree, MessageSquare, Plus } from 'lucide-react'
import { tw } from '../api'
import { Avatar, StateIcon, cx, toast } from '../components/ui'
import { dueState, priorityMeta } from '../lib/utils'
import type { ItemSummary } from '../lib/types'

export type BoardColumn = {
  id: string; name: string; color: string; groupKey: string
  kind: 'state' | 'priority' | 'assignee' | 'team'; group?: string; items: ItemSummary[]
}

const MIN_COL = 236
const RAIL = 40
const GAP = 10

/** Bảng Kanban vừa khít bề ngang: cột chia đều, cột rỗng tự thu thành dải dọc khi không đủ chỗ. */
export function KanbanBoard({ slug, pid, columns, dragId, setDragId, onDrop, onOpen, onCreated }: {
  slug: string; pid: string; columns: BoardColumn[]
  dragId: string | null; setDragId: (id: string | null) => void
  onDrop: (col: BoardColumn) => void; onOpen: (id: string) => void; onCreated: () => void
}) {
  const boardRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const storeKey = `tw.kanban.collapsed.${pid}`
  const [manual, setManual] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(storeKey) || '{}') } catch { return {} }
  })
  useEffect(() => { localStorage.setItem(storeKey, JSON.stringify(manual)) }, [manual, storeKey])

  useLayoutEffect(() => {
    const el = boardRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // người dùng chọn thì giữ; còn lại: "Đã hủy" thu sẵn, cột rỗng thu dần từ phải sang khi tràn
  const collapsed = useMemo(() => {
    const set = new Set<string>()
    for (const c of columns) {
      const m = manual[c.id]
      if (m === true || (m === undefined && c.group === 'Cancelled' && !c.items.length)) set.add(c.id)
    }
    const fits = () => {
      const open = columns.length - set.size
      return open * MIN_COL + set.size * RAIL + (columns.length - 1) * GAP <= width
    }
    if (width) {
      for (let i = columns.length - 1; i >= 0 && !fits(); i--) {
        const c = columns[i]
        if (!set.has(c.id) && manual[c.id] === undefined && !c.items.length) set.add(c.id)
      }
    }
    return set
  }, [columns, manual, width])

  const toggle = (id: string) => setManual(m => ({ ...m, [id]: !collapsed.has(id) }))

  const dropProps = (col: BoardColumn) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (dragOver !== col.id) setDragOver(col.id) },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(null) },
    onDrop: () => { setDragOver(null); onDrop(col) },
  })

  return (
    <div className="kb-board h-full overflow-y-auto">
      <div ref={boardRef} className="flex items-start gap-2.5 p-3 max-sm:flex-col max-sm:items-stretch sm:p-4">
        {columns.map(col => {
          const over = dragOver === col.id && !!dragId
          const vars = { '--col': col.color } as React.CSSProperties
          const icon = col.kind === 'state' && col.group
            ? <StateIcon group={col.group} color={col.color} size={13} />
            : <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: col.color }} />

          if (collapsed.has(col.id)) return (
            <button key={col.id} type="button" title={`Mở cột ${col.name}`} onClick={() => toggle(col.id)} {...dropProps(col)} style={vars}
              className={cx('kb-col sticky top-0 flex w-10 shrink-0 flex-col items-center gap-2.5 rounded-[10px] py-3 outline-offset-2 transition-shadow max-sm:w-full max-sm:flex-row max-sm:px-3',
                over && 'ring-2 ring-dntu-600')}>
              {icon}
              <span className="kb-soft text-[11.5px] font-bold tabular-nums">{col.items.length}</span>
              <span className="text-[12.5px] font-semibold text-1 sm:[writing-mode:vertical-rl]">{col.name}</span>
            </button>
          )

          return (
            <section key={col.id} {...dropProps(col)} style={vars}
              className={cx('kb-col group/col flex min-w-0 flex-1 flex-col rounded-[10px] p-2 transition-shadow', over && 'ring-1 ring-dntu-600/50')}>
              <header className="mb-1 flex h-8 shrink-0 items-center gap-1.5 px-0.5">
                {icon}
                <span className="min-w-0 truncate text-[12.5px] font-semibold text-2">{col.name}</span>
                <span className="text-[11.5px] font-medium tabular-nums text-3">{col.items.length}</span>
                <div className="flex-1" />
                <button type="button" title="Thu gọn cột" onClick={() => toggle(col.id)}
                  className="kb-add hidden shrink-0 rounded-md p-1 text-3 group-hover/col:block focus-visible:block max-sm:hidden">
                  <ChevronsLeft size={14} />
                </button>
              </header>

              <div className="space-y-2">
                {col.items.map(i => <KanbanCard key={i.id} item={i} onOpen={() => onOpen(i.id)} dragging={dragId === i.id} setDragId={setDragId} />)}
                {over && !!col.items.length && <div className="mx-0.5 h-[3px] rounded-full bg-dntu-600/60" aria-hidden />}
                {!col.items.length && (
                  <div className={cx('flex h-16 items-center justify-center rounded-lg border-[1.5px] border-dashed text-[12px] font-medium transition-colors',
                    over ? 'border-dntu-600 text-dntu-600' : 'border-(--tw-border) text-3')}>
                    {over ? 'Thả vào đây' : 'Trống'}
                  </div>
                )}
              </div>

              {col.kind === 'state' && <QuickAdd slug={slug} pid={pid} stateId={col.groupKey} onDone={onCreated} />}
            </section>
          )
        })}
      </div>
    </div>
  )
}

function KanbanCard({ item, onOpen, dragging, setDragId }: { item: ItemSummary; onOpen: () => void; dragging: boolean; setDragId: (id: string | null) => void }) {
  const done = item.stateGroup === 'Completed'
  const closed = done || item.stateGroup === 'Cancelled'
  const due = dueState(item.dueDate, closed)
  const dueLabel = item.dueDate ? item.dueDate.slice(8, 10) + '/' + item.dueDate.slice(5, 7) : ''
  const pr = priorityMeta(item.priority)
  const hot = item.priority === 'Urgent' || item.priority === 'High'
  const hasFoot = item.dueDate || item.subtaskCount || item.commentCount || item.estimatePoints != null || item.assignees.length || hot

  return (
    <article draggable tabIndex={0} onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter') onOpen() }}
      onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; setDragId(item.id) }} onDragEnd={() => setDragId(null)}
      className={cx('kb-card cursor-pointer px-3 pb-2.5 pt-2.5 active:cursor-grabbing', dragging && 'rotate-1 opacity-50')}>
      {(!!item.labels.length || item.kindName || item.teamName) && (
        <div className="mb-1.5 flex flex-wrap gap-1">
          {item.kindName && <span className="kb-chip rounded px-1.5 py-px text-[11px] font-semibold" style={{ '--chip': '#5d6779' } as React.CSSProperties}>{item.kindName}</span>}
          {item.teamName && <span className="kb-chip rounded px-1.5 py-px text-[11px] font-semibold" style={{ '--chip': item.teamColor ?? '#8a93a5' } as React.CSSProperties}>{item.teamName}</span>}
          {item.labels.slice(0, 3).map(l => (
            <span key={l.id} className="kb-chip max-w-[140px] truncate rounded px-1.5 py-px text-[11px] font-semibold" style={{ '--chip': l.color } as React.CSSProperties}>{l.name}</span>
          ))}
          {item.labels.length > 3 && <span className="px-0.5 text-[11px] font-semibold text-3">+{item.labels.length - 3}</span>}
        </div>
      )}

      <p className={cx('line-clamp-3 text-[13.5px] font-medium leading-[1.4]', closed ? 'text-2 line-through decoration-1' : 'text-1')}>{item.title}</p>

      {hasFoot && (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-3 [&>*]:whitespace-nowrap">
          {hot && (
            <span className="inline-flex items-center gap-1 font-semibold" style={{ color: pr.color }} title={`Ưu tiên: ${pr.label}`}>
              <Flag size={12} fill="currentColor" />{item.priority === 'Urgent' && pr.label}
            </span>
          )}
          {item.dueDate && (
            <span title={due === 'over' ? 'Đã quá hạn' : 'Hạn hoàn thành'}
              className={cx('inline-flex items-center gap-1 rounded px-1.5 py-[2px] font-medium',
                done ? 'bg-mint-100 text-mint-700 dark:bg-mint-500/15 dark:text-mint-100'
                  : due === 'over' ? 'bg-dntu-600 text-white'
                  : due === 'soon' ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200' : '')}>
              {done ? <Check size={12} strokeWidth={2.5} /> : <Clock3 size={12} />}{dueLabel}
            </span>
          )}
          {!!item.subtaskCount && <span className="inline-flex items-center gap-1" title="Việc con"><ListTree size={12} />{item.subtaskCount}</span>}
          {!!item.commentCount && <span className="inline-flex items-center gap-1" title="Bình luận"><MessageSquare size={12} />{item.commentCount}</span>}
          {item.estimatePoints != null && <span className="rounded-full border border-app px-1.5 font-semibold tabular-nums text-2" title="Ước lượng">{item.estimatePoints}</span>}
          <span className="ml-auto flex items-center gap-1.5">
          <span className="font-mono text-[10.5px] tracking-tight text-3">{item.key}</span>
          {!!item.assignees.length && (
            <span className="flex -space-x-1.5">
              {item.assignees.slice(0, 3).map(a => <span key={a.id} className="rounded-full ring-2 ring-(--tw-surface)"><Avatar name={a.displayName} src={a.avatarUrl} size={20} /></span>)}
            </span>
          )}
          </span>
        </div>
      )}
      {!hasFoot && <div className="mt-1.5 text-right font-mono text-[10.5px] text-3">{item.key}</div>}
    </article>
  )
}

function QuickAdd({ slug, pid, stateId, onDone }: { slug: string; pid: string; stateId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItems(slug, pid, { title: title.trim(), stateId })
      setTitle(''); onDone()
    } catch { toast.err('Không tạo được công việc.') }
    finally { setBusy(false) }
  }

  if (!open) return (
    <button type="button" onClick={() => setOpen(true)}
      className="kb-add kb-soft mt-1.5 flex h-8 w-full items-center gap-1.5 rounded-md px-2 text-[12.5px] font-semibold transition-colors">
      <Plus size={14} /> Thêm thẻ
    </button>
  )
  return (
    <form onSubmit={submit} className="mt-2" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node) && !title.trim()) setOpen(false) }}>
      <textarea autoFocus rows={2} className="no-focus-ring block w-full resize-none rounded-md border border-dntu-600 bg-surface px-2.5 py-2 text-[13px] text-1 outline-none shadow-[0_0_0_3px_color-mix(in_srgb,#ab1f24_12%,transparent)] placeholder:text-3"
        placeholder="Tên công việc… (Enter để thêm)" value={title} onChange={e => setTitle(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() }
          if (e.key === 'Escape') { setTitle(''); setOpen(false) }
        }} />
      <div className="mt-1.5 flex items-center gap-1.5">
        <button className="btn btn-primary btn-sm" disabled={!title.trim() || busy}>Thêm</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTitle(''); setOpen(false) }}>Hủy</button>
      </div>
    </form>
  )
}
