// Mặt cắt: bỏ phần mô hình ở một phía của mặt phẳng, chỗ bị cắt tô đặc như bản vẽ kiến trúc.
import { useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { aabbOf, type ModelItem } from './modelDoc'

export type CutAxis = 'y' | 'x' | 'z'
/** `at` = vị trí mặt phẳng (cm); `flip` = giữ phía ngược lại. Mặc định bỏ phần trên / bên phải / phía trước. */
export interface Cut { axis: CutAxis; at: number; flip?: boolean }
/** Dùng chung cho mọi vật liệu đổ bóng, để nửa đã bỏ cũng thôi đổ bóng. */
const CUT_PLANES = [new THREE.Plane()], touched = new Set<THREE.Material>()
const IDX = { x: 0, y: 1, z: 2 } as const
/** Vật nằm trọn trong phần bị bỏ: khỏi vẽ, để nắng lọt vào trong nhà. */
export const cutAway = (it: ModelItem, c: Cut) => { const b = aabbOf(it), i = IDX[c.axis]; return c.flip ? b.max[i] <= c.at : b.min[i] >= c.at - 0.01 }
/** Điểm có đang bị cắt bỏ không (chuột phải bấm xuyên qua phần đã cắt). */
export const clipped = (gl: THREE.WebGLRenderer, p: THREE.Vector3) => gl.clippingPlanes.some((q: THREE.Plane) => q.distanceToPoint(p) < -1e-3)

export function SectionPlane({ cut }: { cut: Cut }) {
  const { gl, scene, invalidate, setEvents } = useThree(), { axis, at, flip } = cut
  useEffect(() => {
    const n = new THREE.Vector3(); n.setComponent(IDX[axis], flip ? 1 : -1)
    CUT_PLANES[0].set(n, flip ? -at : at)
    gl.clippingPlanes = CUT_PLANES; gl.localClippingEnabled = true
    invalidate()
    return () => { gl.clippingPlanes = []; gl.localClippingEnabled = false; invalidate() }
  }, [gl, axis, at, flip, invalidate])
  useFrame(() => scene.traverse(o => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.castShadow) return
    for (const q of Array.isArray(m.material) ? m.material : [m.material]) if (q.clippingPlanes !== CUT_PLANES) { q.clippingPlanes = CUT_PLANES; q.clipShadows = true; touched.add(q) }
  }))
  useEffect(() => () => { for (const q of touched) { q.clippingPlanes = null; q.clipShadows = false } touched.clear() }, [])
  useEffect(() => {
    setEvents({ filter: hits => hits.filter(h => !clipped(gl, h.point)) })
    return () => setEvents({ filter: undefined })
  }, [gl, setEvents])
  return null
}
