// Chụp ảnh một mô hình bằng canvas ẩn. Rất nặng (dựng cả cảnh, phơi sáng nhiều lượt) nên chỉ dùng để
// chụp sẵn ảnh cho thư viện, hoặc cho mẫu mới chưa có ảnh.
import { useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { CircuitDoc } from '../iotModel'
import { Backdrop, StaticModel } from './Board'
import { Lights } from './kit'
import { unionAabb, type ModelDoc } from './modelDoc'
import { Studio } from './studio'

export interface ShotTarget { id: string; model: ModelDoc; circuit?: CircuitDoc }
interface ShotProps { card: ShotTarget; passes: number; done: (src: string) => void }

function Shot({ card, passes, done }: ShotProps) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera, b = unionAabb(card.model.items), w = card.model.base.w + 3, d = card.model.base.d + 3, top = Math.max(8, b.max[1])
    const t = new THREE.Vector3(0, top * 0.3, 0), dir = new THREE.Vector3(0.62, 0.58, 1).normalize()
    // lùi máy vừa đủ để cả tấm đế nằm trong khung
    cam.position.copy(t).addScaledVector(dir, 10); cam.lookAt(t); cam.updateMatrixWorld()
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), k = Math.tan(cam.fov * Math.PI / 360)
    let dist = 20
    for (const x of [-w / 2, w / 2]) for (const y of [-3.4, top * 0.8]) for (const z of [-d / 2, d / 2]) {
      const q = new THREE.Vector3(x * (y > 0 ? 0.8 : 1), y, z * (y > 0 ? 0.8 : 1)).sub(t)
      dist = Math.max(dist, q.dot(dir) + Math.max(Math.abs(q.dot(right)) / (k * cam.aspect), Math.abs(q.dot(up)) / k))
    }
    cam.position.copy(t).addScaledVector(dir, dist * 1.02); cam.updateMatrixWorld()
    const st = new Studio(gl)
    st.still(scene, cam, t, passes)
    st.dispose()
    const src = gl.domElement.toDataURL('image/webp', 0.88), id = window.setTimeout(() => done(src), 30)
    return () => clearTimeout(id)
  }, [card.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return <StaticModel model={card.model} circuit={card.circuit} />
}
export function ModelShot({ card, passes, done }: ShotProps) {
  return <div aria-hidden className="pointer-events-none fixed -left-[900px] top-0 h-[300px] w-[480px]">
    <Canvas dpr={1.25} shadows={{ type: THREE.PCFShadowMap }} frameloop="never" camera={{ fov: 30, near: 1, far: 900 }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
      <Backdrop dark={false} span={70} /><Lights span={66} shadow={2048} />
      <Shot key={card.id} card={card} passes={passes} done={done} />
    </Canvas></div>
}
export default ModelShot
