// Dây điện: dây rời giữa các chân, và cáp từ hộp điều khiển men theo chân tường ra từng thiết bị.
import { memo, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { CircuitDoc } from '../iotModel'
import { cablesOf, HUB, insideOf, partK, pinAt } from './hub'
import { round, type ModelDoc, type ModelItem, type V3 } from './modelDoc'

const noHit = () => null
export const Wire = memo(function Wire({ a, b, c, r = 0.08, flat }: { a: string; b: string; c: string; r?: number; flat?: string }) {
  const geo = useMemo(() => {
    const [p, q] = [a, b].map(k => new THREE.Vector3(...k.split(',').map(Number) as V3)), dist = p.distanceTo(q), m = p.clone().add(q).multiplyScalar(0.5)
    // trong hộp: dây võng ra phía mặt hộp; ngoài bàn: rủ thấp sát mặt đất thay vì vồng cao cắt ngang xe/công trình
    if (flat) m.addScaledVector(new THREE.Vector3(...flat.split(',').map(Number) as V3), r * 4 + dist * 0.16)
    else {
      const low = Math.min(p.y, q.y), high = Math.max(p.y, q.y)
      m.y = high < 3 ? high + 0.16 + Math.min(0.45, dist * 0.025) : Math.max(0.18, low + 0.35)
    }
    return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p, m, q), 20, r, 6)
  }, [a, b, r, flat])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} castShadow raycast={noHit}><meshStandardMaterial color={c} roughness={0.5} /></mesh>
})

/** Đường gấp khúc với góc được bo tròn; mỗi điểm ứng đúng một vòng của ống. */
class Bent extends THREE.Curve<THREE.Vector3> {
  q: THREE.Vector3[] = []
  constructor(pts: V3[], r: number) {
    super()
    const v = pts.map(p => new THREE.Vector3(...p))
    v.forEach((p, i) => {
      if (!i || i === v.length - 1) { this.q.push(p); return }
      const a = v[i - 1].clone().sub(p), b = v[i + 1].clone().sub(p), k = Math.min(r, a.length() * 0.45, b.length() * 0.45)
      const s = p.clone().addScaledVector(a.normalize(), k), e = p.clone().addScaledVector(b.normalize(), k)
      for (let j = 0; j <= 4; j++) { const t = j / 4; this.q.push(s.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(e, t * t)) }
    })
  }
  getPoint(t: number, out = new THREE.Vector3()) { const x = t * (this.q.length - 1), i = Math.min(this.q.length - 2, Math.floor(x)); return out.lerpVectors(this.q[i], this.q[i + 1], x - i) }
  getPointAt(t: number, out?: THREE.Vector3) { return this.getPoint(t, out) }
  getTangentAt(t: number, out = new THREE.Vector3()) {
    const n = this.q.length - 1, i = Math.round(t * n)
    return out.copy(this.q[Math.min(n, i + 1)]).sub(this.q[Math.max(0, i - 1)]).normalize()
  }
}
const Sheath = memo(function Sheath({ k, r, c }: { k: string; r: number; c: string }) {
  const geo = useMemo(() => { const b = new Bent(JSON.parse(k) as V3[], 0.32); return new THREE.TubeGeometry(b, b.q.length - 1, r, 7) }, [k, r])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} castShadow receiveShadow raycast={noHit}><meshStandardMaterial color={c} roughness={0.55} /></mesh>
})
const Core = memo(function Core({ a, b, c }: { a: string; b: string; c: string }) {
  const geo = useMemo(() => { const [p, q] = [a, b].map(s => new THREE.Vector3(...s.split(',').map(Number) as V3)); return new THREE.TubeGeometry(new THREE.LineCurve3(p, q), 1, 0.026, 5) }, [a, b])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} raycast={noHit}><meshStandardMaterial color={c} roughness={0.5} /></mesh>
})
const key = (p: V3) => p.map(v => round(v, 3)).join(',')
const SHEATH = ['#e4e6e8', '#3a3f46', '#c9ccd0', '#5b6470']

/** `skip` = các vật đang cầm trên tay: dây của chúng được vẽ riêng cho tới khi đặt xuống. */
export const Wires = memo(function Wires({ model, items, circuit, skip }: { model: ModelDoc; items: ModelItem[]; circuit: CircuitDoc; skip: Set<string> }) {
  const plan = { base: model.base, items: model.items, wires: circuit.wires }
  // đường dây chỉ tính lại khi mô hình hoặc mạch đổi, không tính theo từng nhịp cảm biến
  const cables = useMemo(() => cablesOf(model, circuit), [plan.base, plan.items, plan.wires]) // eslint-disable-line react-hooks/exhaustive-deps
  const hubs = items.filter(i => i.type === HUB && !i.hidden), home = new Map(hubs.flatMap(h => insideOf(items, h).map(i => [i.part!, h] as const)))
  const by = new Map(items.filter(i => i.part && !i.hidden).map(i => [i.part!, i]))
  const held = (part: string) => { const i = by.get(part); return !!i && skip.has(i.id) }
  return <>
    {circuit.wires.map(w => {
      const A = by.get(w.a.part), B = by.get(w.b.part), ha = home.get(w.a.part), hb = home.get(w.b.part)
      if (!A || !B || ha !== hb || held(w.a.part) || held(w.b.part)) return null
      const a = pinAt(A, circuit.parts.find(p => p.id === w.a.part)!, w.a.pin), b = pinAt(B, circuit.parts.find(p => p.id === w.b.part)!, w.b.pin)
      if (!a || !b) return null
      const n = ha && normal(ha)
      return <Wire key={w.id} a={key(a)} b={key(b)} c={w.color ?? '#5d9cec'} r={(ha ? 0.064 : 0.045) * Math.min(partK(A), partK(B))} flat={n ? key(n) : undefined} />
    })}
    {cables.filter(c => !held(c.part) && !skip.has(c.hub)).map((c, i) => <group key={c.hub + c.part}>
      <Sheath k={JSON.stringify(c.pts)} r={0.06} c={SHEATH[i % SHEATH.length]} />
      {c.cores.map((q, j) => <Core key={j} a={key(q.from)} b={key(q.to)} c={q.color} />)}
    </group>)}
  </>
})
const normal = (it: ModelItem): V3 => new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(it.r[0] * Math.PI / 180, it.r[1] * Math.PI / 180, it.r[2] * Math.PI / 180, 'YXZ')).toArray() as V3

/** Dây còn đang kéo trên tay: một đầu ở thiết bị, đầu kia theo người. */
export function Slack({ ends }: { ends: () => [THREE.Vector3, THREE.Vector3][] }) {
  const ref = useRef<THREE.Group>(null), inv = useThree(s => s.invalidate)
  useEffect(() => { const g = ref.current; return () => { g?.children.forEach(m => (m as THREE.Mesh).geometry.dispose()); inv() } }, [inv])
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const list = ends().slice(0, g.children.length)
    g.children.forEach((m, i) => {
      const e = list[i], mesh = m as THREE.Mesh
      mesh.visible = !!e
      if (!e) return
      const d = e[0].distanceTo(e[1]), c = e[0].clone().add(e[1]).multiplyScalar(0.5); c.y = Math.max(0.3, Math.min(e[0].y, e[1].y) - d * 0.14)
      mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(e[0], c, e[1]), 22, 0.05, 6)
    })
  })
  return <group ref={ref}>{Array.from({ length: 14 }, (_, i) => <mesh key={i} visible={false} raycast={noHit}><bufferGeometry /><meshStandardMaterial color="#f5a524" roughness={0.5} /></mesh>)}</group>
}
