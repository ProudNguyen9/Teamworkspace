// Người đi trong mô hình: camera góc nhìn thứ nhất, ngắm, cầm hộp mạch và cảm biến mang đi gắn chỗ khác, kéo dây.
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { isBoardPart, partDef, type CircuitDoc } from '../iotModel'
import type { PartEnv } from '../partIO'
import { actuatorOf } from '../partIO'
import { defOf, isSoil, isTank } from './catalog'
import { Slack } from './Cables'
import { HUB, insideOf, reseat, spun } from './hub'
import { insertInto } from './modelOps'
import { alignTo, aabbOf, round, type ModelDoc, type ModelItem, type V3 } from './modelDoc'
import { bodySize, colliders, standAt, stepBody, type Body, type Col } from './walk'
import type { WalkAct, WalkCtl } from './walkCtl'
import type { ModelWorld } from './useModelWorld'
import { castRay, fracOf, levelOf, placed, senseProps, SENSES, senseText } from './world'

export interface WalkerProps {
  ctl: WalkCtl; model: ModelDoc; circuit: CircuitDoc; env: PartEnv; world: ModelWorld; readOnly?: boolean
  groups: RefObject<Map<string, THREE.Group>>
  /** đặt vị trí tạm khi đang cầm; `drop(null)` = trả về chỗ cũ */
  show: (items: ModelItem[]) => void
  drop: (items: ModelItem[] | null) => void
  onHeld: (ids: string[]) => void
  toggle: (it: ModelItem) => boolean
  /** chữ của việc bấm được vào vật này, rỗng = không bấm được */
  verb: (it: ModelItem) => string
  stands: (type: string) => boolean
  onLink: (a: string, b: string) => void
  /** mở bảng mạch của hộp hoặc board đang ngắm */
  onBoard: () => void
  say: (t: string) => void
  onExit: () => void
  nameOf: (it: ModelItem) => string
}
const ME = '@me', UP = new THREE.Vector3(0, 1, 0), RAD = Math.PI / 180
interface Held { lead: ModelItem; all: ModelItem[]; spin: number; now: ModelItem[]; fits: boolean; part?: string }

export function Walker(p: WalkerProps) {
  const { ctl, world } = p, { camera, gl, scene, invalidate, setEvents, get } = useThree(), cam = camera as THREE.PerspectiveCamera
  const ref = useRef(p); ref.current = p
  const size = useMemo(() => bodySize(p.model.items), [p.model.items])
  const body = useRef<Body | null>(null), held = useRef<Held | null>(null), link = useRef<string | null>(null), aim = useRef<{ it: ModelItem; d: number } | null>(null)
  const cols = useRef<{ v: number; m: ModelDoc | null; list: Col[] }>({ v: -1, m: null, list: [] }), next = useRef(0), expo = useRef({ to: 1, now: 1 }), bob = useRef(0)
  const ray = useMemo(() => new THREE.Raycaster(), [])
  // đi bộ cần mượt: bớt nhịp vẽ bóng nắng
  useEffect(() => { scene.userData.walk = true; return () => { delete scene.userData.walk } }, [scene])
  const solids = () => {
    const c = cols.current, v = world.version(), m = ref.current.model
    if (c.v !== v || c.m !== m) { const L = world.live; cols.current = { v, m, list: colliders(m.items.map(i => placed(i, L)), i => fracOf(i, L), i => levelOf(i, L)) } }
    return cols.current.list
  }

  // vào/ra chế độ đi bộ
  useEffect(() => {
    const m = ref.current.model, old = { fov: cam.fov, near: cam.near }, z = bodySize(m.items), at = standAt(m.items, solids(), m.base, z, ctl.start ?? undefined)
    body.current = { p: [...at], v: 0 }
    const hub = m.items.find(i => i.type === HUB && !i.hidden), look = hub?.p ?? [at[0], 0, at[2] - 10]
    ctl.yaw = Math.atan2(-(look[0] - at[0]), -(look[2] - at[2])); ctl.pitch = -0.06
    cam.fov = 66; cam.near = 0.12; cam.updateProjectionMatrix()
    ctl.wake = invalidate; invalidate()
    return () => {
      cam.fov = old.fov; cam.near = old.near; cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix()
      world.live.me = null; delete scene.userData.expo; ctl.wake = () => {}
      if (document.pointerLockElement === gl.domElement) document.exitPointerLock()
      if (held.current) { held.current = null; ref.current.drop(null); ref.current.onHeld([]) }
    }
  }, [ctl, cam, gl, scene, world, invalidate]) // eslint-disable-line react-hooks/exhaustive-deps

  // nhìn quanh: kéo chuột, hoặc khoá con trỏ như trò chơi
  useEffect(() => {
    const el = gl.domElement, old = get().events.compute
    let drag: { id: number; x: number; y: number } | null = null
    const turn = (dx: number, dy: number, k: number) => { ctl.yaw -= dx * k; ctl.pitch = Math.max(-1.45, Math.min(1.45, ctl.pitch - dy * k)); invalidate() }
    const locked = () => document.pointerLockElement === el
    const down = (e: PointerEvent) => { if (!locked()) drag = { id: e.pointerId, x: e.clientX, y: e.clientY } }
    const move = (e: PointerEvent) => {
      if (locked()) { turn(e.movementX, e.movementY, 0.0022); return }
      if (drag?.id !== e.pointerId) return
      turn(e.clientX - drag.x, e.clientY - drag.y, 0.0042); drag.x = e.clientX; drag.y = e.clientY
    }
    const up = () => { drag = null }
    const hover = (e: PointerEvent) => { const r = el.getBoundingClientRect(); ctl.mouse = e.pointerType === 'mouse' ? { x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 } : null }
    const leave = () => { ctl.mouse = null }
    const lock = () => { ctl.mouse = null; ctl.set({ locked: locked() }) }
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', hover); el.addEventListener('pointerleave', leave)
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); document.addEventListener('pointerlockchange', lock)
    const touch = el.style.touchAction; el.style.touchAction = 'none'
    // khoá con trỏ thì mọi cú bấm đều nhắm vào giữa màn hình
    setEvents({ compute: (e, s, prev) => { if (locked()) { s.pointer.set(0, 0); s.raycaster.setFromCamera(s.pointer, s.camera) } else old?.(e, s, prev) } })
    return () => {
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', hover); el.removeEventListener('pointerleave', leave)
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); document.removeEventListener('pointerlockchange', lock)
      el.style.touchAction = touch; setEvents({ compute: old })
    }
  }, [ctl, gl, invalidate, setEvents, get])

  const cast = () => { ray.setFromCamera(ctl.mouse && !ctl.hud.locked ? new THREE.Vector2(ctl.mouse.x, ctl.mouse.y) : new THREE.Vector2(), cam); return ray }
  const idOf = (o: THREE.Object3D | null) => { for (; o; o = o.parent) if (o.userData.id) return o.userData.id as string; return undefined }
  const hits = (skip: Set<string>, parts: boolean) => {
    const list = ref.current.model.items.filter(i => !i.hidden && !skip.has(i.id) && (parts || i.type !== 'part')).flatMap(i => ref.current.groups.current.get(i.id) ?? [])
    return cast().intersectObjects(list, true).filter(h => h.face && (h.object as THREE.Mesh).isMesh && !(h.object as THREE.InstancedMesh).isInstancedMesh)
  }
  const reach = size.h * 3

  /** Vật đang cầm bám theo chỗ đang ngắm; không ngắm vào đâu thì ôm trước người. */
  function carry(h: Held) {
    const m = ref.current.model, h0 = hits(new Set(h.all.map(i => i.id)), false)[0], r = ray.ray, type = m && h.part
    let q = h0 && { p: h0.point, n: h0.face!.normal.clone().transformDirection(h0.object.matrixWorld), d: h0.distance, id: idOf(h0.object) }
    const t = r.direction.y < -1e-4 ? -r.origin.y / r.direction.y : Infinity
    if (t < (q?.d ?? Infinity)) { const g = r.at(t, new THREE.Vector3()); if (Math.abs(g.x) < m.base.w / 2 && Math.abs(g.z) < m.base.d / 2) q = { p: g, n: UP.clone(), d: t, id: undefined } }
    let pos: V3, rot: V3
    // sát quá thì vật che kín mặt: phải lùi ra vừa tầm tay
    h.fits = !!q && q.d < reach * 1.25 && q.d > Math.max(...h.lead.s) * 0.75 + h.lead.s[1]
    if (q && h.fits) {
      const { n } = q, L = h.lead, face = Math.round((ctl.yaw / RAD) / 15) * 15, host = m.items.find(i => i.id === q.id)
      if (n.dot(r.direction) > 0) n.negate()
      const probe = type && host && (isTank(host.type) || isSoil(host.type)) ? insertInto(L, type, placed(host, world.live), q.p.toArray() as V3) : null
      if (probe) { pos = probe.p; rot = probe.r } else if (Math.abs(n.y) < 0.7) {
        rot = spun(alignTo([n.x, 0, n.z]), h.spin); pos = q.p.toArray() as V3
        // giữ hộp nằm trọn trên mặt sàn, không thụt xuống đất
        const low = aabbOf({ ...L, p: pos, r: rot }).min[1]; if (low < 0.1) pos[1] += 0.1 - low
      } else {
        const up = n.y > 0
        rot = up && type && ref.current.stands(type) ? [90, face + h.spin, 0] : spun(up ? [0, face, 0] : [180, face, 0], h.spin)
        pos = q.p.toArray() as V3
        if (up) pos[1] += q.p.y - aabbOf({ ...L, p: pos, r: rot }).min[1]
      }
    } else {
      const dir = r.direction, L = h.lead, k = size.h * 0.55 + Math.max(...L.s) * 0.6
      pos = [cam.position.x + dir.x * k, cam.position.y + dir.y * k - size.h * 0.12, cam.position.z + dir.z * k]; rot = spun(alignTo([-dir.x, 0, -dir.z]), h.spin)
    }
    h.now = reseat(h.all, h.lead, pos.map(v => round(v, 3)) as V3, rot)
    ref.current.show(h.now)
    ctl.set({ fits: h.fits })
  }
  const board = (it: ModelItem) => { const { model, circuit } = ref.current, l = it.type === HUB ? insideOf(model.items, it) : [it]; return l.map(i => circuit.parts.find(q => q.id === i.part)).find(q => q && (it.type !== HUB || isBoardPart(q.type)))?.id }
  function wire(it?: ModelItem) {
    const id = it && board(it)
    if (!id) { ref.current.say(it?.type === HUB ? 'Hộp này chưa có board. Dùng “Gom mạch vào hộp” khi lắp ghép.' : 'Ngắm vào cảm biến, thiết bị hoặc hộp mạch rồi kéo dây.'); return }
    if (!link.current || link.current === id) { link.current = link.current ? null : id; ctl.set({ link: link.current ? ref.current.nameOf(it) : '' }); invalidate(); return }
    const a = link.current
    link.current = null; ctl.set({ link: '' }); ref.current.onLink(a, id)
  }
  function take(it: ModelItem) {
    const { model, circuit, readOnly, say } = ref.current, box = it.type === HUB ? it : model.items.find(i => i.type === HUB && i.group && i.group === it.group) ?? it
    if (readOnly) { say('Bản chia sẻ chỉ xem, không dời được thiết bị.'); return }
    if (box.locked) { say('Vật này đang khoá vị trí.'); return }
    // cảm biến bị dán chung khối với tường thì tháo riêng nó ra
    const all = box.type === HUB ? [box, ...insideOf(model.items, box)] : [(({ group: _, ...r }) => r)(box) as ModelItem]
    held.current = { lead: all[0], all, spin: 0, now: all, fits: false, part: circuit.parts.find(q => q.id === box.part)?.type }
    link.current = null
    ctl.set({ hold: ref.current.nameOf(box), link: '', name: '', note: '' }); ref.current.onHeld(all.map(i => i.id)); invalidate()
  }
  function put(ok: boolean) {
    const h = held.current
    if (!h) return
    if (ok && !h.fits) { ref.current.say('Đứng vừa tầm tay rồi ngắm vào tường, trần, bàn hoặc nền để đặt.'); return }
    held.current = null; ref.current.drop(ok ? h.now : null); ref.current.onHeld([])
    ctl.set({ hold: '', fits: false }); invalidate()
  }
  /** Hộp mạch, thứ nằm trong hộp, hoặc board gắn rời: mở ra để đổi dây. */
  function openable(it: ModelItem) {
    const { model, circuit } = ref.current
    if (it.type === HUB) return insideOf(model.items, it).length > 0
    if (it.type !== 'part') return false
    const q = circuit.parts.find(c => c.id === it.part)
    return !!q && (isBoardPart(q.type) || (!!it.group && model.items.some(i => i.type === HUB && !i.hidden && i.group === it.group)))
  }
  /** Mở bảng mạch; nắp hộp còn đậy thì mở nắp luôn. */
  function openBoard(it: ModelItem) {
    const { model, world: w } = ref.current, hub = it.type === HUB ? it : model.items.find(i => i.type === HUB && !!i.group && i.group === it.group)
    if (hub && fracOf(hub, w.live) < 0.5) ref.current.toggle(hub)
    p.onBoard()
  }
  function press(it: ModelItem) { if (!ref.current.toggle(it)) { const n = ref.current.verb(it); if (n) ref.current.say(n) } }
  ctl.act = (k: WalkAct) => {
    const t = aim.current && aim.current.d < reach ? aim.current.it : undefined
    if (k === 'cancel') { if (held.current) put(false); else if (link.current) { link.current = null; ctl.set({ link: '' }); invalidate() } else p.onExit() }
    else if (held.current) { if (k === 'spin') { held.current.spin = (held.current.spin + 90) % 360; invalidate() } else if (k === 'take' || k === 'use') put(true) }
    else if (k === 'wire') { if (p.readOnly) p.say('Bản chia sẻ chỉ xem, không nối dây được.'); else wire(t) }
    else if (t && k === 'take' && openable(t)) openBoard(t)
    else if (t && (k === 'take' || k === 'lift' || k === 'use')) { if (k !== 'use' && (t.type === 'part' || t.type === HUB)) take(t); else press(t) }
  }
  ctl.click = (id, d) => {
    if (held.current) { put(true); return }
    const it = p.model.items.find(i => i.id === id)
    if (!it) return
    if (d > reach) { p.say('Lại gần hơn để thao tác.'); return }
    if (link.current && (it.type === 'part' || it.type === HUB)) wire(it); else if (openable(it)) openBoard(it); else if (p.verb(it)) press(it)
  }

  function look() {
    const { model, circuit, env } = ref.current, h = hits(new Set(), true)[0], id = h && idOf(h.object), it = id ? model.items.find(i => i.id === id) : undefined
    aim.current = it && h ? { it, d: h.distance } : null
    if (!it || h.distance > reach) { ctl.set({ name: '', note: '', take: false, open: false, use: '', wire: false }); return }
    const part = it.type === 'part' ? circuit.parts.find(q => q.id === it.part) : undefined, L = world.live
    let note = ''
    if (part && SENSES.has(part.type)) note = it.params?.auto === false ? 'chỉnh tay' : senseText(senseProps(it, part, model, L, performance.now()) ?? {})
    else if (part) { const a = actuatorOf(env, part, L.steps[part.id]?.deg); note = a ? a.angle != null ? `${Math.round(a.angle)}°` : a.on ? 'đang chạy' : 'đang tắt' : isBoardPart(part.type) ? env.running ? 'đang chạy code' : 'chưa nạp code' : '' }
    else if (it.type === HUB) { const n = insideOf(model.items, it).length; note = n ? `${n} linh kiện bên trong` : 'hộp trống' }
    const dev = it.type === 'part' || it.type === HUB
    ctl.set({ name: part && !it.name ? partDef(part).name : ref.current.nameOf(it), note, take: dev && !ref.current.readOnly, open: openable(it), use: ref.current.verb(it), wire: dev && !ref.current.readOnly })
  }

  useFrame((_, raw) => {
    const b = body.current, dt = Math.min(raw, 0.3), k = ctl.keys   // máy yếu ít khung hình vẫn đi đúng tốc độ; stepBody tự chia nhỏ quãng đường
    if (!b) return
    const f = (k.has('f') ? 1 : 0) - (k.has('b') ? 1 : 0), s = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0), n = Math.hypot(f, s) || 1, v = size.h * (k.has('run') ? 2.9 : 1.6)
    if (k.has('tl') || k.has('tr')) ctl.yaw += ((k.has('tl') ? 1 : 0) - (k.has('tr') ? 1 : 0)) * dt * 1.9
    const sin = Math.sin(ctl.yaw), cos = Math.cos(ctl.yaw)
    const moved = stepBody(b, (-sin * f + cos * s) / n * v * (f || s ? 1 : 0), (-cos * f - sin * s) / n * v * (f || s ? 1 : 0), dt, solids(), p.model.base, size)
    if (moved && (f || s)) bob.current += dt * (k.has('run') ? 15 : 10)
    cam.position.set(b.p[0], b.p[1] + size.eye + Math.sin(bob.current) * size.h * 0.008, b.p[2]); cam.rotation.set(ctl.pitch, ctl.yaw, 0, 'YXZ'); cam.updateMatrixWorld()
    const L = world.live
    if (!L.me || moved) { L.me = { id: ME, type: 'person', p: [...b.p], r: [0, ctl.yaw / RAD + 180, 0], s: [size.h / 3, size.h, size.h / 4] }; if (moved) L.moved[ME] = performance.now() }
    ctl.onMove(b.p[0], b.p[2], ctl.yaw)
    if (held.current) carry(held.current)
    const t = performance.now()
    if (t > next.current) {
      next.current = t + 90
      if (!held.current) look()
      // trong nhà tối hơn ngoài sân: mắt quen dần, như điện thoại tự chỉnh phơi sáng
      const roof = castRay([b.p[0], b.p[1] + size.eye, b.p[2]], [0, 1, 0], p.model.items.filter(i => i.type !== 'part' && defOf(i) && !/lamp|fan/.test(i.type)), L) < 1e6
      expo.current.to = roof ? 1.9 : 1
    }
    const e = expo.current
    e.now += (e.to - e.now) * Math.min(1, dt * 3); scene.userData.expo = e.now
    if (k.size || moved || Math.abs(e.to - e.now) > 0.01) invalidate()
  })
  // đứng yên vẫn cập nhật vật đang ngắm và số đo của nó
  useEffect(() => { const iv = setInterval(() => { if (body.current && !held.current) { next.current = 0; look() } }, 250); return () => clearInterval(iv) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const hand = () => new THREE.Vector3(size.h * 0.12, -size.h * 0.16, -size.h * 0.35).applyQuaternion(cam.quaternion).add(cam.position)
  const spot = (id: string) => { const h = held.current?.now.find(i => i.part === id), g = p.groups.current.get(p.model.items.find(i => i.part === id)?.id ?? ''); return h ? new THREE.Vector3(...h.p) : g ? g.getWorldPosition(new THREE.Vector3()) : null }
  return <Slack ends={() => {
    if (link.current) { const a = spot(link.current); return a ? [[a, hand()]] : [] }
    const h = held.current
    if (!h) return []
    // dây nối giữa phần đang cầm và phần còn lại
    const mine = new Set(h.all.map(i => i.part)), out = new Map<string, [THREE.Vector3, THREE.Vector3]>()
    for (const w of p.circuit.wires) {
      const a = mine.has(w.a.part), c = mine.has(w.b.part)
      if (a === c) continue
      const far = spot(a ? w.b.part : w.a.part)
      if (far) out.set(a ? w.b.part : w.a.part, [far, new THREE.Vector3(...h.now[0].p)])
    }
    return [...out.values()]
  }} />
}
