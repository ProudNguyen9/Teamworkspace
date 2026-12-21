import { useState, type ReactNode } from 'react'
import { cx } from '../lib/utils'

/**
 * Các nguyên mẫu biểu đồ SVG vẽ tay cho trang Phân tích — không dùng thư viện ngoài.
 * Phong cách "hồ sơ in ấn": hairline mảnh, màu lấy từ token DNTU, chữ nhỏ rõ ràng.
 */

// ---------- Khung card chung cho một cụm biểu đồ ----------

export function ChartCard({ title, caption, action, children, className }: {
  title: string
  caption?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cx('card flex min-w-0 flex-col p-5', className)}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[14px] font-bold text-1">{title}</h2>
          {caption && <p className="mt-0.5 text-[11.5px] text-3">{caption}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

// ---------- Donut ----------

const TAU = Math.PI * 2

export function Donut({ data, size = 168, thickness = 20, center }: {
  data: { label: string; value: number; color: string }[]
  size?: number
  thickness?: number
  center?: ReactNode
}) {
  const total = data.reduce((s, d) => s + d.value, 0)
  const r = (size - thickness) / 2
  const C = TAU * r
  // khe hở nhỏ giữa các cung để tách nhóm (bỏ khi chỉ có 1 cung)
  const gapFrac = data.filter(d => d.value > 0).length > 1 ? Math.min(0.015, 3 / C) : 0
  const segments = data.reduce<(typeof data[number] & { len: number; off: number })[]>((segs, d) => {
    const acc = segs.reduce((s, x) => s + x.value, 0) / Math.max(1, total)
    segs.push({ ...d, len: Math.max(0, (d.value / Math.max(1, total) - gapFrac) * C), off: -acc * C })
    return segs
  }, [])

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--tw-border)" strokeWidth={thickness} opacity={total ? 0 : 0.45} />
        {total > 0 && segments.map((d, i) => {
          const { len, off } = d
          return len > 0 ? (
            <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={d.color} strokeWidth={thickness}
              strokeDasharray={`${len} ${C - len}`} strokeDashoffset={off}>
              <title>{d.label}: {d.value}</title>
            </circle>
          ) : null
        })}
      </svg>
      {center && <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{center}</div>}
    </div>
  )
}

// ---------- Cột dọc (vận tốc sprint) ----------

/** path hình chữ nhật chỉ bo 2 góc trên */
const roundedTop = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`

export function ColumnChart({ data, height = 172, colWidth = 44, color = 'var(--color-dntu-600)' }: {
  data: { label: string; value: number }[]
  height?: number
  colWidth?: number
  color?: string
}) {
  const TOP = 18      // chỗ cho nhãn giá trị
  const BOTTOM = 22   // chỗ cho nhãn sprint
  const plotH = height - TOP - BOTTOM
  const max = Math.max(1, ...data.map(d => d.value))
  const barW = Math.min(30, colWidth - 12)
  const width = Math.max(1, data.length) * colWidth

  // vạch kẻ ngang ở 1/3 và 2/3 — gợi ý tỉ lệ mà không rối
  const gridYs = [TOP + plotH / 3, TOP + (plotH * 2) / 3]

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="block min-w-full">
        {gridYs.map((y, i) => (
          <line key={i} x1={0} x2={width} y1={y} y2={y} stroke="var(--tw-border)" strokeWidth={1} strokeDasharray="3 5" opacity={0.7} />
        ))}
        {data.map((d, i) => {
          const x = i * colWidth + (colWidth - barW) / 2
          const h = Math.max(3, (d.value / max) * plotH)
          const y = TOP + plotH - h
          return (
            <g key={i}>
              <path d={roundedTop(x, y, barW, h, 3)} fill={color}>
                <title>{d.label}: {d.value} việc hoàn thành</title>
              </path>
              <text x={i * colWidth + colWidth / 2} y={y - 5} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="var(--tw-text-2)">{d.value}</text>
              <text x={i * colWidth + colWidth / 2} y={height - 7} textAnchor="middle" fontSize={10} fill="var(--tw-text-3)">
                {d.label.length > 9 ? d.label.slice(0, 8) + '…' : d.label}
              </text>
            </g>
          )
        })}
        <line x1={0} x2={width} y1={TOP + plotH + 0.5} y2={TOP + plotH + 0.5} stroke="var(--tw-border)" strokeWidth={1} />
      </svg>
    </div>
  )
}

// ---------- Radar (đa giác cân bằng — ưu tiên, phân bổ) ----------

export function Radar({ data, size = 300, rings = 4, color = 'var(--color-dntu-600)', maxValue = 100, unit = '' }: {
  data: { label: string; value: number }[]
  size?: number
  rings?: number
  color?: string
  maxValue?: number
  unit?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const n = data.length
  const cx = size / 2
  const cy = size / 2
  const R = size / 2 - 40 // chừa chỗ cho nhãn trục
  const max = Math.max(1, maxValue)
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n
  const at = (i: number, r: number) => [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))] as const
  const ringPoints = (frac: number) => data.map((_, i) => at(i, R * frac).join(',')).join(' ')
  const valuePoints = data.map((d, i) => at(i, Math.max(0.02, Math.min(1, d.value / max)) * R))

  if (n < 3) return null

  return (
    <svg viewBox={`-60 0 ${size + 120} ${size}`} className="mx-auto block h-auto w-full" style={{ maxWidth: size + 120 }} onMouseLeave={() => setHover(null)}>
      {Array.from({ length: rings }, (_, i) => i + 1).map(i => (
        <polygon key={i} points={ringPoints(i / rings)} fill={i % 2 ? 'var(--color-dntu-50)' : 'none'} fillOpacity={i % 2 ? 0.55 : 0}
          stroke="var(--tw-border)" strokeWidth={1} />
      ))}
      {Array.from({ length: rings }, (_, i) => i + 1).map(i => (
        <text key={'t' + i} x={cx + 4} y={cy - (R * i) / rings + 3} fontSize={9} fill="var(--tw-text-3)">{Math.round((max * i) / rings)}</text>
      ))}
      {data.map((_, i) => {
        const [x, y] = at(i, R)
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--tw-border)" strokeWidth={1} />
      })}
      <polygon points={valuePoints.map(p => p.join(',')).join(' ')} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={2.2} strokeLinejoin="round" />
      {data.map((_, i) => {
        const [x, y] = valuePoints[i]
        const [hx, hy] = at(i, R + 10)
        return (
          <g key={i} onMouseEnter={() => setHover(i)}>
            <circle cx={hx} cy={hy} r={24} fill="transparent" />
            <circle cx={x} cy={y} r={hover === i ? 6 : 4} fill="var(--tw-surface)" stroke={color} strokeWidth={2.2} className="transition-all" />
          </g>
        )
      })}
      {data.map((d, i) => {
        const [x, y] = at(i, R + 20)
        const c = Math.cos(angle(i))
        const s = Math.sin(angle(i))
        return (
          <text key={i} x={x} y={y + (s > 0.5 ? 6 : s < -0.5 ? -2 : 3.5)}
            textAnchor={c > 0.35 ? 'start' : c < -0.35 ? 'end' : 'middle'}
            fontSize={11.5} fontWeight={hover === i ? 700 : 600} fill={hover === i ? 'var(--tw-text-1)' : 'var(--tw-text-2)'}>
            {d.label}
          </text>
        )
      })}
      {hover != null && (() => {
        const [x, y] = valuePoints[hover]
        const w = 86, h = 38
        const left = Math.min(Math.max(4, x - w / 2), size - w - 4)
        const top = y - h - 12 < 4 ? y + 12 : y - h - 12
        return (
          <g pointerEvents="none">
            <rect x={left} y={top} width={w} height={h} rx={5} fill="var(--tw-surface)" stroke="var(--tw-border)" />
            <text x={left + w / 2} y={top + 15} textAnchor="middle" fontSize={10.5} fill="var(--tw-text-2)">{data[hover].label}</text>
            <text x={left + w / 2} y={top + 30} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--tw-text-1)">{Math.round(data[hover].value)}{unit}</text>
          </g>
        )
      })()}
    </svg>
  )
}

// ---------- Đồng hồ cung (tỉ lệ hoàn thành / mức độ lấp đầy) ----------

export function Gauge({ value, size = 176, thickness = 12, color = '#00a57d', label, caption }: {
  value: number          // 0–100
  size?: number
  thickness?: number
  color?: string
  label?: string
  caption?: string
}) {
  const w = size
  const h = size / 2 + 22
  const c = w / 2
  const cy = h - 10
  const r = c - thickness / 2 - 4
  const frac = Math.max(0, Math.min(100, value)) / 100
  const polar = (deg: number): [number, number] => [
    c + r * Math.cos((deg * Math.PI) / 180),
    cy + r * Math.sin((deg * Math.PI) / 180),
  ]
  const arc = (from: number, to: number) => {
    const [x1, y1] = polar(from)
    const [x2, y2] = polar(to)
    return `M ${x1} ${y1} A ${r} ${r} 0 ${from - to > 180 ? 1 : 0} 1 ${x2} ${y2}`
  }
  // cung nền từ 180° (trái) → 0° (phải) qua đỉnh
  const ticks: { deg: number; label: string }[] = [
    { deg: 180, label: '0' },
    { deg: 90, label: '50' },
    { deg: 0, label: '100' },
  ]

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="mx-auto block">
      <path d={arc(180, 0)} fill="none" stroke="var(--tw-border)" strokeWidth={thickness} strokeLinecap="round" opacity={0.55} />
      {frac > 0.005 && (
        <path d={arc(180, 180 - frac * 180)} fill="none" stroke={color} strokeWidth={thickness} strokeLinecap="round" />
      )}
      {ticks.map(t => {
        const [x] = polar(t.deg)
        return (
          <text key={t.deg} x={x} y={cy + 12} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="var(--tw-text-3)">
            {t.label}
          </text>
        )
      })}
      <text x={c} y={cy - r * 0.28} textAnchor="middle" fontSize={26} fontWeight={700} fill="var(--tw-text)" fontFamily="inherit" className="font-display">
        {Math.round(frac * 100)}%
      </text>
      {label && <text x={c} y={cy - r * 0.28 + 15} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="var(--tw-text-3)">{label}</text>}
      {caption && <text x={c} y={h - 1} textAnchor="middle" fontSize={10} fill="var(--tw-text-3)">{caption}</text>}
    </svg>
  )
}

// ---------- Thanh ngang (ưu tiên, khối lượng) ----------

export function HBar({ rows }: {
  rows: { key: string; label: string; value: number; color: string; icon?: ReactNode; suffix?: string }[]
}) {
  const max = Math.max(1, ...rows.map(r => r.value))
  return (
    <div className="space-y-3">
      {rows.map(r => (
        <div key={r.key} className="flex items-center gap-3">
          <div className="flex w-36 min-w-0 shrink-0 items-center gap-2">
            {r.icon}
            <span className="truncate text-[12px] font-medium text-2">{r.label}</span>
          </div>
          <div className="h-[7px] min-w-0 flex-1 rounded-[3px] bg-ink-100 dark:bg-ink-800">
            <div className="h-full rounded-[3px] transition-[width] duration-300" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 6 : 0, background: r.color }} />
          </div>
          <span className="w-12 shrink-0 text-right text-[11.5px] font-semibold tabular-nums text-2">
            {r.value}{r.suffix && <span className="ml-1 font-normal text-3">{r.suffix}</span>}
          </span>
        </div>
      ))}
    </div>
  )
}
