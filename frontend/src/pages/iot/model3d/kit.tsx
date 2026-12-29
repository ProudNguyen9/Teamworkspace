/* eslint-disable react/only-export-components */
// Khối dựng hình dùng chung cho vật dụng và linh kiện.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { cmBox, cmCyl, cmPrism, contactTexture, geoOf, labelTexture, leafTexture, matOf, skyEnv, surfaceOf, type LeafKind } from './materials'
import type { V3 } from './modelDoc'
import { Studio, type Rig } from './studio'

const NS: Record<string, THREE.Vector2> = {}
const bumpOf = (k: number) => NS[k] ??= new THREE.Vector2(k, k)
const noHit = () => null, plainMat = () => {}
type Sh = { vertexShader: string; fragmentShader: string }
const NOISE = `float hs(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }`
/** Bề mặt đã dùng qua: loang màu nhẹ một lớp nhiễu để nhẹ GPU mà vẫn giữ độ tự nhiên. */
function worn(s: Sh) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${NOISE}\nfloat wn;`)
    .replace('#include <map_fragment>', `#include <map_fragment>
      wn = ns(vW * 0.22);
      float grime = smoothstep(2.4, 0.2, vW.y + wn * 2.0 - 0.5) * smoothstep(-0.1, 0.5, vW.y);
      diffuseColor.rgb *= (0.88 + wn * 0.22) * mix(vec3(1.0), vec3(0.84, 0.78, 0.68), grime * 0.45);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (0.84 + wn * 0.28), 0.03, 1.0);')
}
/** Kính thật: nhìn thẳng thì trong, nhìn xiên hoặc chỗ bắt sáng thì đục vì phản chiếu. */
export function glassy(s: Sh) {
  s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    float fz = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 4.0), sp = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b);
    gl_FragColor.a = clamp(gl_FragColor.a + fz * 0.6 + sp * 0.9, 0.0, 0.97);`)
}
/** Lá nhận sáng theo hình tán cây chứ không theo từng phiến; ngược nắng thì ửng sáng. */
function leafy(s: Sh) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aN;').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal = normalMatrix * aN;')
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;')
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.9, 1.0, 0.35) * directionalLights[0].color * pow(max(0.0, dot(normalize(vViewPosition), -directionalLights[0].direction)), 2.0) * 0.12;
      #endif`)
}
/** Đang xem mặt cắt: mặt trong của khối bị cắt tô một màu mực gạch chéo → nhìn như khối đặc. */
export const CutCtx = createContext(false)
const INKED = `#include <opaque_fragment>
  if (!gl_FrontFacing) gl_FragColor = vec4(mix(vec3(0.045, 0.047, 0.055), vec3(0.16, 0.03, 0.035), step(0.72, fract((gl_FragCoord.x + gl_FragCoord.y) * 0.11))), 1.0);`
const plainCut = (s: Sh) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', INKED) }
const wornCut = (s: Sh) => { worn(s); plainCut(s) }
/** Vật liệu theo tên + màu. `glow` 0..1 = tự phát sáng. */
export function Mat({ m, c, glow = 0, glowColor, side, op }: { m?: string; c: string; glow?: number; glowColor?: string; side?: THREE.Side; op?: number }) {
  const d = matOf(m), sf = m && !glow ? surfaceOf(m) : null
  const opacity = op ?? d.opacity ?? 1, clear = opacity < 1, cut = useContext(CutCtx) && !clear && side == null
  const base = { color: c, side: cut ? THREE.DoubleSide : side, shadowSide: cut ? THREE.BackSide : null, roughness: sf ? 1 : d.rough, metalness: d.metal ?? 0, emissive: glow > 0 ? glowColor ?? c : '#000000', emissiveIntensity: glow * 2.2 }
  if (clear && !glow) return <meshPhysicalMaterial key="glass" {...base} transparent opacity={opacity * 0.7} roughness={0.03} depthWrite={false} specularIntensity={1} envMapIntensity={1.7} onBeforeCompile={glassy} />
  if (d.clear) return <meshPhysicalMaterial key={`paint${cut}`} {...base} onBeforeCompile={cut ? plainCut : plainMat} clearcoat={d.clear} clearcoatRoughness={0.06} envMapIntensity={1.15} />
  return <meshStandardMaterial key={`${sf ? m : ''}${clear}${cut}`} {...base} transparent={clear} opacity={opacity} depthWrite={!clear}
    map={sf?.map} normalMap={sf?.normalMap} roughnessMap={sf?.roughnessMap} normalScale={bumpOf(sf?.bump ?? 1)} onBeforeCompile={cut ? sf ? wornCut : plainCut : sf ? worn : plainMat} />
}
interface Base { at?: V3; rot?: V3; c: string; m?: string; glow?: number; glowColor?: string; op?: number; shadow?: boolean }
const pre = (b: Base) => ({ position: b.at, rotation: b.rot, castShadow: b.shadow !== false && !b.glow && (b.op ?? matOf(b.m).opacity ?? 1) > 0.6, receiveShadow: true })
const matP = (b: Base) => ({ m: b.m, c: b.c, glow: b.glow, glowColor: b.glowColor, op: b.op })
const tileOf = (m?: string) => matOf(m).tile ?? 5

/** Hộp cạnh bo: `at` là tâm khối, `r` = bán kính bo (đệm, gối…). */
export function Box({ s, r, ...b }: Base & { s: V3; r?: number }) {
  return <mesh {...pre(b)} geometry={cmBox(Math.max(1e-3, s[0]), Math.max(1e-3, s[1]), Math.max(1e-3, s[2]), tileOf(b.m), b.shadow === false && r == null ? 0 : r)}><Mat {...matP(b)} /></mesh>
}
export function Cyl({ r, r2, h, seg = 32, open, ...b }: Base & { r: number; r2?: number; h: number; seg?: number; open?: boolean }) {
  return <mesh {...pre(b)} geometry={cmCyl(r, r2 ?? r, h, seg, !!open, tileOf(b.m))}><Mat {...matP(b)} side={open ? THREE.DoubleSide : undefined} /></mesh>
}
export function Ball({ r, sc, seg = 28, half, ...b }: Base & { r: number; sc?: V3; seg?: number; half?: boolean }) {
  const g = geoOf(`s${seg}${!!half}`, () => {
    const q = new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7), 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI), uv = q.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i))
    return q
  })
  return <mesh {...pre(b)} geometry={g} scale={[r * (sc?.[0] ?? 1), r * (sc?.[1] ?? 1), r * (sc?.[2] ?? 1)]}><Mat {...matP(b)} side={half ? THREE.DoubleSide : undefined} /></mesh>
}
/** Trụ hai đầu tròn: tay, chân, thanh ống. `h` là tổng chiều dài. */
export function Pill({ r, h, ...b }: Base & { r: number; h: number }) {
  return <mesh {...pre(b)} geometry={geoOf(`k${r.toFixed(3)},${h.toFixed(3)}`, () => new THREE.CapsuleGeometry(r, Math.max(0.01, h - r * 2), 6, 16))}><Mat {...matP(b)} /></mesh>
}
export function Torus({ r, t, arc, seg = 40, ...b }: Base & { r: number; t: number; arc?: number; seg?: number }) {
  return <mesh {...pre(b)}><torusGeometry args={[r, t, 14, seg, arc ?? Math.PI * 2]} /><Mat {...matP(b)} /></mesh>
}
/** Khối đùn từ đa giác trong mặt XY, dày `d` theo Z. */
export function Prism({ pts, d, bevel, ...b }: Base & { pts: [number, number][]; d: number; bevel?: number }) {
  return <mesh {...pre(b)} geometry={cmPrism(pts, d, tileOf(b.m), bevel)}><Mat {...matP(b)} /></mesh>
}
/** Khối dựng sẵn (loft, mái ngói…). */
export function Shape({ g, side, ...b }: Base & { g: THREE.BufferGeometry; side?: THREE.Side }) {
  return <mesh {...pre(b)} geometry={g}><Mat {...matP(b)} side={side} /></mesh>
}
/** Bóng tiếp xúc: vật "ngồi" hẳn xuống nền thay vì lơ lửng. */
export function Contact({ w, d, y = 0.04, k = 1, x = 0, z = 0 }: { w: number; d: number; y?: number; k?: number; x?: number; z?: number }) {
  return <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={noHit} renderOrder={1}><planeGeometry args={[w * 1.35, d * 1.35]} />
    <meshBasicMaterial map={contactTexture()} color="#000000" transparent opacity={k} depthWrite={false} polygonOffset polygonOffsetFactor={-1} toneMapped={false} /></mesh>
}

// ---------- tán lá, cỏ ----------
/** Số giả ngẫu nhiên ổn định theo chỉ số — tán lá không nhảy mỗi lần vẽ. */
export const pr = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
export interface Tuft { at: V3; sc: V3; n: number }
/** Tán lá: hàng trăm cụm lá phủ quanh các khối bầu dục; lá trong và dưới tối hơn, ngọn sáng hơn. */
export function Foliage({ tufts, size, c, kind = 'leaf', seed = 1, tips, shadow = false }: { tufts: Tuft[]; size: number; c: string; kind?: LeafKind; seed?: number; tips?: string; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null), n = tufts.reduce((s, t) => s + t.n, 0), key = JSON.stringify([tufts, size, c, seed, tips])
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D(), v = new THREE.Vector3(), q = new THREE.Vector3(), base = new THREE.Color(c), hot = new THREE.Color(tips ?? c).offsetHSL(tips ? 0 : 0.02, 0.02, tips ? 0 : 0.09), col = new THREE.Color()
    const lo = Math.min(...tufts.map(t => t.at[1] - t.sc[1])), hi = Math.max(...tufts.map(t => t.at[1] + t.sc[1]))
    const N = new Float32Array(n * 3)
    let i = 0
    tufts.forEach((t, k) => {
      for (let j = 0; j < t.n; j++, i++) {
        const s = seed * 91 + k * 37.7 + j, y = 1 - (j + 0.5) / t.n * 2, a = j * 2.39996 + k, r = Math.sqrt(1 - y * y), deep = 0.72 + pr(s) * 0.32
        v.set(Math.cos(a) * r, y, Math.sin(a) * r)
        o.position.set(t.at[0] + v.x * t.sc[0] * deep, t.at[1] + v.y * t.sc[1] * deep, t.at[2] + v.z * t.sc[2] * deep)
        q.copy(v).addScaledVector(new THREE.Vector3(pr(s + 1) - 0.5, pr(s + 2) - 0.2, pr(s + 3) - 0.5), 1.1)
        o.lookAt(q.add(o.position)); o.rotateZ(pr(s + 4) * 6.28)
        o.scale.setScalar(size * (0.75 + pr(s + 5) * 0.5)); o.updateMatrix(); m.setMatrixAt(i, o.matrix)
        const up = (o.position.y - lo) / Math.max(0.01, hi - lo), lit = Math.min(1, Math.max(0, up * 0.62 + (deep - 0.72) * 0.9 + v.y * 0.16))
        col.copy(base).lerp(hot, lit * lit).multiplyScalar(0.5 + lit * 0.62 + pr(s + 6) * 0.14)
        m.setColorAt(i, col)
        q.set(v.x + (pr(s + 1) - 0.5) * 0.9, v.y * 0.8 + 0.35 + (pr(s + 2) - 0.5) * 0.7, v.z + (pr(s + 3) - 0.5) * 0.9).normalize().toArray(N, i * 3)
      }
    })
    m.geometry.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 3))
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <instancedMesh key={n} ref={ref} args={[undefined, undefined, n]} castShadow={shadow} receiveShadow raycast={noHit}><planeGeometry args={[1, 1]} />
      <meshStandardMaterial map={leafTexture(kind)} alphaTest={0.42} side={THREE.DoubleSide} roughness={0.62} envMapIntensity={0.7} onBeforeCompile={leafy} /></instancedMesh>
    {/* khối ẩn để bấm/kéo trúng tán cây */}
    {tufts.map((t, i) => <mesh key={i} visible={false} position={t.at} scale={t.sc}><sphereGeometry args={[1, 8, 6]} /></mesh>)}
  </>
}

/** Vùng bị vật khác che sát đất: cỏ không mọc xuyên qua nền nhà, đường, chân tường. */
export interface Cover { x: number; z: number; yaw: number; w: number; d: number }
export const Covers = createContext<Cover[]>([])
const DRY = new THREE.Color('#c2b26a')
/** Thảm cỏ sợi. `at` = vị trí thảm trên bàn để loại vùng bị che. */
export function Lawn({ w, d, y, c, x = 0, z = 0, yaw = 0 }: { w: number; d: number; y: number; c: string; x?: number; z?: number; yaw?: number }) {
  const covers = useContext(Covers), ref = useRef<THREE.InstancedMesh>(null), key = JSON.stringify([w, d, c, x, z, yaw, covers])
  const spots = useMemo(() => {
    const n = Math.min(1800, Math.round(w * d * 0.55)), nx = Math.max(1, Math.round(Math.sqrt(n * w / d))), nz = Math.max(1, Math.round(n / nx)), out: [number, number, number][] = []
    const R = Math.PI / 180, cy = Math.cos(yaw * R), sy = Math.sin(yaw * R), cv = covers.map(q => ({ ...q, c: Math.cos(q.yaw * R), s: Math.sin(q.yaw * R) }))
    for (let i = 0; i < nx * nz; i++) {
      const lx = ((i % nx) + pr(i) * 1.1) / nx * w - w / 2, lz = (Math.floor(i / nx) + pr(i + 7000) * 1.1) / nz * d - d / 2
      if (Math.abs(lx) > w / 2 - 0.35 || Math.abs(lz) > d / 2 - 0.35) continue
      const gx = x + lx * cy + lz * sy, gz = z - lx * sy + lz * cy
      if (!cv.some(q => { const a = gx - q.x, b = gz - q.z; return Math.abs(a * q.c - b * q.s) < q.w / 2 + 0.25 && Math.abs(a * q.s + b * q.c) < q.d / 2 + 0.25 })) out.push([lx, lz, i])
    }
    return out
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D(), col = new THREE.Color(), base = new THREE.Color(c)
    spots.forEach(([a, b, i], k) => {
      const h = 0.42 + pr(i + 1) * 0.42, patch = 0.5 + 0.5 * Math.sin(a * 0.31 + Math.cos(b * 0.23) * 2)
      o.position.set(a, y + h / 2 - 0.04, b); o.rotation.set((pr(i + 2) - 0.5) * 0.5, pr(i + 3) * 6.28, 0); o.scale.set(0.95 + pr(i + 4) * 0.5, h, 1); o.updateMatrix(); m.setMatrixAt(k, o.matrix)
      const dry = pr(i + 6) > 0.86 ? 0.55 : 0
      m.setColorAt(k, col.copy(base).offsetHSL((patch - 0.5) * 0.045, -0.04, 0).lerp(DRY, dry * pr(i + 8)).multiplyScalar(0.95 + patch * 0.3 + pr(i + 5) * 0.42))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [spots, y, c])
  const g = geoOf('blade', () => { const q = new THREE.PlaneGeometry(1, 1), n = q.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0.12); return q })
  if (!spots.length) return null
  return <instancedMesh key={spots.length} ref={ref} args={[undefined, undefined, spots.length]} geometry={g} castShadow={false} receiveShadow raycast={noHit}>
    <meshLambertMaterial map={leafTexture('blade')} alphaTest={0.4} side={THREE.DoubleSide} onBeforeCompile={upNormal} /></instancedMesh>
}
/** Hai mặt lá cỏ cùng nhận sáng từ trên xuống — thảm cỏ đều màu, không lốm đốm. */
function upNormal(s: { fragmentShader: string }) { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;') }

/** Ánh sáng: nắng, trời và phản chiếu môi trường. `L` = độ sáng 0..1. */
const SUN = new THREE.Vector3(0.62, 0.7, 0.42).normalize()
export function Lights({ span, L = 0.85, shadow = 1024 }: { span: number; L?: number; shadow?: number }) {
  const { gl, scene, invalidate } = useThree(), sun = useRef<THREE.DirectionalLight>(null), sky = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null)
  useEffect(() => {
    const e = skyEnv(gl, SUN)
    scene.environment = e; invalidate()
    return () => { if (scene.environment === e) scene.environment = null; e.dispose() }
  }, [gl, scene, invalidate])
  const day = L > 0.35
  useLayoutEffect(() => {
    const rig: Rig = { sun: sun.current!, sky: sky.current!, hemi: hemi.current!, dir: SUN, sunI: day ? 0.2 + L * 5.6 : 0.95 + L * 1.5, skyI: day ? 0.1 + L * 0.42 : 0.75, skyC: new THREE.Color(day ? '#cfe0ff' : '#8fa6dc'), envI: day ? 0.03 + L * 0.42 : 0.17 }
    rig.sun.intensity = rig.sunI; rig.hemi.intensity = rig.skyI; scene.environmentIntensity = rig.envI
    scene.userData.rig = rig; invalidate()
    return () => { if (scene.userData.rig === rig) delete scene.userData.rig }
  }, [scene, L, day, span, shadow, invalidate])
  const cam = { 'shadow-camera-left': -span, 'shadow-camera-right': span, 'shadow-camera-top': span, 'shadow-camera-bottom': -span, 'shadow-camera-near': 10, 'shadow-camera-far': 230 }
  return <>
    <hemisphereLight ref={hemi} args={day ? ['#dbe8ff', '#b3a184', 0] : ['#8296c4', '#33363f', 0]} />
    <directionalLight ref={sun} key={`${span}${shadow}`} position={SUN.clone().multiplyScalar(110)} color={day ? '#ffe6c2' : '#b4c6ee'} castShadow shadow-mapSize={[shadow, shadow]} shadow-bias={-0.0004} shadow-normalBias={0.045} shadow-radius={2.4} {...cam} />
    <directionalLight ref={sky} key={`k${span}`} intensity={0} position={[0, 110, 0]} castShadow={false} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0008} shadow-normalBias={0.09} shadow-radius={2} {...cam} />
  </>
}
/** Vẽ thẳng một lượt mượt mà (AgX + shadow map cache); chỉ dùng hậu kỳ Studio khi có khói/ga thể tích. */
export function Photo({ focus, onShotReady }: { focus: () => THREE.Vector3; shots?: number; active?: boolean; onShotReady?: (fn: (() => Promise<Blob | null>) | null) => void }) {
  const { gl, scene, camera, invalidate } = useThree()
  const st = useRef<Studio | null>(null)
  const shadeRef = useRef(0)
  const f = useRef(focus)
  f.current = focus

  useEffect(() => {
    gl.toneMapping = THREE.AgXToneMapping
    gl.outputColorSpace = THREE.SRGBColorSpace
    invalidate()
    return () => {
      st.current?.dispose()
      st.current = null
    }
  }, [gl, invalidate])

  useEffect(() => {
    if (!onShotReady) return
    const capture = () => new Promise<Blob | null>(resolve => {
      const cam = camera as THREE.PerspectiveCamera
      if (scene.userData.haze) {
        st.current ??= new Studio(gl)
        st.current.draw(scene, cam)
      } else {
        gl.toneMapping = THREE.AgXToneMapping
        gl.toneMappingExposure = 1.05 * (scene.userData.expo ?? 1)
        gl.setRenderTarget(null)
        gl.render(scene, cam)
      }
      gl.domElement.toBlob(b => resolve(b))
    })
    onShotReady(capture)
    return () => onShotReady(null)
  }, [gl, scene, camera, onShotReady])

  useFrame(() => {
    const cam = camera as THREE.PerspectiveCamera
    const t0 = performance.now()
    const rig = scene.userData.rig as Rig | undefined
    if (rig) {
      rig.sun.position.copy(rig.dir).multiplyScalar(110)
      rig.sun.intensity = rig.sunI
      rig.sky.intensity = 0
      rig.sky.shadow.autoUpdate = false
      const busy = Boolean(scene.userData.walk || scene.userData.operate || scene.userData.animating)
      const fresh = !busy || t0 - shadeRef.current > 220
      rig.sun.shadow.autoUpdate = fresh
      if (fresh) shadeRef.current = t0
      rig.hemi.intensity = rig.skyI
      scene.environmentIntensity = rig.envI
    }
    if (scene.userData.haze) {
      st.current ??= new Studio(gl)
      st.current.draw(scene, cam)
    } else {
      if (st.current) {
        st.current.dispose()
        st.current = null
      }
      gl.toneMapping = THREE.AgXToneMapping
      gl.toneMappingExposure = 1.05 * (scene.userData.expo ?? 1)
      gl.setRenderTarget(null)
      gl.render(scene, cam)
    }
    const drawMs = performance.now() - t0
    const w = window as unknown as { __IOT3D_PERF__?: { frames: number; lastDrawMs: number; totalDrawMs: number; maxDrawMs: number; lastAt: number; mode: string } }
    const perf = (w.__IOT3D_PERF__ ??= { frames: 0, lastDrawMs: 0, totalDrawMs: 0, maxDrawMs: 0, lastAt: 0, mode: 'direct' })
    perf.frames += 1
    perf.lastDrawMs = drawMs
    perf.totalDrawMs += drawMs
    if (drawMs > perf.maxDrawMs) perf.maxDrawMs = drawMs
    perf.lastAt = performance.now()
    perf.mode = scene.userData.haze ? 'studio-haze' : 'direct'
  }, 1)
  return null
}

/** Chữ phẳng hướng +Z. */
export function Text({ t, w, h, at, rot, fg = '#24262b', bg = 'none', glow = 0 }: { t: string; w: number; h: number; at?: V3; rot?: V3; fg?: string; bg?: string; glow?: number }) {
  const tex = labelTexture(t || ' ', fg, bg, w / h)
  return <mesh position={at} rotation={rot}><planeGeometry args={[w, h]} />
    <meshStandardMaterial map={tex} transparent={bg === 'none'} roughness={0.8} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={glow} polygonOffset polygonOffsetFactor={-2} /></mesh>
}

/** Nhóm chuyển động mượt tới giá trị đích; chỉ vẽ lại khi còn đang chuyển động. */
export function Mover({ v, apply, children, speed = 14 }: { v: number; apply: (g: THREE.Group, v: number) => void; children: ReactNode; speed?: number }) {
  const ref = useRef<THREE.Group>(null), cur = useRef(v), invalidate = useThree(s => s.invalidate)
  // vào đúng tư thế ngay lần vẽ đầu (ảnh thu nhỏ chỉ vẽ một khung)
  useLayoutEffect(() => { if (ref.current) apply(ref.current, cur.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { invalidate() }, [v, invalidate])
  useFrame((_, dt) => {
    if (!ref.current) return
    const k = Math.abs(cur.current - v)
    cur.current = k < 1e-3 ? v : cur.current + (v - cur.current) * Math.min(1, Math.min(dt, 0.1) * speed)
    apply(ref.current, cur.current)
    if (k >= 1e-3) invalidate()
  })
  return <group ref={ref}>{children}</group>
}
/** Nhóm quay liên tục quanh một trục riêng; speed -1..1. */
export function Spinner3D({ speed, axis = 'y', rate = 14, children }: { speed: number; axis?: 'x' | 'y' | 'z'; rate?: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null), invalidate = useThree(s => s.invalidate)
  useEffect(() => { if (speed) invalidate() }, [speed, invalidate])
  useFrame((_, dt) => {
    if (!speed || !ref.current) return
    ref.current.rotation[axis] += Math.min(dt, 0.1) * rate * speed
    invalidate()
  })
  return <group ref={ref}>{children}</group>
}
/** Nguồn sáng thật kèm bóng đèn — chỉ bật khi có cường độ. */
export function Glow({ at, c, k, dist = 28 }: { at?: V3; c: string; k: number; dist?: number }) {
  return k > 0.02 ? <pointLight position={at} color={c} intensity={Math.min(1.4, k) ** 0.7 * 170} distance={dist} decay={1.6} /> : null
}
