// Cảnh 3D: bàn lắp ghép, vật dụng, linh kiện, dây nối và thao tác chuột.
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { CircuitDoc, CircuitPart } from '../iotModel'
import { actuatorOf, type Act, type PartEnv } from '../partIO'
import { defOf, isHinged, isTank, isSoil } from './catalog'
import { ItemShape } from './items3d'
import { PartShape } from './parts3d'
import { Backdrop, Base, coversOf } from './Board'
import { Wires } from './Cables'
import { partK } from './hub'
import { Covers, CutCtx, Lights, Photo } from './kit'
import { groupIds, insertInto, magnet } from './modelOps'
import { alignTo, restOn, round, snap, supportHeight, unionAabb, type ModelDoc, type ModelItem, type V3 } from './modelDoc'
import { clipped, cutAway, SectionPlane, type Cut } from './Section'
import type { Haze } from './studio'
import type { ModelWorld } from './useModelWorld'
import { Walker } from './Walker'
import type { WalkCtl } from './walkCtl'
import { flip, burnOf, driveOf, leakOf, fracOf, levelOf, moistOf, placed } from './world'

const RAD = Math.PI / 180, ORIGIN = new THREE.Vector3(), ahead = new THREE.Vector3()
export type CamView = 'iso' | 'top' | 'front' | 'side' | 'focus'
export interface SceneProps {
  lift?: boolean
  model: ModelDoc
  circuit: CircuitDoc
  env: PartEnv
  world: ModelWorld
  operate: boolean
  readOnly?: boolean
  dark: boolean
  sel: string[]
  onSel: (ids: string[]) => void
  onItems: (items: ModelItem[]) => void
  showWires: boolean
  view: { v: CamView; n: number; zoom?: number; yawDeg?: number; focusIds?: string[] }
  dev: (part: CircuitPart, kind: string) => unknown
  onPress: (part: CircuitPart, down: boolean, key?: string) => void
  /** mặt cắt đang bật */
  cut?: Cut | null
  /** đang đi bộ góc nhìn thứ nhất */
  walk?: { ctl: WalkCtl; onLink: (a: string, b: string) => void; onBoard: () => void; say: (t: string) => void; onExit: () => void; nameOf: (it: ModelItem) => string } | null
  /** bấm đúp vào mô hình: đứng vào chỗ đó */
  onEnter?: (at: V3) => void
  /** chiếu điểm 3D (cm) ra toạ độ pixel màn hình để con trỏ Cú bay đúng vị trí vật */
  onProjectReady?: (fn: ((p: V3) => { x: number; y: number } | null) | null) => void
  /** chụp ảnh khung 3D mà không cần giữ preserveDrawingBuffer */
  onShotReady?: (fn: (() => Promise<Blob | null>) | null) => void
  /** map id vật 3D → mốc thời gian ms để chạy hiệu ứng đặt vật nhẹ 240ms */
  pulseIds?: Record<string, number>
}
/** Cầm trên tay thì khối đang cầm không chặn thao tác khác. */
const NONE = new Set<string>()
/** Lời gọi hành động cho vật bấm được khi đi trong nhà. */
const verbOf = (it: ModelItem, live: ModelWorld['live']): string => {
  const s = manualSlot(it)
  if (!s) return ''
  if (it.type === 'fire') return live.manual[it.id] ?? it.params?.lit ?? 1 ? 'Dập lửa' : 'Châm lửa'
  if (it.type === 'gas-tank') return live.manual[it.id] ? 'Khoá bình ga' : 'Mở bình ga'
  if (s === 'drive') return fracOf(it, live) > 0.5 ? 'Đóng lại' : 'Mở ra'
  return live.manual[it.id] ? 'Tắt' : 'Bật'
}

/** Có thể bật/tắt bằng tay khi chưa nối linh kiện. */
export const manualSlot = (it: ModelItem): string | null => {
  if (it.type === 'fire') return 'lit'
  if (it.type === 'gas-tank') return 'flow'
  if (isHinged(it.type)) return it.links?.drive ? null : 'drive'
  const s = defOf(it)?.slots?.find(x => ['light', 'spin', 'flow', 'green'].includes(x.key))
  return s && !Object.keys(it.links ?? {}).length ? s.key : null
}

interface ViewProps { it: ModelItem; frac: number; level: number; moist: number; acts: Record<string, Act | null> }
const ItemView = memo(function ItemView({ it, frac, level, moist, acts }: ViewProps) {
  return <ItemShape it={it} frac={frac} level={level} moist={moist} act={k => acts[k] ?? null} />
}, (a, b) => a.it === b.it && a.frac === b.frac && Math.abs(a.level - b.level) < 0.02 && Math.round(a.moist) === Math.round(b.moist) && JSON.stringify(a.acts) === JSON.stringify(b.acts))

const EDGE = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1))
const SelBox = ({ it, lead }: { it: ModelItem; lead: boolean }) => (
  <lineSegments geometry={EDGE} position={[0, it.s[1] / 2, 0]} scale={[it.s[0] + 0.25, it.s[1] + 0.25, it.s[2] + 0.25]} renderOrder={9} raycast={() => null}>
    <lineBasicMaterial color={lead ? '#ab1f24' : '#d98a1f'} depthTest={false} transparent opacity={0.95} />
  </lineSegments>
)

/** Vật di động: vị trí cập nhật 10 lần/giây nên lướt mượt giữa hai lần. */
function Glide({ p, yaw, children }: { p: V3; yaw: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null), cur = useRef<V3 | null>(null), inv = useThree(s => s.invalidate)
  useFrame((_, dt) => {
    const g = ref.current, c = (cur.current ??= [...p])
    if (!g) return
    const off = [0, 1, 2].map(i => p[i] - c[i]), far = Math.hypot(...off)
    const k = far > 9 ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 11)
    for (let i = 0; i < 3; i++) c[i] += off[i] * k
    const x = c[0] - p[0], z = c[2] - p[2], a = -yaw * RAD
    g.position.set(x * Math.cos(a) + z * Math.sin(a), c[1] - p[1], -x * Math.sin(a) + z * Math.cos(a))
    if (far * (1 - k) > 0.01) inv()
  })
  return <group ref={ref}>{children}</group>
}
const Still = ({ children }: { p: V3; yaw: number; children: ReactNode }) => <>{children}</>

/** Hiệu ứng đặt/gắn/cập nhật vật 3D mượt (240ms ease-out cubic), dừng hẳn khi xong để giữ frameloop="demand" 0% GPU. */
function PopIn({ bornAt, children }: { bornAt?: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const doneRef = useRef<number>(0)
  const inv = useThree(s => s.invalidate)

  useEffect(() => {
    if (!bornAt || bornAt === doneRef.current) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      doneRef.current = bornAt
      return
    }
    if (performance.now() - bornAt < 350) inv()
  }, [bornAt, inv])

  useFrame(() => {
    const g = ref.current
    if (!g) return
    if (!bornAt || doneRef.current === bornAt) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      g.scale.set(1, 1, 1)
      g.position.y = 0
      doneRef.current = bornAt
      return
    }
    const elapsed = performance.now() - bornAt
    const t = Math.min(1, Math.max(0, elapsed / 240))
    const ease = 1 - (1 - t) ** 3
    const sc = 0.82 + 0.18 * ease
    g.scale.set(sc, sc, sc)
    g.position.y = (1 - ease) * 1.8
    if (t < 1) {
      inv()
    } else {
      g.scale.set(1, 1, 1)
      g.position.y = 0
      doneRef.current = bornAt
    }
  })

  return <group ref={ref}>{children}</group>
}
/** Đưa nồng độ khói/ga vào bộ dựng ảnh; mượt giữa hai nhịp tính. */
function Smoke({ live, model, L }: { live: ModelWorld; model: ModelDoc; L: number }) {
  const { scene, invalidate } = useThree(), st = useRef<{ tex: THREE.Data3DTexture; buf: Uint8Array<ArrayBuffer>; cur: Float32Array; key: string } | null>(null), t = useRef(0)
  useEffect(() => () => { st.current?.tex.dispose(); delete scene.userData.haze }, [scene])
  useFrame((_, dt) => {
    const air = live.live.air
    if (!air?.total) { if (scene.userData.haze) { delete scene.userData.haze; invalidate() } return }
    t.current += Math.min(dt, 0.1)
    const [x, y, z] = air.n, key = air.n.join(), N = air.smoke.length
    if (st.current?.key !== key) {
      st.current?.tex.dispose()
      const buf = new Uint8Array(N * 2), tex = new THREE.Data3DTexture(buf, x, z, y)
      tex.format = THREE.RGFormat; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1
      st.current = { tex, buf, cur: new Float32Array(N * 2), key }
    }
    const { tex, buf, cur } = st.current!, k = Math.min(1, dt * 9)
    for (let i = 0; i < N; i++) {
      cur[i * 2] += (Math.min(1, air.smoke[i]) - cur[i * 2]) * k; cur[i * 2 + 1] += (Math.min(1, air.gas[i]) - cur[i * 2 + 1]) * k
      buf[i * 2] = cur[i * 2] * 255; buf[i * 2 + 1] = cur[i * 2 + 1] * 255
    }
    tex.needsUpdate = true
    const f = model.items.find(i => i.type === 'fire' && !i.hidden && burnOf(i, live.live) > 0.02), p = f && placed(f, live.live).p
    const haze: Haze = { tex, o: new THREE.Vector3(...air.o), size: new THREE.Vector3(x, y, z).multiplyScalar(air.h), fire: p ? new THREE.Vector4(p[0], p[1] + f.s[1] * 0.5, p[2], burnOf(f, live.live) * 2) : new THREE.Vector4(), sun: L, t: t.current }
    scene.userData.haze = haze; invalidate()
  })
  return null
}
function Rain({ w, d, k }: { w: number; d: number; k: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), t = useRef(0), inv = useThree(s => s.invalidate), n = 220, o = useMemo(() => new THREE.Object3D(), [])
  const seed = useMemo(() => Array.from({ length: n }, (_, i) => [((i * 0.618) % 1 - 0.5) * w, ((i * 0.7548) % 1 - 0.5) * d, (i * 0.3247) % 1]), [w, d])
  useFrame((_, dt) => {
    if (!ref.current) return
    t.current += Math.min(dt, 0.1)
    seed.forEach(([x, z, p], i) => { o.position.set(x, i / n < k ? 34 * (1 - (t.current * 1.7 + p) % 1) : -500, z); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix) })
    ref.current.instanceMatrix.needsUpdate = true; inv()
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false} raycast={() => null}><boxGeometry args={[0.05, 1.5, 0.05]} /><meshBasicMaterial color="#8fb6d6" transparent opacity={0.55} /></instancedMesh>
}

/** Camera xoay/kéo/thu phóng; nội suy mượt 550ms ease-out cubic khi agent đổi góc/zoom cận cảnh. */
function Camera({ model, view, sel, ctl }: { model: ModelDoc; view: SceneProps['view']; sel: string[]; ctl: React.RefObject<OrbitControls | null> }) {
  const { camera, gl, scene, invalidate } = useThree()
  const anim = useRef<{ t0: number; p0: THREE.Vector3; p1: THREE.Vector3; t0v: THREE.Vector3; t1v: THREE.Vector3 } | null>(null)
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement)
    c.maxPolarAngle = 88 * RAD; c.minDistance = 4; c.maxDistance = 320; c.zoomSpeed = 0.9; c.screenSpacePanning = true
    const f = () => invalidate()
    const cancel = () => { anim.current = null; scene.userData.animating = false }
    c.addEventListener('change', f)
    c.addEventListener('start', cancel)
    ctl.current = c
    return () => { c.removeEventListener('change', f); c.removeEventListener('start', cancel); scene.userData.animating = false; c.dispose(); ctl.current = null }
  }, [camera, gl, scene, invalidate, ctl])
  const st = useRef({ model, sel })
  st.current = { model, sel }
  const firstRef = useRef(true)
  useEffect(() => {
    const c = ctl.current
    if (!c) return
    const { model: m, sel: s } = st.current, vis = m.items.filter(i => !i.hidden), fids = view.focusIds?.length ? view.focusIds : s, pick = view.v === 'focus' && fids.length ? vis.filter(i => fids.includes(i.id)) : vis
    const box = pick.length ? unionAabb(pick) : { min: [-m.base.w / 2, 0, -m.base.d / 2], max: [m.base.w / 2, 0, m.base.d / 2] } as const
    const t = new THREE.Vector3((box.min[0] + box.max[0]) / 2, Math.max(0, (box.min[1] + box.max[1]) / 2), (box.min[2] + box.max[2]) / 2)
    const r = Math.max(5, Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]) / 2)
    const cam = camera as THREE.PerspectiveCamera, asp = Math.min(1, cam.aspect || 1)
    const zoomK = view.zoom != null && Number.isFinite(view.zoom) ? Math.min(2, Math.max(0.3, view.zoom)) : 1
    const dist = r / Math.sin(cam.fov * RAD / 2) / asp * 0.92 * zoomK
    const baseDir = { iso: [0.55, 0.62, 0.9], top: [0, 1, 0.001], front: [0, 0.12, 1], side: [1, 0.12, 0], focus: [0.55, 0.52, 0.92] }[view.v] as V3
    const dVec = new THREE.Vector3(...baseDir).normalize()
    if (view.yawDeg && Number.isFinite(view.yawDeg)) {
      dVec.applyAxisAngle(new THREE.Vector3(0, 1, 0), view.yawDeg * RAD)
    }
    const targetPos = t.clone().addScaledVector(dVec, dist)
    if (firstRef.current || view.n === 0 || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)) {
      firstRef.current = false
      anim.current = null
      cam.position.copy(targetPos)
      c.target.copy(t); c.update(); invalidate()
    } else {
      anim.current = {
        t0: performance.now(),
        p0: cam.position.clone(),
        p1: targetPos,
        t0v: c.target.clone(),
        t1v: t,
      }
      scene.userData.animating = true
      invalidate()
    }
  }, [view, camera, scene, ctl, invalidate])
  useFrame(() => {
    const a = anim.current, c = ctl.current
    if (!a || !c) return
    const p = Math.min(1, (performance.now() - a.t0) / 550)
    const ease = 1 - (1 - p) ** 3
    camera.position.lerpVectors(a.p0, a.p1, ease)
    c.target.lerpVectors(a.t0v, a.t1v, ease)
    c.update()
    if (p < 1) invalidate()
    else { anim.current = null; scene.userData.animating = false }
  })
  return null
}

export function Scene(p: SceneProps) {
  const { model, circuit, env, world, operate, readOnly, sel } = p
  useSyncExternalStore(world.subscribe, world.version)
  const { camera, gl, invalidate, scene } = useThree()
  useEffect(() => { scene.userData.operate = operate }, [scene, operate])
  const ctl = useRef<OrbitControls>(null), root = useRef<THREE.Group>(null)
  const draft = useRef<Map<string, ModelItem> | null>(null), groups = useRef(new Map<string, THREE.Group>())
  const [held, setHeld] = useState(NONE), walk = p.walk, cut = walk ? null : p.cut ?? null
  const live = world.live, L = operate ? live.env.light / 100 : 0.85
  const ref = useRef(p)
  ref.current = p

  // Đăng ký hàm chiếu 3D → toạ độ pixel màn hình cho Cú Trí Tuệ.
  useEffect(() => {
    const cb = p.onProjectReady
    if (!cb) return
    const v = new THREE.Vector3()
    const fn = (pt: V3): { x: number; y: number } | null => {
      const rect = gl.domElement.getBoundingClientRect()
      if (!rect.width || !rect.height) return null
      v.set(pt[0], pt[1], pt[2]).project(camera)
      const sx = rect.left + (v.x * 0.5 + 0.5) * rect.width
      const sy = rect.top + (-v.y * 0.5 + 0.5) * rect.height
      const pad = 18
      return {
        x: Math.round(Math.min(rect.right - pad, Math.max(rect.left + pad, sx))),
        y: Math.round(Math.min(rect.bottom - pad, Math.max(rect.top + pad, sy))),
      }
    }
    cb(fn)
    return () => cb(null)
  }, [camera, gl, p.onProjectReady])

  const ray = useMemo(() => new THREE.Raycaster(), [])
  const aim = useCallback((e: PointerEvent) => {
    const r = gl.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera)
    return ray
  }, [gl, camera, ray])
  /** Vị trí tạm khi đang kéo — đặt thẳng lên nhóm three, chỉ ghi vào bản thiết kế khi thả. */
  const show = (items: ModelItem[]) => {
    for (const it of items) {
      draft.current?.set(it.id, it)
      const g = groups.current.get(it.id)
      if (g) { g.position.set(...it.p); g.rotation.set(it.r[0] * RAD, it.r[1] * RAD, it.r[2] * RAD) }
    }
    invalidate()
  }
  const stopDrag = useRef<(() => void) | null>(null)
  useEffect(() => () => stopDrag.current?.(), [])

  function track(move: (e: PointerEvent) => void, done: (moved: boolean) => void, start: PointerEvent) {
    if (ctl.current) ctl.current.enabled = false
    let moved = false
    const mv = (e: PointerEvent) => { if (!moved && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 4) return; moved = true; move(e) }
    const end = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end)
      if (ctl.current) ctl.current.enabled = true
      stopDrag.current = null
      done(moved)
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end)
    stopDrag.current = end
  }

  /** Bật/tắt bằng tay; false = vật này do linh kiện điều khiển hoặc không bấm được. */
  function toggle(it: ModelItem): boolean {
    const slot = manualSlot(it)
    if (!slot) return false
    if (defOf(it)?.mobile) flip(it, world.live)
    else world.live.manual[it.id] = (world.live.manual[it.id] ?? (slot === 'drive' && fracOf(it, live) > 0.5 ? 1 : 0)) ? 0 : 1
    world.bump()
    return true
  }
  function down(e: ThreeEvent<PointerEvent>, it: ModelItem) {
    if (e.button !== 0) return
    e.stopPropagation()
    if (walk) { const d = e.distance; track(() => {}, moved => { if (!moved) walk.ctl.click(it.id, d) }, e.nativeEvent); return }
    const flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), -e.point.y), from = e.point.clone(), hit = new THREE.Vector3()
    if (operate) {
      if (defOf(it)?.mobile) {
        const p0 = placed(it, live).p
        track(ev => {
          if (!aim(ev).ray.intersectPlane(flat, hit)) return
          world.live.pos[it.id] = [round(p0[0] + hit.x - from.x), p0[1], round(p0[2] + hit.z - from.z)]
          world.live.moved[it.id] = performance.now()
          world.bump()
        }, moved => {
          if (!moved) toggle(it)
        }, e.nativeEvent)
      } else {
        if (manualSlot(it)) track(() => {}, moved => { if (!moved) toggle(it) }, e.nativeEvent)
      }
      return
    }
    if (readOnly) return
    const ids = e.nativeEvent.altKey ? [it.id] : groupIds(model.items, it.id)
    if (e.nativeEvent.shiftKey) { p.onSel(ids.every(i => sel.includes(i)) ? sel.filter(i => !ids.includes(i)) : [...new Set([...sel, ...ids])]); return }
    const active = sel.includes(it.id) ? sel : ids
    if (active !== sel) p.onSel(active)
    const moving = model.items.filter(i => active.includes(i.id))
    if (moving.some(i => i.locked)) { track(() => {}, () => {}, e.nativeEvent); return }
    const rest = model.items.filter(i => !active.includes(i.id)), box0 = unionAabb(moving)
    const single = moving.length === 1 ? moving[0] : null, part = single?.type === 'part' ? circuit.parts.find(q => q.id === single.part) : undefined
    const over = !!single && !!defOf(single)?.over
    const seated = Math.abs(box0.min[1] - supportHeight(box0, rest, over)) < 0.15
    draft.current = new Map()
    track(ev => {
      const r = aim(ev)
      if (single && part) {
        // linh kiện: dán vào bề mặt dưới con trỏ
        const targets = [...groups.current].filter(([id]) => rest.some(i => i.id === id && i.type !== 'part' && !i.hidden)).map(([, g]) => g)
        const h = r.intersectObjects(targets, true).find(x => x.face && (x.object as THREE.Mesh).isMesh && !(x.object as THREE.InstancedMesh).isInstancedMesh && !clipped(gl, x.point))
        let id: string | undefined
        for (let o: THREE.Object3D | null = h?.object ?? null; o && !id; o = o.parent) id = o.userData.id
        const host = rest.find(i => i.id === id)
        const inside = host && h && (isTank(host.type) || isSoil(host.type)) ? insertInto(single, part.type, host, [h.point.x, h.point.y, h.point.z]) : null
        if (inside) { show([inside]); return }
        if (h) {
          const n = h.face!.normal.clone().transformDirection(h.object.matrixWorld)
          if (n.dot(r.ray.direction) > 0) n.negate()
          const at: V3 = [round(h.point.x), round(h.point.y), round(h.point.z)]
          if (n.y < 0.9) { show([{ ...single, p: at, r: alignTo([n.x, n.y, n.z]) }]); return }
          const standing = Math.abs(Math.abs(single.r[0]) - 90) < 1 && Math.abs(single.r[2]) < 1 && partStands(part.type)
          show(restOn([{ ...single, p: at, r: standing ? [90, single.r[1], 0] : [0, single.r[1], 0] }], at[1])); return
        }
        if (r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit))
          show(restOn([{ ...single, p: [snap(hit.x, 0.5), 0, snap(hit.z, 0.5)], r: partStands(part.type) ? [90, single.r[1], 0] : [0, single.r[1], 0] }], 0))
        return
      }
      if (!r.ray.intersectPlane(flat, hit)) return
      const st = ev.altKey ? 0.1 : 0.5, lead = moving.find(i => i.id === it.id) ?? moving[0]
      const dx = snap(lead.p[0] + hit.x - from.x, st) - lead.p[0], dz = snap(lead.p[2] + hit.z - from.z, st) - lead.p[2]
      let next = moving.map(i => ({ ...i, p: [round(i.p[0] + dx, 3), i.p[1], round(i.p[2] + dz, 3)] as V3 }))
      if (!ev.altKey) { const [mx, mz] = magnet(next, rest); if (mx || mz) next = next.map(i => ({ ...i, p: [round(i.p[0] + mx, 3), i.p[1], round(i.p[2] + mz, 3)] as V3 })) }
      if (seated) next = restOn(next, supportHeight(unionAabb(next), rest, over))
      show(next)
    }, () => {
      const d = draft.current
      draft.current = null
      if (d?.size) ref.current.onItems(ref.current.model.items.map(i => d.get(i.id) ?? i))
    }, e.nativeEvent)
  }

  const span = Math.hypot(model.base.w, model.base.d) * 0.62
  const covers = useMemo(() => coversOf(model.items), [model.items])
  const stand = walk || !p.onEnter ? undefined : (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); p.onEnter!([round(e.point.x), Math.max(0, round(e.point.y)), round(e.point.z)]) }
  return <CutCtx.Provider value={!!cut}>
    {cut && <SectionPlane cut={cut} />}
    <Backdrop L={L} dark={p.dark} span={span} />
    <Lights span={span} L={L} />
    <Photo active={operate || !!walk} onShotReady={p.onShotReady} focus={() => walk ? ahead.set(0, 0, -10).applyQuaternion(camera.quaternion).add(camera.position) : ctl.current?.target ?? ORIGIN} />
    {walk ? <Walker ctl={walk.ctl} model={model} circuit={circuit} env={env} world={world} readOnly={readOnly} groups={groups} toggle={toggle} verb={it => verbOf(it, world.live)} stands={partStands}
      show={list => { draft.current ??= new Map(); show(list) }} onHeld={ids => setHeld(ids.length ? new Set(ids) : NONE)} onLink={walk.onLink} onBoard={walk.onBoard} say={walk.say} onExit={walk.onExit} nameOf={walk.nameOf}
      drop={list => {
        const old = draft.current
        draft.current = null
        if (list) { const m = new Map(list.map(i => [i.id, i])); p.onItems(model.items.map(i => m.get(i.id) ?? i)) }
        else if (old) { for (const it of ref.current.model.items) if (old.has(it.id)) { const g = groups.current.get(it.id); g?.position.set(...it.p); g?.rotation.set(it.r[0] * RAD, it.r[1] * RAD, it.r[2] * RAD, 'YXZ') } invalidate() }
      }} /> : <Camera model={model} view={p.view} sel={sel} ctl={ctl} />}
    <Covers.Provider value={covers}><group onDoubleClick={stand}><Base model={model} dark={p.dark} grid={!operate && !readOnly} /></group>
    <group ref={root} onDoubleClick={stand}>
      {model.items.map(raw => {
        if (raw.hidden || (p.lift && !walk && isRoof(raw.type)) || (cut && cutAway(operate ? placed(raw, live) : raw, cut))) return null
        const it = draft.current?.get(raw.id) ?? (operate ? placed(raw, live) : raw)
        const part = it.type === 'part' ? circuit.parts.find(q => q.id === it.part) : undefined
        if (it.type === 'part' && !part) return null
        const acts: Record<string, Act | null> = {}
        for (const s of defOf(it)?.slots ?? []) {
          const m = live.manual[it.id]
          if (it.type === 'gas-tank') { acts[s.key] = { on: leakOf(it, circuit, env, live) }; continue }
          acts[s.key] = driveOf(it, s.key, circuit, env, live) ?? (m != null && !it.links?.[s.key] && manualSlot(it) === s.key ? { on: m, speed: m } : null)
        }
        const Slide = operate && defOf(it)?.mobile ? Glide : Still
        return <group key={it.id} userData={{ id: it.id }} position={it.p} rotation={[it.r[0] * RAD, it.r[1] * RAD, it.r[2] * RAD, 'YXZ']}
          ref={g => { if (g) groups.current.set(it.id, g); else groups.current.delete(it.id) }}
          onPointerDown={e => down(e, raw)}
          onPointerOver={e => { e.stopPropagation(); gl.domElement.style.cursor = operate ? (defOf(it)?.mobile ? 'grab' : part || manualSlot(it) ? 'pointer' : '') : readOnly ? '' : 'move' }}
          onPointerOut={() => { gl.domElement.style.cursor = '' }}>
          <Slide p={it.p} yaw={it.r[1]}><PopIn bornAt={p.pulseIds?.[raw.id]}>{part
            ? <group scale={partK(it)}><PartShape part={part} s={it.s.map(v => v / partK(it)) as V3} act={actuatorOf(env, part, live.steps[part.id]?.deg)} running={env.running} dev={k => p.dev(part, k)} pinLevel={g => env.pinStates[g] ?? 0}
                press={operate && !readOnly && !held.size ? (d, k) => p.onPress(part, d, k) : undefined} /></group>
            : <ItemView it={raw} frac={fracOf(it, live)} level={it.type === 'fire' ? burnOf(it, live) * 100 : levelOf(it, live)} moist={moistOf(it, live)} acts={acts} />}</PopIn></Slide>
          {!operate && sel.includes(it.id) && <SelBox it={it} lead={sel[sel.length - 1] === it.id} />}
        </group>
      })}
    </group></Covers.Provider>
    {p.showWires && <Wires model={model} items={operate && model.items.some(i => i.part && live.pos[i.id]) ? model.items.map(i => placed(i, live)) : model.items} circuit={circuit} skip={held} />}
    {operate && <Smoke live={world} model={model} L={L} />}
    {operate && live.env.rain > 0 && <Rain w={model.base.w} d={model.base.d} k={live.env.rain / 100} />}
  </CutCtx.Provider>
}
/** Phần che khuất bên trong nhà khi nhìn từ trên. */
export const isRoof = (t: string) => t.startsWith('roof-') || t === 'chimney'
const STANDS = new Set(['ultrasonic', 'vl53l0x', 'pir', 'ir-obstacle', 'flame', 'lcd1602', 'ssd1306', 'keypad', 'keypad-3x4', 'dht22'])
const partStands = (t: string) => STANDS.has(t)
