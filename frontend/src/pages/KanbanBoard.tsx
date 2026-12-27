import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, ChevronsLeft, ChevronsUp, CircleCheck, CircleX, Clock3, Equal, ListTree, MessageSquare, Plus, type LucideIcon } from 'lucide-react'
import { tw } from '../api'
import { Avatar, KindIcon, StateIcon, cx, toast } from '../components/ui'
import { dueState } from '../lib/utils'
import type { ItemSummary } from '../lib/types'
import { CHAT_MSG_TTL, nextChatId, type BoardCursor, type BoardDrag, type ChatMsg } from '../lib/realtime'

export type BoardColumn = {
  id: string; name: string; color: string; groupKey: string
  kind: 'state' | 'priority' | 'assignee' | 'team'; group?: string; items: ItemSummary[]
}

const MIN_COL = 236
const RAIL = 40
const GAP = 10

const CURSOR_Y_UNIT = 1000

export type BoardLive = {
  cursors: Record<string, BoardCursor>; dragging: Record<string, BoardDrag>; sendCursor: (x: number, y: number) => void
  sendChat: (text: string, commit?: boolean) => void; myColor?: string; myName?: string
}

function CursorArrow({ color }: { color: string }) {
  return (
    <svg width="17" height="18" viewBox="0 0 17 18" fill="none" className="absolute -left-px -top-px drop-shadow-[0_1px_1.5px_rgba(0,0,0,.3)]">
      <path d="M5.65376 12.3673H5.46026L5.31717 12.4976L0.500002 16.8829L0.500002 1.19841L11.7841 12.3673H5.65376Z" fill={color} stroke="#fff" />
    </svg>
  )
}

const PILL = 'w-max max-w-[280px] rounded-[14px] rounded-tl-[3px] px-3 py-[5px] text-[13px] font-medium leading-[18px] text-white shadow-[0_2px_6px_rgba(0,0,0,.22)] break-words'

/** Chuỗi tin nhắn đã gửi (mờ dần) + dòng cuối (đang gõ / nhãn tên) — dùng chung cho con trỏ của mình và của người khác. */
function ChatStack({ color, msgs, children }: { color: string; msgs?: ChatMsg[]; children: ReactNode }) {
  return (
    <div className="absolute left-[11px] top-[15px] flex flex-col items-start gap-1">
      {msgs?.map(m => (
        <span key={m.id} className={PILL} style={{ background: color, animation: `tw-chat-life ${CHAT_MSG_TTL}ms ease-out forwards` }}>{m.text}</span>
      ))}
      {children}
    </div>
  )
}

/** Chat con trỏ kiểu Figma: "/" mở hộp gõ, Enter gửi và gõ tiếp để trò chuyện qua lại, Esc đóng. */
function MyCursorChat({ live, pos }: { live: BoardLive; pos: React.RefObject<{ x: number; y: number } | null> }) {
  const [chat, setChat] = useState<{ x: number; y: number; text: string; msgs: ChatMsg[] } | null>(null)
  const color = live.myColor ?? '#AB1F24'
  const liveRef = useRef(live)
  liveRef.current = live

  const close = () => { setChat(null); liveRef.current.sendChat('') }

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if (e.key !== '/' || typing || e.ctrlKey || e.metaKey || e.altKey || !pos.current) return
      e.preventDefault()
      setChat({ x: pos.current.x, y: pos.current.y, text: '', msgs: [] })
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [pos])

  useEffect(() => () => { liveRef.current.sendChat('') }, [])

  if (!chat) return null
  const submit = () => {
    const text = chat.text.trim()
    if (!text) return
    liveRef.current.sendChat(text, true)
    const now = Date.now()
    setChat({ ...chat, text: '', msgs: [...chat.msgs.filter(m => now - m.at < CHAT_MSG_TTL), { id: nextChatId(), text, at: now }].slice(-4) })
  }

  return (
    <div className="pointer-events-none absolute z-30" style={{ left: chat.x, top: chat.y }}>
      <CursorArrow color={color} />
      <ChatStack color={color} msgs={chat.msgs}>
        <div className={cx(PILL, 'flex items-center')} style={{ background: color }}>
          <div className="relative">
            <span aria-hidden className="invisible block whitespace-pre text-[13px] font-medium leading-[18px]">{chat.text || 'Nói gì đó…'}&nbsp;</span>
            <input autoFocus value={chat.text} maxLength={120} placeholder="Nói gì đó…"
              onChange={e => { setChat({ ...chat, text: e.target.value }); liveRef.current.sendChat(e.target.value) }}
              onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); submit() } else if (e.key === 'Escape') { e.preventDefault(); close() } }}
              onBlur={close}
              className="no-focus-ring pointer-events-auto absolute inset-0 m-0 w-full min-w-0 border-0 bg-transparent p-0 text-[13px] font-medium leading-[18px] text-white caret-white shadow-none outline-none ring-0 placeholder:text-white/65 focus:outline-none" />
          </div>
        </div>
      </ChatStack>
    </div>
  )
}
/** Bảng Kanban vừa khít bề ngang: cột chia đều, cột rỗng tự thu thành dải dọc khi không đủ chỗ. */
export function KanbanBoard({ slug, pid, columns, dragId, setDragId, onDrop, onOpen, onCreated, live }: {
  slug: string; pid: string; columns: BoardColumn[]; live?: BoardLive
  dragId: string | null; setDragId: (id: string | null) => void
  onDrop: (col: BoardColumn) => void; onOpen: (id: string) => void; onCreated: () => void
}) {
  const boardRef = useRef<HTMLDivElement>(null)
  const myPos = useRef<{ x: number; y: number } | null>(null)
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

  // thẻ đang bị người khác kéo: itemId → người kéo
  const remoteDrag = useMemo(() => new Map(Object.values(live?.dragging ?? {}).map(d => [d.itemId, d])), [live?.dragging])

  // tọa độ con trỏ chuẩn hóa: x theo bề ngang nội dung, y theo px/${CURSOR_Y_UNIT} tính từ đỉnh nội dung (các cột đều neo đỉnh)
  const trackPointer = (e: React.PointerEvent | React.DragEvent) => {
    const el = boardRef.current
    if (!el || !live || ('pointerType' in e && e.pointerType === 'touch')) return
    const rect = el.getBoundingClientRect()
    if (!rect.width) return
    myPos.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    live.sendCursor((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / CURSOR_Y_UNIT)
  }

  const toggle = (id: string) => setManual(m => ({ ...m, [id]: !collapsed.has(id) }))

  const dropProps = (col: BoardColumn) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (dragOver !== col.id) setDragOver(col.id) },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(null) },
    onDrop: () => { setDragOver(null); onDrop(col) },
  })

  return (
    <div className="kb-board h-full overflow-y-auto" onPointerMove={trackPointer} onDragOver={trackPointer}>
      <div ref={boardRef} className="relative flex items-start gap-2.5 p-3 max-sm:flex-col max-sm:items-stretch sm:p-4">
        {columns.map(col => {
          const over = dragOver === col.id && !!dragId
          const vars = { '--col': col.color } as React.CSSProperties
          const icon = col.kind === 'state' && col.group
            ? <StateIcon group={col.group} color={col.color} size={13} />
            : <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: col.color }} />

          if (collapsed.has(col.id)) return (
            <button key={col.id} type="button" title={`Mở cột ${col.name}`} data-ai-drop={`Cột ${col.name} (${col.items.length} thẻ, đang thu gọn)`} onClick={() => toggle(col.id)} {...dropProps(col)} style={vars}
              className={cx('kb-col sticky top-0 flex w-10 shrink-0 flex-col items-center gap-2.5 rounded-[4px] py-3 outline-offset-2 transition-shadow max-sm:w-full max-sm:flex-row max-sm:px-3',
                over && 'ring-2 ring-dntu-600')}>
              {icon}
              <span className="kb-soft text-[11.5px] font-bold tabular-nums">{col.items.length}</span>
              <span className="text-[12.5px] font-semibold text-1 sm:[writing-mode:vertical-rl]">{col.name}</span>
            </button>
          )

          return (
            <section key={col.id} aria-label={`Cột ${col.name}`} data-ai-drop={`Cột ${col.name} (${col.items.length} thẻ)`} {...dropProps(col)} style={vars}
              className={cx('kb-col group/col flex min-w-0 flex-1 flex-col rounded-[4px] p-2 transition-shadow', over && 'ring-1 ring-dntu-600/50')}>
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
                {col.items.map(i => <KanbanCard key={i.id} item={i} onOpen={() => onOpen(i.id)} dragging={dragId === i.id} setDragId={setDragId} remote={remoteDrag.get(i.id)} />)}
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
        {live && <LiveCursors cursors={live.cursors} />}
        {live && <MyCursorChat live={live} pos={myPos} />}
      </div>
    </div>
  )
}

/** Con trỏ chuột của người khác — chỉ hiện trên màn hình có chuột; mượt bằng transition, tắt khi reduce-motion. */
function LiveCursors({ cursors }: { cursors: Record<string, BoardCursor> }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden max-sm:hidden [@media(pointer:coarse)]:hidden">
      {Object.values(cursors).map(c => (
        <div key={c.userId} className="absolute transition-[left,top] duration-75 ease-linear motion-reduce:transition-none"
          style={{ left: `${c.x * 100}%`, top: c.y * CURSOR_Y_UNIT }}>
          <CursorArrow color={c.color} />
          <ChatStack color={c.color} msgs={c.msgs}>
            {c.chat ? (
              <span className={PILL} style={{ background: c.color }}>{c.chat}</span>
            ) : (
              <span className="inline-flex max-w-[180px] items-center whitespace-nowrap rounded-[4px] rounded-tl-[3px] px-2.5 py-[3px] text-[12px] font-medium leading-[16px] text-white" style={{ background: c.color }}>
                <span className="truncate">{c.displayName}</span>
              </span>
            )}
          </ChatStack>
        </div>
      ))}
    </div>
  )
}

const KIND_STYLE = (name?: string | null): { icon: string; color: string } => {
  const n = (name ?? '').toLowerCase()
  if (/bug|lỗi|sự cố/.test(n)) return { icon: 'bug', color: '#e5484d' }
  if (/cải tiến|improv|nâng cấp/.test(n)) return { icon: 'trend', color: '#2f9e6b' }
  if (/tính năng|feature|story|yêu cầu/.test(n)) return { icon: 'sparkle', color: '#6b4fd8' }
  if (/epic|đợt|giai đoạn/.test(n)) return { icon: 'layers', color: '#8a4fd8' }
  return { icon: 'task', color: '#3d7fe0' }
}

const PRIORITY_ARROW: Record<string, { Icon: LucideIcon; color: string; label: string }> = {
  Urgent: { Icon: ChevronsUp, color: '#d92d20', label: 'Khẩn cấp' },
  High: { Icon: ChevronUp, color: '#e8590c', label: 'Cao' },
  Medium: { Icon: Equal, color: '#e59f0a', label: 'Trung bình' },
  Low: { Icon: ChevronDown, color: '#2f7ed8', label: 'Thấp' },
}

function KanbanCard({ item, onOpen, dragging, setDragId, remote }: { item: ItemSummary; onOpen: () => void; dragging: boolean; setDragId: (id: string | null) => void; remote?: BoardDrag }) {
  const done = item.stateGroup === 'Completed'
  const cancelled = item.stateGroup === 'Cancelled'
  const closed = done || cancelled
  const due = dueState(item.dueDate, closed)
  const dueLabel = item.dueDate ? item.dueDate.slice(8, 10) + '/' + item.dueDate.slice(5, 7) : ''
  const kind = KIND_STYLE(item.kindName)
  const prio = PRIORITY_ARROW[item.priority]
  const extra = item.assignees.length > 2 ? item.assignees.length - 2 : 0

  return (
    <article draggable tabIndex={0} aria-label={`Thẻ ${item.title}`} onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter') onOpen() }}
      onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; setDragId(item.id) }} onDragEnd={() => setDragId(null)}
      style={remote ? { outline: `2px solid ${remote.color}`, outlineOffset: 1 } : undefined}
      className={cx('kb-card relative cursor-pointer px-3 pb-2.5 pt-3 active:cursor-grabbing', dragging && 'rotate-1 opacity-50', remote && 'opacity-70')}>
      {remote && <span className="absolute -top-2.5 left-2 z-10 max-w-[80%] truncate rounded-[3px] px-1.5 py-px text-[10.5px] font-semibold leading-4 text-white shadow-sm" style={{ background: remote.color }}>{remote.displayName} đang kéo</span>}

      <p className={cx('line-clamp-3 text-[14px] font-medium leading-[1.4]', cancelled ? 'text-3' : done ? 'text-2' : 'text-1')}>{item.title}</p>

      {(!!item.labels.length || !!item.teamName) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {item.teamName && <span className="kb-lozenge" style={{ '--chip': item.teamColor ?? '#6b7280' } as React.CSSProperties}>{item.teamName}</span>}
          {item.labels.slice(0, 3).map(l => <span key={l.id} className="kb-lozenge max-w-[140px] truncate" style={{ '--chip': l.color } as React.CSSProperties}>{l.name}</span>)}
          {item.labels.length > 3 && <span className="px-0.5 text-[11px] font-medium text-3">+{item.labels.length - 3}</span>}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12px] text-2">
        <span title={item.kindName ?? 'Công việc'} className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] text-white" style={{ background: kind.color }}>
          <KindIcon icon={kind.icon} color="#fff" size={11} />
        </span>
        <span className={cx('whitespace-nowrap font-medium tracking-[.01em] text-3', closed && 'line-through decoration-[0.5px]')}>{item.key}</span>
        {done && <CircleCheck size={14} strokeWidth={2.4} className="shrink-0 text-[#14a37f]" aria-label="Đã hoàn thành" />}
        {cancelled && <CircleX size={14} strokeWidth={2.4} className="shrink-0 text-3" aria-label="Đã hủy" />}
        {prio && !closed && <span title={`Ưu tiên: ${prio.label}`} className="flex shrink-0 items-center"><prio.Icon size={17} strokeWidth={2.6} style={{ color: prio.color }} /></span>}

        <span className="ml-auto flex items-center gap-2 [&>*]:whitespace-nowrap">
          {item.dueDate && (
            <span title={due === 'over' ? 'Đã quá hạn' : 'Hạn hoàn thành'}
              className={cx('inline-flex items-center gap-1 rounded-[3px] px-1.5 py-px text-[11.5px] font-medium tabular-nums', due === 'over' ? 'bg-[#ffebe6] text-[#bf2600]' : due === 'soon' ? 'bg-[#fff4d6] text-[#8a5a00]' : 'bg-black/[.05] text-2 dark:bg-white/10')}>
              <Clock3 size={11.5} />{dueLabel}
            </span>
          )}
          {!!item.subtaskCount && <span className="inline-flex items-center gap-1 text-3" title="Việc con"><ListTree size={13} />{item.subtaskCount}</span>}
          {!!item.commentCount && <span className="inline-flex items-center gap-1 text-3" title="Bình luận"><MessageSquare size={13} />{item.commentCount}</span>}
          {item.estimatePoints != null && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-black/[.07] px-1 text-[11px] font-semibold tabular-nums text-2 dark:bg-white/10" title="Ước lượng">{item.estimatePoints}</span>}
          {!!item.assignees.length && (
            <span className="flex items-center -space-x-1.5">
              {item.assignees.slice(0, 2).map(a => <span key={a.id} className="rounded-full ring-2 ring-(--tw-surface)"><Avatar name={a.displayName} src={a.avatarUrl} size={24} /></span>)}
              {extra > 0 && <span className="relative flex h-6 min-w-6 items-center justify-center rounded-full bg-[#e9e7e3] px-1 text-[10px] font-semibold text-2 ring-2 ring-(--tw-surface)">+{extra}</span>}
            </span>
          )}
        </span>
      </div>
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
      <textarea autoFocus rows={2} className="no-focus-ring block w-full resize-none rounded-md border border-dntu-600 bg-surface px-2.5 py-2 text-[13px] text-1 outline-none placeholder:text-3"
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
