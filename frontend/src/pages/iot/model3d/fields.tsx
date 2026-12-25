// Ô nhập dùng trong bảng thông số: chỉ ghi khi người dùng chốt giá trị → một lần sửa = một bước hoàn tác.
import { useEffect, useState, type ReactNode } from 'react'
import { cx } from '../../../components/ui'
import { round } from './modelDoc'

export function Num({ label, v, step = 0.5, min = -500, max = 500, onSet, disabled }: { label: string; v: number; step?: number; min?: number; max?: number; onSet: (v: number) => void; disabled?: boolean }) {
  const [t, setT] = useState(String(round(v)))
  useEffect(() => setT(String(round(v))), [v])
  const put = (x: number) => { const n = round(Math.max(min, Math.min(max, x)), 2); setT(String(n)); if (Math.abs(n - v) > 1e-6) onSet(n) }
  const commit = () => { const n = Number(t.replace(',', '.')); if (t.trim() && Number.isFinite(n)) put(n); else setT(String(round(v))) }
  return (
    <label className="block min-w-0 text-[10.5px] text-3">{label}
      <input inputMode="decimal" className="input input-sm mt-0.5 w-full px-1.5 font-mono text-[11.5px]" value={t} disabled={disabled}
        onChange={e => setT(e.target.value)} onBlur={commit}
        onKeyDown={e => {
          e.stopPropagation()
          if (e.key === 'Enter') commit()
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); put(v + (e.key === 'ArrowUp' ? step : -step) * (e.shiftKey ? 5 : 1)) }
        }} />
    </label>
  )
}
export function Slide({ label, v, min, max, step, unit = '', onSet, live }: { label: string; v: number; min: number; max: number; step: number; unit?: string; onSet: (v: number) => void; live?: boolean }) {
  const [d, setD] = useState<number | null>(null)
  const x = d ?? v, end = () => { if (d != null) { if (d !== v) onSet(d); setD(null) } }
  return (
    <label className="block text-[11.5px] text-2">
      <span className="flex justify-between gap-2"><span>{label}</span><span className="font-mono text-[11px] text-3">{round(x)}{unit}</span></span>
      <input type="range" className="mt-0.5 h-4 w-full accent-dntu-600" min={min} max={max} step={step} value={x}
        onChange={e => { const n = Number(e.target.value); if (live) onSet(n); else setD(n) }} onPointerUp={end} onKeyUp={end} onBlur={end} onKeyDown={e => e.stopPropagation()} />
    </label>
  )
}
export function Txt({ label, v, onSet, placeholder }: { label: string; v: string; onSet: (v: string) => void; placeholder?: string }) {
  const [t, setT] = useState(v)
  useEffect(() => setT(v), [v])
  return (
    <label className="block text-[10.5px] text-3">{label}
      <input className="input input-sm mt-0.5 w-full text-[12px]" value={t} maxLength={80} placeholder={placeholder} onChange={e => setT(e.target.value)}
        onBlur={() => { if (t !== v) onSet(t) }} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur() }} />
    </label>
  )
}
export const Sec = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-b border-app px-3 py-2.5 last:border-0"><h4 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-3">{title}</h4><div className="space-y-2">{children}</div></section>
)
export function IconBtn({ title, onClick, on, disabled, children }: { title: string; onClick: () => void; on?: boolean; disabled?: boolean; children: ReactNode }) {
  return <button type="button" title={title} aria-label={title} aria-pressed={on} disabled={disabled} onClick={onClick}
    className={cx('flex h-7 min-w-7 items-center justify-center gap-1 rounded-md px-1.5 text-[11.5px] font-medium transition-colors disabled:opacity-35',
      on ? 'bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300' : 'text-2 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800')}>{children}</button>
}
