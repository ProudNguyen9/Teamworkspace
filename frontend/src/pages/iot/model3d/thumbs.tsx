// Ảnh thu nhỏ của thư viện: chụp từ chính hình 3D bằng một canvas tạm, làm một lần rồi giữ lại.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { MODEL_DEFS, paramOf } from './catalog'
import { ItemShape } from './items3d'
import { Lights } from './kit'

const TYPES = Object.keys(MODEL_DEFS), cache: Record<string, string> = {}, subs = new Set<() => void>()
let ver = 0
const LIT = { on: 1, speed: 0 }

function Shot({ type, done }: { type: string; done: () => void }) {
  const { gl, scene, camera } = useThree(), d = MODEL_DEFS[type], [w, h, z] = d.size
  useEffect(() => {
    const r = Math.hypot(w, h, z) / 2, cam = camera as THREE.PerspectiveCamera, t = new THREE.Vector3(0, h / 2, 0)
    cam.position.copy(t).addScaledVector(new THREE.Vector3(0.62, 0.55, 1).normalize(), r / Math.sin(cam.fov * Math.PI / 360) * 0.9)
    cam.lookAt(t); cam.updateMatrixWorld()
    gl.render(scene, camera)
    cache[type] = gl.domElement.toDataURL('image/webp', 0.85)
    ver++
    for (const f of subs) f()
    const id = requestAnimationFrame(done)
    return () => cancelAnimationFrame(id)
  }, [type]) // eslint-disable-line react-hooks/exhaustive-deps
  const it = { id: type, type, p: [0, 0, 0] as [number, number, number], r: [0, 0, 0] as [number, number, number], s: d.size }
  return <ItemShape it={it} frac={paramOf(it, 'open') / 100 || (type === 'awning' ? 1 : 0)} level={60} moist={60} act={k => k === 'light' || k === 'green' ? LIT : null} />
}
/** Dựng ảnh còn thiếu ở nền; tự gỡ canvas khi xong. */
export function ThumbMaker() {
  const [i, setI] = useState(() => TYPES.findIndex(t => !cache[t]))
  if (i < 0 || i >= TYPES.length) return null
  return <div aria-hidden className="pointer-events-none fixed -left-[400px] top-0 h-[112px] w-[112px]">
    <Canvas dpr={1.5} shadows={{ type: THREE.PCFShadowMap }} frameloop="never" camera={{ fov: 28, near: 0.1, far: 500 }} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}>
      <Lights span={24} shadow={1024} />
      <Shot key={TYPES[i]} type={TYPES[i]} done={() => setI(TYPES.findIndex(t => !cache[t]))} />
    </Canvas>
  </div>
}
export function Thumb({ type }: { type: string }) {
  useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => ver)
  return cache[type] ? <img src={cache[type]} alt="" draggable={false} className="h-14 w-full object-contain" /> : <span className="block h-14 w-full animate-pulse rounded bg-ink-100 dark:bg-ink-800" />
}
