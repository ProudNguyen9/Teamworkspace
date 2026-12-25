// Artwork breadboard half+: thân nhựa kem, rãnh giữa, lỗ vuông kim loại, vạch đỏ/xanh dọc đường nguồn.
import { memo, type ReactElement } from 'react'
import { BB_H, BB_LETTERS, BB_P, BB_STRIPS, BB_W, BB_Y0, RAIL_COLS, bbLetterX, bbRailNo } from './breadboard'

const HOLE = 3.1

function Art() {
  const holes: ReactElement[] = []
  for (let n = 0; n < BB_STRIPS; n++)
    for (let i = 0; i < 10; i++)
      holes.push(<rect key={`${n}.${i}`} x={bbLetterX(i) - HOLE / 2} y={BB_Y0 + n * BB_P - HOLE / 2} width={HOLE} height={HOLE} rx={0.5} />)
  const rails: ReactElement[] = []
  for (const { k, x } of RAIL_COLS)
    for (let m = 0; m < 48; m++)
      if (bbRailNo(m) > 0) rails.push(<rect key={`${k}${m}`} x={x - HOLE / 2} y={BB_Y0 + m * BB_P - HOLE / 2} width={HOLE} height={HOLE} rx={0.5} />)
  const rowLabels: ReactElement[] = []
  for (let n = 1; n <= BB_STRIPS; n++)
    if (n === 1 || n % 5 === 0) {
      const y = BB_Y0 + (n - 1) * BB_P + 2
      rowLabels.push(<text key={`l${n}`} x={bbLetterX(0) - 8.6} y={y} textAnchor="end">{n}</text>)
      rowLabels.push(<text key={`r${n}`} x={bbLetterX(9) + 8.6} y={y} textAnchor="start">{n}</text>)
    }
  const railTop = BB_Y0 - 9, railBot = BB_H - BB_Y0 + 9
  return (
    <g>
      <defs>
        <linearGradient id="bbBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f1efe6" /><stop offset="1" stopColor="#dcd9cb" />
        </linearGradient>
      </defs>
      <rect width={BB_W} height={BB_H} rx={4} fill="url(#bbBody)" stroke="#b9b5a3" strokeWidth={0.9} />
      <rect x={1.2} y={1.2} width={BB_W - 2.4} height={BB_H - 2.4} rx={3.2} fill="none" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={0.8} />
      {/* rãnh giữa dành cho IC DIP */}
      <rect x={bbLetterX(4) + 7.4} y={5} width={bbLetterX(5) - bbLetterX(4) - 14.8} height={BB_H - 10} fill="#c9c5b3" stroke="#aaa592" strokeWidth={0.6} />
      <rect x={bbLetterX(4) + 8.6} y={5} width={bbLetterX(5) - bbLetterX(4) - 17.2} height={BB_H - 10} fill="#d8d4c3" />
      {/* vạch đường nguồn: đỏ (+) ngoài, xanh (−) trong */}
      {[
        { x: RAIL_COLS[0].x - 5.6, c: '#d9433f' }, { x: RAIL_COLS[1].x + 5.6, c: '#2f6fd1' },
        { x: RAIL_COLS[2].x - 5.6, c: '#2f6fd1' }, { x: RAIL_COLS[3].x + 5.6, c: '#d9433f' },
      ].map((l, i) => <rect key={i} x={l.x - 0.5} y={railTop} width={1} height={railBot - railTop} fill={l.c} opacity={0.85} />)}
      <g fill="#34383f">{holes}{rails}</g>
      <g fill="#d9433f" fontSize={7} fontWeight={700} fontFamily="monospace" textAnchor="middle">
        <text x={RAIL_COLS[0].x} y={7.5}>+</text><text x={RAIL_COLS[3].x} y={7.5}>+</text>
        <text x={RAIL_COLS[0].x} y={BB_H - 3}>+</text><text x={RAIL_COLS[3].x} y={BB_H - 3}>+</text>
      </g>
      <g fill="#2f6fd1" fontSize={7} fontWeight={700} fontFamily="monospace" textAnchor="middle">
        <text x={RAIL_COLS[1].x} y={7.5}>−</text><text x={RAIL_COLS[2].x} y={7.5}>−</text>
        <text x={RAIL_COLS[1].x} y={BB_H - 3}>−</text><text x={RAIL_COLS[2].x} y={BB_H - 3}>−</text>
      </g>
      <g fill="#8a8672" fontSize={4.6} fontFamily="monospace" textAnchor="middle">
        {BB_LETTERS.split('').map((c, i) => <text key={c} x={bbLetterX(i)} y={BB_Y0 - 5}>{c}</text>)}
      </g>
      <g fill="#8a8672" fontSize={4.6} fontFamily="monospace">{rowLabels}</g>
    </g>
  )
}

export const BreadboardArt = memo(Art)
