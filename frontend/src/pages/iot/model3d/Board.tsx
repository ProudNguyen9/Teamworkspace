// Bàn trưng bày: tấm đế có viền gỗ, nền trường quay, bóng đổ; dùng chung cho xưởng và ảnh xem trước.
import { memo, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { CircuitDoc } from '../iotModel'
import { paramOf } from './catalog'
import { ItemShape } from './items3d'
import { Contact, Covers, Lawn, Mat, type Cover } from './kit'
import { cmBox, geoOf, matOf } from './materials'
import type { ModelDoc, ModelItem, V3 } from './modelDoc'
import { PartShape } from './parts3d'
import { partK } from './hub'

const RAD = Math.PI / 180, SOFT = new Set(['grass', 'tree', 'pine', 'palm', 'bush', 'flower', 'person', 'dog'])
/** Phần nền bị đồ vật che: cỏ không mọc xuyên sàn nhà, mặt đường. */
export const coversOf = (items: ModelItem[]): Cover[] => items.filter(i => !i.hidden && !SOFT.has(i.type) && i.p[1] < 0.7 && (i.type === 'part' || (Math.abs(i.r[0]) < 1 && Math.abs(i.r[2]) < 1)))
  .map(i => ({ x: i.p[0], z: i.p[2], yaw: i.r[1], w: i.s[0], d: i.s[2] }))
const BASE_COLOR: Record<string, string> = { grass: '#7ba653', planks: '#c99a5b', asphalt: '#6b7078', concrete: '#cfccc4', carton: '#cfa878', fomex: '#eeeae0', paving: '#cdbfa8' }

let fade: THREE.CanvasTexture | null = null
function fadeTexture() {
  if (fade) return fade
  const cv = document.createElement('canvas'), c = cv.getContext('2d')!
  cv.width = cv.height = 256
  const g = c.createRadialGradient(128, 128, 20, 128, 128, 128)
  g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#bbb'); g.addColorStop(1, '#000')
  c.fillStyle = g; c.fillRect(0, 0, 256, 256)
  return fade = new THREE.CanvasTexture(cv)
}
/** Phông chụp: mặt bàn nhận nắng và bóng thật, tan dần vào màu nền. */
/** Mặt bàn phông không bị mặt cắt chém ngang. */
const uncut = (s: { fragmentShader: string }) => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '') }
export const Backdrop = memo(function Backdrop({ L = 0.85, dark, span }: { L?: number; dark: boolean; span: number }) {
  const k = 1 - Math.min(1, L * 1.25) ** 1.8, night = new THREE.Color('#0a0d14')
  const sky = new THREE.Color(dark ? '#4a515c' : '#e8e2d6').multiplyScalar(dark ? 0.55 : 1.5).lerp(night, k), desk = new THREE.Color(dark ? '#3a4049' : '#e6e1d6').lerp(new THREE.Color('#15171c'), k)
  return <><color attach="background" args={[sky.r, sky.g, sky.b]} />
    <mesh position={[0, -2.42, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} renderOrder={-2} receiveShadow><circleGeometry args={[span * 3.4, 72]} />
      <meshStandardMaterial color={desk} roughness={0.92} alphaMap={fadeTexture()} transparent depthWrite={false} onBeforeCompile={uncut} /></mesh></>
})
/** Tấm đế: mặt vật liệu, viền gỗ, lưới 1 cm / 5 cm khi lắp ghép. */
export const Base = memo(function Base({ model, dark, grid = true }: { model: ModelDoc; dark: boolean; grid?: boolean }) {
  const { w, d } = model.base, mat = model.base.mat === 'wood' ? 'planks' : model.base.mat, color = BASE_COLOR[mat] ?? BASE_COLOR.fomex, W = '#5e4029'
  const lines = useMemo(() => [1, 5].map(step => {
    const v: number[] = [], y = mat === 'grass' ? 0.06 : 0.015
    for (let x = -Math.floor(w / 2 / step) * step; x <= w / 2; x += step) v.push(x, y, -d / 2, x, y, d / 2)
    for (let z = -Math.floor(d / 2 / step) * step; z <= d / 2; z += step) v.push(-w / 2, y, z, w / 2, y, z)
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  }), [w, d, mat])
  useEffect(() => () => lines.forEach(g => g.dispose()), [lines])
  const top = geoOf(`top${w},${d},${mat}`, () => { const g = cmBox(w, 0.8, d, matOf(mat).tile ?? 5, 0).clone(); return g })
  return <group>
    <mesh position={[0, -0.4, 0]} geometry={top} receiveShadow><Mat m={mat} c={color} /></mesh>
    <mesh position={[0, -1.4, 0]} geometry={cmBox(w + 0.2, 1.9, d + 0.2, 9, 0)} castShadow><Mat m="wood" c={W} /></mesh>
    {[[0, d / 2 + 0.55, w + 2.2, 1.1], [0, -d / 2 - 0.55, w + 2.2, 1.1], [w / 2 + 0.55, 0, 1.1, d], [-w / 2 - 0.55, 0, 1.1, d]].map(([x, z, a, b], i) => <mesh key={i} position={[x, -1.12, z]} geometry={cmBox(a, 2.5, b, 9, 0.18)} castShadow receiveShadow raycast={() => null}><Mat m="wood" c={W} /></mesh>)}
    <Contact w={w * 1.12} d={d * 1.12} y={-2.38} k={0.5} />
    {mat === 'grass' && <Lawn w={w} d={d} y={0} c={BASE_COLOR.grass} />}
    {grid && lines.map((g, i) => <lineSegments key={i} geometry={g} raycast={() => null}><lineBasicMaterial color={dark ? '#1a1c20' : '#24262b'} transparent opacity={i ? 0.13 : 0.045} depthWrite={false} /></lineSegments>)}
  </group>
})
const OFF = { on: 1, speed: 0 }
/** Mô hình tĩnh để chụp ảnh xem trước. */
export function StaticModel({ model, circuit }: { model: ModelDoc; circuit?: CircuitDoc }) {
  const covers = useMemo(() => coversOf(model.items), [model])
  return <Covers.Provider value={covers}><Base model={model} dark={false} grid={false} />
    {model.items.filter(i => !i.hidden).map(it => { const part = circuit?.parts.find(p => p.id === it.part); return <group key={it.id} position={it.p} rotation={[it.r[0] * RAD, it.r[1] * RAD, it.r[2] * RAD, 'YXZ']}>
      {it.type === 'part' ? part && <group scale={partK(it)}><PartShape part={part} s={it.s.map(v => v / partK(it)) as V3} act={null} running={false} dev={() => undefined} pinLevel={() => 0} /></group>
        : <ItemShape it={it} frac={paramOf(it, 'open') / 100} level={paramOf(it, it.type === 'fire' ? 'size' : 'level')} moist={paramOf(it, 'moist')} act={k => k === 'green' || (k === 'light' && it.type !== 'siren' && it.type !== 'building' && it.type !== 'tv') ? OFF : null} />}</group> })}
  </Covers.Provider>
}
