// Logic analyzer: vẽ dạng sóng các chân GPIO từ luồng pin events của QEMU.
import { useMemo } from 'react'

export interface PinTrace { t: number; gpio: number; v: number }

const WIN_MS = 6000
const W = 560, CH_H = 30, PAD_L = 64

export function LogicAnalyzer({ traces, running }: { traces: PinTrace[]; running: boolean }) {
  const now = traces.length ? traces[traces.length - 1].t : 0
  const t0 = now - WIN_MS
  const gpios = useMemo(() => {
    const s = new Set<number>()
    for (const e of traces) if (e.t >= t0 - WIN_MS) s.add(e.gpio)
    return [...s].sort((a, b) => a - b).slice(-14)
  }, [traces, t0])

  if (!gpios.length)
    return (
      <div className="flex h-full items-center justify-center text-[12px] text-[var(--tw-text-tertiary)]">
        {running ? 'Chưa có sự kiện chân nào — firmware chưa đảo GPIO.' : 'Chạy mô phỏng để thu dạng sóng chân.'}
      </div>
    )

  const x = (t: number) => PAD_L + ((t - t0) / WIN_MS) * (W - PAD_L - 8)

  return (
    <svg viewBox={`0 0 ${W} ${gpios.length * CH_H + 20}`} className="h-full w-full">
      {gpios.map((g, i) => {
        const y0 = i * CH_H + 12, hi = y0 + 2, lo = y0 + CH_H - 8
        const ev = traces.filter(e => e.gpio === g && e.t >= t0)
        // mức tại t0: sự kiện cuối trước cửa sổ (hoặc LOW)
        let prev = 0
        for (let j = traces.length - 1; j >= 0; j--)
          if (traces[j].gpio === g && traces[j].t < t0) { prev = traces[j].v; break }
        let d = `M ${x(t0)} ${prev ? hi : lo}`
        let cur = prev
        for (const e of ev) {
          d += ` L ${x(e.t)} ${cur ? hi : lo} L ${x(e.t)} ${e.v ? hi : lo}`
          cur = e.v
        }
        d += ` L ${x(now)} ${cur ? hi : lo}`
        return (
          <g key={g}>
            <text x={4} y={y0 + CH_H / 2 + 3} fontSize={10} fill="var(--tw-text-secondary)" fontFamily="monospace">GPIO{g}</text>
            <line x1={PAD_L} y1={lo + 2} x2={W - 8} y2={lo + 2} stroke="var(--tw-border-subtle)" strokeDasharray="2 4" />
            <path d={d} fill="none" stroke="#00a57d" strokeWidth={1.6} />
          </g>
        )
      })}
      <text x={PAD_L} y={gpios.length * CH_H + 14} fontSize={9} fill="var(--tw-text-tertiary)">← {WIN_MS / 1000}s</text>
      <text x={W - 30} y={gpios.length * CH_H + 14} fontSize={9} fill="var(--tw-text-tertiary)">now</text>
    </svg>
  )
}
