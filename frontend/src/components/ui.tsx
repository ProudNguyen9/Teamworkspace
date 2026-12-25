import { Component, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { Bug, Check, ChevronDown, Layers, Shapes, Sparkles, SquareCheckBig, TrendingUp, X, type LucideIcon } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import { vi } from 'react-day-picker/locale'
import { format } from 'date-fns'
import 'react-day-picker/style.css'
import { cx, initials, priorityMeta } from '../lib/utils'
import { FeedbackArt, type FeedbackArtKind } from './FeedbackArt'
export { cx }

// ---------- Avatar ----------
const AVATAR_COLORS = ['#ab1f24', '#00a57d', '#e8833a', '#5d9cec', '#8b5cf6', '#d6336c', '#0e7490']
export function Avatar({ name, src, size = 28 }: { name: string; src?: string | null; size?: number }) {
  if (src) return <img src={src} alt={name} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  const color = AVATAR_COLORS[(name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % AVATAR_COLORS.length]
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none"
      style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}>
      {initials(name)}
    </span>
  )
}

// ---------- Presence stack (người đang xem) ----------
export interface PresenceUser { userId: string; displayName: string; avatarUrl?: string | null; color?: string }
export function PresenceStack({ users, me, max = 3, size = 26 }: { users: PresenceUser[]; me?: string; max?: number; size?: number }) {
  if (!users.length) return null
  const sorted = [...users].sort((a, b) => Number(a.userId === me) - Number(b.userId === me))
  const shown = sorted.length > max ? sorted.slice(0, max - 1) : sorted
  const rest = sorted.slice(shown.length)
  const ring = (c?: string) => ({ boxShadow: `0 0 0 2px var(--tw-bg), 0 0 0 3.5px ${c ?? 'var(--tw-border)'}` }) as React.CSSProperties
  return (
    <div className="group relative mr-1 flex items-center pl-1.5" role="group" aria-label={`${users.length} người đang xem`}>
      <div className="flex items-center -space-x-1.5">
        {shown.map(u => (
          <span key={u.userId} className="relative rounded-full transition-transform hover:z-10 hover:-translate-y-px" style={ring(u.color)} title={u.userId === me ? `${u.displayName} (bạn)` : u.displayName}>
            <Avatar name={u.displayName} src={u.avatarUrl} size={size} />
          </span>
        ))}
        {rest.length > 0 && (
          <span className="relative flex items-center justify-center rounded-full bg-[#24262B] font-semibold text-white select-none" style={{ width: size, height: size, fontSize: size * 0.4, ...ring() }}>+{rest.length}</span>
        )}
      </div>
      <div className="pointer-events-none absolute right-0 top-full z-50 mt-2 hidden min-w-[200px] max-w-[260px] rounded-[6px] border border-app bg-surface p-1.5 shadow-lg group-hover:block">
        <div className="px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wide text-3">Đang xem · {users.length}</div>
        <ul className="max-h-60 overflow-auto">
          {sorted.slice().reverse().map(u => (
            <li key={u.userId} className="flex items-center gap-2 rounded-[4px] px-2 py-1">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: u.color ?? '#00a57d' }} />
              <Avatar name={u.displayName} src={u.avatarUrl} size={20} />
              <span className="truncate text-[12px] text-1">{u.displayName}{u.userId === me && <span className="text-3"> (bạn)</span>}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

// ---------- Modal ----------
const MODAL_SIZES = { sm: 'max-w-[420px]', md: 'max-w-[520px]', lg: 'max-w-[640px]', xl: 'max-w-[760px]' } as const
type ModalSize = keyof typeof MODAL_SIZES

/**
 * Khung modal: header (tiêu đề + mô tả tuỳ chọn + phần đầu trái như chip project), thân, và chân dùng <ModalFooter>.
 * `title` = null để thân tự dựng header riêng.
 */
export function Modal({ open, onClose, title, description, lead, children, wide, size, hideClose }: {
  open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; lead?: ReactNode; children: ReactNode
  wide?: boolean; size?: ModalSize; hideClose?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) onClose() }
    window.addEventListener('keydown', h)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div data-floating className="anim-fade fixed inset-0 z-[58] flex items-start justify-center overflow-y-auto bg-ink-950/40 p-2.5 pt-[9vh] sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true"
        className={cx('anim-pop w-full rounded-lg border border-app bg-surface shadow-[0_24px_64px_-16px_rgb(14_16_19/0.45)]', MODAL_SIZES[size ?? (wide ? 'lg' : 'md')])}
        onMouseDown={e => e.stopPropagation()}>
        {title !== null && (
          <div className="flex items-start gap-3 px-5 pt-5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                {lead}
                <h3 className="text-[17px] font-semibold leading-snug text-1">{title}</h3>
              </div>
              {description && <p className="mt-1 text-[13px] leading-relaxed text-3">{description}</p>}
            </div>
            {!hideClose && (
              <button type="button" aria-label="Đóng" className="-mr-1.5 -mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-3 transition-colors hover:bg-app hover:text-1" onClick={onClose}><X size={16} /></button>
            )}
          </div>
        )}
        <div className={cx('px-5 pb-5', title !== null ? 'pt-4' : 'pt-5')}>{children}</div>
      </div>
    </div>,
    document.body,
  )
}

/** Chân modal: kẻ hairline, nút căn phải, phần `left` cho toggle/ghi chú. Đặt ở cuối thân modal. */
export function ModalFooter({ left, children }: { left?: ReactNode; children: ReactNode }) {
  return (
    <div className="-mx-5 -mb-5 mt-5 flex flex-wrap items-center gap-2 rounded-b-xl border-t border-app px-5 py-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">{left}</div>
      {children}
    </div>
  )
}

/** Nhãn trường nhập: tên + ghi chú "không bắt buộc" + gợi ý bên dưới. */
export function Field({ label, optional, hint, children }: { label: string; optional?: boolean; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline gap-1.5 text-[13px] font-medium text-1">
        {label}{optional && <> <span className="text-[12px] font-normal text-3">không bắt buộc</span></>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] leading-relaxed text-3">{hint}</span>}
    </label>
  )
}

/** Công tắc bật/tắt nhỏ dùng trong modal. */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="inline-flex items-center gap-2 whitespace-nowrap text-[13px] text-2 hover:text-1">
      <span className={cx('relative h-[18px] w-8 shrink-0 rounded-full transition-colors', checked ? 'bg-dntu-600' : 'bg-ink-300 dark:bg-ink-600')}>
        <span className={cx('absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all', checked ? 'left-[16px]' : 'left-[2px]')} />
      </span>
      {label}
    </button>
  )
}

/** Chip thuộc tính dạng nút viền mảnh, dùng trong các form tạo nhanh. */
export function PropChip({ children, active, title }: { children: ReactNode; active?: boolean; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex h-7 cursor-pointer select-none items-center gap-1.5 rounded-md border px-2 text-[12.5px] transition-colors hover:bg-app',
      active ? 'border-ink-300 text-1 dark:border-ink-600' : 'border-app text-2')}>{children}</span>
  )
}

/* icon trạng thái theo nhóm: tồn đọng nét đứt, chưa làm vòng rỗng, đang làm nửa vòng, xong có dấu tích, hủy có dấu x */
export function StateIcon({ group, color, size = 15 }: { group: string; color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className="shrink-0" aria-hidden>
      {group === 'Backlog' && <circle cx="8" cy="8" r="6" fill="none" stroke={color} strokeWidth="1.6" strokeDasharray="2.2 2" />}
      {group === 'Unstarted' && <circle cx="8" cy="8" r="6" fill="none" stroke={color} strokeWidth="1.6" />}
      {group === 'Started' && <><circle cx="8" cy="8" r="6" fill="none" stroke={color} strokeWidth="1.6" /><path d="M8 4.5a3.5 3.5 0 0 1 0 7z" fill={color} /></>}
      {group === 'Completed' && <><circle cx="8" cy="8" r="7" fill={color} /><path d="M5 8.2l2 2 4-4.2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></>}
      {group === 'Cancelled' && <><circle cx="8" cy="8" r="7" fill={color} /><path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></>}
    </svg>
  )
}

/* icon loại công việc — Kind.icon là key string từ backend (task/bug/sparkle/trend/layers…), Kind.color tô màu */
const KIND_ICONS: Record<string, LucideIcon> = {
  task: SquareCheckBig, bug: Bug, sparkle: Sparkles, trend: TrendingUp, layers: Layers,
  feature: Sparkles, improvement: TrendingUp, epic: Layers,
}
export function KindIcon({ icon, color, size = 14 }: { icon?: string; color?: string; size?: number }) {
  const I = KIND_ICONS[(icon ?? '').toLowerCase()] ?? Shapes
  return <I size={size} style={{ color }} aria-hidden />
}

const CALENDAR_WIDTH = 236
const CALENDAR_FORMATTERS = {
  formatCaption: (month: Date) => `Tháng ${month.getMonth() + 1} · ${month.getFullYear()}`,
  formatWeekdayName: (weekday: Date) => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][weekday.getDay()],
}

/** Ô chọn ngày dạng chip: bấm mở lịch react-day-picker theo token DNTU, có nút xóa khi đã chọn. */
export function DateChip({ icon, placeholder, value, onChange, variant = 'ghost', min, overdue: overdueProp }: {
  icon: ReactNode; placeholder: string; value?: string | null; onChange: (v: string | null) => void
  variant?: 'ghost' | 'outline'; min?: string; overdue?: boolean
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const [today] = useState(() => new Date(new Date().toDateString()).getTime())
  const isOver = overdueProp ?? (variant === 'ghost' && placeholder.startsWith('Hạn') && !!value && new Date(value).getTime() < today)
  const label = value ? new Date(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : placeholder

  const place = useCallback(() => {
    const trigger = rootRef.current, panel = panelRef.current
    if (!trigger || !panel) return
    const rect = trigger.getBoundingClientRect()
    const width = Math.min(CALENDAR_WIDTH, window.innerWidth - 16)
    const height = panel.offsetHeight
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
    let top = rect.bottom + 6
    if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6)
    setPos({ left, top })
  }, [])

  useLayoutEffect(() => { if (open) place() }, [open, place])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    // capture: mousedown trong Modal/Drawer bị stopPropagation nên bubble listener không chạy được
    document.addEventListener('mousedown', onDown, true)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      document.removeEventListener('mousedown', onDown, true)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open, place])

  const selected = value ? new Date(`${value}T00:00:00`) : undefined
  const pick = (d: Date | undefined) => { onChange(d ? format(d, 'yyyy-MM-dd') : null); setOpen(false) }
  return (
    <span ref={rootRef} className="group relative inline-flex">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        className={cx('inline-flex items-center gap-1.5 rounded-md text-[13px] transition-colors hover:bg-app',
          variant === 'outline' ? cx('h-7 border px-2 text-[12.5px]', value ? 'border-ink-300 text-1 dark:border-ink-600' : 'border-app text-2') : 'h-8 px-2',
          variant === 'ghost' && (isOver ? 'font-medium text-dntu-600' : value ? 'text-1' : 'text-3'))}>
        {icon}{label}
      </button>
      {value && (
        <button type="button" title="Xóa ngày" onClick={() => { onChange(null); setOpen(false) }} className="absolute -right-1.5 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-ink-200 text-ink-600 group-hover:flex dark:bg-ink-700 dark:text-ink-200"><X size={10} /></button>
      )}
      {open && createPortal(
        <div ref={panelRef} role="dialog" aria-label="Chọn ngày" data-floating
          className="dntu-cal card anim-pop fixed z-[70] rounded-[6px] p-2 shadow-xl"
          style={{ width: `min(${CALENDAR_WIDTH}px, calc(100vw - 16px))`, left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}>
          <DayPicker
            mode="single"
            locale={vi}
            weekStartsOn={1}
            fixedWeeks
            formatters={CALENDAR_FORMATTERS}
            selected={selected}
            defaultMonth={selected}
            onSelect={pick}
            disabled={min ? { before: new Date(`${min}T00:00:00`) } : undefined}
            footer={
              <div className="dntu-cal-footer">
                <button type="button" className="dntu-cal-action" onClick={() => pick(new Date(new Date().toDateString()))}>Hôm nay</button>
                <button type="button" className="dntu-cal-action" onClick={() => pick(undefined)}>Xóa</button>
              </div>
            }
          />
        </div>,
        document.body,
      )}
    </span>
  )
}

// ---------- Dropdown: panel render ra body, kẹp trong viewport để không tràn ở màn hẹp ----------
export function Dropdown({ trigger, children, align = 'left', width = 220, maxHeight = 340, pill }: {
  trigger: ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right'; width?: number; maxHeight?: number; pill?: boolean
}) {
  const [open, setOpen] = useState(false)
  const trigRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  const place = useCallback(() => {
    const t = trigRef.current, p = panelRef.current
    if (!t || !p) return
    const r = t.getBoundingClientRect()
    const w = Math.min(width, window.innerWidth - 16)
    const h = p.offsetHeight
    const left = Math.max(8, Math.min(align === 'right' ? r.right - w : r.left, window.innerWidth - w - 8))
    let top = r.bottom + 6
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6)
    setPos({ left, top })
  }, [align, width])

  useLayoutEffect(() => { if (open) place() }, [open, place])
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => {
      const t = e.target as Node
      if (!trigRef.current?.contains(t) && !panelRef.current?.contains(t)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false) } }
    // capture: mousedown trong Modal/Drawer bị stopPropagation nên bubble listener không chạy được
    document.addEventListener('mousedown', down, true)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      document.removeEventListener('mousedown', down, true)
      document.removeEventListener('keydown', key)
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open, place])

  return (
    <div ref={trigRef} onClick={() => setOpen(o => !o)}>
      {trigger}
      {open && createPortal(
        // click trong panel bubble qua React tree (portal) tới wrapper toggle -> stopPropagation để close() không bị mở lại
        <div ref={panelRef} data-floating onClick={e => e.stopPropagation()} className={pill ? 'card anim-pop fixed z-[70] rounded-full px-2.5 py-1.5 shadow-xl' : 'card anim-pop fixed z-[70] overflow-y-auto rounded-[6px] p-1.5 shadow-xl'}
          style={{ width: `min(${width}px, calc(100vw - 16px))`, maxHeight: `min(${maxHeight}px, calc(100dvh - 16px))`, left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}>
          {children(() => setOpen(false))}
        </div>,
        document.body,
      )}
    </div>
  )
}

// ---------- SelectChip: thay <select> gốc — chip lọc có icon, đổi màu khi đang lọc, menu có dấu tích ----------
export type ChipOption<T extends string> = { value: T; label: string; icon?: ReactNode }
export function SelectChip<T extends string>({ icon, label, value, options, onChange, allLabel, width = 220, title, compact, outline, iconOnly }: {
  icon: ReactNode; label: string; value: T; options: ChipOption<T>[]; onChange: (v: T) => void
  /** có giá trị = chip lọc: thêm lựa chọn "tất cả" (value '') và tô đỏ nhạt khi đang lọc */
  allLabel?: string; width?: number; title?: string
  /** khi đang lọc chỉ hiện giá trị (bỏ nhãn "label:") cho thanh lọc hẹp */
  compact?: boolean
  /** viền mảnh quanh chip (dùng trong form/modal) */
  outline?: boolean
  /** chỉ hiện icon khi chưa lọc (gọn thanh công cụ); đang lọc thì hiện giá trị */
  iconOnly?: boolean
}) {
  const current = options.find(o => o.value === value)
  const active = !!allLabel && value !== ''
  const all = allLabel ? [{ value: '' as T, label: allLabel }, ...options] : options
  return (
    <Dropdown width={width} trigger={
      <button type="button" title={title ?? label}
        className={cx('inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[13px] transition-colors', outline && 'border border-app !h-7 !text-[12.5px]',
          active ? 'bg-dntu-50 font-medium text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200'
            : 'text-2 hover:bg-app hover:text-1')}>
        <span className={cx('flex', active ? '' : 'text-3')}>{icon}</span>
        {active || !allLabel
          ? <>{!(compact && (active || !allLabel)) && <span className={cx(active ? 'opacity-70' : 'text-3')}>{label}:</span>}<span className="font-semibold">{current?.label ?? value}</span></>
          : iconOnly ? null : <span>{label}</span>}
        {!(iconOnly && !active && !!allLabel) && <ChevronDown size={13} className="-mr-0.5 opacity-60" />}
      </button>}>
      {close => (
        <div role="listbox">
          {all.map(o => {
            const sel = o.value === value
            return (
              <button key={o.value || '__all'} type="button" role="option" aria-selected={sel} onClick={() => { close(); if (!sel) onChange(o.value) }}
                className={cx('flex w-full items-center gap-2.5 rounded-[5px] px-2 py-1.5 text-left text-[13px] transition-colors',
                  sel ? 'bg-dntu-50 font-medium text-1 dark:bg-dntu-950' : 'text-2 hover:bg-dntu-50 hover:text-1 dark:hover:bg-dntu-950')}>
                <span className="flex w-4 shrink-0 justify-center">{o.icon}</span>
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {sel && <Check size={14} className="shrink-0 text-dntu-600" />}
              </button>
            )
          })}
        </div>
      )}
    </Dropdown>
  )
}

// ---------- Popover: menu nổi gắn vào phần tử bất kỳ, render ra body để không bị sidebar cuộn cắt mất ----------
export function Popover({ anchor, onClose, children, width = 220, side = 'right' }: {
  anchor: DOMRect | null; onClose: () => void; children: ReactNode; width?: number; side?: 'right' | 'bottom'
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    if (!anchor) { setPos(null); return }
    const h = ref.current?.offsetHeight ?? 0
    const left = side === 'right' ? anchor.right + 6 : anchor.left
    const top = side === 'right' ? anchor.top - 6 : anchor.bottom + 4
    setPos({ left: Math.max(8, Math.min(left, window.innerWidth - width - 8)), top: Math.max(8, Math.min(top, window.innerHeight - h - 8)) })
  }, [anchor, side, width])
  useEffect(() => {
    if (!anchor) return
    const down = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (!ref.current?.contains(t) && !t.closest('[data-popover-trigger]')) onClose()
    }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
    // capture: mousedown trong Modal/Drawer bị stopPropagation nên bubble listener không chạy được
    document.addEventListener('mousedown', down, true)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down, true); document.removeEventListener('keydown', key) }
  }, [anchor, onClose])
  if (!anchor) return null
  return createPortal(
    <div ref={ref} data-floating className="card anim-pop fixed z-[60] p-1.5 shadow-xl" style={{ width, left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}>{children}</div>,
    document.body,
  )
}

export function MenuItem({ icon, label, onClick, danger, disabled, title }: { icon?: ReactNode; label: string; onClick?: () => void; danger?: boolean; disabled?: boolean; title?: string }) {
  return (
    <button disabled={disabled} onClick={onClick} title={title ?? label}
      className={cx('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors disabled:opacity-40',
        danger ? 'text-dntu-600 hover:bg-dntu-50 dark:hover:bg-dntu-950' : 'text-2 hover:bg-dntu-50 hover:text-1 dark:hover:bg-dntu-950')}>
      {icon}<span className="flex-1">{label}</span>
    </button>
  )
}

// ---------- Toast ----------
interface Toast { id: number; kind: 'ok' | 'err' | 'info'; text: string }
const toastArt = { ok: 'success', err: 'error', info: 'notifications' } as const
interface ToastStore { toasts: Toast[]; push: (kind: Toast['kind'], text: string) => void; remove: (id: number) => void }
let toastId = 1
export const useToasts = create<ToastStore>(set => ({
  toasts: [],
  push: (kind, text) => {
    const id = toastId++
    set(s => ({ toasts: [...s.toasts, { id, kind, text }] }))
    setTimeout(() => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })), 4200)
  },
  remove: (id) => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })),
}))
export const toast = {
  ok: (text: string) => useToasts.getState().push('ok', text),
  err: (text: string) => useToasts.getState().push('err', text),
  info: (text: string) => useToasts.getState().push('info', text),
}
export function ToastHost() {
  const { toasts } = useToasts()
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-5 z-[90] flex flex-col gap-2 sm:left-auto sm:right-5 sm:w-80">
      {toasts.map(t => (
        <div key={t.id} role={t.kind === 'err' ? 'alert' : 'status'} className={cx('anim-pop pointer-events-auto flex items-center gap-2.5 rounded-lg border px-3 py-2 text-[13px] font-medium shadow-lg',
          t.kind === 'ok' && 'border-mint-500/40 bg-mint-50 text-mint-700 dark:bg-mint-500/15 dark:text-mint-100',
          t.kind === 'err' && 'border-dntu-300 bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200',
          t.kind === 'info' && 'border-app bg-surface text-1')}>
          <FeedbackArt kind={toastArt[t.kind]} size={38} />
          <span className="min-w-0 wrap-break-word">{t.text}</span>
        </div>
      ))}
    </div>
  )
}

// ---------- misc ----------
export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="inline-block animate-spin rounded-full border-2 border-dntu-600 border-t-transparent" style={{ width: size, height: size }} />
}

export function EmptyState({ title, hint, action, icon, artwork = 'empty' }: {
  title: string; hint?: string; action?: ReactNode; icon?: ReactNode; artwork?: FeedbackArtKind
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon ?? <FeedbackArt kind={artwork} />}
      <div className="mt-4 text-[15px] font-semibold text-1">{title}</div>
      {hint && <div className="mt-1 max-w-sm text-[13px] text-3">{hint}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/**
 * Hộp xác nhận. `icon` cho biết loại thao tác (xóa, lưu trữ, rời…); `typeToConfirm` bắt người dùng gõ lại một chuỗi
 * (tên workspace/project) trước khi cho phép thao tác không hoàn tác.
 */
export function Confirm({ open, onClose, onConfirm, title, message, danger = true, confirmLabel, icon, typeToConfirm, children }: {
  open: boolean; onClose: () => void; onConfirm: () => unknown; title: string; message: ReactNode; danger?: boolean
  confirmLabel?: string; icon?: ReactNode; typeToConfirm?: string; children?: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [typed, setTyped] = useState('')
  useEffect(() => { if (open) { setTyped(''); setBusy(false) } }, [open])
  const blocked = !!typeToConfirm && typed.trim() !== typeToConfirm
  async function run() {
    if (blocked || busy) return
    setBusy(true)
    try { await onConfirm(); onClose() } catch { toast.err('Thao tác không thành công, hãy thử lại.') } finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title={null} size="sm">
      <div className="flex gap-4">
        <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
          danger ? 'bg-dntu-50 text-dntu-600 dark:bg-dntu-950 dark:text-dntu-200' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-200')}>
          {icon ?? <FeedbackArt kind="warning" size={34} />}
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h3 className="text-[16px] font-semibold text-1">{title}</h3>
          <div className="mt-1.5 text-[13.5px] leading-relaxed text-2">{message}</div>
          {children}
          {typeToConfirm && (
            <label className="mt-4 block">
              <span className="mb-1.5 block text-[12.5px] text-2">Gõ <b className="select-all font-semibold text-1">{typeToConfirm}</b> để xác nhận</span>
              <input className="input" value={typed} onChange={e => setTyped(e.target.value)} autoFocus onKeyDown={e => { if (e.key === 'Enter') run() }} />
            </label>
          )}
        </div>
      </div>
      <ModalFooter>
        <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
        <button type="button" autoFocus={!typeToConfirm} className={cx('btn', danger ? 'btn-danger' : 'btn-primary')} disabled={blocked || busy} onClick={run}>
          {busy ? 'Đang xử lý…' : confirmLabel ?? 'Xác nhận'}
        </button>
      </ModalFooter>
    </Modal>
  )
}

export function PriorityBadge({ value }: { value: string }) {
  const meta: Record<string, [string, string]> = {
    Urgent: ['Khẩn cấp', '#e5484d'], High: ['Cao', '#e8833a'], Medium: ['Trung bình', '#f5a524'], Low: ['Thấp', '#5d9cec'], None: ['—', '#8a93a5'],
  }
  const [label, color] = meta[value] ?? meta.None
  if (value === 'None') return null
  return <span className="chip whitespace-nowrap" style={{ background: color + '1c', color }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />{label}</span>
}


// ---------- error boundary toàn cục ----------
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  override state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  override componentDidCatch(error: Error) { console.error('UI crash', error) }
  override render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-screen items-center justify-center bg-app p-6">
        <div className="card max-w-md p-6 text-center" role="alert">
          <div className="mb-3 flex justify-center"><FeedbackArt kind="error" size={96} /></div>
          <div className="font-display text-lg font-bold text-1">Có lỗi giao diện xảy ra</div>
          <p className="mt-2 text-sm text-2">Cú DNTU đã ghi nhận sự cố. Hãy tải lại trang; nếu lỗi lặp lại, hãy báo cho quản trị viên.</p>
          <pre className="mt-3 max-h-28 overflow-auto rounded-lg bg-app p-2 text-left font-mono text-[11px] text-3">{this.state.error.message}</pre>
          <button className="btn btn-primary btn-sm mt-4" onClick={() => location.reload()}>Tải lại trang</button>
        </div>
      </div>
    )
  }
}

/* mức ưu tiên: cột tín hiệu 3 vạch; khẩn cấp là ô đỏ có dấu chấm than */
export function PriorityIcon({ value }: { value: string }) {
  const meta = priorityMeta(value)
  if (value === 'Urgent') return (
    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] bg-[#e5484d] text-[11px] font-bold leading-none text-white" title={meta.label}>!</span>
  )
  const level = ({ High: 3, Medium: 2, Low: 1 } as Record<string, number>)[value] ?? 0
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" className="shrink-0" aria-label={meta.label}>
      <title>{meta.label}</title>
      {[0, 1, 2].map(b => (
        <rect key={b} x={2 + b * 4.5} y={10 - b * 3.5} width="3" height={4 + b * 3.5} rx="1"
          fill={b < level ? meta.color : 'var(--color-ink-300)'} opacity={b < level ? 1 : 0.6} />
      ))}
    </svg>
  )
}

/** Panel trượt từ phải: header (nhãn nhỏ + tiêu đề + thao tác + nút đóng), thân cuộn riêng. Esc để đóng. */
export function Drawer({ onClose, eyebrow, title, actions, width = 520, children }: {
  onClose: () => void; eyebrow?: ReactNode; title: ReactNode; actions?: ReactNode; width?: number; children: ReactNode
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return createPortal(
    <div className="anim-fade fixed inset-0 z-50 flex justify-end bg-ink-950/30" onMouseDown={onClose}>
      <aside role="dialog" aria-modal="true" className="anim-slide-r flex h-full w-full flex-col border-l border-app bg-surface shadow-[-24px_0_64px_-24px_rgb(14_16_19/0.35)]" style={{ maxWidth: width }} onMouseDown={e => e.stopPropagation()}>
        <div className="flex shrink-0 items-start gap-3 border-b border-app px-5 py-3.5">
          <div className="min-w-0 flex-1">
            {eyebrow && <div className="mb-0.5 flex items-center gap-1.5 text-[12px] text-3">{eyebrow}</div>}
            <div className="text-[17px] font-semibold text-1">{title}</div>
          </div>
          {actions}
          <button type="button" aria-label="Đóng" className="-mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-3 transition-colors hover:bg-app hover:text-1" onClick={onClose}><X size={17} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>,
    document.body,
  )
}
