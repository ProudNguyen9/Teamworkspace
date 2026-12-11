// Cảnh 3D của mạch: render linh kiện thành khối 3D đồng bộ pinStates/elec — xoay bằng kéo chuột.
import { useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import type { Group } from 'three'
import { partDef, pinPos, type CircuitDoc, type CircuitPart } from './iotModel'
import type { ElecResult } from './circuitSim'

const S = 40 // tỉ lệ: 40px svg = 1 đơn vị 3D
const to3 = (x: number, y: number, h = 0): [number, number, number] => [(x - 600) / S, h, (y - 360) / S]

const LED_HEX: Record<string, string> = { red: '#f43f5e', green: '#22c55e', blue: '#5d9cec', yellow: '#f5a524' }

function Part3D({ p, pinStates, elec, running }: { p: CircuitPart; pinStates: Record<number, number>; elec?: ElecResult | null; running: boolean }) {
  const [x, , z] = to3(p.x, p.y)
  switch (p.type) {
    case 'esp32-devkit':
      return (
        <group position={[x, 0.35, z]}>
          <mesh><boxGeometry args={[5.4, 0.18, 2.9]} /><meshStandardMaterial color="#1f2937" /></mesh>
          <mesh position={[0, 0.14, -0.8]}><boxGeometry args={[1.1, 0.12, 1]} /><meshStandardMaterial color="#c8ccd4" /></mesh>
          {partDef(p).pins.filter(q => q.gpio != null).map(q => {
            const [px, , pz] = to3(p.x + q.dx, p.y + q.dy, 0)
            const on = running && pinStates[q.gpio!] === 1
            return <mesh key={q.id} position={[px - x, 0.12, pz - z]}><boxGeometry args={[0.09, 0.09, 0.09]} /><meshStandardMaterial color={on ? '#00a57d' : '#d5d8de'} emissive={on ? '#00a57d' : '#000'} emissiveIntensity={on ? 0.9 : 0} /></mesh>
          })}
        </group>
      )
    case 'led': case 'rgb-led': {
      const st = elec?.ledState.get(`${p.id}:A`) ?? (running ? 'ok' : 'off')
      const hex = LED_HEX[String(p.props?.color ?? 'red')] ?? '#f43f5e'
      const lit = running && (st === 'ok' || st === 'dim')
      return (
        <group position={[x, 0.35, z]}>
          <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.28, 20, 14]} /><meshStandardMaterial color={st === 'burn' ? '#1c1f26' : hex} emissive={lit ? hex : '#000'} emissiveIntensity={lit ? 1.4 : 0} transparent opacity={st === 'burn' ? 1 : 0.9} /></mesh>
          {[[-0.09, 0], [0.09, 0.14]].map(([dx, dz], i) => <mesh key={i} position={[dx, -0.05, dz]}><cylinderGeometry args={[0.018, 0.018, 0.7]} /><meshStandardMaterial color="#9aa0aa" /></mesh>)}
        </group>
      )
    }
    case 'resistor':
      return <mesh position={[x, 0.4, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 1.1, 14]} /><meshStandardMaterial color="#d9b98a" /></mesh>
    case 'capacitor':
      return <mesh position={[x, 0.55, z]}><cylinderGeometry args={[0.2, 0.2, 0.6, 14]} /><meshStandardMaterial color="#27313f" /></mesh>
    case 'diode':
      return <mesh position={[x, 0.4, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.13, 0.13, 0.7, 12]} /><meshStandardMaterial color="#1c1f26" /></mesh>
    case 'transistor-npn': case 'transistor-pnp':
      return <mesh position={[x, 0.45, z]}><cylinderGeometry args={[0.3, 0.3, 0.5, 16, 1, false, 0, Math.PI]} /><meshStandardMaterial color="#1c1f26" /></mesh>
    case 'button':
      return (
        <group position={[x, 0.35, z]}>
          <mesh><boxGeometry args={[0.6, 0.3, 0.6]} /><meshStandardMaterial color="#e8e4dc" /></mesh>
          <mesh position={[0, 0.24, 0]}><cylinderGeometry args={[0.14, 0.14, 0.18]} /><meshStandardMaterial color="#ab1f24" /></mesh>
        </group>
      )
    case 'buzzer':
      return <mesh position={[x, 0.45, z]}><cylinderGeometry args={[0.3, 0.3, 0.35, 16]} /><meshStandardMaterial color="#24262b" /></mesh>
    case 'hc595': case 'l293d':
      return <mesh position={[x, 0.4, z]}><boxGeometry args={[1.6, 0.28, 0.7]} /><meshStandardMaterial color="#1c1f26" /></mesh>
    case 'pir': case 'ultrasonic': case 'rfid-reader': case 'ir-receiver': case 'relay': case 'servo': case 'dc-motor': case 'seg7': case 'keypad': case 'ntc': case 'ldr': case 'pot': case 'ir-remote': case 'rfid-card':
      return <mesh position={[x, 0.4, z]}><boxGeometry args={[1.1, 0.22, 0.8]} /><meshStandardMaterial color="#3a4150" /></mesh>
    default:
      return <mesh position={[x, 0.4, z]}><boxGeometry args={[0.8, 0.2, 0.6]} /><meshStandardMaterial color="#4a5262" /></mesh>
  }
}

export function Board3D({ doc, pinStates, elec, running }: { doc: CircuitDoc; pinStates: Record<number, number>; elec?: ElecResult | null; running: boolean }) {
  const grp = useRef<Group>(null)
  const [rot, setRot] = useState({ x: -0.55, y: 0.35 })
  const drag = useRef<{ x: number; y: number } | null>(null)

  const wireSegs = useMemo(() => doc.wires.map(w => {
    const a = pinPos(doc, w.a), b = pinPos(doc, w.b)
    if (!a || !b) return null
    const A = to3(a.x, a.y, 0.42), B = to3(b.x, b.y, 0.42)
    const mid: [number, number, number] = [(A[0] + B[0]) / 2, Math.max(A[1], B[1]) + 0.5, (A[2] + B[2]) / 2]
    return { id: w.id, A, mid, B, color: w.color }
  }).filter(Boolean) as { id: string; A: [number, number, number]; mid: [number, number, number]; B: [number, number, number]; color: string }[], [doc])

  return (
    <Canvas camera={{ position: [0, 16, 15], fov: 45 }} style={{ background: 'var(--tw-canvas, #f4f1ea)' }}
      onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY } }}
      onPointerMove={e => {
        if (!drag.current) return
        setRot(r => ({ x: Math.max(-1.4, Math.min(-0.05, r.x + (e.clientY - drag.current!.y) * 0.005)), y: r.y + (e.clientX - drag.current!.x) * 0.006 }))
        drag.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={() => { drag.current = null }} onPointerLeave={() => { drag.current = null }}>
      <ambientLight intensity={0.75} />
      <directionalLight position={[6, 10, 4]} intensity={1.1} />
      <group ref={grp} rotation={[rot.x, rot.y, 0]}>
        {/* đế breadboard */}
        <mesh position={[0, 0, 0]}><boxGeometry args={[31, 0.3, 19]} /><meshStandardMaterial color="#efeae0" /></mesh>
        {doc.parts.map(p => <Part3D key={p.id} p={p} pinStates={pinStates} elec={elec} running={running} />)}
        {wireSegs.map(s => {
          const pts: [number, number, number][] = [s.A, s.mid, s.B]
          return pts.slice(0, -1).map((p0, i) => {
            const p1 = pts[i + 1]
            const dir = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]
            const len = Math.hypot(dir[0], dir[1], dir[2]) || 0.001
            const center: [number, number, number] = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2]
            const yaw = Math.atan2(dir[0], dir[2])
            const pitch = Math.atan2(dir[1], Math.hypot(dir[0], dir[2]))
            return (
              <mesh key={s.id + i} position={center} rotation={[0, yaw, 0]}>
                <group rotation={[-pitch, 0, 0]}>
                  <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.03, 0.03, len, 6]} /><meshStandardMaterial color={s.color} /></mesh>
                </group>
              </mesh>
            )
          })
        })}
      </group>
    </Canvas>
  )
}
