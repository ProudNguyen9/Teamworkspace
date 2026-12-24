/* eslint-disable react/only-export-components */
// Vật dụng dựng chi tiết: nhà cửa, xe cộ, cây cối, con người. Gốc = tâm mặt đáy, kích thước cm lấy từ item.s.
import type { ReactNode } from 'react'
import * as THREE from 'three'
import type { Act } from '../partIO'
import { openingOf, tankCavity, textOf } from './catalog'
import { Ball, Box, Contact, Cyl, Foliage, glassy, Glow, Lawn, Mover, Pill, pr, Prism, Shape, Text, Torus, type Tuft } from './kit'
import { geoOf, leafTexture, loft, roofTiles, surfaceOf, waterTexture, type Cut } from './materials'
import type { ModelItem, V3 } from './modelDoc'

export interface ItemView {
  it: ModelItem
  /** độ mở 0..1 của cửa/cổng/nắp */
  frac: number
  level: number
  moist: number
  /** trạng thái linh kiện nối vào khe (null = chưa nối) */
  act: (slot: string) => Act | null
}
export type ShapeFn = (v: ItemView & { w: number; h: number; d: number; c: string; m: string }) => ReactNode
const PI = Math.PI, H = PI / 2
export const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const, SIDES = [-1, 1] as const
export const shade = (c: string, k: number) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString()
export const mix = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k))).getHexString()
/** Màn hình/đèn: 0..1 */
export const kOf = (a: Act | null) => (a ? Math.min(1, a.on) : 0)
export const soilColor = (moist: number) => mix('#b8946c', '#54382a', moist / 75)
export const Rod = ({ a, b, r, c, m = 'metal' }: { a: V3; b: V3; r: number; c: string; m?: string }) => {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())), o = p.clone().add(q).multiplyScalar(0.5)
  return <Cyl r={r} h={p.distanceTo(q)} at={[o.x, o.y, o.z]} rot={[e.x, e.y, e.z]} c={c} m={m} seg={14} />
}
export const Glass = ({ s, at, tint = '#a9cfdc', op = 0.3 }: { s: V3; at: V3; tint?: string; op?: number }) => <Box s={s} at={at} c={tint} m="acrylic" op={op} shadow={false} />

export function Water({ w, d, y0, y1, round, r }: { w: number; d: number; y0: number; y1: number; round?: boolean; r?: number }) {
  const h = y1 - y0
  if (h < 0.05) return null
  const { normal, light } = waterTexture(), k = Math.min(1, h / 3), T = 13
  const flat = (key: string, lift = 0) => geoOf(`w${key}${w},${d},${round ? r : 0}`, () => {
    const g = round ? new THREE.CircleGeometry(r, 48) : new THREE.PlaneGeometry(w, d), p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / T + lift, p.getY(i) / T)
    return g
  })
  return <>
    <mesh position={[0, y0 + h / 2, 0]} raycast={() => null}>{round ? <cylinderGeometry args={[r, r, h, 40, 1, true]} /> : <boxGeometry args={[w, h, d]} />}<meshPhysicalMaterial color="#3f9db5" transparent opacity={0.22 + k * 0.14} roughness={0.2} depthWrite={false} /></mesh>
    {/* mạng sáng nắng rọi xuống đáy */}
    <mesh position={[0, y0 + 0.06, 0]} rotation={[-H, 0, 0]} geometry={flat('c', 0.3)} receiveShadow raycast={() => null}><meshStandardMaterial color="#f2fff8" map={light} transparent opacity={0.6} depthWrite={false} roughness={1} polygonOffset polygonOffsetFactor={-2} /></mesh>
    <mesh position={[0, y1 + 0.01, 0]} rotation={[-H, 0, 0]} geometry={flat('t')} receiveShadow renderOrder={2}><meshPhysicalMaterial color="#2c8aa6" transparent opacity={0.34} roughness={0.04} normalMap={normal} normalScale={RIPPLE} envMapIntensity={1.5} depthWrite={false} onBeforeCompile={glassy} /></mesh>
  </>
}
const RIPPLE = new THREE.Vector2(0.32, 0.32)
/** Tường có một ô khoét. */
export function HoleWall({ it, c, m, trim }: { it: ModelItem; c: string; m?: string; trim?: ReactNode }) {
  const [w, h, d] = it.s, o = openingOf(it), l = o.x - o.w / 2 + w / 2, r = w / 2 - (o.x + o.w / 2), top = h - o.y - o.h
  // liền mảng: không bo cạnh ở chỗ ghép
  const B = (s: V3, at: V3) => <Box s={s} at={at} r={0} c={c} m={m} />
  return <>
    {l > 0.01 && B([l, h, d], [-w / 2 + l / 2, h / 2, 0])}
    {r > 0.01 && B([r, h, d], [w / 2 - r / 2, h / 2, 0])}
    {top > 0.01 && B([o.w, top, d], [o.x, h - top / 2, 0])}
    {o.y > 0.01 && B([o.w, o.y, d], [o.x, o.y / 2, 0])}
    {trim}
  </>
}
/** Bánh xe: lốp có gờ, mâm năm chấu. */
const Tyre = ({ r, t }: { r: number; t: number }) => <>
  <Torus r={r * 0.76} t={r * 0.24} rot={[H, 0, 0]} c="#1b1c1f" m="fabric" /><Cyl r={r * 0.9} h={t * 0.8} c="#1b1c1f" m="fabric" seg={36} />
  {SIDES.map(q => <group key={q} position={[0, q * t * 0.42, 0]}><Cyl r={r * 0.62} h={0.05} c="#33363b" m="metal" /><Torus r={r * 0.6} t={r * 0.05} rot={[H, 0, 0]} c="#e2e5ea" m="metal" />
    {[0, 1, 2, 3, 4].map(i => <group key={i} rotation={[0, i * 1.2566, 0]}><Box s={[r * 0.56, 0.08, r * 0.17]} at={[r * 0.3, 0, 0]} c="#dfe2e8" m="metal" /></group>)}<Cyl r={r * 0.13} h={0.12} c="#b9bec7" m="metal" seg={14} /></group>)}
</>
export const Wheels = ({ w, z, r, t = 0.8 }: { w: number; z: number[]; r: number; t?: number }) => <>{z.flatMap(q => SIDES.map(s => (
  <group key={`${q}${s}`} position={[s * (w / 2 - t / 2 + 0.02), r, q]} rotation={[0, 0, H]}><Tyre r={r} t={t} /></group>)))}</>
export const cuts = (h: number, w: number, d: number, y0: number, rows: number[][], e: number): Cut[] => rows.map(([z, y1, k, b]) => ({ z: z * d, y0: (b ?? y0) * h, y1: y1 * h, w: k * w, e }))
/** Đường viền mặt đường, vạch kẻ hơi mòn. */
export const Mark = ({ s, at, c = '#e9e6da' }: { s: V3; at: V3; c?: string }) => <Box s={s} at={at} c={c} m="concrete" shadow={false} />
const Dash = ({ len, x = 0, y, z = 0, n }: { len: number; x?: number; y: number; z?: number; n: number }) => (
  <group position={[x, y, z]}>{Array.from({ length: n }, (_, i) => <Mark key={i} s={[0.32, 0.03, len / n * 0.55]} at={[0, 0, (i + 0.5) * len / n - len / 2]} />)}</group>
)
export const crown = (w: number, d: number, h: number, y: number, n: number, s: number): Tuft[] => Array.from({ length: n }, (_, i) => {
  const a = i * 2.4 + s, k = i ? 0.24 + pr(i + s) * 0.07 : 0, q = i ? 0.21 + pr(i + s + 9) * 0.08 : 0.31
  return { at: [Math.cos(a) * w * k, y + h * (i ? 0.26 + pr(i + s + 5) * 0.5 : 0.56), Math.sin(a) * d * k], sc: [w * q, h * (i ? 0.2 : 0.4), d * q], n: i ? 34 : 70 }
})
/** Cây con: khóm lá xoè; héo và ngả màu khi đất khô. */
export const Sprouts = ({ w, d, y, h, moist, c, nx, nz }: { w: number; d: number; y: number; h: number; moist: number; c: string; nx: number; nz: number }) => {
  const k = Math.round(Math.min(1, 0.45 + moist / 70) * 10) / 10, col = mix('#b59a4a', c, Math.round(moist / 8) / 5)
  return <Foliage shadow size={h * 0.95} c={col} tips={mix(col, '#d9ef9a', 0.45)} tufts={Array.from({ length: nx * nz }, (_, i) => {
    const x = ((i % nx) + 0.5) / nx * w - w / 2, z = (Math.floor(i / nx) + 0.5) / nz * d - d / 2
    return { at: [x + (pr(i) - 0.5) * 0.3, y + h * 0.34 * k, z + (pr(i + 40) - 0.5) * 0.3] as V3, sc: [h * 0.42, h * 0.4 * k, h * 0.42] as V3, n: 13 }
  })} />
}
export const Skin = '#d9a27c'

/** Một mái dốc: ngói âm dương nếu chọn vật liệu Ngói, còn lại là tấm phẳng. */
const Slope = ({ m, top, bottom, L, c }: { m: string; top: number; bottom: number; L: number; c: string }) => m === 'tile'
  ? <Shape g={roofTiles(top, bottom, L)} c={c} m="clay" side={THREE.DoubleSide} />
  : <group rotation={[H, 0, 0]}><Prism at={[0, 0, -0.1]} pts={[[-top, 0], [-bottom, L], [bottom, L], [top, 0]]} d={0.3} c={c} m={m} /></group>

export const REAL: Record<string, ShapeFn> = {
  // ---- nhà ----
  'wall-door': ({ it, d, c, m }) => { const o = openingOf(it); return <HoleWall it={it} c={c} m={m} trim={<>{SIDES.map(s => <Box key={s} s={[0.3, o.h, d + 0.3]} at={[o.x + s * (o.w / 2 + 0.12), o.h / 2, 0]} c="#f7f4ec" m="plaster" />)}<Box s={[o.w + 0.54, 0.3, d + 0.3]} at={[o.x, o.h + 0.13, 0]} c="#f7f4ec" m="plaster" /></>} /> },
  'wall-window': ({ it, d, c, m }) => {
    const o = openingOf(it), t = 0.3, F = '#3b3f45'
    return <HoleWall it={it} c={c} m={m} trim={<group position={[o.x, o.y, 0]}>
      <Glass s={[o.w, o.h, 0.1]} at={[0, o.h / 2, 0]} />
      {SIDES.map(s => <Box key={s} s={[t, o.h, 0.5]} at={[s * (o.w / 2 - t / 2), o.h / 2, 0]} c={F} m="metal" />)}{[t / 2, o.h - t / 2].map(y => <Box key={y} s={[o.w, t, 0.5]} at={[0, y, 0]} c={F} m="metal" />)}
      <Box s={[t * 0.8, o.h, 0.42]} at={[0, o.h / 2, 0]} c={F} m="metal" />
      <Box s={[o.w + 1, 0.32, d + 1]} at={[0, -0.14, 0]} c="#e8e4da" m="concrete" />
    </group>} />
  },
  'glass-wall': ({ w, h, d, c }) => { const n = Math.max(1, Math.round(w / 6)), F = '#2f3338'; return <>
    <Glass s={[w - 0.3, h - 0.4, 0.12]} at={[0, h / 2, 0]} tint={c} op={0.26} />
    {[0.2, h - 0.2].map(y => <Box key={y} s={[w, 0.4, d]} at={[0, y, 0]} c={F} m="metal" />)}{Array.from({ length: n + 1 }, (_, i) => <Box key={i} s={[0.28, h, d]} at={[(i / n - 0.5) * (w - 0.28), h / 2, 0]} c={F} m="metal" />)}</> },
  railing: ({ w, h, d, c }) => { const n = Math.max(1, Math.round(w / 5)); return <><Glass s={[w - 0.2, h * 0.76, 0.12]} at={[0, h * 0.46, 0]} op={0.22} />
    <Box s={[w, 0.3, d]} at={[0, h - 0.15, 0]} c={c} m="metal" />{Array.from({ length: n + 1 }, (_, i) => <Box key={i} s={[0.24, h, 0.24]} at={[(i / n - 0.5) * (w - 0.24), h / 2, 0]} c={c} m="metal" />)}</> },
  door: ({ w, h, d, c, m, frac }) => { const F = shade(c, 0.72), lw = w - 1.1, lh = h - 0.58; return <>
    {SIDES.map(s => <Box key={s} s={[0.5, h, d]} at={[s * (w / 2 - 0.25), h / 2, 0]} c={F} m={m} />)}<Box s={[w, 0.5, d]} at={[0, h - 0.25, 0]} c={F} m={m} />
    <group position={[-w / 2 + 0.5, 0, 0]}><Mover v={frac} apply={(g, v) => { g.rotation.y = -v * 1.75 }}>
      <Box s={[lw, lh, d * 0.5]} at={[lw / 2, lh / 2 + 0.05, 0]} c={c} m={m} />
      {[[0.2, 0.3], [0.56, 0.3], [0.85, 0.16]].map(([k, q]) => SIDES.map(s => <group key={`${k}${s}`}><Box s={[lw * 0.66, lh * q, 0.1]} at={[lw / 2, lh * k, s * d * 0.25]} c={F} m={m} /><Box s={[lw * 0.54, lh * q * 0.76, 0.12]} at={[lw / 2, lh * k, s * (d * 0.25 + 0.03)]} c={shade(c, 1.12)} m={m} /></group>))}
      {SIDES.map(s => <group key={s} position={[lw - 0.6, lh * 0.45, s * (d * 0.25 + 0.05)]}><Box s={[0.26, 1.1, 0.08]} c="#c9a75c" m="metal" /><group position={[-0.34, 0.1, s * 0.22]} rotation={[0, 0, H]}><Pill r={0.1} h={0.85} c="#d8b56a" m="metal" /></group></group>)}
    </Mover></group></> },
  window: ({ w, h, d, frac }) => { const F = '#f4f3ee'; return <>
    {SIDES.map(s => <Box key={s} s={[0.36, h, d]} at={[s * (w / 2 - 0.18), h / 2, 0]} c={F} m="plastic" />)}{[0.18, h - 0.18].map(y => <Box key={y} s={[w, 0.36, d]} at={[0, y, 0]} c={F} m="plastic" />)}
    {SIDES.map(s => <group key={s} position={[s * (w / 2 - 0.36), 0, 0]}><Mover v={frac} apply={(g, v) => { g.rotation.y = s * v * 1.6 }}>
      {(q => <><Glass s={[q - 0.3, h - 1, 0.1]} at={[-s * q / 2, h / 2, 0]} />{[0.15, q - 0.15].map(x => <Box key={x} s={[0.3, h - 0.75, 0.32]} at={[-s * x, h / 2, 0]} c={F} m="plastic" />)}{[0.5, h / 2, h - 0.5].map(y => <Box key={y} s={[q, y === h / 2 ? 0.16 : 0.28, 0.32]} at={[-s * q / 2, y, 0]} c={F} m="plastic" />)}
        <Box s={[0.12, 0.6, 0.2]} at={[-s * (q - 0.16), h * 0.46, 0.22]} c="#c3c7ce" m="metal" /></>)(w / 2 - 0.38)}
    </Mover></group>)}</> },
  'roof-gable': ({ w, h, d, c, m }) => {
    const run = d / 2, rise = h - 0.9, a = Math.atan2(rise, run), L = Math.hypot(rise, run), q = m === 'tile' ? 'clay' : m
    return <>
      <group rotation={[0, H, 0]}><Prism pts={[[-run + 1.2, 0], [run - 1.2, 0], [0, rise - 0.75]]} d={w - 2.6} c="#efe7d6" m="plaster" /></group>
      {SIDES.map(s => <group key={s} position={[0, rise, 0]} rotation={[0, s > 0 ? 0 : PI, 0]}><group rotation={[a, 0, 0]}>
        <Box s={[w - 0.2, 0.34, L]} at={[0, -0.2, L / 2]} c="#6b4a30" m="wood" /><Slope m={m} top={w / 2} bottom={w / 2} L={L} c={c} />
        <Box s={[w, 0.7, 0.26]} at={[0, -0.22, L]} c="#f3efe6" m="plastic" />{SIDES.map(q => <Box key={q} s={[0.28, 0.85, L]} at={[q * w / 2, -0.1, L / 2]} c="#f3efe6" m="plastic" />)}</group>
        <group position={[0, -rise - 0.12, run + 0.28]} rotation={[0, 0, H]}><Cyl r={0.3} h={w} c="#dfe1e4" m="metal" seg={18} /></group></group>)}
      {Array.from({ length: Math.max(3, Math.round(w / 2.2)) }, (_, i, n = Math.max(3, Math.round(w / 2.2))) => <group key={i} position={[(i + 0.5) * w / n - w / 2, rise + 0.16, 0]} rotation={[0, 0, H - 0.05]}><Cyl r={0.62} r2={0.52} h={w / n + 0.12} c={shade(c, 0.86 + pr(i) * 0.16)} m={q} seg={18} /></group>)}
    </>
  },
  'roof-hip': ({ w, h, d, c, m }) => {
    const long = w >= d, W = long ? w : d, D = long ? d : w, ridge = Math.max(0.5, (W - D) / 2), rise = h - 0.7, a = Math.atan2(rise, D / 2), L = Math.hypot(rise, D / 2), b = Math.atan2(rise, W / 2 - ridge), M = Math.hypot(rise, W / 2 - ridge)
    return <group rotation={[0, long ? 0 : H, 0]}><Box s={[W - 0.5, 0.5, D - 0.5]} at={[0, 0.2, 0]} c="#f3efe6" m="plaster" />
      {SIDES.map(s => <group key={s} position={[0, rise + 0.1, 0]} rotation={[0, s > 0 ? 0 : PI, 0]}><group rotation={[a, 0, 0]}><Slope m={m} top={ridge} bottom={W / 2} L={L} c={c} /></group>
        <group rotation={[0, H, 0]} position={[ridge, 0, 0]}><group rotation={[b, 0, 0]}><Slope m={m} top={0.02} bottom={D / 2} L={M} c={c} /></group></group>
        {SIDES.map(q => <Rod key={q} a={[ridge, 0.24, 0]} b={[W / 2, -rise + 0.25, q * D / 2]} r={0.42} c={shade(c, 0.85)} m="clay" />)}</group>)}
      <group position={[0, rise + 0.3, 0]} rotation={[0, 0, H]}><Cyl r={0.5} h={ridge * 2} c={shade(c, 0.85)} m="clay" /></group></group>
  },
  'roof-flat': ({ w, h, d, c }) => <><Box s={[w, h * 0.5, d]} at={[0, h * 0.25, 0]} c={c} m="concrete" /><Box s={[w - 1.2, 0.1, d - 1.2]} at={[0, h * 0.5, 0]} c="#a9aba9" m="sand" />
    {[[0, d / 2 - 0.35, w, 0.7], [0, -d / 2 + 0.35, w, 0.7], [w / 2 - 0.35, 0, 0.7, d], [-w / 2 + 0.35, 0, 0.7, d]].map(([x, z, a, b], i) => <Box key={i} s={[a, h, b]} at={[x, h / 2, z]} c={c} m="plaster" />)}
    {[[0, d / 2 - 0.35, w + 0.4, 1], [0, -d / 2 + 0.35, w + 0.4, 1], [w / 2 - 0.35, 0, 1, d], [-w / 2 + 0.35, 0, 1, d]].map(([x, z, a, b], i) => <Box key={i} s={[a, 0.18, b]} at={[x, h, z]} c="#4a4f55" m="metal" />)}</>,
  fence: ({ w, h, d, c, m }) => {
    const n = Math.max(2, Math.round(w / 1.5)), k = w / n
    return <>{[0.28, 0.72].map(q => <Box key={q} s={[w, h * 0.09, d * 0.35]} at={[0, h * q, -d * 0.2]} c={c} m={m} />)}
      {Array.from({ length: n }, (_, i) => <Prism key={i} at={[(i + 0.5) * k - w / 2, 0, d * 0.1]} pts={[[-k * 0.34, 0], [k * 0.34, 0], [k * 0.34, h * 0.86], [0, h * (0.98 + pr(i) * 0.02)], [-k * 0.34, h * 0.86]]} d={d * 0.4} bevel={0.04} c={shade(c, 0.93 + pr(i + 3) * 0.07)} m={m} />)}</>
  },
  hedge: ({ w, h, d, c }) => { const n = Math.max(1, Math.round(w / Math.max(1.6, d * 0.8))); return <><Box s={[w * 0.96, h * 0.8, d * 0.66]} at={[0, h * 0.42, 0]} c={shade(c, 0.42)} m="foam" />
    <Foliage size={Math.min(1.5, h * 0.42)} c={c} seed={3} tufts={Array.from({ length: n }, (_, i) => ({ at: [(i + 0.5) * w / n - w / 2, h * 0.5, 0] as V3, sc: [w / n * 0.62, h * 0.48, d * 0.47] as V3, n: 46 }))} /></> },

  // ---- giao thông ----
  road: ({ w, h, d, c, m }) => { const paved = m === 'asphalt'; return <><Box s={[w, h, d]} at={[0, h / 2, 0]} r={0} c={c} m={m} />
    {paved && <Dash len={d} y={h + 0.01} n={Math.max(2, Math.round(d / 5))} />}{SIDES.map(s => paved ? <Mark key={s} s={[0.24, 0.03, d]} at={[s * (w / 2 - 0.7), h + 0.01, 0]} /> : null)}
    {SIDES.map(s => <Box key={s} s={[0.5, h + 0.22, d]} at={[s * (w / 2 + 0.05), (h + 0.22) / 2, 0]} c="#bdbab2" m="concrete" />)}</> },
  'road-cross': ({ w, h, d, c, m }) => <><Box s={[w, h, d]} at={[0, h / 2, 0]} r={0} c={c} m={m} />
    {CORNERS.map(([a, b]) => <group key={`${a}${b}`} position={[a * w * 0.375, 0, b * d * 0.375]}><Box s={[w * 0.25, h + 0.4, d * 0.25]} at={[0, (h + 0.4) / 2, 0]} r={0.12} c="#c4c0b6" m="paving" /></group>)}
    {[0, 1, 2, 3].map(i => <group key={i} rotation={[0, i * H, 0]}>{Array.from({ length: 7 }, (_, k) => <Mark key={k} s={[w * 0.04, 0.03, d * 0.09]} at={[(k - 3) * w * 0.068, h + 0.01, d * 0.31]} />)}<Mark s={[w * 0.22, 0.03, 0.35]} at={[w * 0.12, h + 0.01, d * 0.385]} /></group>)}</>,
  'parking-slot': ({ it, w, h, d, c, m }) => <><Box s={[w, h, d]} at={[0, h / 2, 0]} r={0} c={c} m={m} />
    {SIDES.map(s => <Mark key={s} s={[0.3, 0.03, d]} at={[s * (w / 2 - 0.18), h + 0.01, 0]} />)}<Mark s={[w, 0.03, 0.3]} at={[0, h + 0.01, -d / 2 + 0.18]} />
    <Box s={[w * 0.6, 0.55, 0.75]} r={0.2} at={[0, h + 0.27, -d / 2 + 1.6]} c="#d9a81c" m="plastic" />{SIDES.map(s => <Box key={s} s={[w * 0.09, 0.56, 0.77]} r={0.2} at={[s * w * 0.15, h + 0.27, -d / 2 + 1.6]} c="#22242a" m="plastic" />)}
    <Text t={textOf(it)} w={w * 0.6} h={w * 0.3} at={[0, h + 0.04, d / 2 - w * 0.25]} rot={[-H, 0, 0]} fg="#e9e6da" /></>,
  barrier: ({ w, h, d, c, m, frac }) => {
    const L = w - 2.4, y = h * 0.67, x = -w / 2 + 1.2
    return <><Contact w={2.6} d={d} x={x} /><Box s={[2.9, 0.3, d + 0.6]} at={[x, 0.15, 0]} c="#8d9095" m="concrete" /><Box s={[2.3, h * 0.72, d * 0.92]} r={0.22} at={[x, h * 0.38, 0]} c={c} m={m === 'metal' ? 'paint' : m} /><Box s={[2.5, 0.42, d + 0.1]} r={0.2} at={[x, h * 0.76, 0]} c="#2b2f36" m="plastic" />
      <Box s={[1.5, h * 0.36, 0.06]} at={[x, h * 0.34, d * 0.46]} c={shade(c, 0.9)} m="paint" /><Cyl r={0.12} h={0.08} rot={[H, 0, 0]} at={[x + 0.5, h * 0.36, d * 0.5]} c="#c3c7ce" m="metal" />
      <Cyl r={0.38} h={0.3} at={[x, h * 0.8, 0]} c="#2b2f36" m="plastic" /><Ball half r={0.36} at={[x, h * 0.82, 0]} c={frac > 0.6 ? '#2ee56b' : '#ff3b4e'} glow={0.8} />
      <Box s={[0.6, h * 0.55, 0.6]} at={[w / 2 - 0.35, h * 0.275, 0]} c="#6d737c" m="metal" /><Box s={[0.9, 0.7, 0.3]} at={[w / 2 - 0.35, h * 0.6, 0.35]} c="#6d737c" m="metal" />
      <group position={[x, y, d / 2 + 0.3]}><Mover v={frac} apply={(g, v) => { g.rotation.z = v * H }}>
        {Array.from({ length: 8 }, (_, i) => <Box key={i} s={[(L + 1) / 8, 0.75, 0.32]} r={i === 7 ? 0.12 : 0} at={[(i + 0.5) * (L + 1) / 8 - 0.4, 0, 0]} c={i % 2 ? '#f6f5f1' : '#c4202a'} m="paint" />)}
        <group rotation={[H, 0, 0]}><Cyl r={0.6} h={0.6} c="#3a3e45" m="metal" /><Cyl r={0.25} h={0.75} c="#c3c7ce" m="metal" seg={6} /></group></Mover></group></>
  },
  booth: ({ w, h, d, c }) => <><Contact w={w} d={d} /><Box s={[w + 0.6, 0.4, d + 0.6]} at={[0, 0.2, 0]} c="#b9b6ae" m="concrete" /><Box s={[w, h * 0.36, d]} at={[0, h * 0.2, 0]} c={c} m="plaster" /><Box s={[w + 0.12, 0.35, d + 0.12]} at={[0, h * 0.385, 0]} c="#ab1f24" m="paint" />
    {[[0, d / 2, w, 0.1], [0, -d / 2, w, 0.1], [w / 2, 0, 0.1, d], [-w / 2, 0, 0.1, d]].map(([x, z, a, b], i) => <Glass key={i} s={[a - 0.1, h * 0.42, b - 0.05]} at={[x * 0.97, h * 0.6, z * 0.97]} />)}
    {CORNERS.map(([a, b]) => <Box key={`${a}${b}`} s={[0.4, h * 0.46, 0.4]} at={[a * (w / 2 - 0.2), h * 0.6, b * (d / 2 - 0.2)]} c="#3b3f45" m="metal" />)}
    <Box s={[w * 0.7, 0.2, d * 0.4]} at={[0, h * 0.42, d * 0.14]} c="#9a6b3f" m="wood" /><Box s={[w + 1.6, h * 0.06, d + 1.6]} at={[0, h * 0.85, 0]} c="#f1eee6" m="plaster" /><Box s={[w + 1.8, h * 0.05, d + 1.8]} at={[0, h * 0.9, 0]} c="#ab1f24" m="paint" /><Text t="BẢO VỆ" w={w * 0.7} h={h * 0.13} at={[0, h * 0.24, d / 2 + 0.03]} fg="#ab1f24" /></>,
  car: ({ w, h, d, c, m }) => {
    const r = h * 0.2, body = loft('car', cuts(h, w, d, 0.15, [[-0.5, 0.4, 0.33, 0.2], [-0.49, 0.46, 0.4, 0.17], [-0.45, 0.52, 0.455], [-0.36, 0.565, 0.48], [-0.2, 0.61, 0.485], [0, 0.63, 0.49], [0.24, 0.65, 0.49], [0.38, 0.65, 0.48], [0.46, 0.62, 0.455], [0.49, 0.54, 0.41, 0.18], [0.5, 0.44, 0.36, 0.22]], 5.5), 36)
    const cab = (k: number, up: number) => loft(`cab${k}`, cuts(h, w * k, d, 0.5, [[-0.23, 0.6, 0.4], [-0.13, 0.79 * up, 0.395], [-0.04, 0.93 * up, 0.38], [0.06, 0.975 * up, 0.37], [0.17, 0.97 * up, 0.365], [0.28, 0.89 * up, 0.37], [0.37, 0.74 * up, 0.385], [0.43, 0.62, 0.39]], 5), 32)
    const roof = loft('roof', cuts(h, w, d, 0.86, [[-0.055, 0.935, 0.345, 0.88], [-0.03, 0.965, 0.362], [0.06, 1, 0.366], [0.17, 0.995, 0.36], [0.26, 0.935, 0.352, 0.86], [0.285, 0.9, 0.34, 0.86]], 4.5), 28)
    return <><Contact w={w * 1.05} d={d * 1.02} />
      <Shape g={body} c={c} m={m} /><Shape g={cab(1, 1)} c="#141b22" m="paint" /><Shape g={roof} c={c} m={m} />
      {SIDES.map(s => <group key={s}>
        {[-0.3, 0.3].map(z => <group key={z} position={[s * w * 0.482, r, z * d]} rotation={[0, 0, H]}><Cyl r={r * 1.2} h={0.12} c="#101114" m="fabric" /></group>)}
        <Rod a={[s * w * 0.4, h * 0.62, -d * 0.2]} b={[s * w * 0.357, h * 0.93, -d * 0.045]} r={0.09} c={c} m={m} /><Rod a={[s * w * 0.4, h * 0.63, d * 0.075]} b={[s * w * 0.363, h * 0.95, d * 0.07]} r={0.1} c="#101114" m="plastic" /><Rod a={[s * w * 0.392, h * 0.64, d * 0.41]} b={[s * w * 0.352, h * 0.9, d * 0.27]} r={0.13} c={c} m={m} />
        {[-0.16, 0.075, 0.27].map(z => <Box key={z} s={[0.03, h * 0.36, 0.045]} at={[s * w * 0.4905, h * 0.42, z * d]} c="#101114" shadow={false} />)}{[-0.02, 0.2].map(z => <Box key={z} s={[0.08, 0.1, 0.62]} at={[s * w * 0.493, h * 0.55, z * d]} c="#d5d8dd" m="metal" />)}
        <Box s={[0.42, h * 0.085, 0.34]} r={0.1} at={[s * w * 0.51, h * 0.665, -d * 0.155]} c={c} m={m} /><Box s={[0.06, 0.12, d * 0.4]} at={[s * w * 0.488, h * 0.2, 0]} c="#1b1c1f" m="plastic" />
        <Box s={[w * 0.21, h * 0.085, 0.34]} r={0.09} at={[s * w * 0.29, h * 0.455, -d * 0.482]} rot={[0, s * 0.3, 0]} c="#f4f8ff" glow={0.35} /><Box s={[w * 0.17, h * 0.1, 0.3]} r={0.08} at={[s * w * 0.315, h * 0.53, d * 0.485]} rot={[0, -s * 0.24, 0]} c="#c3141c" glow={0.25} />
        <Cyl r={0.12} h={0.4} rot={[H, 0, 0]} at={[s * w * 0.25, h * 0.19, d * 0.5]} c="#b9bec7" m="metal" seg={14} /></group>)}
      <Box s={[w * 0.4, h * 0.11, 0.2]} r={0.06} at={[0, h * 0.35, -d * 0.492]} c="#121316" m="plastic" />{[0.33, 0.37].map(k => <Box key={k} s={[w * 0.38, 0.05, 0.08]} at={[0, h * k, -d * 0.503]} c="#c9ccd2" m="metal" />)}<Box s={[w * 0.62, h * 0.05, 0.2]} at={[0, h * 0.235, -d * 0.492]} c="#121316" m="plastic" />
      <Wheels w={w} z={[-d * 0.3, d * 0.3]} r={r} />{SIDES.map(s => <Text key={s} t="60A-888" w={w * 0.3} h={h * 0.1} at={[0, h * (s > 0 ? 0.42 : 0.27), s * (d * 0.5 + 0.09)]} rot={[0, s > 0 ? 0 : PI, 0]} bg="#f6f6f2" />)}</>
  },
  truck: ({ w, h, d, c, m }) => { const cab = loft('truckcab', cuts(h, w, d, 0.16, [[-0.5, 0.42, 0.42, 0.18], [-0.492, 0.5, 0.45], [-0.47, 0.7, 0.462], [-0.44, 0.82, 0.466], [-0.4, 0.86, 0.466], [-0.27, 0.87, 0.466]], 7), 36)
    return <><Contact w={w} d={d} /><Box s={[w * 0.8, h * 0.07, d * 0.92]} at={[0, h * 0.2, d * 0.02]} c="#24262b" m="metal" /><Shape g={cab} c={c} m={m} />
      <Box s={[w * 0.82, h * 0.24, 0.1]} r={0.05} at={[0, h * 0.66, -d * 0.4745]} rot={[-0.14, 0, 0]} c="#141b22" m="paint" />{SIDES.map(s => <group key={s}><Box s={[0.06, h * 0.2, d * 0.1]} r={0.02} at={[s * w * 0.462, h * 0.66, -d * 0.37]} c="#141b22" m="paint" /><Box s={[0.3, h * 0.16, 0.12]} r={0.05} at={[s * w * 0.54, h * 0.62, -d * 0.465]} c="#1b1c1f" m="plastic" />
        <Box s={[w * 0.16, h * 0.07, 0.2]} r={0.06} at={[s * w * 0.3, h * 0.36, -d * 0.495]} c="#f4f8ff" glow={0.35} /><Box s={[w * 0.12, h * 0.05, 0.1]} at={[s * w * 0.38, h * 0.22, d * 0.49]} c="#c3141c" glow={0.3} /></group>)}
      <Box s={[w * 0.5, h * 0.1, 0.12]} at={[0, h * 0.36, -d * 0.5]} c="#121316" m="plastic" /><Box s={[w * 0.92, h * 0.09, 0.3]} r={0.08} at={[0, h * 0.22, -d * 0.49]} c="#2b2f36" m="plastic" />
      <Box s={[w, h * 0.72, d * 0.68]} r={0.12} at={[0, h * 0.62, d * 0.155]} c="#eceef0" m="paint" />{SIDES.flatMap(s => Array.from({ length: 9 }, (_, i) => <Box key={`${s}${i}`} s={[0.08, h * 0.66, 0.12]} at={[s * w * 0.502, h * 0.62, d * (-0.15 + i * 0.076)]} c="#d3d6da" m="metal" />))}
      {SIDES.map(s => <Text key={s} t="DNTU EXPRESS" w={d * 0.54} h={h * 0.2} at={[s * (w / 2 + 0.11), h * 0.64, d * 0.16]} rot={[0, s * H, 0]} fg="#ab1f24" />)}<Wheels w={w} z={[-d * 0.35, d * 0.2, d * 0.37]} r={h * 0.15} t={0.95} /></> },
  motorbike: ({ w, h, d, c, m }) => { const r = h * 0.26, P = c, Z = d / 2 - r; return <><Contact w={w * 0.5} d={d} />
    {SIDES.map(s => <group key={s} position={[0, r, s * Z]} rotation={[0, 0, H]}><Torus r={r * 0.82} t={r * 0.18} rot={[H, 0, 0]} c="#17181b" m="fabric" /><Torus r={r * 0.64} t={0.05} rot={[H, 0, 0]} c="#d5d8dd" m="metal" />{[0, 1, 2, 3, 4].map(i => <group key={i} rotation={[0, i * 0.6283, 0]}><Box s={[r * 1.28, 0.06, 0.08]} c="#d5d8dd" m="metal" /></group>)}<Cyl r={r * 0.22} h={0.4} c="#8d939c" m="metal" /></group>)}
    <Rod a={[0.22, r, -Z]} b={[0.18, h * 0.82, -Z + d * 0.13]} r={0.07} c="#c9ccd2" /><Rod a={[-0.22, r, -Z]} b={[-0.18, h * 0.82, -Z + d * 0.13]} r={0.07} c="#c9ccd2" /><Rod a={[0.26, r, Z]} b={[0.2, h * 0.42, d * 0.02]} r={0.08} c="#3a3e45" /><Rod a={[-0.26, r, Z]} b={[-0.22, h * 0.56, d * 0.24]} r={0.07} c="#c9ccd2" />
    <Shape g={loft('bike', [[-0.27, 0.72, 0.14, 0.4], [-0.2, 0.76, 0.26, 0.26], [-0.1, 0.52, 0.28, 0.2], [0.02, 0.5, 0.27, 0.2], [0.12, 0.56, 0.22, 0.3], [0.3, 0.6, 0.18, 0.42], [0.42, 0.58, 0.1, 0.48]].map(([z, y1, k, y0]) => ({ z: z * d, y0: y0 * h, y1: y1 * h, w: k * w * 0.8, e: 2.6 })), 20)} c={P} m={m} />
    <Box s={[w * 0.38, h * 0.1, d * 0.42]} r={0.18} at={[0, h * 0.63, d * 0.14]} c="#191a1d" m="fabric" /><Cyl r={0.35} h={0.7} at={[0, h * 0.26, -d * 0.02]} rot={[0, 0, H]} c="#7d838c" m="metal" /><group position={[0.32, h * 0.2, d * 0.22]} rotation={[H - 0.12, 0, 0]}><Cyl r={0.16} h={d * 0.38} c="#c9ccd2" m="metal" /></group>
    <group position={[0, h * 0.86, -d * 0.24]}><group rotation={[0, 0, H]}><Pill r={0.08} h={w} c="#2b2f36" m="plastic" /></group>{SIDES.map(s => <group key={s}><Rod a={[s * w * 0.28, 0, 0]} b={[s * w * 0.4, h * 0.13, 0.1]} r={0.03} c="#2b2f36" /><Ball r={0.22} sc={[1, 0.8, 0.3]} at={[s * w * 0.42, h * 0.15, 0.1]} c="#2b2f36" m="plastic" /></group>)}</group>
    <Ball r={h * 0.085} sc={[1.1, 1, 0.8]} at={[0, h * 0.74, -d * 0.3]} c="#f4f8ff" glow={0.35} /><Box s={[0.4, 0.22, 0.14]} at={[0, h * 0.56, d * 0.44]} c="#c3141c" glow={0.3} />{SIDES.map(s => <Prism key={s} at={[0, r * 2 + 0.1, s * Z]} pts={[[-0.24, 0], [0.24, 0], [0.18, 0.14], [-0.18, 0.14]]} d={r * 1.5} c={P} m={m} />)}</> },

  // ---- nước ----
  pool: ({ it, w, h, d, c, level }) => { const t = Math.min(1.4, w * 0.08), [a, b] = tankCavity(it); return <><Box s={[w - t * 2, 0.12, d - t * 2]} at={[0, 0.06, 0]} r={0} c="#8fd0dc" m="ceramic" />
    {[[0, d / 2 - t / 2, w, t], [0, -d / 2 + t / 2, w, t], [w / 2 - t / 2, 0, t, d - t * 2], [-w / 2 + t / 2, 0, t, d - t * 2]].map(([x, z, a, b], i) => <Box key={i} s={[a, h, b]} at={[x, h / 2, z]} c={c} m="paving" />)}
    <Water w={w - t * 2} d={d - t * 2} y0={0.13} y1={a + (b - a) * level / 100} />{SIDES.map(s => <group key={s} position={[w / 2 - t * 1.2, h, s * 0.7]}><Torus r={0.9} t={0.08} arc={PI} at={[0, 0, 0]} c="#dfe2e8" m="metal" /></group>)}</> },

  // ---- cây & vườn ----
  tree: ({ it, w, h, d, c }) => { const s = Math.round(pr(it.id.length * 7 + it.id.charCodeAt(it.id.length - 1)) * 40); return <><Contact w={w * 0.5} d={d * 0.5} k={0.7} />
    <group rotation={[0.02, s, 0.03]}><Cyl r={w * 0.062} r2={w * 0.04} h={h * 0.48} at={[0, h * 0.24, 0]} c="#8d735a" m="bark" seg={14} /><Cyl r={w * 0.095} r2={w * 0.058} h={h * 0.06} at={[0, h * 0.03, 0]} c="#8d735a" m="bark" seg={12} />
      {[0, 1, 2, 3].map(i => { const a = i * 1.7; return <Rod key={i} a={[0, h * (0.32 + i * 0.035), 0]} b={[Math.cos(a) * w * 0.24, h * (0.55 + i * 0.04), Math.sin(a) * d * 0.24]} r={w * 0.02} c="#7d654e" m="bark" /> })}</group>
    <Foliage size={w * 0.19} seed={s} c={c} tufts={crown(w, d, h * 0.62, h * 0.36, 9, s)} /></> },
  pine: ({ w, h, d, c }) => <><Contact w={w * 0.7} d={d * 0.7} k={0.7} /><Cyl r={w * 0.06} r2={w * 0.02} h={h * 0.9} at={[0, h * 0.45, 0]} c="#7a5c46" m="bark" seg={12} />
    <Cyl r={w * 0.07} r2={0.02} h={h * 0.12} at={[0, h * 0.94, 0]} c={shade(c, 1.1)} m="foam" seg={9} />
    <Foliage kind="needle" size={w * 0.3} c={c} tips={mix(c, '#a9cf9a', 0.4)} tufts={Array.from({ length: 9 }, (_, i) => { const t = i / 8, q = (1 - t) ** 0.85 * 0.42 + 0.012; return { at: [0, h * (0.17 + t * 0.75), 0] as V3, sc: [w * q, h * 0.055, d * q] as V3, n: Math.round(52 - t * 36) } })} /></>,
  palm: ({ w, h, d, c }) => { const x = (t: number) => Math.sin(t * 1.4) * w * 0.12, n = 11; return <><Contact w={w * 0.35} d={d * 0.35} />
    {Array.from({ length: n }, (_, i) => <Cyl key={i} r={w * (0.05 - i * 0.0018)} r2={w * (0.043 - i * 0.0018)} h={h * 0.082} at={[x(i / n), h * (0.04 + i * 0.076), 0]} rot={[0, 0, -0.11]} c={i % 2 ? '#a18a6c' : '#8f785c'} m="bark" seg={14} />)}
    <group position={[x(1), h * 0.86, 0]} scale={[1, 1, d / w]}>{Array.from({ length: 17 }, (_, i) => <Frond key={i} L={w * (0.42 + pr(i) * 0.12)} a={i * 2.4} up={0.75 - (i % 4) * 0.3} c={shade(c, 0.8 + pr(i + 4) * 0.35)} />)}{[0, 1, 2, 3].map(i => <Ball key={i} r={w * 0.05} at={[Math.cos(i * 1.6) * w * 0.06, -h * 0.02, Math.sin(i * 1.6) * w * 0.06]} c={i % 2 ? '#7d9a3c' : '#94713e'} m="clay" />)}</group></> },
  bush: ({ it, w, h, d, c }) => <><Contact w={w * 0.85} d={d * 0.85} k={0.8} /><Foliage size={Math.min(w, h * 1.4) * 0.26} seed={it.id.length + it.id.charCodeAt(it.id.length - 1)} c={c} tufts={[{ at: [0, h * 0.46, 0], sc: [w * 0.38, h * 0.46, d * 0.38], n: 90 }, { at: [w * 0.2, h * 0.34, d * 0.14], sc: [w * 0.27, h * 0.33, d * 0.27], n: 44 }, { at: [-w * 0.2, h * 0.3, -d * 0.12], sc: [w * 0.27, h * 0.3, d * 0.27], n: 44 }]} /></>,
  flower: ({ it, w, h, d, c }) => { const s = it.id.charCodeAt(it.id.length - 1); return <><Foliage size={w * 0.26} c="#4f8a3c" tufts={[{ at: [0, h * 0.3, 0], sc: [w * 0.4, h * 0.3, d * 0.4], n: 70 }]} />
    {[c, '#fbf4ec', '#f3b63a'].map((q, k) => <Foliage key={k} kind="petal" shadow={false} size={w * 0.23} seed={s + k * 5} c={q} tips={q} tufts={[{ at: [0, h * 0.58, 0], sc: [w * 0.44, h * 0.3, d * 0.44], n: k ? 9 : 17 }]} />)}</> },
  grass: ({ it, w, h, d, c, m }) => <><Box s={[w, h, d]} at={[0, h / 2, 0]} r={0} c={shade(c, 0.86)} m={m} />{m === 'grass' && Math.abs(it.r[0]) < 1 && Math.abs(it.r[2]) < 1 && <Lawn w={w} d={d} y={h} c={c} x={it.p[0]} z={it.p[2]} yaw={it.r[1]} />}</>,
  crop: ({ w, h, d, c, moist }) => <><group rotation={[0, H, 0]}><Prism bevel={0.2} pts={[[-d / 2, 0], [d / 2, 0], [d * 0.36, h * 0.4], [-d * 0.36, h * 0.4]]} d={w} c={soilColor(moist)} m="soil" /></group><Sprouts w={w} d={d * 0.7} y={h * 0.38} h={h * 0.62} moist={moist} c={c} nx={Math.max(2, Math.round(w / 2.3))} nz={2} /></>,
  'garden-bed': ({ w, h, d, c, m, moist }) => <><Contact w={w} d={d} />{[0.17, 0.5, 0.83].map(k => <group key={k}>{SIDES.map(s => <group key={s}><Box s={[w, h * 0.31, 0.5]} at={[0, h * k, s * (d / 2 - 0.25)]} c={shade(c, 0.9 + k * 0.12)} m={m} /><Box s={[0.5, h * 0.31, d - 1]} at={[s * (w / 2 - 0.25), h * k, 0]} c={shade(c, 0.94)} m={m} /></group>)}</group>)}{CORNERS.map(([a, b]) => <Box key={`${a}${b}`} s={[0.7, h * 1.06, 0.7]} at={[a * (w / 2 - 0.4), h * 0.53, b * (d / 2 - 0.4)]} c={shade(c, 0.8)} m={m} />)}
    <Box s={[w - 1, h * 0.8, d - 1]} at={[0, h * 0.42, 0]} r={0} c={soilColor(moist)} m="soil" /><Sprouts w={w - 1.8} d={d - 1.8} y={h * 0.8} h={2.1} moist={moist} c="#5cad43" nx={Math.max(2, Math.round(w / 2.5))} nz={Math.max(1, Math.round(d / 2.5))} /></>,
  pot: ({ w, h, d, c, m, moist }) => { const y = h * 0.4; return <group scale={[1, 1, d / w]}><Contact w={w * 0.8} d={w * 0.8} /><Cyl r={w * 0.4} h={0.25} at={[0, 0.12, 0]} c={shade(c, 0.85)} m={m === 'plastic' ? 'clay' : m} /><Cyl r={w * 0.3} r2={w * 0.42} h={y * 0.86} at={[0, y * 0.45, 0]} c={c} m={m === 'plastic' ? 'clay' : m} seg={40} /><Cyl r={w * 0.46} r2={w * 0.47} h={y * 0.2} at={[0, y * 0.92, 0]} c={c} m={m === 'plastic' ? 'clay' : m} seg={40} /><Cyl r={w * 0.42} h={0.12} at={[0, y * 0.99, 0]} c={soilColor(moist)} m="soil" />
    <Cyl r={0.16} h={h * 0.3} at={[0, y + h * 0.13, 0]} c="#7d6a45" m="bark" seg={9} /><Foliage size={w * 0.3} c={moist < 15 ? '#b59a4a' : '#4c9140'} tufts={[{ at: [0, y + h * 0.36, 0], sc: [w * 0.4, h * 0.2, w * 0.4], n: 70 }, { at: [w * 0.14, y + h * 0.22, w * 0.1], sc: [w * 0.3, h * 0.13, w * 0.3], n: 34 }]} /></group> },
  rock: ({ w, h, d, c }) => <><Contact w={w * 0.9} d={d * 0.9} />{[[0, 0.42, 0, 0.5, 0.56, 0.5, 2], [0.32, 0.2, 0.26, 0.2, 0.26, 0.2, 7], [-0.34, 0.14, 0.2, 0.15, 0.18, 0.15, 5]].map(([x, y, z, a, b, e, s], i) => <mesh key={i} castShadow receiveShadow position={[x * w, y * h, z * d]} rotation={[0, s, 0]} scale={[a * w, b * h, e * d]} geometry={rock(s)}><meshStandardMaterial color={shade(c, 1 - i * 0.08)} roughness={1} map={surfaceOf('concrete')?.map} normalMap={surfaceOf('soil')?.normalMap} normalScale={new THREE.Vector2(1.4, 1.4)} /></mesh>)}</>,
  'step-stones': ({ w, h, d, c }) => { const n = Math.max(2, Math.round(d / 3.4)); return <>{Array.from({ length: n }, (_, i) => <group key={i} rotation={[0, (pr(i) - 0.5) * 0.24, 0]} position={[(pr(i + 5) - 0.5) * w * 0.1, h / 2, (i + 0.5) * d / n - d / 2]}><Box s={[w * (0.8 + pr(i + 2) * 0.12), h, d / n * 0.76]} r={0.12} c={shade(c, 0.9 + pr(i + 8) * 0.14)} m="concrete" /></group>)}</> },

  // ---- nội thất ----
  bed: ({ w, h, d, c, m }) => <><Contact w={w} d={d} /><Box s={[w, h * 0.3, d]} r={0.18} at={[0, h * 0.24, 0]} c="#a67b52" m="wood" /><Box s={[w, h, 0.7]} r={0.25} at={[0, h / 2, -d / 2 + 0.35]} c="#a67b52" m="wood" /><Box s={[w * 0.94, h * 0.24, d * 0.93]} r={0.35} at={[0, h * 0.48, 0.2]} c="#f7f4ec" m="fabric" /><Box s={[w * 0.99, h * 0.2, d * 0.6]} r={0.34} at={[0, h * 0.55, d * 0.17]} c={c} m={m} /><Box s={[w, h * 0.21, d * 0.1]} r={0.3} at={[0, h * 0.57, -d * 0.12]} c="#f7f4ec" m="fabric" />
    {SIDES.map(s => <Box key={s} s={[w * 0.38, h * 0.22, d * 0.17]} r={0.38} at={[s * w * 0.23, h * 0.66, -d * 0.33]} rot={[-0.2, 0, 0]} c="#ffffff" m="fabric" />)}</>,
  sofa: ({ w, h, d, c, m }) => <><Contact w={w} d={d} />{CORNERS.map(([a, b]) => <Cyl key={`${a}${b}`} r={0.16} h={h * 0.12} at={[a * w * 0.44, h * 0.06, b * d * 0.4]} c="#6b4a30" m="wood" seg={12} />)}<Box s={[w * 0.98, h * 0.3, d * 0.94]} r={0.3} at={[0, h * 0.25, 0]} c={shade(c, 0.88)} m={m} /><Box s={[w * 0.96, h * 0.72, d * 0.26]} r={0.5} at={[0, h * 0.62, -d * 0.36]} c={c} m={m} />
    {SIDES.map(s => <group key={s}><Box s={[w * 0.12, h * 0.54, d * 0.96]} r={0.45} at={[s * w * 0.44, h * 0.4, 0]} c={c} m={m} /><Box s={[w * 0.375, h * 0.2, d * 0.68]} r={0.32} at={[s * w * 0.19, h * 0.48, d * 0.1]} c={shade(c, 1.08)} m={m} /><Box s={[w * 0.18, h * 0.34, d * 0.14]} r={0.3} at={[s * w * 0.28, h * 0.68, -d * 0.15]} rot={[-0.3, s * 0.2, 0]} c={s > 0 ? '#e5c27a' : '#efe7d8'} m="fabric" /></group>)}</>,

  // ---- đô thị ----
  'garden-light': ({ w, h, c, act }) => { const a = act('light'), v = kOf(a); return <><Contact w={w} d={w} /><Cyl r={w * 0.3} h={0.2} at={[0, 0.1, 0]} c={c} m="metal" /><Cyl r={w * 0.13} h={h * 0.62} at={[0, h * 0.31, 0]} c={c} m="metal" /><Cyl r={w * 0.26} h={h * 0.22} at={[0, h * 0.74, 0]} c={v ? a?.color ?? '#ffe2a6' : '#efe9d8'} glow={v} glowColor={a?.color ?? '#ffcf86'} m="plastic" />{CORNERS.map(([p, q]) => <Box key={`${p}${q}`} s={[0.07, h * 0.24, 0.07]} at={[p * w * 0.2, h * 0.74, q * w * 0.2]} c={c} m="metal" />)}<Cyl r={w * 0.48} r2={w * 0.12} h={h * 0.13} at={[0, h * 0.92, 0]} c={c} m="metal" /><Glow at={[0, h * 0.7, 0]} c={a?.color ?? '#ffd08a'} k={v * 0.45} dist={16} /></> },
  parasol: ({ w, h, d, c }) => { const n = 8; return <group scale={[1, 1, d / w]}><Contact w={w * 0.25} d={w * 0.25} /><Cyl r={w * 0.11} h={0.4} at={[0, 0.2, 0]} c="#8d9095" m="concrete" /><Cyl r={0.16} h={h} at={[0, h / 2, 0]} c="#a67b52" m="wood" />
    {Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2; return <mesh key={i} castShadow receiveShadow><bufferGeometry onUpdate={g => g.computeVertexNormals()}><bufferAttribute attach="attributes-position" args={[new Float32Array([0, h, 0, Math.cos(b) * w / 2, h * 0.74, Math.sin(b) * w / 2, Math.cos(a) * w / 2, h * 0.74, Math.sin(a) * w / 2]), 3]} /></bufferGeometry><meshStandardMaterial color={i % 2 ? '#f6f1e6' : c} roughness={0.95} side={THREE.DoubleSide} /></mesh> })}<Ball r={0.26} at={[0, h, 0]} c="#a67b52" m="wood" /></group> },
  'sun-bed': ({ w, h, d, c }) => <><Contact w={w} d={d} />{CORNERS.map(([a, b]) => <Box key={`${a}${b}`} s={[0.3, h * 0.4, 0.3]} at={[a * w * 0.4, h * 0.2, b * d * 0.36]} c="#a67b52" m="wood" />)}<Box s={[w, 0.3, d]} at={[0, h * 0.42, 0]} c="#a67b52" m="wood" /><Box s={[w * 0.9, 0.55, d * 0.62]} r={0.22} at={[0, h * 0.58, d * 0.17]} c={c} m="fabric" /><group position={[0, h * 0.52, -d * 0.13]} rotation={[0.62, 0, 0]}><Box s={[w * 0.9, 0.55, d * 0.4]} r={0.22} at={[0, 0.2, -d * 0.19]} c={c} m="fabric" /></group></>,
  building: ({ it, w, h, d, c, act }) => {
    const v = kOf(act('light')), nx = Math.max(2, Math.round(w / 3)), ny = Math.max(2, Math.min(9, Math.round(h / 3.2))), nd = Math.max(1, Math.round(d / 4)), fy = h / ny, seed = it.id.charCodeAt(it.id.length - 1)
    const pane = (k: number) => { const lit = v > 0 && pr(k * 3 + seed) > 0.35; return { c: lit ? '#ffe2a0' : '#33485a', glow: lit ? v * 0.55 : 0, m: 'paint' } }
    return <><Contact w={w * 1.05} d={d * 1.05} /><Box s={[w, h, d]} at={[0, h / 2, 0]} c={c} m="plaster" /><Box s={[w + 0.2, fy * 0.9, d + 0.2]} at={[0, fy * 0.45, 0]} c="#6f6a62" m="stone" />
      {Array.from({ length: ny }, (_, j) => <Box key={`s${j}`} s={[w + 0.36, 0.22, d + 0.36]} at={[0, (j + 1) * fy - 0.1, 0]} c={shade(c, 0.86)} m="concrete" />)}
      {Array.from({ length: ny }, (_, j) => SIDES.map(s => <group key={`${j}${s}`}>{Array.from({ length: nx }, (_, i) => j === 0 && s > 0 && i === Math.floor(nx / 2) ? null : <Box key={i} s={[w / nx * 0.62, fy * 0.56, 0.16]} at={[(i + 0.5) * w / nx - w / 2, (j + 0.5) * fy, s * (d / 2 + 0.05)]} {...pane(j * 20 + i + (s > 0 ? 0 : 9))} shadow={false} />)}
        {Array.from({ length: nd }, (_, i) => <Box key={`d${i}`} s={[0.16, fy * 0.56, d / nd * 0.55]} at={[s * (w / 2 + 0.05), (j + 0.5) * fy, (i + 0.5) * d / nd - d / 2]} {...pane(j * 31 + i + (s > 0 ? 3 : 14))} shadow={false} />)}
        {j > 0 && s > 0 && Array.from({ length: nx }, (_, i) => (i + j) % 2 ? null : <group key={`b${i}`} position={[(i + 0.5) * w / nx - w / 2, j * fy + 0.08, d / 2 + 0.55]}><Box s={[w / nx * 0.86, 0.16, 1.1]} c="#dedbd2" m="concrete" /><Glass s={[w / nx * 0.86, fy * 0.3, 0.07]} at={[0, fy * 0.18, 0.5]} op={0.34} /><Box s={[w / nx * 0.88, 0.09, 0.12]} at={[0, fy * 0.34, 0.5]} c="#3b3f45" m="metal" /></group>)}</group>))}
      <Box s={[w / nx * 0.8, fy * 0.74, 0.2]} at={[(Math.floor(nx / 2) + 0.5) * w / nx - w / 2, fy * 0.37, d / 2 + 0.12]} c="#22303b" m="paint" /><Box s={[w / nx * 1.3, 0.2, 1.5]} at={[(Math.floor(nx / 2) + 0.5) * w / nx - w / 2, fy * 0.84, d / 2 + 0.7]} c="#ab1f24" m="paint" />
      {[[0, d / 2, w, 0.3], [0, -d / 2, w, 0.3], [w / 2, 0, 0.3, d], [-w / 2, 0, 0.3, d]].map(([x, z, a, b], i) => <Box key={i} s={[a + 0.3, 0.9, b + 0.3]} at={[x * 0.985, h + 0.4, z * 0.985]} c={shade(c, 0.93)} m="plaster" />)}<Box s={[w * 0.3, 1.5, d * 0.34]} at={[-w * 0.2, h + 0.7, -d * 0.18]} c={shade(c, 0.88)} m="plaster" /><Cyl r={0.8} h={1.4} at={[w * 0.24, h + 0.8, -d * 0.2]} c="#c9ccd2" m="metal" />{[0, 1].map(i => <Box key={i} s={[1.1, 0.7, 0.8]} at={[w * (0.05 + i * 0.16), h + 0.4, d * 0.22]} c="#d9dbde" m="metal" />)}</> },
  'street-light': ({ w, h, c, m, act }) => { const a = act('light'), v = kOf(a), x = -w / 2 + 0.5; return <><Contact w={2.4} d={2.4} x={x} /><Cyl r={0.85} r2={0.6} h={0.7} at={[x, 0.35, 0]} c={c} m={m} /><Cyl r={0.32} r2={0.17} h={h * 0.93} at={[x, h * 0.465, 0]} c={c} m={m} />
    <group position={[x + w * 0.22, h * 0.93, 0]}><group rotation={[0, 0, H]}><Torus r={w * 0.22} t={0.15} arc={H} rot={[0, 0, 0]} c={c} m={m} /></group></group><Rod a={[x + w * 0.2, h * 0.93 + w * 0.22, 0]} b={[w * 0.28, h * 0.93 + w * 0.24, 0]} r={0.14} c={c} m={m} />
    <group position={[w * 0.3, h * 0.93 + w * 0.22, 0]}><Shape g={loft('lamp', [[-1, 0.12, 0.2], [-0.7, 0.3, 0.55], [0, 0.42, 0.66], [0.8, 0.34, 0.5], [1, 0.16, 0.3]].map(([z, y, q]) => ({ z: z * w * 0.26, y0: -0.1, y1: y, w: q, e: 3 })), 20)} rot={[0, H, 0]} c={c} m={m} /><Box s={[w * 0.36, 0.1, 0.8]} at={[0, -0.12, 0]} c={v ? a?.color ?? '#fff0c0' : '#e9e6da'} glow={v} glowColor={a?.color ?? '#ffe2a0'} /><Glow at={[0, -1.2, 0]} c={a?.color ?? '#ffdc96'} k={v * 1.3} dist={36} /></group></> },
  bench: ({ w, h, d, c, m }) => <><Contact w={w} d={d} />{[-0.36, -0.12, 0.12, 0.36].map(k => <Box key={k} s={[w, 0.24, d * 0.2]} at={[0, h * 0.5, k * d + 0.1]} c={shade(c, 0.94 + pr(k * 50) * 0.1)} m={m} />)}<group position={[0, h * 0.78, -d * 0.48]} rotation={[-0.16, 0, 0]}>{[-0.12, 0.06, 0.22].map(k => <Box key={k} s={[w, h * 0.14, 0.2]} at={[0, h * k, 0]} c={c} m={m} />)}</group>
    {SIDES.map(s => <group key={s} position={[s * w * 0.4, 0, 0]}><Rod a={[0, 0, d * 0.42]} b={[0, h * 0.48, d * 0.38]} r={0.14} c="#2f3338" /><Rod a={[0, 0, -d * 0.5]} b={[0, h, -d * 0.52]} r={0.14} c="#2f3338" /><Rod a={[0, h * 0.44, d * 0.4]} b={[0, h * 0.44, -d * 0.5]} r={0.12} c="#2f3338" /><Rod a={[0, h * 0.7, d * 0.36]} b={[0, h * 0.7, -d * 0.5]} r={0.12} c="#2f3338" /><Rod a={[0, h * 0.45, d * 0.36]} b={[0, h * 0.7, d * 0.36]} r={0.12} c="#2f3338" /></group>)}</>,

  // ---- tác nhân ----
  person: ({ w, h, d, c, m }) => { const q = m === 'plastic' ? 'fabric' : m, J = '#2d3a52'; return <><Contact w={w * 0.75} d={d * 1.1} />
    {SIDES.map(s => <group key={s}><Box s={[w * 0.2, h * 0.055, d * 0.72]} r={h * 0.024} at={[s * w * 0.14, h * 0.028, d * 0.1]} c="#e8e6e0" m="plastic" /><Pill r={w * 0.095} h={h * 0.29} at={[s * w * 0.14, h * 0.17, 0]} c={J} m="fabric" /><Pill r={w * 0.118} h={h * 0.29} at={[s * w * 0.13, h * 0.37, 0]} c={J} m="fabric" />
      <group position={[s * w * 0.31, h * 0.79, 0]} rotation={[s * 0.16, 0, s * 0.13]}><Pill r={w * 0.082} h={h * 0.22} at={[0, -h * 0.085, 0]} c={c} m={q} /><group position={[0, -h * 0.17, 0]} rotation={[-0.24, 0, 0]}><Pill r={w * 0.06} h={h * 0.2} at={[0, -h * 0.075, 0]} c={Skin} m="clay" /><Ball r={w * 0.075} sc={[0.8, 1.2, 0.9]} at={[0, -h * 0.175, 0]} c={Skin} m="clay" /></group></group></group>)}
    <group rotation={[-H, 0, 0]}><Shape g={loft('torso', [[0.47, 0.2, 0.19], [0.5, 0.235, 0.21], [0.6, 0.225, 0.2], [0.7, 0.275, 0.225], [0.775, 0.3, 0.215], [0.81, 0.25, 0.17], [0.835, 0.1, 0.1]].map(([z, a, b]) => ({ z: z * h, w: a * w, y0: -b * d * 1.2, y1: b * d * 1.2, e: 2.6 })), 28)} c={c} m={q} side={THREE.DoubleSide} /></group>
    <Cyl r={w * 0.075} h={h * 0.06} at={[0, h * 0.845, 0]} c={Skin} m="clay" /><Ball r={h * 0.066} sc={[0.86, 1.14, 0.95]} at={[0, h * 0.92, 0]} c={Skin} m="clay" /><Ball r={h * 0.07} sc={[0.92, 0.95, 1]} half at={[0, h * 0.935, -h * 0.008]} rot={[-0.35, 0, 0]} c="#2a201b" m="fabric" />
    {SIDES.map(s => <group key={s}><Ball r={h * 0.0065} at={[s * h * 0.021, h * 0.925, h * 0.061]} c="#1b1c1f" /><Ball r={h * 0.012} at={[s * h * 0.057, h * 0.915, 0]} c={Skin} m="clay" /></group>)}<Ball r={h * 0.009} at={[0, h * 0.91, h * 0.065]} c={shade(Skin, 0.95)} m="clay" /></> },
  dog: ({ w, h, d, c }) => <><Contact w={w * 0.7} d={d * 0.8} /><Shape g={loft('dog', [[-0.34, 0.6, 0.06, 0.5], [-0.3, 0.68, 0.2, 0.38], [-0.12, 0.68, 0.23, 0.35], [0.1, 0.7, 0.26, 0.3], [0.24, 0.76, 0.24, 0.36], [0.33, 0.84, 0.17, 0.52], [0.38, 0.84, 0.08, 0.64]].map(([z, y1, q, y0]) => ({ z: z * d, y0: y0 * h, y1: y1 * h, w: q * w, e: 2.3 })), 22)} c={c} m="fabric" />
    {CORNERS.map(([a, b]) => <group key={`${a}${b}`}><Pill r={w * 0.085} h={h * 0.44} at={[a * w * 0.15, h * 0.24, b * d * 0.22]} c={c} m="fabric" /><Ball r={w * 0.1} sc={[1, 0.6, 1.4]} at={[a * w * 0.15, h * 0.05, b * d * 0.22 + 0.08]} c={shade(c, 1.15)} m="fabric" /></group>)}
    <Ball r={h * 0.155} sc={[1, 1, 1.1]} at={[0, h * 0.85, d * 0.38]} c={c} m="fabric" /><Ball r={h * 0.085} sc={[1, 0.85, 1.5]} at={[0, h * 0.8, d * 0.47]} c={shade(c, 1.2)} m="fabric" /><Ball r={h * 0.03} at={[0, h * 0.83, d * 0.52]} c="#17181b" />{SIDES.map(s => <group key={s}><Ball r={h * 0.02} at={[s * h * 0.07, h * 0.89, d * 0.46]} c="#17181b" /><Ball r={h * 0.09} sc={[0.4, 1.2, 0.8]} at={[s * h * 0.15, h * 0.86, d * 0.36]} rot={[0, 0, s * 0.3]} c={shade(c, 0.62)} m="fabric" /></group>)}
    <group position={[0, h * 0.62, -d * 0.32]} rotation={[-0.75, 0, 0]}><Pill r={w * 0.055} h={h * 0.42} at={[0, h * 0.16, 0]} c={c} m="fabric" /></group><Torus r={w * 0.21} t={0.07} at={[0, h * 0.72, d * 0.3]} rot={[H - 0.7, 0, 0]} c="#ab1f24" m="fabric" /></>,
}

/** Tàu lá dừa: tấm lá có răng, uốn cong dần xuống. */
function Frond({ L, a, up, c }: { L: number; a: number; up: number; c: string }) {
  const n = 7
  return <group rotation={[0, a, 0]}>{Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n, y = (q: number) => L * (Math.sin(up) * q - q * q * 0.72), x = (q: number) => L * q * (1 - q * 0.12), t0 = i / n, t1 = (i + 1) / n
    return <mesh key={i} position={[x(t), y(t), 0]} rotation={[-H, 0, Math.atan2(y(t1) - y(t0), x(t1) - x(t0)), 'ZXY']} castShadow receiveShadow geometry={frondGeo(i, n)} scale={[Math.hypot(x(t1) - x(t0), y(t1) - y(t0)) * 1.03, L * 0.5, 1]}>
      <meshStandardMaterial color={c} map={frondTex()} alphaTest={0.35} side={THREE.DoubleSide} roughness={0.5} envMapIntensity={0.8} /></mesh>
  })}</group>
}
const frondTex = () => leafTexture('frond')
const frondGeo = (i: number, n: number) => geoOf(`frond${i}/${n}`, () => { const q = new THREE.PlaneGeometry(1, 1, 1, 4), uv = q.attributes.uv, p = q.attributes.position; for (let k = 0; k < uv.count; k++) { uv.setX(k, (i + uv.getX(k)) / n); p.setZ(k, 0.12 - Math.abs(p.getY(k)) * (0.5 + i * 0.35)) } q.computeVertexNormals(); return q })
/** Đá: khối cầu nhiều mặt bị đẽo ngẫu nhiên. */
const rock = (s: number) => geoOf(`rock${s}`, () => {
  const q = new THREE.IcosahedronGeometry(1, 3), p = q.attributes.position, v = new THREE.Vector3(), uv = q.attributes.uv
  const cutsN = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(pr(s + i) - 0.5, pr(s + i + 20) - 0.35, pr(s + i + 40) - 0.5).normalize())
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [k, u] of cutsN.entries()) { const m = 0.72 + pr(s + k + 60) * 0.2, e = v.dot(u) - m; if (e > 0) v.addScaledVector(u, -e) } p.setXYZ(i, v.x, v.y, v.z); uv.setXY(i, v.x + v.z * 0.5, v.y + v.z * 0.5) }
  q.computeVertexNormals()
  return q
})
