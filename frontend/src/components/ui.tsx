import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { X } from 'lucide-react'
import { cx, initials } from '../lib/utils'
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

// ---------- Modal ----------
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/45 p-4 pt-[8vh]" onMouseDown={onClose}>
      <div className={cx('card anim-pop w-full p-6 shadow-2xl', wide ? 'max-w-2xl' : 'max-w-md')} onMouseDown={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-1">{title}</h3>
          <button className="btn-ghost btn btn-sm -mr-1.5 px-1.5" onClick={onClose}><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

// ---------- Dropdown ----------
export function Dropdown({ trigger, children, align = 'left', width = 220 }: {
  trigger: ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right'; width?: number
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])
  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen(o => !o)}>{trigger}</div>
      {open && (
        <div className={cx('card anim-pop absolute z-40 mt-1.5 p-1.5 shadow-xl', align === 'right' ? 'right-0' : 'left-0')} style={{ width }}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export function MenuItem({ icon, label, onClick, danger, disabled }: { icon?: ReactNode; label: string; onClick?: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick}
      className={cx('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors disabled:opacity-40',
        danger ? 'text-dntu-600 hover:bg-dntu-50 dark:hover:bg-dntu-950' : 'text-2 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800')}>
      {icon}<span className="flex-1">{label}</span>
    </button>
  )
}

// ---------- Toast ----------
interface Toast { id: number; kind: 'ok' | 'err' | 'info'; text: string }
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
    <div className="pointer-events-none fixed bottom-5 right-5 z-[90] flex w-80 flex-col gap-2">
      {toasts.map(t => (
        <div key={t.id} className={cx('anim-pop pointer-events-auto rounded-xl border px-4 py-3 text-[13px] font-medium shadow-lg',
          t.kind === 'ok' && 'border-mint-500/40 bg-mint-50 text-mint-700 dark:bg-mint-500/15 dark:text-mint-100',
          t.kind === 'err' && 'border-dntu-300 bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200',
          t.kind === 'info' && 'border-app bg-surface text-1')}>
          {t.text}
        </div>
      ))}
    </div>
  )
}

// ---------- misc ----------
export function Spinner({ size = 18 }: { size?: number }) {
  return <span className="inline-block animate-spin rounded-full border-2 border-dntu-600 border-t-transparent" style={{ width: size, height: size }} />
}

export function EmptyState({ title, hint, action, icon }: { title: string; hint?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon ?? <svg width="72" height="72" viewBox="0 0 64 64" className="opacity-70">
        <rect width="64" height="64" rx="16" fill="var(--tw-border)" opacity=".45" />
        <path d="M32 14c-8 0-13 6-13 14 0 10 5 18 13 21 8-3 13-11 13-21 0-8-5-14-13-14z" fill="var(--tw-surface)" stroke="var(--tw-border)" />
        <circle cx="26.5" cy="28" r="4.5" fill="var(--tw-border)" /><circle cx="37.5" cy="28" r="4.5" fill="var(--tw-border)" />
        <path d="M32 33l-2 3.4h4z" fill="#f5a524" />
      </svg>}
      <div className="mt-4 text-[15px] font-semibold text-1">{title}</div>
      {hint && <div className="mt-1 max-w-sm text-[13px] text-3">{hint}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Confirm({ open, onClose, onConfirm, title, message, danger = true, confirmLabel }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: string; danger?: boolean; confirmLabel?: string
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-2">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn btn-outline" onClick={onClose}>Hủy</button>
        <button className={cx('btn', danger ? 'btn-danger' : 'btn-primary')} onClick={() => { onConfirm(); onClose() }}>{confirmLabel ?? 'Xác nhận'}</button>
      </div>
    </Modal>
  )
}

export function PriorityBadge({ value }: { value: string }) {
  const meta: Record<string, [string, string]> = {
    Urgent: ['Khẩn cấp', '#e5484d'], High: ['Cao', '#e8833a'], Medium: ['Trung bình', '#f5a524'], Low: ['Thấp', '#5d9cec'], None: ['—', '#8a93a5'],
  }
  const [label, color] = meta[value] ?? meta.None
  if (value === 'None') return null
  return <span className="chip" style={{ background: color + '1c', color }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />{label}</span>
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
        <div className="card max-w-md p-6 text-center">
          <div className="font-display text-lg font-bold text-1">Có lỗi giao diện xảy ra</div>
          <p className="mt-2 text-sm text-2">Cú DNTU đã ghi nhận sự cố. Hãy tải lại trang; nếu lỗi lặp lại, hãy báo cho quản trị viên.</p>
          <pre className="mt-3 max-h-28 overflow-auto rounded-lg bg-app p-2 text-left font-mono text-[11px] text-3">{this.state.error.message}</pre>
          <button className="btn btn-primary btn-sm mt-4" onClick={() => location.reload()}>Tải lại trang</button>
        </div>
      </div>
    )
  }
}
