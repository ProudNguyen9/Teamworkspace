// Hiệu ứng nước rơi và ngọn lửa.
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { pr } from './kit'

const PI = Math.PI
/** Dòng/giọt nước rơi theo parabol. */
export function Drops({ n, from, spread, fall, up = 0 }: { n: number; from: [number, number, number]; spread: number; fall: number; up?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), t = useRef(0), inv = useThree(s => s.invalidate), o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, dt) => {
    if (!ref.current) return
    t.current += Math.min(dt, 0.1)
    for (let i = 0; i < n; i++) {
      const k = (t.current * 1.6 + i / n) % 1, a = pr(i) * PI * 2, rr = spread * k * (0.5 + pr(i + 50) * 0.5)
      o.position.set(from[0] + Math.cos(a) * rr, from[1] + up * 4 * k * (1 - k) - fall * k * k, from[2] + Math.sin(a) * rr)
      o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
    inv()
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><sphereGeometry args={[0.13, 6, 5]} /><meshStandardMaterial color="#5cb4ef" emissive="#2f8fd6" emissiveIntensity={0.4} /></instancedMesh>
}
/** Lửa: tấm quay theo mắt nhìn, lưỡi lửa cuộn lên từ nhiễu nhiều lớp. */
const FLAME = `varying vec2 vUv; uniform float t, k;
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y); float w = ns(vec2(p.x * 1.6, p.y * 1.7 - t * 1.6)) - 0.5; p.x += w * p.y * 0.95;
  float n = ns(vec2(p.x * 3.4, p.y * 2.6 - t * 2.7)) * 0.6 + ns(vec2(p.x * 7.0 + 4.0, p.y * 5.4 - t * 4.6)) * 0.4;
  float shape = 1.0 - abs(p.x) / (0.74 * pow(max(1.0 - p.y, 0.0), 0.62) + 0.02), f = shape * 0.95 + (n - 0.55) * (0.5 + p.y * 1.7) - p.y * 0.16;
  float a = smoothstep(0.02, 0.32, f) * smoothstep(0.0, 0.06, vUv.y), core = smoothstep(0.35, 0.95, f + (0.25 - p.y) * 0.5);
  vec3 c = mix(vec3(2.6, 0.42, 0.04), vec3(5.2, 2.5, 0.42), core); gl_FragColor = vec4(c * (0.55 + k * 0.5), a * mix(0.75, 0.95, core));
}`
export function Flames({ h, r, k }: { h: number; r: number; k: number }) {
  const ref = useRef<THREE.Mesh>(null), inv = useThree(s => s.invalidate), u = useMemo(() => ({ t: { value: 0 }, k: { value: 1 } }), []), q = useMemo(() => [new THREE.Quaternion(), new THREE.Vector3()] as const, [])
  useFrame(({ camera }, dt) => {
    const m = ref.current
    if (!m?.parent) return
    u.t.value += Math.min(dt, 0.1); u.k.value = k
    m.getWorldPosition(q[1]); m.parent.getWorldQuaternion(q[0]).invert()
    m.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(camera.position.x - q[1].x, camera.position.z - q[1].z)).premultiply(q[0])
    inv()
  })
  return <mesh ref={ref} scale={[r * 3.4 * (0.5 + k * 0.5), h * 1.25 * (0.25 + k * 0.75), 1]} raycast={() => null} renderOrder={4}><primitive object={FLAT} attach="geometry" />
    <shaderMaterial uniforms={u} vertexShader="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }" fragmentShader={FLAME} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
}
const FLAT = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)
