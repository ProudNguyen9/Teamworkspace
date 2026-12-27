// Ảnh thu nhỏ của thư viện: dùng ảnh chụp sẵn; vật nào chưa có ảnh thì chụp từ hình 3D bằng một canvas ẩn khi ô đó hiện ra.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { MODEL_DEFS, paramOf } from './catalog'
import { ItemShape } from './items3d'
import { Lights } from './kit'
import { previewUrl } from './previews'

const cache: Record<string, string> = {}, subs = new Set<() => void>(), makers = new Set<() => void>()
/** Ô đang hiện trên màn hình mà chưa có ảnh. */
const wanted = new Map<string, number>()
const LIT = { on: 1, speed: 0 }
const nextType = () => [...wanted.keys()].find(t => !cache[t]) ?? null
const poke = () => { for (const f of makers) f() }

// Dựng một ảnh tốn vài chục ms, nên chờ người dùng ngơi tay rồi mới dựng tiếp.
let busyAt = 0
const touch = () => { busyAt = performance.now() }
const idle = () => performance.now() - busyAt > 350
const EVENTS = ['pointerdown', 'pointermove', 'wheel', 'keydown'] as const

function Shot({ type, done }: { type: string; done: (src: string) => void }) {
  const { gl, scene, camera } = useThree(), d = MODEL_DEFS[type], [w, h, z] = d.size
  useEffect(() => {
    const r = Math.hypot(w, h, z) / 2, cam = camera as THREE.PerspectiveCamera, t = new THREE.Vector3(0, h / 2, 0)
    cam.position.copy(t).addScaledVector(new THREE.Vector3(0.62, 0.55, 1).normalize(), r / Math.sin(cam.fov * Math.PI / 360) * 0.9)
    cam.lookAt(t); cam.updateMatrixWorld()
    gl.render(scene, camera)
    done(gl.domElement.toDataURL('image/webp', 0.85))
  }, [type]) // eslint-disable-line react-hooks/exhaustive-deps
  const it = { id: type, type, p: [0, 0, 0] as [number, number, number], r: [0, 0, 0] as [number, number, number], s: d.size }
  return <ItemShape it={it} frac={paramOf(it, 'open') / 100 || (type === 'awning' ? 1 : 0)} level={60} moist={60} act={k => k === 'light' || k === 'green' ? LIT : null} />
}
/** Canvas ẩn chụp ảnh một vật dụng. */
export function ItemShot({ type, done }: { type: string | null; done: (src: string) => void }) {
  return <div aria-hidden className="pointer-events-none fixed -left-[400px] top-0 h-[112px] w-[112px]">
    <Canvas dpr={1.5} shadows={{ type: THREE.PCFShadowMap }} frameloop="never" camera={{ fov: 28, near: 0.1, far: 500 }} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}>
      <Lights span={24} shadow={1024} />
      {type && <Shot key={type} type={type} done={done} />}
    </Canvas>
  </div>
}
/** Dựng ảnh cho các ô đang nhìn thấy mà chưa có ảnh sẵn, từng ảnh một, lúc rảnh tay. */
export function ThumbMaker() {
  const [type, setType] = useState<string | null>(null), [ready, setReady] = useState(false)
  useEffect(() => {
    let timer = 0
    const step = () => {
      timer = 0
      if (!nextType()) return
      if (!idle()) { timer = window.setTimeout(step, 150); return }
      setReady(true); setType(nextType())
    }
    const kick = () => { if (!timer) timer = window.setTimeout(step, 60) }
    for (const e of EVENTS) window.addEventListener(e, touch, { capture: true, passive: true })
    makers.add(kick); kick()
    return () => { makers.delete(kick); window.clearTimeout(timer); for (const e of EVENTS) window.removeEventListener(e, touch, { capture: true }) }
  }, [])
  if (!ready) return null
  return <ItemShot type={type} done={src => { if (type) cache[type] = src; for (const f of subs) f(); poke() }} />
}
/** Vật chưa có ảnh chụp sẵn. */
const absent = new Set<string>()
export function Thumb({ type }: { type: string }) {
  const [live, setLive] = useState(() => absent.has(type))
  if (live) return <LiveThumb type={type} />
  return <img src={previewUrl('items', type)} alt="" width={168} height={168} loading="lazy" decoding="async" draggable={false} className="h-14 w-full object-contain" onError={() => { absent.add(type); setLive(true) }} />
}
function LiveThumb({ type }: { type: string }) {
  const src = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => cache[type]), ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (src || !el) return
    let on = false
    const want = (v: boolean) => {
      if (v === on) return
      on = v
      const n = (wanted.get(type) ?? 0) + (v ? 1 : -1)
      if (n > 0) wanted.set(type, n); else wanted.delete(type)
      if (v) poke()
    }
    const io = new IntersectionObserver(es => want(es[es.length - 1].isIntersecting), { rootMargin: '120px' })
    io.observe(el)
    return () => { io.disconnect(); want(false) }
  }, [src, type])
  return src ? <img src={src} alt="" draggable={false} className="h-14 w-full object-contain" /> : <span ref={ref} className="block h-14 w-full rounded bg-ink-100 dark:bg-ink-800" />
}
