// Hình khối của từng vật dụng. Gốc = tâm mặt đáy, kích thước theo cm từ item.s → "cắt" to nhỏ tuỳ ý.
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { defOf, paramOf, tankCavity, textOf } from './catalog'
import { Ball, Box, Contact, Cyl, Glow, Mover, Mat, pr, Prism, Spinner3D, Text, Torus } from './kit'
import { Drops, Flames } from './fx3d'
import { CITY_SHAPES } from './moreCity'
import { HOME_SHAPES } from './moreHome'
import { TECH_SHAPES } from './moreTech'
import { HoleWall, kOf, REAL, shade, Water, type ItemView, type ShapeFn } from './real3d'
export type { ItemView } from './real3d'

const PI = Math.PI, H = PI / 2
const SHAPES: Record<string, ShapeFn> = {
  // ---- vật liệu tự cắt ----
  sheet: ({ w, h, d, c, m }) => <Box s={[w, h, d]} at={[0, h / 2, 0]} c={c} m={m} />,
  'sheet-hole': ({ it, c, m }) => <HoleWall it={it} c={c} m={m} />,
  cylinder: ({ w, h, d, c, m }) => <group scale={[1, 1, d / w]}><Cyl r={w / 2} h={h} at={[0, h / 2, 0]} c={c} m={m} seg={36} /></group>,
  pipe: ({ w, h, d, c, m }) => <group scale={[1, 1, d / w]}>
    <Cyl r={w / 2} h={h} at={[0, h / 2, 0]} c={c} m={m} open seg={32} /><Cyl r={w * 0.41} h={h} at={[0, h / 2, 0]} c={shade(c, 0.8)} m={m} open seg={32} />
    {[0, h].map(y => <mesh key={y} position={[0, y, 0]} rotation={[y ? -H : H, 0, 0]}><ringGeometry args={[w * 0.41, w / 2, 32]} /><Mat c={c} m={m} /></mesh>)}
  </group>,
  sphere: ({ w, h, d, c, m }) => <Ball r={0.5} seg={32} sc={[w, h, d]} at={[0, h / 2, 0]} c={c} m={m} />,
  'cone-shape': ({ w, h, d, c, m }) => <group scale={[1, 1, d / w]}><Cyl r={w / 2} r2={0.01} h={h} at={[0, h / 2, 0]} c={c} m={m} seg={36} /></group>,
  prism: ({ w, h, d, c, m }) => <Prism pts={[[-w / 2, 0], [w / 2, 0], [0, h]]} d={d} c={c} m={m} />,
  wedge: ({ w, h, d, c, m }) => <group rotation={[0, H, 0]}><Prism pts={[[-d / 2, 0], [d / 2, 0], [d / 2, h]]} d={w} c={c} m={m} /></group>,
  dome: ({ w, h, d, c, m }) => <Ball r={0.5} half seg={36} sc={[w, h * 2, d]} c={c} m={m} />,
  ring: ({ w, h, c, m }) => <Torus r={w / 2 - h / 2} t={h / 2} at={[0, h / 2, 0]} rot={[H, 0, 0]} c={c} m={m} />,
  label: ({ it, w, h, d, c, m }) => <><Box s={[w, h, d]} at={[0, h / 2, 0]} c={c} m={m} />
    {[1, -1].map(s => <Text key={s} t={textOf(it)} w={w * 0.94} h={h * 0.86} at={[0, h / 2, s * (d / 2 + 0.02)]} rot={[0, s > 0 ? 0 : PI, 0]} fg="#ab1f24" />)}</>,

  // ---- nhà ----
  garage: ({ w, h, d, c, m, frac }) => {
    const n = 8, sh = (h - 0.6) / n
    return <>
      {[-1, 1].map(s => <Box key={s} s={[0.6, h, d]} at={[s * (w / 2 - 0.3), h / 2, 0]} c={shade(c, 0.6)} m={m} />)}
      <group rotation={[0, 0, H]} position={[0, h - 0.6, 0]}><Cyl r={Math.max(0.6, d * 0.6)} h={w - 1} c={shade(c, 0.75)} m={m} /></group>
      <Mover v={frac} apply={(g, v) => { g.children.forEach((s, i) => { const y = (i + 0.5) * sh + v * (h - 1); s.position.y = y; s.visible = y < h - 0.5 }) }}>
        {Array.from({ length: n }, (_, i) => <group key={i}><Box s={[w - 1.2, sh * 0.92, d * 0.35]} c={c} m={m} /></group>)}
      </Mover>
    </>
  },
  curtain: ({ w, h, d, c, m, frac }) => <>
    <group rotation={[0, 0, H]} position={[0, h - 0.3, 0]}><Cyl r={0.25} h={w} c="#c9a24a" m="metal" /></group>
    {[-1, 1].map(s => <group key={s} position={[s * w / 2, 0, 0]}><Mover v={frac} apply={(g, v) => { g.scale.x = 1 - v * 0.78 }}>
      {Array.from({ length: 6 }, (_, i) => <Cyl key={i} r={w / 24} h={h - 0.6} at={[-s * (i + 0.5) * w / 12, (h - 0.6) / 2, (i % 2 ? 1 : -1) * d * 0.12]} c={i % 2 ? c : shade(c, 0.86)} m={m} seg={10} />)}
    </Mover></group>)}
  </>,
  'roof-shed': ({ w, h, d, c, m }) => {
    const a = Math.atan2(h - 0.5, d), L = Math.hypot(h - 0.5, d)
    return <>
      <group rotation={[0, H, 0]}><Prism pts={[[-d / 2 + 0.8, 0], [d / 2 - 0.8, 0], [d / 2 - 0.8, h - 0.9]]} d={w - 2} c="#f4ead8" m="fomex" /></group>
      <group position={[0, h / 2, 0]} rotation={[a, 0, 0]}><Box s={[w, 0.4, L]} c={c} m={m} />
        {Array.from({ length: Math.min(24, Math.round(w / 1.8)) }, (_, i, A = Math.min(24, Math.round(w / 1.8))) => <Box key={i} s={[0.3, 0.3, L]} at={[(i + 0.5) * w / A - w / 2, 0.3, 0]} c={shade(c, 0.88)} m={m} />)}</group>
    </>
  },
  pillar: ({ w, h, d, c, m }) => <><Cyl r={w * 0.4} h={h} at={[0, h / 2, 0]} c={c} m={m} /><Box s={[w, 0.5, d]} at={[0, 0.25, 0]} c={c} m={m} /><Box s={[w, 0.5, d]} at={[0, h - 0.25, 0]} c={c} m={m} /></>,
  stairs: ({ w, h, d, c, m }) => { const n = Math.max(3, Math.min(20, Math.round(h))); return <>{Array.from({ length: n }, (_, i) => <Box key={i} s={[w, (i + 1) * h / n, d / n]} at={[0, (i + 1) * h / n / 2, d / 2 - (i + 0.5) * d / n]} c={i % 2 ? c : shade(c, 0.94)} m={m} />)}</> },
  chimney: ({ w, h, d, c, m }) => <><Box s={[w, h, d]} at={[0, h / 2, 0]} c={c} m={m} /><Box s={[w + 0.7, 0.6, d + 0.7]} at={[0, h, 0]} c="#cfc9bd" m="concrete" /><Box s={[w * 0.6, 0.1, d * 0.6]} at={[0, h + 0.32, 0]} c="#15171b" /></>,
  gate: ({ w, h, d, c, m, frac }) => {
    const n = Math.max(4, Math.round(w / 1.4))
    return <><Box s={[w, 0.25, d]} at={[0, 0.12, 0]} c="#8a93a5" m="metal" />{[-1, 1].map(s => <Box key={s} s={[1, h + 0.8, 1.4]} at={[s * (w / 2 + 0.5), (h + 0.8) / 2, 0]} c="#e6dfd0" m="concrete" />)}
      <Mover v={frac} apply={(g, v) => { g.position.x = v * w * 0.92 }}>
        {[0.6, h * 0.55, h - 0.3].map(y => <Box key={y} s={[w, 0.45, d * 0.4]} at={[0, y, -0.1]} c={c} m={m} />)}
        {Array.from({ length: n }, (_, i) => <Box key={i} s={[0.3, h - 0.5, d * 0.3]} at={[(i + 0.5) * w / n - w / 2, h / 2 + 0.2, -0.1]} c={c} m={m} />)}
      </Mover></>
  },
  awning: ({ w, h, d, c, m, frac }) => <>
    <Box s={[w, h, 0.9]} at={[0, h / 2, -d / 2 + 0.45]} c="#e6e9ee" m="metal" />
    <group position={[0, h * 0.6, -d / 2]}><Mover v={frac} apply={(g, v) => { g.scale.z = Math.max(0.09, v) }}>
      {Array.from({ length: 8 }, (_, i) => <Box key={i} s={[w / 8, 0.18, d]} at={[(i + 0.5) * w / 8 - w / 2, 0, d / 2]} c={i % 2 ? '#fbf7ee' : c} m={m} />)}
      <Box s={[w, 0.45, 0.4]} at={[0, 0, d]} c="#c3c9d4" m="metal" />
    </Mover></group>
  </>,
  clothesline: ({ w, h, d, c, m }) => <>
    {[-1, 1].map(s => <group key={s} position={[s * (w / 2 - 0.3), 0, 0]}><Cyl r={0.25} h={h} at={[0, h / 2, 0]} c={c} m={m} /><Box s={[0.5, 0.3, d]} at={[0, 0.15, 0]} c={c} m={m} /><Box s={[0.4, 0.3, d * 0.7]} at={[0, h - 0.2, 0]} c={c} m={m} /></group>)}
    {[-0.28, 0.28].map(k => <group key={k} rotation={[0, 0, H]} position={[0, h - 0.1, d * k]}><Cyl r={0.07} h={w - 0.6} c="#eef0f4" seg={6} /></group>)}
    {['#c3272e', '#2c6fb3', '#f0c23c', '#fbfbf8'].map((q, i) => { const s = w * 0.17, x = (i - 1.5) * w * 0.22, t = h * 0.42; return <group key={q} position={[x, h - 0.1 - t, d * (i % 2 ? 0.28 : -0.28)]}>
      <Prism pts={[[-s * 0.32, 0], [s * 0.32, 0], [s * 0.32, t * 0.66], [s * 0.55, t * 0.55], [s * 0.55, t * 0.88], [s * 0.2, t], [-s * 0.2, t], [-s * 0.55, t * 0.88], [-s * 0.55, t * 0.55], [-s * 0.32, t * 0.66]]} d={0.18} c={q} m="fabric" /></group> })}
  </>,

  // ---- giao thông ----
  'road-curve': ({ w, h, d, c }) => { const R = Math.min(w, d); return <group position={[-w / 2, h, -d / 2]} rotation={[H, 0, 0]}>
    {[[R * 0.33, R, c, 0], [R * 0.655, R * 0.675, '#f3f1e8', -0.02], [R * 0.36, R * 0.375, '#f3f1e8', -0.02], [R * 0.955, R * 0.97, '#f3f1e8', -0.02]].map(([a, b, q, z], i) => (
      <mesh key={i} position={[0, 0, +z]} receiveShadow><ringGeometry args={[+a, +b, 40, 1, 0, H]} /><meshStandardMaterial color={String(q)} roughness={1} side={THREE.DoubleSide} /></mesh>))}</group> },
  crosswalk: ({ w, h, d, c, m }) => { const n = Math.max(3, Math.round(w / 1.8)); return <><Box s={[w, h, d]} at={[0, h / 2, 0]} c={c} m={m} />{Array.from({ length: n }, (_, i) => <Box key={i} s={[w / n * 0.55, 0.04, d * 0.86]} at={[(i + 0.5) * w / n - w / 2, h + 0.01, 0]} c="#f3f1e8" shadow={false} />)}</> },
  'traffic-light': ({ w, h, d, c, m, act }) => {
    const L = [['red', '#ff2b3c'], ['yellow', '#ffb81f'], ['green', '#1fe26a']] as const, bh = h * 0.42, r = Math.min(w * 0.34, bh * 0.14)
    return <><Cyl r={w * 0.16} h={h * 0.6} at={[0, h * 0.3, 0]} c="#8a93a5" m={m} /><Cyl r={w * 0.4} h={0.4} at={[0, 0.2, 0]} c="#8a93a5" m={m} />
      <Box s={[w, bh, d * 0.7]} at={[0, h - bh / 2, 0]} c={c} m={m} />
      {L.map(([k, col], i) => { const v = kOf(act(k)), y = h - bh * (0.19 + i * 0.31); return <group key={k} position={[0, y, d * 0.35]}>
        <group rotation={[H, 0, 0]}><Cyl r={r} h={0.25} c={v ? col : shade(col, 0.22)} glow={v} glowColor={col} /></group>
        <group position={[0, r * 0.2, 0.35]} rotation={[H, 0, 0]}><Cyl r={r * 1.12} h={0.7} open c="#15171b" /></group><Glow at={[0, 0, 1.5]} c={col} k={v * 0.35} dist={14} /></group> })}</>
  },
  sign: ({ it, w, h, d, c, m }) => <><Cyl r={0.22} h={h} at={[0, h / 2, 0]} c="#9aa2b0" m="metal" /><Cyl r={0.9} h={0.3} at={[0, 0.15, 0]} c="#9aa2b0" m="metal" />
    <Box s={[w, w, d * 0.5]} at={[0, h - w / 2, 0.3]} c={c} m={m} />{[1, -1].map(s => <Text key={s} t={textOf(it)} w={w * 0.86} h={w * 0.8} at={[0, h - w / 2, 0.3 + s * (d * 0.25 + 0.03)]} rot={[0, s > 0 ? 0 : PI, 0]} fg="#ffffff" />)}</>,
  cone: ({ w, h, c, m }) => <><Box s={[w, 0.35, w]} at={[0, 0.17, 0]} c="#24262b" m={m} /><Cyl r={w * 0.36} r2={w * 0.07} h={h - 0.3} at={[0, h / 2 + 0.1, 0]} c={c} m={m} /><Cyl r={w * 0.255} r2={w * 0.19} h={h * 0.2} at={[0, h * 0.5, 0]} c="#ffffff" m={m} /></>,
  bump: ({ w, h, d, c, m }) => { const n = Math.max(3, Math.round(w / 1.6)); return <>{Array.from({ length: n }, (_, i) => <group key={i} position={[(i + 0.5) * w / n - w / 2, 0, 0]} rotation={[0, H, 0]}><Prism pts={[[-d / 2, 0], [d / 2, 0], [d / 4, h], [-d / 4, h]]} d={w / n} c={i % 2 ? '#24262b' : c} m={m} /></group>)}</> },

  // ---- nước ----
  tank: ({ it, w, h, d, c, level }) => { const [a, b] = tankCavity(it); return <>
    <Box s={[w, a, d]} at={[0, a / 2, 0]} c={c} m="acrylic" op={0.6} />
    {[[0, d / 2 - 0.1, w, 0.2], [0, -d / 2 + 0.1, w, 0.2], [w / 2 - 0.1, 0, 0.2, d], [-w / 2 + 0.1, 0, 0.2, d]].map(([x, z, p, q], i) => <Box key={i} s={[p, h, q]} at={[x, h / 2, z]} c={c} m="acrylic" op={0.24} />)}
    {[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, q]) => <Box key={`${p}${q}`} s={[0.24, h, 0.24]} at={[p * (w / 2 - 0.12), h / 2, q * (d / 2 - 0.12)]} c="#e9f5fb" op={0.7} m="acrylic" />)}
    {[0.25, 0.5, 0.75].map(k => <group key={k}><Box s={[1.1, 0.07, 0.05]} at={[-w / 2 + 0.8, a + (b - a) * k, d / 2 + 0.03]} c="#ab1f24" shadow={false} /><Text t={`${k * 100}%`} w={1.9} h={0.8} at={[-w / 2 + 2.4, a + (b - a) * k, d / 2 + 0.04]} fg="#ab1f24" /></group>)}
    <Mover v={level} speed={6} apply={(g, v) => { g.scale.y = Math.max(0.001, v / 100); g.position.y = a * (1 - g.scale.y) }}><Water w={w - 0.5} d={d - 0.5} y0={a} y1={b} /></Mover></> },
  'tank-round': ({ it, w, h, d, c, level }) => { const [a, b] = tankCavity(it); return <group scale={[1, 1, d / w]}>
    <Cyl r={w / 2} h={a} at={[0, a / 2, 0]} c={c} m="acrylic" op={0.6} /><Cyl r={w / 2} h={h} at={[0, h / 2, 0]} c={c} m="acrylic" op={0.26} open seg={40} /><Torus r={w / 2} t={0.2} at={[0, h, 0]} rot={[H, 0, 0]} c="#ffffff" m="plastic" />
    <Mover v={level} speed={6} apply={(g, v) => { g.scale.y = Math.max(0.001, v / 100); g.position.y = a * (1 - g.scale.y) }}><Water round r={w / 2 - 0.2} w={0} d={0} y0={a} y1={b} /></Mover></group> },
  'tank-inox': ({ w, h, d, c, m, level }) => { const y = h * 0.7, r = h * 0.28; return <>
    {[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, q]) => <Box key={`${p}${q}`} s={[0.5, h * 0.44, 0.5]} at={[p * w * 0.36, h * 0.22, q * d * 0.36]} c="#5b626e" m="metal" />)}
    <Box s={[w * 0.82, 0.5, d * 0.82]} at={[0, h * 0.43, 0]} c="#5b626e" m="metal" />
    <group scale={[1, 1, d * 0.5 / r]}><group position={[0, y, 0]} rotation={[0, 0, H]}><Cyl r={r} h={w * 0.86} c={c} m={m} seg={36} />{[-0.25, 0.25].map(k => <Torus key={k} r={r} t={0.16} at={[0, w * k, 0]} rot={[H, 0, 0]} c="#aab2bf" m={m} />)}
      {[-1, 1].map(s => <Ball key={s} r={r} sc={[1, 0.24, 1]} at={[0, s * w * 0.43, 0]} c={c} m={m} />)}</group></group>
    <Cyl r={1} h={0.7} at={[0, h - 0.2, 0]} c="#aab2bf" m={m} />
    <group position={[w * 0.3, h * 0.45, d / 2 + 0.2]}><Box s={[0.6, h * 0.5, 0.3]} at={[0, h * 0.25, 0]} c="#eef3f8" op={0.5} m="acrylic" /><Box s={[0.42, Math.max(0.02, h * 0.5 * level / 100), 0.34]} at={[0, h * 0.25 * level / 100, 0]} c="#2f8fd6" glow={0.25} /></group></> },
  pond: ({ it, w, h, d, c, level }) => { const [a, b] = tankCavity(it); return <group scale={[1, 1, d / w]}><Cyl r={w / 2} r2={w * 0.47} h={a} at={[0, a / 2, 0]} c={c} m="soil" /><Cyl r={w / 2} r2={w * 0.45} h={h} at={[0, h / 2, 0]} c={c} m="soil" open seg={40} />
    {Array.from({ length: 18 }, (_, i) => <Ball key={i} r={w * 0.05 * (0.8 + pr(i) * 0.7)} seg={8} sc={[1.2, 0.8, 1]} at={[Math.cos(i * PI / 9) * w * 0.47, h * 0.9, Math.sin(i * PI / 9) * w * 0.47]} c={shade('#a2a6ad', 0.75 + pr(i + 4) * 0.4)} m="concrete" />)}
    <Water round r={w * 0.455} w={0} d={0} y0={a} y1={a + (b - a) * level / 100} />{level > 20 && [[0.2, 0.1], [-0.18, 0.2]].map(([x, z], i) => <Cyl key={i} r={w * 0.05} h={0.1} at={[x * w, a + (b - a) * level / 100 + 0.06, z * w]} c="#4f9a46" />)}</group> },
  bucket: ({ it, w, h, d, c, m, level }) => { const [a, b] = tankCavity(it), t = level / 100, r0 = w * 0.36, y1 = a + (b - a) * t; return <group scale={[1, 1, d / w]}><Cyl r={r0} h={a} at={[0, a / 2, 0]} c={c} m={m} /><Cyl r={r0} r2={w / 2} h={h} at={[0, h / 2, 0]} c={c} m={m} open seg={32} /><Torus r={w / 2} t={0.16} at={[0, h, 0]} rot={[H, 0, 0]} c={c} m={m} />
    {y1 > a + 0.05 && <mesh position={[0, y1, 0]} rotation={[-H, 0, 0]}><circleGeometry args={[r0 + (w / 2 - r0) * y1 / h - 0.05, 32]} /><meshStandardMaterial color="#3d9be0" roughness={0.1} /></mesh>}
    <Torus r={w * 0.48} t={0.1} arc={PI} at={[0, h, 0]} c="#c3c9d4" m="metal" /></group> },
  elbow: ({ w, h, d, c, m }) => { const R = Math.min(w, h) - d / 2; return <group position={[-w / 2, 0, 0]}><group position={[0, h - R - d / 2, 0]}><Torus r={R} t={d / 2} arc={H} c={c} m={m} /></group><Cyl r={d * 0.58} h={0.7} at={[R, h - R - d / 2, 0]} c={shade(c, 0.92)} m={m} /><group position={[0.2, h - d / 2, 0]} rotation={[0, 0, H]}><Cyl r={d * 0.58} h={0.7} c={shade(c, 0.92)} m={m} /></group></group> },
  faucet: ({ w, h, d, c, m, act }) => { const on = kOf(act('flow')) > 0; return <><Cyl r={w * 0.2} h={h * 0.8} at={[0, h * 0.4, -d * 0.3]} c={c} m={m} /><Cyl r={w * 0.32} h={0.4} at={[0, 0.2, -d * 0.3]} c={c} m={m} />
    <group position={[0, h * 0.72, d * 0.05]} rotation={[H, 0, 0]}><Cyl r={w * 0.18} h={d * 0.75} c={c} m={m} /></group><Cyl r={w * 0.18} h={h * 0.2} at={[0, h * 0.62, d * 0.38]} c={c} m={m} />
    <group position={[0, h * 0.9, -d * 0.3]} rotation={[0, on ? H : 0, 0]}><Box s={[w, 0.35, 0.45]} c="#ab1f24" m="plastic" /></group>{on && <Drops n={14} from={[0, h * 0.52, d * 0.38]} spread={0.15} fall={h * 0.52} />}</> },
  sprinkler: ({ w, h, c, m, act }) => { const on = kOf(act('flow')) > 0; return <><Cyl r={w * 0.14} h={h * 0.9} at={[0, h * 0.45, 0]} c={c} m={m} /><Cyl r={w * 0.4} r2={w * 0.2} h={h * 0.16} at={[0, h * 0.92, 0]} c="#2f9e63" m={m} /><Cyl r={w * 0.5} h={0.25} at={[0, 0.12, 0]} c={c} m={m} />
    {on && <Drops n={46} from={[0, h, 0]} spread={7} fall={h} up={2.4} />}</> },

  // ---- cây & vườn ----
  greenhouse: ({ w, h, d, c }) => { const y = h * 0.62, a = Math.atan2(h - y, w / 2), L = Math.hypot(h - y, w / 2), F = '#eef3f6'; return <>
    {[-1, 1].map(s => <group key={s}><Box s={[0.15, y, d]} at={[s * w / 2, y / 2, 0]} c={c} m="acrylic" op={0.22} /><group position={[s * w / 4, (h + y) / 2, 0]} rotation={[0, 0, -s * a]}><Box s={[L, 0.15, d]} c={c} m="acrylic" op={0.22} /></group>
      {Array.from({ length: 4 }, (_, i) => { const z = (i / 3 - 0.5) * (d - 0.4); return <group key={i}><Box s={[0.4, y, 0.4]} at={[s * w / 2, y / 2, z]} c={F} m="metal" /><group position={[s * w / 4, (h + y) / 2, z]} rotation={[0, 0, -s * a]}><Box s={[L, 0.35, 0.35]} c={F} m="metal" /></group></group> })}
      <Box s={[0.4, 0.4, d]} at={[s * w / 2, y, 0]} c={F} m="metal" /></group>)}
    <Prism pts={[[-w / 2, 0], [w / 2, 0], [w / 2, y], [0, h], [-w / 2, y]]} d={0.12} at={[0, 0, -d / 2]} c={c} m="acrylic" op={0.2} /><Box s={[0.4, 0.4, d]} at={[0, h, 0]} c={F} m="metal" />{[-1, 1].map(s => <Box key={s} s={[w, 0.4, 0.4]} at={[0, y, s * (d / 2 - 0.2)]} c={F} m="metal" />)}</> },

  // ---- nội thất ----
  table: ({ w, h, d, c, m }) => <><Box s={[w, h * 0.1, d]} at={[0, h * 0.95, 0]} c={c} m={m} />{[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => <Box key={`${a}${b}`} s={[0.45, h * 0.9, 0.45]} at={[a * (w / 2 - 0.4), h * 0.45, b * (d / 2 - 0.4)]} c={shade(c, 0.85)} m={m} />)}</>,
  chair: ({ w, h, d, c, m }) => <><Box s={[w, 0.35, d]} at={[0, h * 0.46, 0]} c={c} m={m} />{[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => <Box key={`${a}${b}`} s={[0.32, h * 0.46, 0.32]} at={[a * (w / 2 - 0.2), h * 0.23, b * (d / 2 - 0.2)]} c={shade(c, 0.85)} m={m} />)}<Box s={[w, h * 0.32, 0.3]} at={[0, h * 0.83, -d / 2 + 0.15]} c={c} m={m} />{[-1, 1].map(s => <Box key={s} s={[0.3, h * 0.5, 0.3]} at={[s * (w / 2 - 0.15), h * 0.7, -d / 2 + 0.15]} c={c} m={m} />)}</>,
  cabinet: ({ w, h, d, c, m }) => <><Box s={[w, h, d]} at={[0, h / 2, 0]} c={c} m={m} />{[-1, 1].map(s => <group key={s}><Box s={[w * 0.46, h * 0.9, 0.15]} at={[s * w * 0.24, h / 2, d / 2]} c={shade(c, 1.12)} m={m} /><Box s={[0.18, h * 0.14, 0.2]} at={[s * w * 0.05, h * 0.52, d / 2 + 0.15]} c="#c3c9d4" m="metal" /></group>)}</>,
  tv: ({ w, h, d, c, m, act }) => { const v = kOf(act('light')); return <><Box s={[w * 0.4, 0.25, d]} at={[0, 0.12, 0]} c={c} m={m} /><Box s={[0.6, h * 0.16, 0.4]} at={[0, h * 0.09, 0]} c={c} m={m} /><Box s={[w, h * 0.85, 0.4]} at={[0, h * 0.57, 0]} c={c} m={m} /><Box s={[w * 0.95, h * 0.77, 0.06]} at={[0, h * 0.57, 0.22]} c={v ? '#3d7fd0' : '#07090c'} glow={v * 0.7} />{v > 0 && <Text t="DNTU TV" w={w * 0.6} h={h * 0.26} at={[0, h * 0.57, 0.27]} fg="#ffffff" glow={0.9} />}<Glow at={[0, h * 0.5, 3]} c="#7fb2ff" k={v * 0.4} dist={18} /></> },
  fridge: ({ w, h, d, c, m }) => <><Box s={[w, h * 0.64, d]} at={[0, h * 0.32, 0]} c={c} m={m} /><Box s={[w, h * 0.345, d]} at={[0, h * 0.8275, 0]} c={c} m={m} />{[0.42, 0.78].map(k => <Box key={k} s={[0.22, h * 0.16, 0.3]} at={[-w * 0.36, h * k, d / 2 + 0.1]} c="#8a93a5" m="metal" />)}</>,
  'ceiling-lamp': ({ w, h, c, act }) => { const a = act('light'), v = kOf(a); return <><Cyl r={0.08} h={h * 0.45} at={[0, h * 0.77, 0]} c="#24262b" seg={6} /><Cyl r={w * 0.3} h={0.25} at={[0, h - 0.12, 0]} c="#eef0f4" /><Cyl r={w / 2} r2={w * 0.2} h={h * 0.38} at={[0, h * 0.38, 0]} c="#ab1f24" m="metal" open /><Ball r={w * 0.24} at={[0, h * 0.22, 0]} c={v ? a?.color ?? c : '#d8d3c4'} glow={v} glowColor={a?.color ?? '#ffd890'} /><Glow at={[0, -0.4, 0]} c={a?.color ?? '#ffdda0'} k={v} /></> },
  'desk-lamp': ({ w, h, c, act }) => { const a = act('light'), v = kOf(a); return <><Cyl r={w * 0.32} h={0.35} at={[0, 0.17, 0]} c="#8a5a34" m="wood" /><Cyl r={0.13} h={h * 0.55} at={[0, h * 0.32, 0]} c="#c9a24a" m="metal" /><Cyl r={w / 2} r2={w * 0.28} h={h * 0.42} at={[0, h * 0.78, 0]} c={c} glow={v * 0.75} glowColor={a?.color ?? '#ffcf7a'} m="fabric" /><Glow at={[0, h * 0.6, 0]} c={a?.color ?? '#ffcf7a'} k={v * 0.8} dist={20} /></> },
  'ceiling-fan': ({ w, h, d, c, m, act }) => <><Cyl r={0.14} h={h * 0.6} at={[0, h * 0.7, 0]} c="#8a93a5" m="metal" /><Cyl r={w * 0.1} h={h * 0.3} at={[0, h * 0.27, 0]} c="#c3c9d4" m="metal" /><group scale={[1, 1, d / w]} position={[0, h * 0.2, 0]}><Spinner3D speed={act('spin')?.speed ?? 0} rate={18}>{[0, 1, 2, 3].map(i => <group key={i} rotation={[0, i * H, 0]}><Box s={[w * 0.4, 0.14, w * 0.12]} at={[w * 0.29, 0, 0]} rot={[0.2, 0, 0]} c={c} m={m} /></group>)}</Spinner3D></group></>,
  'stand-fan': ({ w, h, d, c, m, act }) => <><Cyl r={w * 0.32} h={0.4} at={[0, 0.2, 0]} c={c} m={m} /><Cyl r={0.2} h={h * 0.6} at={[0, h * 0.32, 0]} c="#8a93a5" m="metal" /><group position={[0, h - w / 2, 0]}><group rotation={[H, 0, 0]}><Cyl r={w * 0.13} h={d * 0.6} at={[0, -d * 0.2, 0]} c={c} m={m} /></group>
    {[0.98, 0.7, 0.4].map(k => <Torus key={k} r={w / 2 * k} t={0.06} at={[0, 0, d * 0.32]} c="#8a93a5" m="metal" />)}<group position={[0, 0, d * 0.16]}><Spinner3D axis="z" speed={act('spin')?.speed ?? 0} rate={24}>{[0, 1, 2].map(i => <Ball key={i} r={0.5} seg={12} sc={[w * 0.24, w * 0.38, 0.2]} at={[Math.sin(i * 2.094) * w * 0.22, Math.cos(i * 2.094) * w * 0.22, 0]} rot={[0.25, 0, -i * 2.094]} c="#4a90c4" op={0.85} />)}</Spinner3D></group></group></>,
  aircon: ({ w, h, d, c, m, act }) => { const v = kOf(act('light')); return <><Box s={[w, h, d]} at={[0, h / 2, 0]} c={c} m={m} /><Box s={[w * 0.9, 0.25, 0.1]} at={[0, h * 0.2, d / 2]} c="#5d6779" /><Ball r={0.13} at={[w * 0.4, h * 0.45, d / 2]} c={v ? '#2ee56b' : '#5d6779'} glow={v} />{v > 0 && <Drops n={16} from={[0, h * 0.15, d / 2 + 0.4]} spread={w * 0.4} fall={4} />}</> },

  // ---- đô thị ----
  'trash-bin': ({ w, h, d, c, m, frac }) => <><group scale={[1, 1, d / w]}><Cyl r={w * 0.4} r2={w * 0.48} h={h * 0.88} at={[0, h * 0.44, 0]} c={c} m={m} open /><Cyl r={w * 0.4} h={0.2} at={[0, 0.1, 0]} c={c} m={m} /><Cyl r={w * 0.44} h={0.1} at={[0, h * 0.5, 0]} c="#1c1f24" /></group><Text t="RÁC" w={w * 0.5} h={h * 0.2} at={[0, h * 0.5, d * 0.46]} fg="#ffffff" />
    <group position={[0, h * 0.89, -d * 0.46]}><Mover v={frac} apply={(g, v) => { g.rotation.x = -v * 1.8 }}><group position={[0, 0.1, d * 0.46]} scale={[1, 1, d / w]}><Cyl r={w * 0.5} h={h * 0.05} at={[0, 0, 0]} c={shade(c, 0.8)} m={m} /><Ball r={w * 0.46} half sc={[1, 0.25, 1]} at={[0, h * 0.02, 0]} c={shade(c, 0.8)} m={m} /></group></Mover></group></>,
  mailbox: ({ w, h, d, c, m }) => <><Box s={[0.6, h * 0.6, 0.6]} at={[0, h * 0.3, 0]} c="#8a5a34" m="wood" /><Box s={[w, h * 0.26, d]} at={[0, h * 0.7, 0]} c={c} m={m} /><group position={[0, h * 0.83, 0]} rotation={[H, 0, 0]}><Cyl r={w / 2} h={d} c={c} m={m} /></group><Box s={[w * 0.6, 0.2, 0.1]} at={[0, h * 0.78, d / 2 + 0.05]} c="#1c1f24" /></>,
  camera: ({ w, h, d, c, m, frac }) => <><Cyl r={w * 0.4} h={0.35} at={[0, 0.17, 0]} c={c} m={m} /><Cyl r={0.22} h={h * 0.5} at={[0, h * 0.28, 0]} c="#8a93a5" m="metal" /><Mover v={frac} apply={(g, v) => { g.rotation.y = (0.5 - v) * PI }}><Box s={[w * 0.7, h * 0.42, d * 0.75]} at={[0, h * 0.74, 0]} c={c} m={m} /><group position={[0, h * 0.74, d * 0.42]} rotation={[H, 0, 0]}><Cyl r={w * 0.26} h={0.5} c="#1c1f24" /><Cyl r={w * 0.16} h={0.54} c="#3d6fa8" glow={0.25} /></group><Ball r={0.1} at={[w * 0.24, h * 0.86, d * 0.38]} c="#ff2b2b" glow={1} /></Mover></>,
  'solar-panel': ({ w, h, d, c, frac }) => <><Cyl r={0.35} h={h * 0.6} at={[0, h * 0.3, 0]} c="#8a93a5" m="metal" /><Box s={[w * 0.4, 0.35, d * 0.5]} at={[0, 0.17, 0]} c="#8a93a5" m="metal" /><group position={[0, h * 0.62, 0]}><Mover v={frac} apply={(g, v) => { g.rotation.x = v * H }}>
    <Box s={[w, 0.4, d]} c="#dfe3ea" m="metal" /><Box s={[w * 0.95, 0.1, d * 0.93]} at={[0, 0.2, 0]} c={c} m="metal" />{Array.from({ length: 5 }, (_, i) => <Box key={i} s={[0.07, 0.04, d * 0.93]} at={[(i - 2) * w * 0.158 + 0, 0.27, 0]} c="#cfd8e6" shadow={false} />)}{[-0.23, 0, 0.23].map(k => <Box key={k} s={[w * 0.95, 0.04, 0.07]} at={[0, 0.27, k * d]} c="#cfd8e6" shadow={false} />)}</Mover></group></>,
  'wind-turbine': ({ w, h, d, c, m, act }) => { const y = h - w / 2; return <><Cyl r={0.8} r2={0.38} h={y} at={[0, y / 2, 0]} c={c} m={m} /><Box s={[1, 1, d]} at={[0, y, 0]} c={c} m={m} /><group position={[0, y, d / 2 + 0.3]}><Spinner3D axis="z" speed={act('spin')?.speed ?? 0} rate={7}><Ball r={0.6} c="#ab1f24" />{[0, 1, 2].map(i => <group key={i} rotation={[0, 0, i * 2.094]}><Prism pts={[[-0.25, 0], [0.45, 0.4], [0.32, w * 0.3], [0, w / 2], [-0.12, w * 0.3]]} d={0.15} c={c} m={m} /></group>)}</Spinner3D></group></> },
  siren: ({ w, h, c, act }) => { const v = kOf(act('light')); return <><Cyl r={w / 2} h={h * 0.25} at={[0, h * 0.125, 0]} c="#24262b" m="plastic" /><Cyl r={w * 0.4} h={h * 0.5} at={[0, h * 0.5, 0]} c={c} op={0.75} glow={v} /><Ball half r={w * 0.4} sc={[1, 0.6, 1]} at={[0, h * 0.75, 0]} c={c} op={0.75} glow={v} />{v > 0 && <Spinner3D speed={1} rate={9}><group position={[w * 0.8, h * 0.6, 0]}><Glow c="#ff2b2b" k={0.9} dist={26} /></group></Spinner3D>}</> },

  // ---- cơ khí ----
  chassis: ({ w, h, d, c }) => <><Box s={[w * 0.78, h * 0.4, d]} at={[0, h * 0.5, 0]} c={c} m="acrylic" op={0.8} />{[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => <group key={`${a}${b}`}><Cyl r={0.25} h={0.7} at={[a * w * 0.3, h * 0.8, b * d * 0.42]} c="#c9a24a" m="metal" /></group>)}<group position={[0, -0.2, d * 0.4]}><Ball r={0.9} c="#c3c9d4" m="metal" /></group>
    {[-1, 1].map(s => <Box key={s} s={[1.9, 1.9, 4.2]} at={[s * w * 0.28, -0.4, -d * 0.22]} c="#e8b923" m="plastic" />)}</>,
  wheel: ({ w, h, d, c, m, act }) => <group position={[0, h / 2, 0]} scale={[1, h / w, 1]}><Spinner3D axis="z" speed={-(act('spin')?.speed ?? 0)} rate={12}><group rotation={[H, 0, 0]}><Cyl r={w / 2} h={d} c="#22252b" m="plastic" seg={32} /><Cyl r={w * 0.36} h={d + 0.06} c={c} m={m} seg={32} /><Cyl r={w * 0.08} h={d + 0.4} c="#f7f8fa" m={m} /></group>{Array.from({ length: 6 }, (_, i) => <group key={i} rotation={[0, 0, i * PI / 3]}><Box s={[w * 0.09, w * 0.24, d + 0.12]} at={[0, w * 0.21, 0]} c="#22252b" m="plastic" /></group>)}</Spinner3D></group>,
  conveyor: ({ w, h, d, c, m, act }) => { const sp = act('spin')?.speed ?? 0, r = Math.min(1.2, h * 0.2), y = h - r; return <>{[-1, 1].map(s => <group key={s}><Box s={[w, r * 1.6, 0.4]} at={[0, y, s * (d / 2 - 0.2)]} c="#8a93a5" m="metal" />{[-1, 1].map(q => <Box key={q} s={[0.7, y, 0.7]} at={[q * w * 0.4, y / 2, s * (d / 2 - 0.5)]} c="#5b626e" m="metal" />)}</group>)}
    <Box s={[w - r * 2, r * 2, d - 0.9]} at={[0, y, 0]} c={c} m={m} />{[-1, 1].map(s => <group key={s} position={[s * (w / 2 - r), y, 0]} rotation={[H, 0, 0]}><Cyl r={r} h={d - 0.9} c={c} m={m} /></group>)}<BeltMarks w={w - r * 2} d={d - 1} y={h + 0.02} speed={sp} /></> },
  gear: ({ w, h, d, c, m, act }) => { const a = act('spin'), n = 14, body = <>{Array.from({ length: n }, (_, i) => <group key={i} rotation={[0, i * 2 * PI / n, 0]}><Box s={[w * 0.1, h, w * 0.09]} at={[w * 0.45, h / 2, 0]} c={c} m={m} /></group>)}<Cyl r={w * 0.42} h={h} at={[0, h / 2, 0]} c={c} m={m} seg={28} /><Cyl r={w * 0.1} h={h + 0.3} at={[0, h / 2, 0]} c="#3d434e" m="metal" />{[0, 1, 2].map(i => <Cyl key={i} r={w * 0.08} h={h + 0.05} at={[Math.cos(i * 2.094) * w * 0.25, h / 2, Math.sin(i * 2.094) * w * 0.25]} c="#5b626e" />)}</>
    return <group scale={[1, 1, d / w]}>{a?.angle != null ? <Mover v={a.angle} apply={(g, v) => { g.rotation.y = v * PI / 180 }}>{body}</Mover> : <Spinner3D speed={a?.speed ?? 0} rate={6}>{body}</Spinner3D>}</group> },
  'robot-arm': ({ w, h, d, c, m, act }) => { const A = (k: string, z: number) => ((act(k)?.angle ?? z) - 90) * PI / 180, L = h * 0.4; return <><group scale={[1, 1, d / w]}><Cyl r={w / 2} h={h * 0.1} at={[0, h * 0.05, 0]} c="#3d434e" m={m} /></group>
    <Mover v={A('base', 90)} apply={(g, v) => { g.rotation.y = v }}><Cyl r={w * 0.3} h={h * 0.12} at={[0, h * 0.16, 0]} c={c} m={m} /><group position={[0, h * 0.22, 0]}><Mover v={A('shoulder', 110)} apply={(g, v) => { g.rotation.z = -v }}><group rotation={[H, 0, 0]}><Cyl r={w * 0.15} h={w * 0.36} c="#3d434e" m={m} /></group><Box s={[w * 0.2, L, w * 0.22]} at={[0, L / 2, 0]} c={c} m={m} />
      <group position={[0, L, 0]}><Mover v={A('elbow', 150)} apply={(g, v) => { g.rotation.z = -v }}><group rotation={[H, 0, 0]}><Cyl r={w * 0.13} h={w * 0.34} c="#3d434e" m={m} /></group><Box s={[w * 0.15, L * 0.85, w * 0.17]} at={[0, L * 0.42, 0]} c={shade(c, 1.12)} m={m} />{[-1, 1].map(s => <Box key={s} s={[w * 0.06, L * 0.26, w * 0.1]} at={[s * w * 0.09, L * 0.96, 0]} rot={[0, 0, -s * 0.22]} c="#c3c9d4" m={m} />)}</Mover></group></Mover></group></Mover></> },
  'project-box': ({ it, w, h, d, c, m }) => <><Box s={[w, 0.4, d]} at={[0, 0.2, 0]} c={c} m={m} />{[[0, d / 2 - 0.2, w, 0.4], [0, -d / 2 + 0.2, w, 0.4], [w / 2 - 0.2, 0, 0.4, d], [-w / 2 + 0.2, 0, 0.4, d]].map(([x, z, a, b], i) => <Box key={i} s={[a, h, b]} at={[x, h / 2, z]} c={c} m={m} />)}
    <group position={[0, h, -d / 2]} rotation={[-paramOf(it, 'lid') / 100 * 1.9, 0, 0]}><Box s={[w, 0.35, d]} at={[0, 0.17, d / 2]} c={shade(c, 1.2)} m={m} /></group></>,
  breadboard: ({ w, h, d, c, m }) => <><Box s={[w, h, d]} at={[0, h / 2, 0]} c={c} m={m} /><Box s={[w, 0.05, 0.3]} at={[0, h, 0]} c="#cfd2d6" shadow={false} />{[-1, 1].map(s => [['#d3222b', 0.46], ['#2c6fb3', 0.34]].map(([q, k]) => <Box key={`${s}${q}`} s={[w * 0.95, 0.04, 0.08]} at={[0, h + 0.01, s * d * +k]} c={String(q)} shadow={false} />))}<Holes w={w} d={d} y={h + 0.015} /></>,

  // ---- tác nhân ----
  parcel: ({ w, h, d, c, m }) => <><Box s={[w, h, d]} at={[0, h / 2, 0]} c={c} m={m} /><Box s={[w * 0.18, h + 0.04, d + 0.04]} at={[0, h / 2, 0]} c="#e4cfa4" m="plastic" /><Text t="HÀNG" w={w * 0.4} h={h * 0.3} at={[w * 0.28, h * 0.3, d / 2 + 0.04]} fg="#7a4a1c" /></>,
  'gas-tank': ({ w, h, c, act }) => { const on = kOf(act('flow')) > 0, r = w / 2; return <><Contact w={w} d={w} /><Cyl r={r * 0.82} h={h * 0.05} at={[0, h * 0.025, 0]} c={c} m="paint" /><Cyl r={r} h={h * 0.5} at={[0, h * 0.35, 0]} c={c} m="paint" />
    <Ball r={r} sc={[1, 0.5, 1]} at={[0, h * 0.6, 0]} c={c} m="paint" /><Ball r={r} sc={[1, 0.4, 1]} at={[0, h * 0.1 + r * 0.1, 0]} c={c} m="paint" /><Torus r={r * 0.99} t={0.03} rot={[H, 0, 0]} at={[0, h * 0.35, 0]} c="#dfe2e8" m="metal" />
    <Cyl r={r * 0.62} h={h * 0.16} at={[0, h * 0.8, 0]} c={shade(c, 0.85)} m="paint" open /><Cyl r={r * 0.14} h={h * 0.16} at={[0, h * 0.82, 0]} c="#c9a24a" m="metal" seg={14} /><group position={[0, h * 0.92, 0]} rotation={[0, on ? 0.9 : 0, 0]}><Cyl r={r * 0.3} h={h * 0.04} c={on ? '#2f9e63' : '#c3141c'} m="plastic" seg={10} /></group>
    <Text t="LPG" w={r * 1.3} h={r * 0.6} at={[0, h * 0.42, r + 0.03]} fg="#f4f4f0" /></> },
  'exhaust-fan': ({ w, h, d, c, act }) => { const a = act('spin'), v = a?.speed ?? a?.on ?? 0; return <>
    {[[0, 0.03, 1, 0.06], [0, 0.97, 1, 0.06], [-0.47, 0.5, 0.06, 1], [0.47, 0.5, 0.06, 1]].map(([x, y, a, b], i) => <Box key={i} s={[w * a, h * b, d]} at={[x * w, y * h, 0]} c={c} m="plastic" />)}
    <group position={[0, h / 2, 0]}><group rotation={[H, 0, 0]}><Cyl r={w * 0.45} h={d * 0.9} c="#24262b" m="plastic" open /></group><Spinner3D speed={v} axis="z" rate={22}>{[0, 1, 2, 3, 4].map(i => <group key={i} rotation={[0, 0, i * 1.2566]}><group position={[w * 0.22, 0, 0]} rotation={[0.55, 0, 0]}><Box s={[w * 0.34, w * 0.17, 0.08]} c="#5b626e" m="plastic" /></group></group>)}<Ball r={w * 0.09} sc={[1, 1, 0.7]} c="#3b3f45" m="plastic" /></Spinner3D>
      {[0.16, 0.28, 0.4].map(q => <Torus key={q} r={w * q} t={0.05} at={[0, 0, d * 0.48]} c="#c3c9d4" m="metal" />)}{[0, 1, 2].map(i => <Box key={i} s={[w * 0.9, 0.07, 0.07]} at={[0, 0, d * 0.48]} rot={[0, 0, i * PI / 3]} c="#c3c9d4" m="metal" />)}</group></> },
  fire: ({ w, h, level }) => { const k = level / 100; return <>{[0, 1, 2].map(i => <group key={i} position={[0, 0.35, 0]} rotation={[0, i * PI / 3, 0]}><group rotation={[0, 0, H]}><Cyl r={0.32} h={w} c="#6b4226" m="wood" seg={9} /></group></group>)}{k > 0.02 && <><Flames h={h} r={w * 0.42} k={k} /><Glow at={[0, h * 0.5, 0]} c="#ff8a2a" k={k * 1.3} dist={34} /></>}</> },
}
SHAPES.block = SHAPES.bar = SHAPES.floor = SHAPES.wall = SHAPES['wall-brick'] = SHAPES.sheet
Object.assign(SHAPES, REAL, HOME_SHAPES, CITY_SHAPES, TECH_SHAPES)

function BeltMarks({ w, d, y, speed }: { w: number; d: number; y: number; speed: number }) {
  const ref = useRef<THREE.Group>(null), off = useRef(0), inv = useThree(s => s.invalidate), n = 9
  useFrame((_, dt) => {
    if (speed) { off.current = (off.current + Math.min(dt, 0.1) * speed * 0.6 + 1) % 1; inv() }
    ref.current?.children.forEach((c, i) => { c.position.x = (((i / n + off.current) % 1) - 0.5) * w })
  })
  return <group ref={ref}>{Array.from({ length: n }, (_, i) => <mesh key={i} position={[(i / n - 0.5) * w, y, 0]}><boxGeometry args={[0.3, 0.05, d]} /><meshStandardMaterial color="#7a8290" /></mesh>)}</group>
}
function Holes({ w, d, y }: { w: number; d: number; y: number }) {
  const nx = Math.min(63, Math.floor(w * 0.94 / 0.254)), rows = [0.07, 0.12, 0.17, 0.22, 0.27, 0.38, 0.42]
  const mats = useMemo(() => {
    const o = new THREE.Object3D(), out: THREE.Matrix4[] = []
    for (let i = 0; i < nx; i++) for (const r of rows) for (const s of [-1, 1]) { o.position.set((i - (nx - 1) / 2) * 0.254, y, s * r * d); o.updateMatrix(); out.push(o.matrix.clone()) }
    return out
  }, [nx, y, d]) // eslint-disable-line react-hooks/exhaustive-deps
  return <instancedMesh key={mats.length} args={[undefined, undefined, mats.length]} ref={m => { if (m) { mats.forEach((q, i) => m.setMatrixAt(i, q)); m.instanceMatrix.needsUpdate = true } }}><boxGeometry args={[0.11, 0.03, 0.11]} /><meshStandardMaterial color="#3d434e" /></instancedMesh>
}

/** Vật dụng theo loại; loại không còn trong danh mục hiện thành khối viền để không mất dữ liệu. */
export function ItemShape(v: ItemView) {
  const def = defOf(v.it), S = SHAPES[v.it.type], [w, h, d] = v.it.s
  if (!def || !S) return <mesh position={[0, h / 2, 0]}><boxGeometry args={[w, h, d]} /><meshStandardMaterial color="#8a93a5" wireframe /></mesh>
  return <>{S({ ...v, w, h, d, c: v.it.color ?? def.color, m: v.it.mat ?? def.mat })}</>
}
/** Loại vật đã có hình — dùng để kiểm tra danh mục không có mục rỗng. */
// eslint-disable-next-line react/only-export-components
export const hasShape = (type: string) => type in SHAPES
