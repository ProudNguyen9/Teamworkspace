// Xưởng 3D Data Center & Văn phòng Doanh nghiệp (@react-three/fiber + three) — Tối ưu 60fps.
// Hỗ trợ đầy đủ 21 mẫu thiết bị (Rack #A1/#A2 tự động, Server 1U/2U/Tower, ASA, WLC, Ceiling AP + Wi-Fi RF arc,
// WRT300N, ISP Wall Box, Modem, Patch Panel, PDU, PC-Desktop, Laptop Wi-Fi, IP Phone, Network Printer).
import { Component, memo, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { DoorOpen, Eye, Footprints, Layers, Monitor, RotateCcw, Server, Tag, Wifi } from 'lucide-react'
import { cx, EmptyState } from '../../../components/ui'
import { CABLE_CATALOG } from '../model/deviceCatalog'
import { findWirelessAssociations } from '../engine/l1LinkEngine'
import type { NetDevice, NetDoc, NetRuntimeSnapshot, Vec3 } from '../model/netTypes'
import {
  computeDeviceWorldMap, computeExtraDesks, getDeviceLabelTexture, getEquipmentFaceTexture,
  getMonitorScreenTexture, getPacketBadgeTexture, getPrinterStandPositions,
  getRaisedFloorTexture, getWoodFloorTexture,
  type FaceKind, type MappedDevice3D,
} from './dcAssets'

class WebGlGuard extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false }
  static getDerivedStateFromError() { return { err: true } }
  render() {
    return this.state.err
      ? <div className="flex h-full items-center justify-center"><EmptyState artwork="error" title="Không dựng được phòng máy 3D" hint="Trình duyệt đang tắt tăng tốc đồ họa WebGL. Bạn vẫn có thể thao tác đầy đủ trên 2D Logic & 2D Lắp Server." /></div>
      : this.props.children
  }
}

export type DcCameraPreset = 'overview' | 'rack' | 'office'

export interface DcStudioProps {
  doc: NetDoc
  snapshot: NetRuntimeSnapshot
  selectedId: string | null
  hopProgressRef?: MutableRefObject<number>
  simPlaying?: boolean
  cameraPresetSignal?: { preset: DcCameraPreset; seq: number }
  onSelect: (id: string) => void
  onOpenInspector: (id: string) => void
  onToggleRackDoor: (rackObjId: string) => void
}

const PRESETS: Record<DcCameraPreset, { target: Vec3; yaw: number; pitch: number; dist: number }> = {
  overview: { target: [-0.2, 1.0, 0.2], yaw: 0.44, pitch: -0.35, dist: 9.8 },
  rack: { target: [-2.2, 0.96, -2.2], yaw: 0.34, pitch: -0.20, dist: 2.85 },
  office: { target: [0.35, 1.05, 2.3], yaw: 0.22, pitch: -0.24, dist: 6.1 },
}

function OrbitWalkRig({ walk, presetSignal }: { walk: boolean; presetSignal?: { preset: DcCameraPreset; seq: number } }) {
  const { camera, gl } = useThree()
  const yaw = useRef(PRESETS.overview.yaw)
  const pitch = useRef(PRESETS.overview.pitch)
  const dist = useRef(PRESETS.overview.dist)
  const target = useRef(new THREE.Vector3(...PRESETS.overview.target))

  const goalYaw = useRef(PRESETS.overview.yaw)
  const goalPitch = useRef(PRESETS.overview.pitch)
  const goalDist = useRef(PRESETS.overview.dist)
  const goalTarget = useRef(new THREE.Vector3(...PRESETS.overview.target))

  const drag = useRef<{ x: number; y: number } | null>(null)
  const keys = useRef<Record<string, boolean>>({})

  useEffect(() => {
    if (walk) {
      camera.position.set(0.5, 1.62, 1.9)
      yaw.current = goalYaw.current = 0.45
      pitch.current = goalPitch.current = -0.06
      return
    }
    const p = PRESETS[presetSignal?.preset ?? 'overview']
    goalYaw.current = p.yaw
    goalPitch.current = p.pitch
    goalDist.current = p.dist
    goalTarget.current.set(...p.target)
  }, [walk, presetSignal, camera])

  useEffect(() => {
    const el = gl.domElement
    const onDown = (e: PointerEvent) => { drag.current = { x: e.clientX, y: e.clientY } }
    const onMove = (e: PointerEvent) => {
      if (!drag.current) return
      const dx = e.clientX - drag.current.x
      const dy = e.clientY - drag.current.y
      drag.current = { x: e.clientX, y: e.clientY }
      goalYaw.current -= dx * 0.006
      goalPitch.current = Math.max(-1.25, Math.min(0.2, goalPitch.current - dy * 0.005))
      if (walk) { yaw.current = goalYaw.current; pitch.current = goalPitch.current }
    }
    const onUp = () => { drag.current = null }
    const onWheel = (e: WheelEvent) => {
      if (walk) return
      goalDist.current = Math.max(1.8, Math.min(18, goalDist.current + e.deltaY * 0.007))
    }
    const onKeyDown = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = true }
    const onKeyUp = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false }

    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    el.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      el.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [gl, walk])

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 9)
    if (walk) {
      const fwd = new THREE.Vector3(-Math.sin(yaw.current), 0, -Math.cos(yaw.current))
      const right = new THREE.Vector3(Math.cos(yaw.current), 0, -Math.sin(yaw.current))
      const sp = 3.2 * Math.min(dt, 0.05)
      if (keys.current['w']) camera.position.addScaledVector(fwd, sp)
      if (keys.current['s']) camera.position.addScaledVector(fwd, -sp)
      if (keys.current['a']) camera.position.addScaledVector(right, -sp)
      if (keys.current['d']) camera.position.addScaledVector(right, sp)
      camera.position.x = Math.max(-5.2, Math.min(5.2, camera.position.x))
      camera.position.z = Math.max(-4.2, Math.min(4.2, camera.position.z))
      camera.position.y = 1.62
      camera.lookAt(
        camera.position.x - Math.sin(yaw.current) * 3,
        1.62 + Math.sin(pitch.current) * 3,
        camera.position.z - Math.cos(yaw.current) * 3,
      )
    } else {
      yaw.current += (goalYaw.current - yaw.current) * k
      pitch.current += (goalPitch.current - pitch.current) * k
      dist.current += (goalDist.current - dist.current) * k
      target.current.lerp(goalTarget.current, k)
      const cx = target.current.x + Math.sin(yaw.current) * Math.cos(pitch.current) * dist.current
      const cy = target.current.y - Math.sin(pitch.current) * dist.current
      const cz = target.current.z + Math.cos(yaw.current) * Math.cos(pitch.current) * dist.current
      camera.position.set(cx, Math.max(0.45, cy), cz)
      camera.lookAt(target.current)
    }
  })
  return null
}

function FanRotor({ spinning, pos }: { spinning: boolean; pos: Vec3 }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (spinning && ref.current) ref.current.rotation.y += dt * 15 })
  return (
    <group ref={ref} position={pos}>
      <mesh><boxGeometry args={[0.068, 0.01, 0.016]} /><meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} /></mesh>
      <mesh rotation={[0, Math.PI / 2, 0]}><boxGeometry args={[0.068, 0.01, 0.016]} /><meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} /></mesh>
      <mesh><cylinderGeometry args={[0.014, 0.014, 0.014, 8]} /><meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} /></mesh>
    </group>
  )
}

function PduPulse3D({
  points, color, label, forward, hopProgressRef, simPlaying,
}: {
  points: THREE.Vector3[]
  color: string
  label: string
  forward: boolean
  hopProgressRef?: MutableRefObject<number>
  simPlaying?: boolean
}) {
  const groupRef = useRef<THREE.Group>(null)
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points), [points])
  const badgeTex = useMemo(() => getPacketBadgeTexture(label, color), [label, color])

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    const raw = simPlaying && hopProgressRef ? hopProgressRef.current : ((clock.getElapsedTime() * 0.55) % 1)
    const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2
    const t = forward ? Math.max(0.02, Math.min(0.98, eased)) : Math.max(0.02, Math.min(0.98, 1 - eased))
    groupRef.current.position.copy(curve.getPointAt(t))
  })

  return (
    <group ref={groupRef}>
      <mesh>
        <boxGeometry args={[0.14, 0.09, 0.14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} roughness={0.2} />
      </mesh>
      <sprite position={[0, 0.22, 0]} scale={[0.92, 0.23, 1]}>
        <spriteMaterial map={badgeTex} transparent depthTest={false} />
      </sprite>
    </group>
  )
}

function StructuredCable({
  a, b, color, showPdu, pduLabel, forward, hopProgressRef, simPlaying,
}: {
  a: MappedDevice3D
  b: MappedDevice3D
  color: string
  showPdu?: boolean
  pduLabel?: string
  forward?: boolean
  hopProgressRef?: MutableRefObject<number>
  simPlaying?: boolean
}) {
  const points = useMemo(() => {
    const pA = a.cableAnchor
    const pB = b.cableAnchor
    if (a.inRack && b.inRack && a.rackId === b.rackId) {
      const sideX = Math.max(pA[0], pB[0]) + 0.06
      return [
        new THREE.Vector3(...pA),
        new THREE.Vector3(sideX, pA[1], pA[2]),
        new THREE.Vector3(sideX, pB[1], pB[2]),
        new THREE.Vector3(...pB),
      ]
    }
    if (a.onCeiling || b.onCeiling) {
      const cPt = a.onCeiling ? pA : pB
      const oPt = a.onCeiling ? pB : pA
      return [
        new THREE.Vector3(...cPt),
        new THREE.Vector3(cPt[0], 2.98, -1.2),
        new THREE.Vector3(oPt[0], 2.63, -1.2),
        new THREE.Vector3(...oPt),
      ]
    }
    return [
      new THREE.Vector3(...pA),
      new THREE.Vector3(pA[0], 2.55, pA[2]),
      new THREE.Vector3(pA[0], 2.63, -1.2),
      new THREE.Vector3(pB[0], 2.63, -1.2),
      new THREE.Vector3(pB[0], 2.55, pB[2]),
      new THREE.Vector3(...pB),
    ]
  }, [a, b])

  const geom = useMemo(
    () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.15), 22, showPdu ? 0.02 : 0.012, 6, false),
    [points, showPdu],
  )
  useEffect(() => () => geom.dispose(), [geom])

  return (
    <group>
      <mesh geometry={geom}>
        <meshStandardMaterial color={color} emissive={showPdu ? color : '#000000'} emissiveIntensity={showPdu ? 0.65 : 0} roughness={0.42} />
      </mesh>
      {showPdu && (
        <PduPulse3D
          points={points}
          color={color}
          label={pduLabel ?? 'PDU'}
          forward={forward ?? true}
          hopProgressRef={hopProgressRef}
          simPlaying={simPlaying}
        />
      )}
    </group>
  )
}

function WirelessArc3D({
  client, ap, active, color, pduLabel, forward, hopProgressRef, simPlaying,
}: {
  client: MappedDevice3D
  ap: MappedDevice3D
  active: boolean
  color: string
  pduLabel?: string
  forward: boolean
  hopProgressRef?: MutableRefObject<number>
  simPlaying?: boolean
}) {
  const points = useMemo(() => {
    const pA = new THREE.Vector3(client.pos[0], client.pos[1] + 0.18, client.pos[2])
    const pB = new THREE.Vector3(ap.pos[0], ap.pos[1] - 0.05, ap.pos[2])
    const mid = pA.clone().lerp(pB, 0.5)
    mid.y += 0.45
    return [pA, mid, pB]
  }, [client, ap])

  const geom = useMemo(
    () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, active ? 0.018 : 0.008, 6, false),
    [points, active],
  )
  useEffect(() => () => geom.dispose(), [geom])

  return (
    <group>
      <mesh geometry={geom}>
        <meshStandardMaterial
          color={active ? color : '#06b6d4'}
          emissive={active ? color : '#0891b2'}
          emissiveIntensity={active ? 1.1 : 0.45}
          transparent
          opacity={active ? 0.92 : 0.42}
        />
      </mesh>
      {active && (
        <PduPulse3D
          points={points}
          color={color}
          label={pduLabel ?? 'Wi-Fi'}
          forward={forward}
          hopProgressRef={hopProgressRef}
          simPlaying={simPlaying}
        />
      )}
    </group>
  )
}

function OfficeDesk({ pos, size }: { pos: Vec3; size: Vec3 }) {
  const [w, h, d] = size
  return (
    <group position={pos}>
      <mesh position={[0, h - 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.05, d]} />
        <meshStandardMaterial color="#d6b892" roughness={0.55} />
      </mesh>
      {[[-w / 2 + 0.06, -d / 2 + 0.06], [w / 2 - 0.06, -d / 2 + 0.06], [-w / 2 + 0.06, d / 2 - 0.06], [w / 2 - 0.06, d / 2 - 0.06]].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, (h - 0.05) / 2, lz]}>
          <boxGeometry args={[0.045, h - 0.05, 0.045]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, h * 0.52, -d / 2 + 0.03]}>
        <boxGeometry args={[w - 0.14, h * 0.55, 0.025]} />
        <meshStandardMaterial color="#475569" roughness={0.6} />
      </mesh>
      <group position={[0, 0, d / 2 + 0.34]}>
        <mesh position={[0, 0.44, 0]}><boxGeometry args={[0.46, 0.06, 0.44]} /><meshStandardMaterial color="#1e293b" roughness={0.8} /></mesh>
        <mesh position={[0, 0.72, 0.19]}><boxGeometry args={[0.42, 0.48, 0.05]} /><meshStandardMaterial color="#0f172a" roughness={0.85} /></mesh>
        <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.03, 0.03, 0.42, 8]} /><meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3} /></mesh>
        <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.24, 0.24, 0.03, 6]} /><meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} /></mesh>
      </group>
    </group>
  )
}

function PrinterStand({ pos }: { pos: Vec3 }) {
  return (
    <group position={pos}>
      <mesh position={[0, 0.31, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.64, 0.62, 0.54]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.61, 0]}>
        <boxGeometry args={[0.68, 0.03, 0.58]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.32, 0.275]}>
        <boxGeometry args={[0.56, 0.015, 0.01]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
    </group>
  )
}

function LadderCableTray({ pos, size }: { pos: Vec3; size: Vec3 }) {
  const [w, , d] = size
  const rungs = 16
  return (
    <group position={pos}>
      <mesh position={[0, 0, -d / 2]}><boxGeometry args={[w, 0.06, 0.025]} /><meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.35} /></mesh>
      <mesh position={[0, 0, d / 2]}><boxGeometry args={[w, 0.06, 0.025]} /><meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.35} /></mesh>
      {Array.from({ length: rungs }, (_, i) => (
        <mesh key={i} position={[-w / 2 + 0.25 + (i * (w - 0.5)) / (rungs - 1), -0.02, 0]}>
          <boxGeometry args={[0.025, 0.015, d]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.35} />
        </mesh>
      ))}
      {[-w / 2 + 0.5, 0, w / 2 - 0.5].map((rx, i) => (
        <mesh key={i} position={[rx, 0.45, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.9, 6]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.7} />
        </mesh>
      ))}
    </group>
  )
}

function DeviceMesh({
  d, mapped, rtIp, ok, sel, showLabels, showWifi, activeNode, onSelect, onOpenInspector,
}: {
  d: NetDevice
  mapped: MappedDevice3D
  rtIp: string
  ok: boolean
  sel: boolean
  showLabels: boolean
  showWifi: boolean
  activeNode: boolean
  onSelect: (id: string) => void
  onOpenInspector: (id: string) => void
}) {
  const ip = rtIp || d.ports.find(p => p.ip)?.ip || ''
  const gw = d.config.defaultGateway ?? ''
  const isServer = d.category === 'server'
  const isPc = d.category === 'pc'
  const isLaptop = d.category === 'laptop'
  const hasWifi = d.ports.some(p => p.media === 'wifi')
  const subtitle = isLaptop && hasWifi
    ? `Wi-Fi: ${d.config.wireless?.ssid || 'Ready'}`
    : d.config.dhcpClientOnPort ? 'DHCP Client' : 'Ethernet 1Gbps'

  const labelTex = useMemo(
    () => getDeviceLabelTexture(d.name, ip || (d.rackPlacement ? `Rack U${d.rackPlacement.uStart}` : d.modelId), ok ? '#22c55e' : '#ef4444'),
    [d.name, d.modelId, d.rackPlacement, ip, ok],
  )
  const monTex = useMemo(
    () => (isPc || isLaptop ? getMonitorScreenTexture(d.name, ip, gw, subtitle, ok) : null),
    [isPc, isLaptop, d.name, ip, gw, subtitle, ok],
  )

  const faceKind: FaceKind =
    d.category === 'server' ? (d.modelId === 'Server-1U' ? 'server-1u' : 'server')
      : d.category === 'router' ? 'router'
        : d.category === 'firewall-asa' ? 'firewall'
          : d.category === 'wlc' ? 'wlc'
            : d.category === 'patch-panel' ? 'patch'
              : d.category === 'modem' ? 'modem'
                : d.category === 'cloud-isp' ? 'isp'
                  : d.category === 'pdu' ? 'pdu'
                    : 'switch'

  const faceTex = useMemo(
    () => (!isPc && !isLaptop && d.category !== 'access-point' && d.category !== 'ip-phone' && d.category !== 'printer' && d.category !== 'wireless-router'
      ? getEquipmentFaceTexture(faceKind, d.name, ok)
      : null),
    [isPc, isLaptop, d.category, faceKind, d.name, ok],
  )

  const selectHandlers = {
    onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onSelect(d.id) },
    onDoubleClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onOpenInspector(d.id) },
  }

  // 1. Desktop PC
  if (isPc) {
    return (
      <group position={mapped.pos} {...selectHandlers}>
        <mesh position={[0, 0.015, -0.10]}><boxGeometry args={[0.20, 0.02, 0.16]} /><meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} /></mesh>
        <mesh position={[0, 0.12, -0.13]}><boxGeometry args={[0.04, 0.22, 0.03]} /><meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} /></mesh>
        <mesh position={[0, 0.28, -0.11]} castShadow><boxGeometry args={[0.56, 0.35, 0.03]} /><meshStandardMaterial color={sel ? '#ab1f24' : '#1e293b'} roughness={0.4} /></mesh>
        <mesh position={[0, 0.28, -0.093]}><planeGeometry args={[0.52, 0.31]} /><meshStandardMaterial map={monTex!} roughness={0.22} /></mesh>
        <mesh position={[-0.03, 0.015, 0.14]}><boxGeometry args={[0.38, 0.02, 0.13]} /><meshStandardMaterial color="#334155" roughness={0.5} /></mesh>
        <mesh position={[0.24, 0.015, 0.14]}><boxGeometry args={[0.055, 0.025, 0.09]} /><meshStandardMaterial color="#1e293b" roughness={0.4} /></mesh>
        <mesh position={[0.45, 0.20, -0.04]} castShadow><boxGeometry args={[0.19, 0.40, 0.40]} /><meshStandardMaterial color="#1f2937" metalness={0.35} roughness={0.45} /></mesh>
        <mesh position={[0.45, 0.34, 0.165]}><sphereGeometry args={[0.012, 8, 8]} /><meshStandardMaterial color={ok ? '#22c55e' : '#ef4444'} emissive={ok ? '#22c55e' : '#ef4444'} emissiveIntensity={1.6} /></mesh>
        {(sel || activeNode) && (
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.55, 0.63, 28]} /><meshBasicMaterial color={activeNode ? '#22c55e' : '#ab1f24'} side={THREE.DoubleSide} /></mesh>
        )}
        {showLabels && <sprite position={[0, 0.66, -0.05]} scale={[1.1, 0.27, 1]}><spriteMaterial map={labelTex} transparent depthTest={false} /></sprite>}
      </group>
    )
  }

  // 2. Open Aluminum Laptop (with glowing Wi-Fi badge when WPC300N is installed)
  if (isLaptop) {
    return (
      <group position={mapped.pos} {...selectHandlers}>
        {/* Silver base deck */}
        <mesh position={[0, 0.012, 0.04]} castShadow><boxGeometry args={[0.40, 0.02, 0.28]} /><meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.28} /></mesh>
        {/* Keyboard & trackpad */}
        <mesh position={[0, 0.023, 0.01]}><boxGeometry args={[0.33, 0.004, 0.13]} /><meshStandardMaterial color="#1e293b" roughness={0.55} /></mesh>
        <mesh position={[0, 0.023, 0.12]}><boxGeometry args={[0.10, 0.004, 0.065]} /><meshStandardMaterial color="#94a3b8" roughness={0.35} /></mesh>
        {/* Hinged screen lid */}
        <group position={[0, 0.022, -0.095]} rotation={[-0.22, 0, 0]}>
          <mesh position={[0, 0.135, 0]} castShadow><boxGeometry args={[0.40, 0.27, 0.014]} /><meshStandardMaterial color={sel ? '#ab1f24' : '#94a3b8'} metalness={0.65} roughness={0.3} /></mesh>
          <mesh position={[0, 0.135, 0.009]}><planeGeometry args={[0.37, 0.23]} /><meshStandardMaterial map={monTex!} roughness={0.2} /></mesh>
          {hasWifi && (
            <mesh position={[0.17, 0.24, 0.012]}>
              <sphereGeometry args={[0.012, 8, 8]} />
              <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1.8} />
            </mesh>
          )}
        </group>
        {(sel || activeNode) && (
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.38, 0.45, 24]} /><meshBasicMaterial color={activeNode ? '#06b6d4' : '#ab1f24'} side={THREE.DoubleSide} /></mesh>
        )}
        {showLabels && <sprite position={[0, 0.50, -0.05]} scale={[1.05, 0.26, 1]}><spriteMaterial map={labelTex} transparent depthTest={false} /></sprite>}
      </group>
    )
  }

  // 3. Ceiling-Mounted Enterprise Access Point (LAP-1142N)
  if (d.category === 'access-point') {
    return (
      <group position={mapped.pos} {...selectHandlers}>
        <mesh position={[0, 0.035, 0]}><cylinderGeometry args={[0.18, 0.18, 0.02, 20]} /><meshStandardMaterial color="#cbd5e1" roughness={0.5} /></mesh>
        <mesh castShadow><cylinderGeometry args={[0.15, 0.17, 0.05, 24]} /><meshStandardMaterial color={sel ? '#fecaca' : '#f8fafc'} roughness={0.32} /></mesh>
        {/* Status LED ring */}
        <mesh position={[0, -0.027, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.045, 0.068, 24]} />
          <meshBasicMaterial color={ok ? '#22d3ee' : '#ef4444'} side={THREE.DoubleSide} />
        </mesh>
        {showWifi && (
          <mesh position={[0, -0.9, 0]}>
            <sphereGeometry args={[2.1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color="#14b8a6" transparent opacity={0.075} wireframe />
          </mesh>
        )}
        {showLabels && <sprite position={[0, -0.24, 0]} scale={[1.05, 0.26, 1]}><spriteMaterial map={labelTex} transparent depthTest={false} /></sprite>}
      </group>
    )
  }

  // 4. Desktop Wireless Router (WRT300N) with Dual Antennas
  if (d.category === 'wireless-router') {
    return (
      <group position={mapped.pos} {...selectHandlers}>
        <mesh position={[0, 0.032, 0]} castShadow><boxGeometry args={[0.28, 0.058, 0.20]} /><meshStandardMaterial color={sel ? '#ab1f24' : '#1d4ed8'} roughness={0.38} /></mesh>
        <mesh position={[0, 0.04, 0.102]}><boxGeometry args={[0.24, 0.02, 0.008]} /><meshStandardMaterial color="#0f172a" /></mesh>
        <mesh position={[-0.08, 0.04, 0.107]}><sphereGeometry args={[0.008, 8, 8]} /><meshStandardMaterial color={ok ? '#22c55e' : '#ef4444'} emissive={ok ? '#22c55e' : '#ef4444'} emissiveIntensity={1.6} /></mesh>
        {/* 2 vertical antennas */}
        {[-0.10, 0.10].map((ax, i) => (
          <mesh key={i} position={[ax, 0.14, -0.08]}>
            <cylinderGeometry args={[0.009, 0.011, 0.20, 8]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
        ))}
        {showWifi && (
          <mesh><sphereGeometry args={[1.8, 16, 10]} /><meshStandardMaterial color="#06b6d4" transparent opacity={0.07} wireframe /></mesh>
        )}
        {showLabels && <sprite position={[0, 0.36, 0]} scale={[0.92, 0.23, 1]}><spriteMaterial map={labelTex} transparent depthTest={false} /></sprite>}
      </group>
    )
  }

  // 5. Cisco IP Phone 7960 (VoIP)
  if (d.category === 'ip-phone') {
    return (
      <group position={mapped.pos} {...selectHandlers}>
        <mesh position={[0, 0.035, 0]} rotation={[0.22, 0, 0]} castShadow><boxGeometry args={[0.21, 0.06, 0.19]} /><meshStandardMaterial color={sel ? '#ab1f24' : '#1f2937'} roughness={0.45} /></mesh>
        {/* Backlit VoIP LCD */}
        <mesh position={[0.03, 0.072, -0.035]} rotation={[-1.35, 0, 0]}>
          <planeGeometry args={[0.10, 0.065]} />
          <meshStandardMaterial color={ok ? '#38bdf8' : '#334155'} emissive={ok ? '#0284c7' : '#000000'} emissiveIntensity={ok ? 0.85 : 0} />
        </mesh>
        {/* Handset */}
        <mesh position={[-0.072, 0.072, 0.0]} rotation={[0.22, 0, 0]} castShadow><boxGeometry args={[0.048, 0.038, 0.21]} /><meshStandardMaterial color="#0f172a" roughness={0.4} /></mesh>
        {/* PoE status LED */}
        <mesh position={[0.085, 0.072, 0.05]}><sphereGeometry args={[0.008, 8, 8]} /><meshStandardMaterial color={ok ? '#22c55e' : '#ef4444'} emissive={ok ? '#22c55e' : '#ef4444'} emissiveIntensity={1.6} /></mesh>
        {showLabels && <sprite position={[0, 0.26, 0]} scale={[0.82, 0.21, 1]}><spriteMaterial map={labelTex} transparent depthTest={false} /></sprite>}
      </group>
    )
  }

  // 6. Office Network Laser Printer
  if (d.category === 'printer') {
    return (
      <group position={mapped.pos} {...selectHandlers}>
        <mesh position={[0, 0.14, 0]} castShadow><boxGeometry args={[0.44, 0.28, 0.40]} /><meshStandardMaterial color={sel ? '#fecaca' : '#f1f5f9'} roughness={0.45} /></mesh>
        {/* Upper scanner/output cover */}
        <mesh position={[0, 0.29, -0.02]}><boxGeometry args={[0.42, 0.05, 0.36]} /><meshStandardMaterial color="#475569" roughness={0.48} /></mesh>
        {/* Paper output stack */}
        <mesh position={[0, 0.22, 0.16]}><boxGeometry args={[0.22, 0.015, 0.12]} /><meshStandardMaterial color="#ffffff" roughness={0.9} /></mesh>
        {/* Front tray & status LED */}
        <mesh position={[0, 0.07, 0.205]}><boxGeometry args={[0.30, 0.09, 0.015]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
        <mesh position={[0.16, 0.23, 0.205]}><sphereGeometry args={[0.011, 8, 8]} /><meshStandardMaterial color={ok ? '#22c55e' : '#ef4444'} emissive={ok ? '#22c55e' : '#ef4444'} emissiveIntensity={1.5} /></mesh>
        {showLabels && <sprite position={[0, 0.56, 0]} scale={[1.0, 0.25, 1]}><spriteMaterial map={labelTex} transparent depthTest={false} /></sprite>}
      </group>
    )
  }

  // 7. Standing Server-Tower (4U Floor Chassis)
  if (d.modelId === 'Server-Tower') {
    return (
      <group position={mapped.pos} {...selectHandlers}>
        <mesh position={[0, 0.30, 0]} castShadow receiveShadow><boxGeometry args={[0.26, 0.60, 0.56]} /><meshStandardMaterial color={sel ? '#ab1f24' : '#1f2937'} metalness={0.5} roughness={0.4} /></mesh>
        <mesh position={[0, 0.30, 0.282]}><planeGeometry args={[0.24, 0.54]} /><meshStandardMaterial map={getEquipmentFaceTexture('server-1u', d.name, ok)} /></mesh>
        {showLabels && <sprite position={[0, 0.78, 0]} scale={[1.05, 0.26, 1]}><spriteMaterial map={labelTex} transparent depthTest={false} /></sprite>}
      </group>
    )
  }

  // 8. ISP Fiber Demarcation Wall Unit
  if (d.category === 'cloud-isp') {
    return (
      <group position={mapped.pos} {...selectHandlers}>
        <mesh castShadow><boxGeometry args={[0.68, 0.30, 0.14]} /><meshStandardMaterial color="#0c4a6e" metalness={0.4} roughness={0.35} /></mesh>
        <mesh position={[0, 0, 0.072]}><planeGeometry args={[0.64, 0.26]} /><meshStandardMaterial map={faceTex!} /></mesh>
        {showLabels && <sprite position={[0, 0.32, 0.05]} scale={[1.0, 0.25, 1]}><spriteMaterial map={labelTex} transparent depthTest={false} /></sprite>}
      </group>
    )
  }

  // 9. Rack-Mountable Equipment (Server 1U/2U, Router, Switch L2/L3, Firewall ASA, WLC, Patch Panel, Modem, PDU)
  const uH = Math.max(0.064, (d.rackPlacement?.uHeight ?? (d.modelId === 'Server-2U' || d.modelId === 'ISR-1941' || d.modelId === 'ISR-2911' ? 2 : 1)) * 0.055)
  const chassisColor =
    isServer ? '#1f2937'
      : d.category === 'firewall-asa' ? '#7f1d1d'
        : d.category === 'wlc' ? '#0f3f4a'
          : d.category === 'router' ? '#1e3a5f'
            : d.category === 'pdu' || d.category === 'patch-panel' ? '#18181b'
              : '#0f3344'
  const labelSideX = mapped.pulledOut ? 0.68 : ((mapped.rackIndex ?? 0) % 2 === 0 ? -0.76 : 0.76)

  return (
    <group position={mapped.pos} {...selectHandlers}>
      <mesh>
        <boxGeometry args={[0.68, uH, 0.72]} />
        <meshStandardMaterial color={chassisColor} emissive={sel ? '#ab1f24' : activeNode ? '#16a34a' : '#000000'} emissiveIntensity={sel || activeNode ? 0.32 : 0} metalness={0.55} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0, 0.362]}>
        <planeGeometry args={[0.67, uH * 0.96]} />
        <meshStandardMaterial map={faceTex!} roughness={0.35} metalness={0.3} />
      </mesh>
      {/* Pulled-out Open-Lid Server Internals */}
      {isServer && d.serverBom?.lidOpen && (
        <group position={[0, uH / 2 + 0.008, 0]}>
          <mesh><boxGeometry args={[0.60, 0.012, 0.62]} /><meshStandardMaterial color="#0f5132" roughness={0.6} /></mesh>
          {d.serverBom.cpus.map((c, idx) => c.partId && (
            <group key={c.socket} position={[-0.12 + idx * 0.22, 0.025, -0.06]}>
              <mesh><boxGeometry args={[0.13, 0.036, 0.13]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} /></mesh>
              {c.coolerInstalled && <FanRotor spinning={d.powerOn} pos={[0, 0.024, 0]} />}
            </group>
          ))}
          {d.serverBom.dimms.filter(m => m.partId).map((m, i) => (
            <mesh key={m.slot} position={[-0.24 + i * 0.042, 0.028, 0.16]}>
              <boxGeometry args={[0.015, 0.048, 0.13]} />
              <meshStandardMaterial color="#22c55e" emissive="#16a34a" emissiveIntensity={0.25} />
            </mesh>
          ))}
          <mesh position={[0.18, 0.025, -0.22]}><boxGeometry args={[0.18, 0.036, 0.11]} /><meshStandardMaterial color="#1d4ed8" metalness={0.4} roughness={0.4} /></mesh>
        </group>
      )}
      {showLabels && (
        <sprite position={[labelSideX, 0, 0.34]} scale={[1.02, 0.25, 1]}>
          <spriteMaterial map={labelTex} transparent depthTest={false} />
        </sprite>
      )}
    </group>
  )
}

function DcScene({
  doc, snapshot, selectedId, walk, showWifi, showPdu, showLabels, hopProgressRef, simPlaying, presetSignal,
  onSelect, onOpenInspector, onToggleRackDoor,
}: {
  doc: NetDoc
  snapshot: NetRuntimeSnapshot
  selectedId: string | null
  walk: boolean
  showWifi: boolean
  showPdu: boolean
  showLabels: boolean
  hopProgressRef?: MutableRefObject<number>
  simPlaying?: boolean
  presetSignal?: { preset: DcCameraPreset; seq: number }
  onSelect: (id: string) => void
  onOpenInspector: (id: string) => void
  onToggleRackDoor: (id: string) => void
}) {
  const cableMap = useMemo(() => new Map(CABLE_CATALOG.map(c => [c.type, c.color])), [])
  const worldMap = useMemo(() => computeDeviceWorldMap(doc), [doc])
  const extraDesks = useMemo(() => computeExtraDesks(worldMap), [worldMap])
  const printerStands = useMemo(() => getPrinterStandPositions(doc, worldMap), [doc, worldMap])
  const wifiAssocs = useMemo(() => findWirelessAssociations(doc).filter(w => w.securityOk), [doc])

  const raisedFloorTex = useMemo(() => getRaisedFloorTexture(), [])
  const woodFloorTex = useMemo(() => getWoodFloorTexture(), [])
  const cracFace = useMemo(() => getEquipmentFaceTexture('crac', 'CRAC', true), [])
  const upsFace = useMemo(() => getEquipmentFaceTexture('ups', 'UPS', true), [])
  const activeStep = snapshot.selectedEventIndex >= 0 ? snapshot.eventList[snapshot.selectedEventIndex] : null

  return (
    <>
      <color attach="background" args={['#e6ecf2']} />
      <fog attach="fog" args={['#e6ecf2', 15, 32]} />
      <hemisphereLight args={['#f8fafc', '#cbd5e1', 0.94]} />
      <directionalLight
        position={[7, 11, 8]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <directionalLight position={[-6, 6, -4]} intensity={0.35} color="#bae6fd" />
      <OrbitWalkRig walk={walk} presetSignal={presetSignal} />

      {/* Raised floor (Data Center) & Warm Oak floor (Office) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2.45]} receiveShadow>
        <planeGeometry args={[12, 5.1]} />
        <meshStandardMaterial map={raisedFloorTex} roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 2.95]} receiveShadow>
        <planeGeometry args={[12, 5.7]} />
        <meshStandardMaterial map={woodFloorTex} roughness={0.62} />
      </mesh>

      {/* Back wall + baseboard + ceiling LED fixtures */}
      <mesh position={[0, 1.6, -5.0]} receiveShadow>
        <boxGeometry args={[12, 3.2, 0.14]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.08, -4.92]}>
        <boxGeometry args={[12, 0.16, 0.04]} />
        <meshStandardMaterial color="#64748b" roughness={0.6} />
      </mesh>
      {[-3.0, 0.0, 3.0].map(lx => (
        <mesh key={lx} position={[lx, 3.12, -2.2]}>
          <boxGeometry args={[1.6, 0.05, 0.2]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}

      {/* Architectural objects: 42U Racks, CRAC, UPS, Workbench, Glass Partition, Ladder Tray, Desks */}
      {doc.dc3d.objects.map(obj => {
        if (obj.type === 'rack-42u') {
          const [w, h, d] = obj.s
          const t = 0.032
          return (
            <group key={obj.id} position={obj.p}>
              <mesh position={[0, h / 2, -d / 2 + t / 2]} castShadow receiveShadow><boxGeometry args={[w, h, t]} /><meshStandardMaterial color="#11161d" metalness={0.55} roughness={0.45} /></mesh>
              <mesh position={[-w / 2 + t / 2, h / 2, 0]} castShadow><boxGeometry args={[t, h, d]} /><meshStandardMaterial color="#1a222c" metalness={0.55} roughness={0.45} /></mesh>
              <mesh position={[w / 2 - t / 2, h / 2, 0]} castShadow><boxGeometry args={[t, h, d]} /><meshStandardMaterial color="#1a222c" metalness={0.55} roughness={0.45} /></mesh>
              <mesh position={[0, h - t / 2, 0]} castShadow><boxGeometry args={[w, t, d]} /><meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.38} /></mesh>
              <mesh position={[0, t / 2, 0]}><boxGeometry args={[w, t, d]} /><meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.38} /></mesh>
              {[[-w / 2 + 0.06, d / 2 - 0.14], [w / 2 - 0.06, d / 2 - 0.14], [-w / 2 + 0.06, -d / 2 + 0.14], [w / 2 - 0.06, -d / 2 + 0.14]].map(([rx, rz], i) => (
                <mesh key={i} position={[rx, h / 2, rz]}>
                  <boxGeometry args={[0.025, h - 0.12, 0.025]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.28} />
                </mesh>
              ))}
              <mesh position={[0, h - 0.015, d / 2 + 0.004]}>
                <boxGeometry args={[w - 0.14, 0.022, 0.01]} />
                <meshBasicMaterial color={obj.id === 'rack-1' ? '#22d3ee' : '#64748b'} />
              </mesh>
              <group
                position={[-w / 2, h / 2, d / 2 + 0.02]}
                rotation={[0, obj.doorOpen ? -Math.PI * 0.68 : 0, 0]}
                onClick={e => { e.stopPropagation(); onToggleRackDoor(obj.id) }}
              >
                <mesh position={[w / 2, 0, 0]}>
                  <boxGeometry args={[w - 0.04, h - 0.08, 0.012]} />
                  <meshStandardMaterial color="#0f172a" transparent opacity={0.18} metalness={0.2} roughness={0.15} />
                </mesh>
                <mesh position={[w - 0.05, 0, 0.012]}><boxGeometry args={[0.03, 0.24, 0.02]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} /></mesh>
              </group>
            </group>
          )
        }
        if (obj.type === 'glass-wall') {
          return (
            <group key={obj.id} position={[obj.p[0], 0, obj.p[2]]}>
              <mesh position={[-2.6, 1.5, 0]}><boxGeometry args={[6.4, 3.0, 0.05]} /><meshStandardMaterial color="#bae6fd" transparent opacity={0.14} roughness={0.08} /></mesh>
              <mesh position={[4.1, 1.5, 0]}><boxGeometry args={[3.4, 3.0, 0.05]} /><meshStandardMaterial color="#bae6fd" transparent opacity={0.14} roughness={0.08} /></mesh>
              {[-5.8, -2.6, 0.6, 2.4, 5.8].map(mx => (
                <mesh key={mx} position={[mx, 1.5, 0]}><boxGeometry args={[0.06, 3.0, 0.08]} /><meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.35} /></mesh>
              ))}
              <mesh position={[0, 3.0, 0]}><boxGeometry args={[11.6, 0.08, 0.09]} /><meshStandardMaterial color="#475569" metalness={0.75} /></mesh>
            </group>
          )
        }
        if (obj.type === 'cable-tray') return <LadderCableTray key={obj.id} pos={obj.p} size={obj.s} />
        if (obj.type === 'desk') return <OfficeDesk key={obj.id} pos={obj.p} size={obj.s} />
        if (obj.type === 'crac-ac') {
          return (
            <group key={obj.id} position={[obj.p[0], obj.s[1] / 2, obj.p[2]]}>
              <mesh castShadow receiveShadow><boxGeometry args={obj.s} /><meshStandardMaterial color="#e2e8f0" roughness={0.5} /></mesh>
              <mesh position={[0, 0.25, obj.s[2] / 2 + 0.005]}><planeGeometry args={[obj.s[0] * 0.9, obj.s[1] * 0.5]} /><meshStandardMaterial map={cracFace} /></mesh>
            </group>
          )
        }
        if (obj.type === 'ups-cabinet') {
          return (
            <group key={obj.id} position={[obj.p[0], obj.s[1] / 2, obj.p[2]]}>
              <mesh castShadow receiveShadow><boxGeometry args={obj.s} /><meshStandardMaterial color="#18181b" metalness={0.45} roughness={0.4} /></mesh>
              <mesh position={[0, 0.1, obj.s[2] / 2 + 0.005]}><planeGeometry args={[obj.s[0] * 0.88, obj.s[1] * 0.45]} /><meshStandardMaterial map={upsFace} /></mesh>
            </group>
          )
        }
        return (
          <mesh key={obj.id} position={[obj.p[0], obj.s[1] / 2, obj.p[2]]} castShadow receiveShadow>
            <boxGeometry args={obj.s} />
            <meshStandardMaterial color={obj.type === 'workbench' ? '#9a6b3e' : '#94a3b8'} roughness={0.55} />
          </mesh>
        )
      })}

      {/* Dynamically spawned desks for 4th+ workstations */}
      {extraDesks.map(ed => <OfficeDesk key={ed.id} pos={ed.pos} size={ed.size} />)}

      {/* Dedicated printer stand credenza */}
      {printerStands.map((sp, i) => <PrinterStand key={`pstand-${i}`} pos={sp} />)}

      {/* All mapped devices (21 models supported) */}
      {doc.devices.map(d => {
        const mapped = worldMap.get(d.id)
        if (!mapped) return null
        const rt = snapshot.devices[d.id]
        const ok = (rt?.bootState ?? d.bootState) === 'ready'
        const rtIp = rt?.dhcpLease?.ip ?? ''
        const activeNode = Boolean(activeStep && (activeStep.atDeviceId === d.id || activeStep.nextDeviceId === d.id))
        return (
          <DeviceMesh
            key={d.id}
            d={d}
            mapped={mapped}
            rtIp={rtIp}
            ok={ok}
            sel={selectedId === d.id}
            showLabels={showLabels}
            showWifi={showWifi}
            activeNode={activeNode}
            onSelect={onSelect}
            onOpenInspector={onOpenInspector}
          />
        )
      })}

      {/* Structured 3D patch cords & synced PDU packet flight */}
      {doc.links.map(l => {
        const a = worldMap.get(l.endA.deviceId)
        const b = worldMap.get(l.endB.deviceId)
        if (!a || !b) return null
        const isActivePdu = showPdu && activeStep?.linkId === l.id
        const forward = !activeStep || activeStep.atDeviceId === l.endA.deviceId
        return (
          <StructuredCable
            key={l.id}
            a={a}
            b={b}
            color={isActivePdu && activeStep ? activeStep.color : (cableMap.get(l.cableType) ?? '#22c55e')}
            showPdu={isActivePdu}
            pduLabel={activeStep?.protocol}
            forward={forward}
            hopProgressRef={hopProgressRef}
            simPlaying={simPlaying}
          />
        )
      })}

      {/* 3D Wireless RF Arcs & Wi-Fi Packet Animation */}
      {wifiAssocs.map(w => {
        const cl = worldMap.get(w.clientId)
        const ap = worldMap.get(w.apId)
        if (!cl || !ap) return null
        const isWifiHop = Boolean(
          showPdu && activeStep && (
            activeStep.linkId === `wifi-${w.clientId}-${w.apId}`
            || activeStep.linkId === `wifi-${w.apId}-${w.clientId}`
            || (activeStep.atDeviceId === w.clientId && activeStep.nextDeviceId === w.apId)
            || (activeStep.atDeviceId === w.apId && activeStep.nextDeviceId === w.clientId)
          ),
        )
        const forward = !activeStep || activeStep.atDeviceId === w.clientId
        return (
          <WirelessArc3D
            key={`wifi-${w.clientId}-${w.apId}`}
            client={cl}
            ap={ap}
            active={isWifiHop}
            color={activeStep?.color ?? '#22d3ee'}
            pduLabel={activeStep?.protocol}
            forward={forward}
            hopProgressRef={hopProgressRef}
            simPlaying={simPlaying}
          />
        )
      })}
    </>
  )
}

export const DcStudio = memo(function DcStudio(props: DcStudioProps) {
  const [walk, setWalk] = useState(false)
  const [showWifi, setShowWifi] = useState(props.doc.dc3d.showWifiCoverage)
  const [showPdu, setShowPdu] = useState(props.doc.dc3d.showPdu3d)
  const [showLabels, setShowLabels] = useState(true)
  const [localPreset, setLocalPreset] = useState<{ preset: DcCameraPreset; seq: number }>({ preset: 'overview', seq: 0 })

  const activePresetSignal = props.cameraPresetSignal && props.cameraPresetSignal.seq > localPreset.seq
    ? props.cameraPresetSignal
    : localPreset

  const pickPreset = (preset: DcCameraPreset) => {
    setWalk(false)
    setLocalPreset(prev => ({ preset, seq: Math.max(prev.seq, props.cameraPresetSignal?.seq ?? 0) + 1 }))
  }

  return (
    <div className="relative h-full w-full bg-[#e6ecf2]" data-net-dc3d>
      <WebGlGuard>
        <Canvas
          dpr={[1, 1.5]}
          shadows
          camera={{ position: [3.2, 4.4, 8.2], fov: 44 }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06 }}
        >
          <DcScene
            {...props}
            walk={walk}
            showWifi={showWifi}
            showPdu={showPdu}
            showLabels={showLabels}
            presetSignal={activePresetSignal}
          />
        </Canvas>
      </WebGlGuard>

      <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1 rounded-lg border border-app bg-surface/92 p-1 shadow-sm backdrop-blur">
        <button type="button" onClick={() => pickPreset('overview')} className={cx('btn btn-sm h-7 text-[11px]', !walk && activePresetSignal.preset === 'overview' ? 'bg-dntu-600 text-white' : 'btn-ghost')}>
          <RotateCcw size={12} /> Toàn cảnh
        </button>
        <button type="button" onClick={() => pickPreset('rack')} className={cx('btn btn-sm h-7 text-[11px]', !walk && activePresetSignal.preset === 'rack' ? 'bg-dntu-600 text-white' : 'btn-ghost')}>
          <Server size={12} /> Cận cảnh Rack
        </button>
        <button type="button" onClick={() => pickPreset('office')} className={cx('btn btn-sm h-7 text-[11px]', !walk && activePresetSignal.preset === 'office' ? 'bg-dntu-600 text-white' : 'btn-ghost')}>
          <Monitor size={12} /> Văn phòng
        </button>
        <button type="button" onClick={() => setWalk(w => !w)} className={cx('btn btn-sm h-7 text-[11px]', walk ? 'bg-dntu-600 text-white' : 'btn-ghost')}>
          <Footprints size={12} /> WASD
        </button>
        <span className="mx-0.5 h-4 w-px bg-[var(--tw-border)]" />
        <button type="button" onClick={() => setShowLabels(v => !v)} className={cx('btn btn-sm h-7 text-[11px]', showLabels ? 'bg-slate-800 text-white' : 'btn-ghost')}>
          <Tag size={12} /> Nhãn 3D
        </button>
        <button type="button" onClick={() => setShowPdu(v => !v)} className={cx('btn btn-sm h-7 text-[11px]', showPdu ? 'bg-amber-600 text-white' : 'btn-ghost')}>
          <Layers size={12} /> PDU 3D
        </button>
        <button type="button" onClick={() => setShowWifi(v => !v)} className={cx('btn btn-sm h-7 text-[11px]', showWifi ? 'bg-teal-600 text-white' : 'btn-ghost')}>
          <Wifi size={12} /> Wi-Fi
        </button>
        <button type="button" onClick={() => props.onToggleRackDoor('rack-1')} className="btn btn-ghost btn-sm h-7 text-[11px]">
          <DoorOpen size={12} /> Cửa #A1
        </button>
        {props.doc.devices.some(d => d.rackPlacement?.rackId === 'rack-2') && (
          <button type="button" onClick={() => props.onToggleRackDoor('rack-2')} className="btn btn-ghost btn-sm h-7 text-[11px]">
            <DoorOpen size={12} /> Cửa #A2
          </button>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-md bg-slate-900/72 px-2.5 py-1 text-[11px] text-white backdrop-blur">
        <Eye size={12} /> {walk ? 'Kéo chuột nhìn quanh • W/A/S/D đi bộ tới tủ Rack' : 'Kéo chuột xoay 360° • Cuộn zoom • Bấm đúp thiết bị mở CLI/Server'}
      </div>
    </div>
  )
})
