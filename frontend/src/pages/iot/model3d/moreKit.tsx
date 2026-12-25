/* eslint-disable react/only-export-components */
// Mảnh ghép lặp lại trong các vật dụng mở rộng.
import type { ReactNode } from 'react'
import { Ball, Box, Cyl, Foliage, Mover, Pill, Text } from './kit'
import type { V3 } from './modelDoc'
import { CORNERS, kOf, shade, SIDES, Wheels } from './real3d'
import type { Act } from '../partIO'

export const PI = Math.PI, H = PI / 2, STEEL = '#c3c9d4', DARK = '#24262b', INK = '#17181b', BRASS = '#c9a24a'
export const range = (n: number) => Array.from({ length: Math.max(0, Math.round(n)) }, (_, i) => i)
/** Bốn chân ở bốn góc. */
export const Legs = ({ w, d, h, t = 0.4, c, m = 'wood', y = 0 }: { w: number; d: number; h: number; t?: number; c: string; m?: string; y?: number }) =>
  <>{CORNERS.map(([a, b]) => <Box key={`${a}${b}`} s={[t, h, t]} at={[a * (w / 2 - t / 2), y + h / 2, b * (d / 2 - t / 2)]} c={c} m={m} />)}</>
/** Trụ nằm ngang theo trục X hoặc Z. */
export const Bar = ({ r, h, at, x, c, m = 'metal', r2, seg = 20 }: { r: number; h: number; at?: V3; x?: boolean; c: string; m?: string; r2?: number; seg?: number }) =>
  <group position={at} rotation={x ? [0, 0, H] : [H, 0, 0]}><Cyl r={r} r2={r2} h={h} c={c} m={m} seg={seg} /></group>
/** Đèn báo nhỏ. */
export const Led = ({ at, v, on = '#2ee56b', r = 0.12 }: { at: V3; v: number; on?: string; r?: number }) => <Ball r={r} seg={12} at={at} c={v ? on : '#5d6779'} glow={v} glowColor={on} />
/** Màn hình phẳng hướng +Z: tắt thì đen, bật thì hiện chữ. */
export const Screen = ({ w, h, at, v, t, c = '#2f6fb8', rot }: { w: number; h: number; at: V3; v: number; t?: string; c?: string; rot?: V3 }) => <group position={at} rotation={rot}>
  <Box s={[w, h, 0.06]} c={v ? c : '#07090c'} glow={v * 0.55} shadow={false} />{v > 0 && t && <Text t={t} w={w * 0.86} h={h * 0.6} at={[0, 0, 0.05]} fg="#ffffff" glow={0.8} />}</group>
/** Hàng ngăn kéo/cánh tủ ở mặt trước. */
export const Fronts = ({ w, h, y, z, nx, ny, c, m = 'wood', knob = STEEL, bar }: { w: number; h: number; y: number; z: number; nx: number; ny: number; c: string; m?: string; knob?: string; bar?: boolean }) => <>{range(nx * ny).map(i => {
  const a = w / nx, b = h / ny, x = ((i % nx) + 0.5) * a - w / 2, q = y + (Math.floor(i / nx) + 0.5) * b
  return <group key={i} position={[x, q, z]}><Box s={[a * 0.94, b * 0.92, 0.18]} r={0.05} c={c} m={m} />{bar ? <Box s={[0.12, b * 0.3, 0.16]} at={[(i % nx) % 2 ? -a * 0.38 : a * 0.38, 0, 0.16]} c={knob} m="metal" /> : <Box s={[a * 0.3, 0.12, 0.16]} at={[0, b * 0.26, 0.16]} c={knob} m="metal" />}</group>
})}</>
/** Thân xe hộp: bo cạnh, kính quanh, đèn và bánh. Đầu xe hướng −Z. */
export const BoxCar = ({ w, h, d, c, m, r, wheels, glass = [0.55, 0.86], nose = 0, children }: { w: number; h: number; d: number; c: string; m: string; r: number; wheels: number[]; glass?: [number, number]; nose?: number; children?: ReactNode }) => {
  const y0 = r * 0.7, gh = (glass[1] - glass[0]) * h, gy = (glass[0] + glass[1]) / 2 * h, bz = nose * d
  return <>
    <Box s={[w, h - y0, d - bz]} r={Math.min(0.7, w * 0.12)} at={[0, y0 + (h - y0) / 2, bz / 2]} c={c} m={m} />
    {nose > 0 && <Box s={[w * 0.96, h * 0.5 - y0, bz * 1.5]} r={0.45} at={[0, y0 + (h * 0.5 - y0) / 2, -d / 2 + bz * 0.75]} c={c} m={m} />}
    <Box s={[w * 0.88, gh, 0.14]} r={0.06} at={[0, gy, -d / 2 + bz - 0.02]} c="#141b22" m="paint" />
    {SIDES.map(s => <group key={s}>
      <Box s={[w * 0.17, h * 0.07, 0.2]} r={0.08} at={[s * w * 0.35, h * 0.32, -d / 2 - 0.02]} c="#f4f8ff" glow={0.35} /><Box s={[w * 0.1, h * 0.09, 0.16]} r={0.05} at={[s * w * 0.4, h * 0.36, d / 2]} c="#c3141c" glow={0.25} />
      <Box s={[0.3, h * 0.1, 0.16]} r={0.06} at={[s * (w / 2 + 0.28), h * 0.6, -d / 2 + bz + 0.3]} c={INK} m="plastic" />{wheels.map(z => <group key={z} position={[s * (w / 2 - 0.02), r, z * d]} rotation={[0, 0, H]}><Cyl r={r * 1.18} h={0.1} c="#101114" m="fabric" /></group>)}</group>)}
    <Box s={[w * 0.98, h * 0.06, 0.3]} r={0.1} at={[0, y0 + h * 0.05, -d / 2]} c="#2b2f36" m="plastic" /><Box s={[w * 0.98, h * 0.06, 0.3]} r={0.1} at={[0, y0 + h * 0.05, d / 2]} c="#2b2f36" m="plastic" />
    <Wheels w={w} z={wheels.map(z => z * d)} r={r} t={0.9} />{children}
  </>
}
/** Ô kính tối bên hông xe. */
export const SidePane = ({ w, y, h, z, len }: { w: number; y: number; h: number; z: number; len: number }) => <>{SIDES.map(s => <Box key={s} s={[0.08, h, len]} r={0.03} at={[s * (w / 2 + 0.01), y, z]} c="#141b22" m="paint" shadow={false} />)}</>
/** Đèn ưu tiên xanh–đỏ trên nóc. */
export const Beacon = ({ w, y, z, v }: { w: number; y: number; z: number; v: number }) => <group position={[0, y, z]}><Box s={[w, 0.16, 0.7]} c={DARK} m="plastic" />{SIDES.map(s => <Box key={s} s={[w * 0.42, 0.4, 0.62]} r={0.12} at={[s * w * 0.25, 0.26, 0]} c={s > 0 ? '#d8232a' : '#2362d8'} glow={v} />)}</group>
/** Chất lỏng chảy khi khe `flow` có điện. */
export const flowing = (a: Act | null) => kOf(a) > 0
/** Vòi chậu rửa cong, miệng vòi ở `out`. */
export const Tap = ({ at, h, reach }: { at: V3; h: number; reach: number }) => <group position={at}><Cyl r={0.16} h={h} at={[0, h / 2, 0]} c={STEEL} m="metal" seg={14} /><Bar r={0.13} h={reach} at={[0, h, reach / 2]} c={STEEL} /><Cyl r={0.13} h={0.35} at={[0, h - 0.17, reach]} c={STEEL} m="metal" seg={12} /><Box s={[0.7, 0.12, 0.16]} at={[0, h * 0.55, 0.05]} c={STEEL} m="metal" /></group>
/** Cánh trượt/quay theo độ mở. */
export const Slide = ({ v, to, children }: { v: number; to: V3; children: ReactNode }) => <Mover v={v} apply={(g, k) => { g.position.set(to[0] * k, to[1] * k, to[2] * k) }}>{children}</Mover>
/** Khóm lá tròn gọn. */
export const Clump = ({ at, r, c, n = 40, size, seed = 1, tips }: { at: V3; r: V3; c: string; n?: number; size: number; seed?: number; tips?: string }) => <Foliage size={size} c={c} seed={seed} tips={tips} tufts={[{ at, sc: r, n }]} />
/** Đồ sứ, đồ tròn: nhiều khúc trụ chồng nhau [bán kính dưới, bán kính trên, cao]. */
export const Stack = ({ rows, c, m, seg = 32 }: { rows: [number, number, number, string?][]; c: string; m: string; seg?: number }) => { let y = 0; return <>{rows.map(([a, b, h, q], i) => { const at: V3 = [0, y + h / 2, 0]; y += h; return <Cyl key={i} r={a} r2={b} h={h} at={at} c={q ?? c} m={m} seg={seg} /> })}</> }
export const Post = ({ x, z = 0, h, r = 0.25, c, m = 'metal', y = 0 }: { x: number; z?: number; h: number; r?: number; c: string; m?: string; y?: number }) => <Cyl r={r} h={h} at={[x, y + h / 2, z]} c={c} m={m} seg={16} />
export { Pill, shade }
