// Canvas sơ đồ mạng 2D Logical chuẩn Cisco Packet Tracer (vector procedural):
// - Zoom bằng con lăn chuột quanh tâm con trỏ + Pan bằng kéo nền trống / chuột giữa / nút +/- / Vừa khung.
// - Kéo thả thiết bị mượt (setPointerCapture + CTM inverse chính xác mọi tỉ lệ màn hình), bắt lưới 10px.
// - Kéo thả thiết bị trực tiếp từ thanh thiết bị đáy vào đúng tọa độ chuột.
// - Nối dây chuẩn Cisco: Tia sét (Auto) nối nhanh + Cáp thủ công mở menu chọn đúng cổng (LED xanh = trống, cam = đã cắm)
//   kèm dây xem trước (rubber-band) bám theo chuột, nhấn Esc / chuột phải để hủy.
// - Công cụ Kéo cắt dây (hoặc chọn dây rồi bấm Delete / Shift+Click).
// - Hoạt ảnh phong bì PDU nổi trên thiết bị & cáp ở Simulation Mode.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Hand, Maximize2, Minus, Plus, Scissors } from 'lucide-react'
import { cx } from '../../../components/ui'
import { CABLE_CATALOG } from '../model/deviceCatalog'
import type { CableType, NetDevice, NetDoc, NetRuntimeSnapshot, PduTraceStep } from '../model/netTypes'

interface Props {
  doc: NetDoc
  snapshot: NetRuntimeSnapshot
  selectedId: string | null
  cableMode: CableType | 'auto' | null
  pendingLinkStart: { deviceId: string; portId?: string } | null
  pduPickMode?: boolean
  deleteCableMode?: boolean
  hopProgress?: number
  isPlaying?: boolean
  onSelect: (id: string | null) => void
  onOpenInspector: (id: string) => void
  onMoveDevice: (id: string, x: number, y: number) => void
  onClickDeviceForTool: (id: string, portId?: string) => void
  onCancelTool?: () => void
  onDeleteLink: (linkId: string) => void
  onDropModel?: (modelId: string, x: number, y: number) => void
  onInspectStep: (step: PduTraceStep) => void
  readOnly?: boolean
}

function DeviceGlyph({ d }: { d: NetDevice }) {
  const c = d.powerOn ? (d.bootState === 'halted' ? '#dc2626' : '#1e3a5f') : '#64748b'
  const accent = d.powerOn ? (d.bootState === 'halted' ? '#ef4444' : '#ab1f24') : '#94a3b8'
  if (d.category === 'router') {
    return (
      <g>
        <ellipse cx={0} cy={8} rx={26} ry={12} fill="#0f2744" stroke={c} strokeWidth={1.5} />
        <rect x={-26} y={-8} width={52} height={16} fill="#1b4372" />
        <ellipse cx={0} cy={-8} rx={26} ry={12} fill="#2563a8" stroke="#93c5fd" strokeWidth={1.2} />
        <path d="M-12 -10 L-4 -10 L-4 -12 M4 -10 L12 -10 M0 -15 L0 -1 M-8 -6 L8 -10" stroke="#fff" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      </g>
    )
  }
  if (d.category === 'switch-l2' || d.category === 'switch-l3') {
    return (
      <g>
        <rect x={-28} y={-14} width={56} height={28} rx={4} fill={d.category === 'switch-l3' ? '#1e3a8a' : '#0e7490'} stroke="#e2e8f0" strokeWidth={1.2} />
        <path d="M-18 -5 H16 M12 -8 L16 -5 L12 -2 M18 5 H-16 M-12 2 L-16 5 L-12 8" stroke="#fff" strokeWidth={1.8} fill="none" strokeLinecap="round" />
        {d.category === 'switch-l3' && <circle cx={0} cy={0} r={4} fill="#fbbf24" />}
      </g>
    )
  }
  if (d.category === 'firewall-asa') {
    return (
      <g>
        <rect x={-26} y={-16} width={52} height={32} rx={3} fill="#991b1b" stroke="#fecaca" strokeWidth={1.2} />
        <path d="M-26 -5 H26 M-26 6 H26 M-9 -16 V-5 M9 -16 V-5 M0 -5 V6 M-9 6 V16 M9 6 V16" stroke="#fca5a5" strokeWidth={1} />
        <circle cx={19} cy={-10} r={2.5} fill="#22c55e" />
      </g>
    )
  }
  if (d.category === 'server') {
    return (
      <g>
        <rect x={-20} y={-24} width={40} height={48} rx={3} fill="#1f2937" stroke="#9ca3af" strokeWidth={1.3} />
        {[-16, -6, 4].map(y => (
          <g key={y}>
            <rect x={-14} y={y} width={28} height={6} rx={1} fill="#374151" />
            <circle cx={10} cy={y + 3} r={1.6} fill={d.bootState === 'halted' ? '#ef4444' : '#22c55e'} />
          </g>
        ))}
        <rect x={-14} y={14} width={16} height={4} rx={1} fill={accent} />
      </g>
    )
  }
  if (d.category === 'pc' || d.category === 'laptop') {
    return (
      <g>
        <rect x={-20} y={-18} width={40} height={26} rx={3} fill="#334155" stroke="#cbd5e1" strokeWidth={1.2} />
        <rect x={-16} y={-14} width={32} height={18} rx={1} fill="#0ea5e9" opacity={d.powerOn ? 0.85 : 0.2} />
        <path d="M-12 12 H12 L16 18 H-16 Z" fill="#475569" />
      </g>
    )
  }
  if (d.category === 'access-point' || d.category === 'wireless-router' || d.category === 'wlc') {
    return (
      <g>
        <rect x={-22} y={-10} width={44} height={20} rx={5} fill="#0f766e" stroke="#99f6e4" strokeWidth={1.2} />
        <path d="M-8 -16 Q0 -24 8 -16 M-4 -13 Q0 -18 4 -13" stroke="#0d9488" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <circle cx={-12} cy={0} r={2} fill="#22c55e" />
        <circle cx={-4} cy={0} r={2} fill="#22c55e" />
      </g>
    )
  }
  if (d.category === 'pdu' || d.category === 'patch-panel') {
    return (
      <g>
        <rect x={-26} y={-9} width={52} height={18} rx={2} fill="#18181b" stroke="#71717a" strokeWidth={1.2} />
        {[-16, -8, 0, 8, 16].map(x => <rect key={x} x={x - 2} y={-3} width={4} height={6} rx={0.5} fill={d.category === 'pdu' ? '#f59e0b' : '#38bdf8'} />)}
      </g>
    )
  }
  return (
    <g>
      <circle cx={0} cy={0} r={20} fill="#334155" stroke="#94a3b8" strokeWidth={1.4} />
      <text textAnchor="middle" y={4} fontSize={10} fill="#f8fafc" fontWeight={600}>{d.name.slice(0, 4)}</text>
    </g>
  )
}

function ledColor(status?: string): string {
  if (status === 'up') return '#22c55e'
  if (status === 'stp-blocking' || status === 'stp-listening' || status === 'stp-learning') return '#f59e0b'
  return '#ef4444'
}

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t))
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2
}

/** Tam giác LED trạng thái cổng chuẩn Cisco Packet Tracer hướng dọc sợi cáp */
function LinkIndicator({ x, y, angleDeg, status, active }: { x: number; y: number; angleDeg: number; status?: string; active?: boolean }) {
  const col = ledColor(status)
  const isStp = status === 'stp-blocking' || status === 'stp-listening' || status === 'stp-learning'
  if (isStp) return <circle cx={x} cy={y} r={active ? 5.6 : 4.6} fill={col} stroke="#fff" strokeWidth={1.1} />
  return (
    <g transform={`translate(${x},${y}) rotate(${angleDeg})`}>
      <polygon points="5.8,0 -4.2,-4.6 -4.2,4.6" fill={col} stroke="#fff" strokeWidth={1.0} opacity={active ? 1 : 0.94} />
    </g>
  )
}

export function LogicalCanvas({
  doc, snapshot, selectedId, cableMode, pendingLinkStart, pduPickMode, deleteCableMode,
  hopProgress = 0.5, isPlaying = false,
  onSelect, onOpenInspector, onMoveDevice, onClickDeviceForTool, onCancelTool, onDeleteLink, onDropModel, onInspectStep, readOnly,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [view, setView] = useState({ x: 0, y: 0, w: 1000, h: 560 })
  const [drag, setDrag] = useState<{ id: string; ox: number; oy: number } | null>(null)
  const [pan, setPan] = useState<{ startClientX: number; startClientY: number; startViewX: number; startViewY: number; scaleX: number; scaleY: number } | null>(null)
  const [mouseSvg, setMouseSvg] = useState<{ x: number; y: number } | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [hoverLinkId, setHoverLinkId] = useState<string | null>(null)
  const [portMenu, setPortMenu] = useState<{ deviceId: string; clientX: number; clientY: number } | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const devMap = useMemo(() => new Map(doc.devices.map(d => [d.id, d])), [doc.devices])
  const cableColorMap = useMemo(() => new Map(CABLE_CATALOG.map(c => [c.type, c])), [])

  /** Chuyển tọa độ màn hình → tọa độ SVG CHÍNH XÁC 100% qua getScreenCTM().inverse() (kể cả khi zoom/pan/split/letterbox) */
  const clientToSvg = useCallback((clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const ctm = svg.getScreenCTM()
    if (!ctm) {
      const rect = svg.getBoundingClientRect()
      return {
        x: view.x + ((clientX - rect.left) / Math.max(1, rect.width)) * view.w,
        y: view.y + ((clientY - rect.top) / Math.max(1, rect.height)) * view.h,
      }
    }
    const pt = svg.createSVGPoint()
    pt.x = clientX
    pt.y = clientY
    const res = pt.matrixTransform(ctm.inverse())
    return { x: res.x, y: res.y }
  }, [view])

  const zoomAt = useCallback((factor: number, clientX?: number, clientY?: number) => {
    setView(prev => {
      const nextW = Math.max(300, Math.min(2200, prev.w * factor))
      const nextH = nextW * (560 / 1000)
      if (clientX !== undefined && clientY !== undefined) {
        const anchor = clientToSvg(clientX, clientY)
        const rx = (anchor.x - prev.x) / prev.w
        const ry = (anchor.y - prev.y) / prev.h
        return { x: anchor.x - rx * nextW, y: anchor.y - ry * nextH, w: nextW, h: nextH }
      }
      const cx = prev.x + prev.w / 2
      const cy = prev.y + prev.h / 2
      return { x: cx - nextW / 2, y: cy - nextH / 2, w: nextW, h: nextH }
    })
  }, [clientToSvg])

  const fitAll = useCallback(() => {
    if (!doc.devices.length) {
      setView({ x: 0, y: 0, w: 1000, h: 560 })
      return
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (const d of doc.devices) {
      minX = Math.min(minX, d.x - 85); maxX = Math.max(maxX, d.x + 85)
      minY = Math.min(minY, d.y - 65); maxY = Math.max(maxY, d.y + 85)
    }
    for (const z of doc.zones) {
      minX = Math.min(minX, z.x - 20); maxX = Math.max(maxX, z.x + z.w + 20)
      minY = Math.min(minY, z.y - 20); maxY = Math.max(maxY, z.y + z.h + 20)
    }
    const rawW = Math.max(500, maxX - minX)
    const rawH = Math.max(320, maxY - minY)
    const aspect = 1000 / 560
    let w = rawW, h = rawH
    if (w / h > aspect) h = w / aspect
    else w = h * aspect
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    setView({ x: cx - w / 2, y: cy - h / 2, w, h })
  }, [doc.devices, doc.zones])

  // Escape hủy chế độ nối dây / chọn port / kéo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPortMenu(null)
        setDrag(null)
        onCancelTool?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancelTool])

  const zoomPct = Math.round((1000 / view.w) * 100)
  const hoverDev = hoverId ? devMap.get(hoverId) : undefined
  const activeStep = snapshot.selectedEventIndex >= 0 ? snapshot.eventList[snapshot.selectedEventIndex] : null
  const pendingDev = pendingLinkStart ? devMap.get(pendingLinkStart.deviceId) : undefined
  const activeCableDef = cableMode && cableMode !== 'auto' ? cableColorMap.get(cableMode) : undefined

  const usedPortSet = useMemo(() => {
    const s = new Set<string>()
    for (const l of doc.links) {
      s.add(`${l.endA.deviceId}:${l.endA.portId}`)
      s.add(`${l.endB.deviceId}:${l.endB.portId}`)
    }
    return s
  }, [doc.links])

  const portMenuDev = portMenu ? devMap.get(portMenu.deviceId) : undefined
  const portMenuPorts = useMemo(() => {
    if (!portMenuDev) return []
    const isPower = cableMode === 'power-ac'
    const isConsole = cableMode === 'console'
    return portMenuDev.ports.filter(p => {
      if (isPower) return p.media === 'power'
      if (isConsole) return p.media === 'console'
      return p.media !== 'power' && p.media !== 'console' && p.media !== 'wifi'
    })
  }, [portMenuDev, cableMode])

  return (
    <div
      className={cx('relative h-full w-full overflow-hidden bg-[#f6f4ef] dark:bg-[#14171d]', dragOver && 'ring-2 ring-inset ring-dntu-600/60')}
      data-net-canvas
      onDragOver={e => {
        if (e.dataTransfer.types.includes('application/x-dntu-net-model')) {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
          setDragOver(true)
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={e => {
        setDragOver(false)
        const modelId = e.dataTransfer.getData('application/x-dntu-net-model')
        if (!modelId || !onDropModel || readOnly) return
        e.preventDefault()
        const pt = clientToSvg(e.clientX, e.clientY)
        const gx = Math.round(pt.x / 10) * 10
        const gy = Math.round(pt.y / 10) * 10
        onDropModel(modelId, Math.max(40, Math.min(960, gx)), Math.max(40, Math.min(520, gy)))
      }}
      onContextMenu={e => {
        if (cableMode || pduPickMode || deleteCableMode || portMenu) {
          e.preventDefault()
          setPortMenu(null)
          onCancelTool?.()
        }
      }}
    >
      <svg
        ref={svgRef}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        className={cx(
          'h-full w-full select-none',
          pan ? 'cursor-grabbing' : deleteCableMode ? 'cursor-crosshair' : cableMode || pduPickMode ? 'cursor-crosshair' : 'cursor-default',
        )}
        onWheel={e => {
          e.preventDefault()
          zoomAt(e.deltaY > 0 ? 1.12 : 0.89, e.clientX, e.clientY)
        }}
        onPointerDown={e => {
          // Chuột giữa hoặc kéo nền trống -> Pan canvas mượt mà
          if (e.button === 1 || (e.button === 0 && !drag && e.target === e.currentTarget) || (e.target as Element).getAttribute('data-net-bg') === '1') {
            setPortMenu(null)
            const svg = svgRef.current
            if (!svg) return
            const rect = svg.getBoundingClientRect()
            svg.setPointerCapture?.(e.pointerId)
            setPan({
              startClientX: e.clientX,
              startClientY: e.clientY,
              startViewX: view.x,
              startViewY: view.y,
              scaleX: view.w / Math.max(1, rect.width),
              scaleY: view.h / Math.max(1, rect.height),
            })
          }
        }}
        onPointerMove={e => {
          const pt = clientToSvg(e.clientX, e.clientY)
          setMouseSvg(pt)
          if (pan) {
            const dx = (e.clientX - pan.startClientX) * pan.scaleX
            const dy = (e.clientY - pan.startClientY) * pan.scaleY
            setView(v => ({ ...v, x: pan.startViewX - dx, y: pan.startViewY - dy }))
            return
          }
          if (!drag || readOnly) return
          const gx = Math.round((pt.x - drag.ox) / 10) * 10
          const gy = Math.round((pt.y - drag.oy) / 10) * 10
          onMoveDevice(drag.id, Math.max(-400, Math.min(1400, gx)), Math.max(-250, Math.min(900, gy)))
        }}
        onPointerUp={e => {
          svgRef.current?.releasePointerCapture?.(e.pointerId)
          setDrag(null)
          setPan(null)
        }}
        onClick={() => {
          setPortMenu(null)
          if (!pan) onSelect(null)
        }}
      >
        <defs>
          <pattern id="net-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeOpacity="0.065" strokeWidth="1" />
          </pattern>
          <filter id="pdu-shadow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0f172a" floodOpacity="0.35" />
          </filter>
          <filter id="link-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.8" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <rect data-net-bg="1" x={view.x - 1000} y={view.y - 600} width={view.w + 2000} height={view.h + 1200} fill="url(#net-grid)" className="text-1" />

        {/* Vùng VLAN / OSPF Area / DMZ */}
        {doc.zones.map(z => (
          <g key={z.id} className="pointer-events-none">
            <rect x={z.x} y={z.y} width={z.w} height={z.h} rx={10} fill={z.color} fillOpacity={0.07} stroke={z.color} strokeOpacity={0.45} strokeDasharray="6 4" strokeWidth={1.4} />
            <text x={z.x + 12} y={z.y + 18} fontSize={11} fontWeight={600} fill={z.color}>{z.label}</text>
          </g>
        ))}

        {/* Dây nối & đèn LED port thật */}
        {doc.links.map(l => {
          const a = devMap.get(l.endA.deviceId)
          const b = devMap.get(l.endB.deviceId)
          if (!a || !b) return null
          const def = cableColorMap.get(l.cableType)
          const st = snapshot.linkStates[l.id]
          const pA = snapshot.devices[a.id]?.portStates[l.endA.portId]
          const pB = snapshot.devices[b.id]?.portStates[l.endB.portId]
          const mx = (a.x + b.x) / 2
          const my = (a.y + b.y) / 2
          const t = 0.2
          const ax = a.x + (b.x - a.x) * t
          const ay = a.y + (b.y - a.y) * t
          const bx = b.x + (a.x - b.x) * t
          const by = b.y + (a.y - b.y) * t
          const angleAB = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
          const isActiveLink = activeStep?.linkId === l.id
          const isHover = hoverLinkId === l.id
          const strokeCol = (deleteCableMode && isHover)
            ? '#dc2626'
            : isActiveLink ? activeStep!.color : (st?.up ? (def?.color ?? '#22c55e') : '#94a3b8')
          return (
            <g
              key={l.id}
              className={cx('group', deleteCableMode ? 'cursor-crosshair' : 'cursor-pointer')}
              onPointerEnter={() => setHoverLinkId(l.id)}
              onPointerLeave={() => setHoverLinkId(h => h === l.id ? null : h)}
              onClick={e => {
                e.stopPropagation()
                if (!readOnly && (deleteCableMode || e.shiftKey)) onDeleteLink(l.id)
              }}
            >
              {(isActiveLink || (deleteCableMode && isHover)) && (
                <line
                  x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  stroke={deleteCableMode && isHover ? '#ef4444' : activeStep!.color}
                  strokeWidth={7}
                  strokeOpacity={0.35}
                  strokeLinecap="round"
                  filter="url(#link-glow)"
                />
              )}
              <line
                x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                stroke={strokeCol}
                strokeWidth={isActiveLink || isHover ? 3.5 : (l.cableType === 'power-ac' ? 1.8 : 2.6)}
                strokeDasharray={def?.dashed ? '6 4' : l.cableType === 'power-ac' ? '3 3' : undefined}
              />
              {isActiveLink && (
                <line
                  x1={activeStep!.atDeviceId === a.id ? a.x : b.x}
                  y1={activeStep!.atDeviceId === a.id ? a.y : b.y}
                  x2={activeStep!.atDeviceId === a.id ? b.x : a.x}
                  y2={activeStep!.atDeviceId === a.id ? b.y : a.y}
                  stroke="#fff"
                  strokeWidth={1.6}
                  strokeOpacity={0.85}
                  strokeDasharray="6 10"
                  strokeDashoffset={isPlaying ? -(hopProgress * 48) : 0}
                />
              )}
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={14} />
              {l.cableType !== 'power-ac' && (
                <>
                  <LinkIndicator x={ax} y={ay} angleDeg={angleAB} status={pA?.status} active={isActiveLink} />
                  <LinkIndicator x={bx} y={by} angleDeg={angleAB + 180} status={pB?.status} active={isActiveLink} />
                  <text x={ax} y={ay - 8} fontSize={8.5} textAnchor="middle" fill="#475569" fontFamily="monospace" fontWeight={isActiveLink ? 700 : 500}>{l.endA.portId}</text>
                  <text x={bx} y={by - 8} fontSize={8.5} textAnchor="middle" fill="#475569" fontFamily="monospace" fontWeight={isActiveLink ? 700 : 500}>{l.endB.portId}</text>
                </>
              )}
              {st?.reason && !st.up && (
                <text x={mx} y={my - 4} fontSize={8.5} textAnchor="middle" fill="#dc2626">⚠</text>
              )}
              {deleteCableMode && isHover && (
                <g transform={`translate(${mx},${my})`}>
                  <circle r={9} fill="#dc2626" stroke="#fff" strokeWidth={1.5} />
                  <text y={3.5} textAnchor="middle" fontSize={10} fill="#fff" fontWeight={700}>×</text>
                </g>
              )}
              <title>{`${def?.name ?? l.cableType}: ${a.name}:${l.endA.portId} ↔ ${b.name}:${l.endB.portId}${st?.reason ? ` (${st.reason})` : ''} — Dùng Kéo cắt dây hoặc Shift+Click để xóa`}</title>
            </g>
          )
        })}

        {/* Dây xem trước (rubber-band) khi đang nối cáp giống Cisco Packet Tracer */}
        {cableMode && pendingDev && mouseSvg && (
          <line
            x1={pendingDev.x}
            y1={pendingDev.y}
            x2={mouseSvg.x}
            y2={mouseSvg.y}
            stroke={activeCableDef?.color ?? '#f59e0b'}
            strokeWidth={2.6}
            strokeDasharray="6 4"
            className="pointer-events-none"
          />
        )}

        {/* Các thiết bị mạng & Server */}
        {doc.devices.map(d => {
          const selected = selectedId === d.id
          const pending = pendingLinkStart?.deviceId === d.id
          const rt = snapshot.devices[d.id]
          const hasErr = (rt?.postErrors.length ?? 0) > 0
          return (
            <g
              key={d.id}
              data-device-id={d.id}
              transform={`translate(${d.x},${d.y})`}
              className={cableMode || pduPickMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}
              onPointerEnter={() => setHoverId(d.id)}
              onPointerLeave={() => setHoverId(h => h === d.id ? null : h)}
              onPointerDown={e => {
                e.stopPropagation()
                if (e.button !== 0 || cableMode || pduPickMode || deleteCableMode) return
                onSelect(d.id)
                if (!readOnly && !d.locked) {
                  svgRef.current?.setPointerCapture?.(e.pointerId)
                  const pt = clientToSvg(e.clientX, e.clientY)
                  setDrag({ id: d.id, ox: pt.x - d.x, oy: pt.y - d.y })
                }
              }}
              onClick={e => {
                e.stopPropagation()
                if (deleteCableMode) return
                if (pduPickMode) {
                  onClickDeviceForTool(d.id)
                  return
                }
                if (cableMode) {
                  if (cableMode === 'auto') {
                    onClickDeviceForTool(d.id)
                  } else {
                    // Cáp thủ công -> mở menu chọn đúng cổng như Cisco Packet Tracer
                    setPortMenu({ deviceId: d.id, clientX: e.clientX, clientY: e.clientY })
                  }
                  return
                }
                onSelect(d.id)
              }}
              onDoubleClick={e => {
                e.stopPropagation()
                if (!cableMode && !pduPickMode && !deleteCableMode) onOpenInspector(d.id)
              }}
            >
              {/* Vùng bắt chuột rộng mượt hơn để kéo/bấm cực nhạy */}
              <circle r={32} fill="transparent" />
              {(selected || pending) && (
                <circle r={34} fill="none" stroke={pending ? '#f59e0b' : '#ab1f24'} strokeWidth={2} strokeDasharray={pending ? '4 3' : undefined} className="pointer-events-none" />
              )}
              {cableMode && hoverId === d.id && !pending && (
                <circle r={36} fill="#f59e0b" fillOpacity={0.12} stroke="#f59e0b" strokeWidth={1.6} strokeDasharray="3 3" className="pointer-events-none" />
              )}
              <DeviceGlyph d={d} />
              {hasErr && <circle cx={22} cy={-20} r={7} fill="#dc2626" stroke="#fff" strokeWidth={1.5} />}
              {hasErr && <text x={22} y={-16.5} textAnchor="middle" fontSize={9} fontWeight={700} fill="#fff">!</text>}
              <text y={d.category === 'server' ? 37 : 29} textAnchor="middle" fontSize={11} fontWeight={600} className="fill-[#1e293b] dark:fill-[#f1f5f9] pointer-events-none">
                {d.name}
              </text>
              {d.rackPlacement && (
                <text y={d.category === 'server' ? 48 : 40} textAnchor="middle" fontSize={8.5} className="fill-[#64748b] dark:fill-[#94a3b8] pointer-events-none">
                  U{d.rackPlacement.uStart}
                </text>
              )}
            </g>
          )
        })}

        {/* Hoạt ảnh phong bì PDU chuẩn Cisco Packet Tracer luôn nổi TRÊN thiết bị & cáp */}
        {activeStep && (() => {
          const fromDev = devMap.get(activeStep.atDeviceId)
          if (!fromDev) return null
          const toDev = activeStep.nextDeviceId ? devMap.get(activeStep.nextDeviceId) : undefined
          const inTransit = Boolean(activeStep.linkId && toDev)
          const eased = easeInOutQuad(hopProgress)
          const k = 0.08 + 0.84 * eased
          const px = inTransit && toDev ? fromDev.x + (toDev.x - fromDev.x) * k : fromDev.x
          const py = inTransit && toDev ? fromDev.y + (toDev.y - fromDev.y) * k : fromDev.y - 34
          const dirTag = activeStep.phase === 'reply' ? '↩ ' : activeStep.phase === 'request' ? '→ ' : ''
          const statusText = activeStep.dropped
            ? `${activeStep.protocol} DROPPED @ ${fromDev.name}`
            : activeStep.phase === 'delivered'
              ? `${activeStep.typeLabel}`
              : inTransit && toDev
                ? `${dirTag}${activeStep.typeLabel} • ${fromDev.name} → ${toDev.name}`
                : `${activeStep.typeLabel} @ ${fromDev.name}`
          const pillW = Math.min(260, Math.max(96, statusText.length * 6.0 + 18))
          return (
            <g transform={`translate(${px},${py})`} className="cursor-pointer" data-net-pdu-envelope onClick={e => { e.stopPropagation(); onInspectStep(activeStep) }}>
              {!inTransit && (
                <circle cx={0} cy={34} r={34 + Math.sin(hopProgress * Math.PI) * 8} fill="none" stroke={activeStep.dropped ? '#ef4444' : '#22c55e'} strokeWidth={2.5} strokeOpacity={0.75} className="pointer-events-none" />
              )}
              {inTransit && isPlaying && (
                <circle r={24 + Math.sin(hopProgress * Math.PI * 2) * 3} fill={activeStep.color} fillOpacity={0.14} className="pointer-events-none" />
              )}
              <g filter="url(#pdu-shadow)">
                <rect x={-21} y={-14} width={42} height={28} rx={3.5} fill={activeStep.color} stroke="#ffffff" strokeWidth={2} />
                <path d="M-19 -12 L0 3 L19 -12" stroke="#ffffff" strokeWidth={1.8} fill="none" strokeLinejoin="round" />
                <path d="M-19 12 L-7 1 M19 12 L7 1" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={1.2} fill="none" />
              </g>
              {activeStep.phase === 'delivered' && (
                <g transform="translate(19,-13)">
                  <circle r={8.5} fill="#16a34a" stroke="#fff" strokeWidth={1.6} />
                  <path d="M-4 0 L-1 3 L4.5 -3" stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )}
              {activeStep.dropped && (
                <g transform="translate(19,-13)">
                  <circle r={8.5} fill="#dc2626" stroke="#fff" strokeWidth={1.6} />
                  <path d="M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
                </g>
              )}
              <rect x={-24} y={17} width={48} height={14} rx={7} fill="#0f172a" fillOpacity={0.9} />
              <text y={27} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#ffffff" fontFamily="monospace">{activeStep.protocol}</text>
              <g transform="translate(0,-27)">
                <rect x={-pillW / 2} y={-11} width={pillW} height={19} rx={9.5} fill="#0f172a" fillOpacity={0.88} stroke={activeStep.color} strokeWidth={1.2} />
                <text y={1.5} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#f8fafc">{statusText}</text>
              </g>
            </g>
          )
        })()}
      </svg>

      {/* Thanh điều khiển Zoom / Pan / Fit chuẩn Cisco ở góc trái trên */}
      <div className="absolute left-3 top-3 flex items-center gap-0.5 rounded-lg border border-app bg-surface/92 p-1 text-[11px] shadow-sm backdrop-blur">
        <button type="button" onClick={() => zoomAt(1.2)} className="btn btn-ghost btn-sm h-6 w-6 p-0" title="Thu nhỏ"><Minus size={12} /></button>
        <button type="button" onClick={() => setView({ x: 0, y: 0, w: 1000, h: 560 })} className="min-w-[44px] rounded px-1 py-0.5 font-mono text-[10.5px] font-semibold text-1 hover:bg-app" title="Về 100%">{zoomPct}%</button>
        <button type="button" onClick={() => zoomAt(0.83)} className="btn btn-ghost btn-sm h-6 w-6 p-0" title="Phóng to"><Plus size={12} /></button>
        <span className="mx-0.5 h-3.5 w-px bg-[var(--tw-border)]" />
        <button type="button" onClick={fitAll} className="btn btn-ghost btn-sm h-6 gap-1 px-1.5 text-[10.5px]" title="Vừa khung toàn bộ thiết bị"><Maximize2 size={11} /> Fit</button>
        <span className="hidden items-center gap-1 px-1.5 text-[10px] text-3 sm:inline-flex"><Hand size={10} /> Cuộn zoom • Kéo nền để pan</span>
      </div>

      {/* Banner hướng dẫn trực quan khi đang nối dây / cắt dây / chọn PDU */}
      {(cableMode || pduPickMode || deleteCableMode) && (
        <div className="absolute left-1/2 top-3 -translate-x-1/2 flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50/95 px-3 py-1 text-[11.5px] font-medium text-amber-900 shadow-sm backdrop-blur">
          {deleteCableMode && <><Scissors size={12} className="text-red-600" /> Chế độ cắt dây — bấm vào dây cần xóa (Esc hủy)</>}
          {pduPickMode && <>✉ Chọn PDU — bấm thiết bị nguồn rồi bấm đích (Esc hủy)</>}
          {cableMode && !pendingDev && <>🔌 Cáp <strong>{cableMode === 'auto' ? 'Tự động ⚡' : activeCableDef?.shortName ?? cableMode}</strong> — bấm thiết bị đầu tiên (Esc hủy)</>}
          {cableMode && pendingDev && <>🔌 Đang kéo từ <strong>{pendingDev.name}{pendingLinkStart?.portId ? `:${pendingLinkStart.portId}` : ''}</strong> — bấm thiết bị đích (Esc hủy)</>}
        </div>
      )}

      {/* Menu chọn đúng cổng khi nối cáp thủ công giống Cisco Packet Tracer */}
      {portMenu && portMenuDev && (
        <div
          className="fixed z-40 w-48 max-h-64 overflow-y-auto rounded-lg border border-app bg-surface p-1 shadow-xl text-[11.5px]"
          style={{ left: Math.min(window.innerWidth - 210, portMenu.clientX + 8), top: Math.min(window.innerHeight - 280, portMenu.clientY + 8) }}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-app px-2 py-1 text-[10.5px] font-semibold text-2">
            <span>Chọn cổng — {portMenuDev.name}</span>
            <button type="button" onClick={() => setPortMenu(null)} className="text-3 hover:text-1">×</button>
          </div>
          {portMenuPorts.length === 0 ? (
            <div className="px-2 py-2 text-[11px] text-3">Không có cổng tương thích loại cáp này.</div>
          ) : (
            portMenuPorts.map(p => {
              const busy = usedPortSet.has(`${portMenuDev.id}:${p.id}`)
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onClickDeviceForTool(portMenuDev.id, p.id)
                    setPortMenu(null)
                  }}
                  className={cx(
                    'flex w-full items-center justify-between rounded px-2 py-1 text-left font-mono text-[11px]',
                    busy ? 'cursor-not-allowed text-3 opacity-50' : 'text-1 hover:bg-dntu-600/10 hover:text-dntu-700',
                  )}
                >
                  <span className="flex items-center gap-1.5">
                    <span className={cx('h-2 w-2 rounded-full', busy ? 'bg-amber-400' : 'bg-emerald-500')} />
                    {p.id}
                  </span>
                  <span className="text-[9.5px] text-3">{busy ? 'đã cắm' : p.media.toUpperCase()}</span>
                </button>
              )
            })
          )}
        </div>
      )}

      {/* Tooltip tóm tắt cổng & IP khi rê chuột */}
      {hoverDev && !cableMode && !portMenu && (
        <div className="pointer-events-none absolute right-3 top-3 w-64 rounded-md border border-app bg-surface/95 p-2.5 text-[11.5px] shadow-md backdrop-blur">
          <div className="flex items-center justify-between font-semibold text-1">
            <span>{hoverDev.name}</span>
            <span className="font-mono text-[10px] text-3">{hoverDev.modelId}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-2">
            Trạng thái: <strong className={snapshot.devices[hoverDev.id]?.bootState === 'ready' ? 'text-emerald-600' : 'text-red-600'}>
              {snapshot.devices[hoverDev.id]?.bootState ?? hoverDev.bootState}
            </strong>
          </div>
          {hoverDev.ports.filter(p => p.ip).slice(0, 4).map(p => (
            <div key={p.id} className="mt-0.5 flex justify-between font-mono text-[10.5px] text-2">
              <span>{p.id}</span><span>{p.ip}</span>
            </div>
          ))}
          {(snapshot.devices[hoverDev.id]?.postErrors.length ?? 0) > 0 && (
            <div className="mt-1.5 rounded bg-red-50 px-1.5 py-1 text-[10.5px] text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {snapshot.devices[hoverDev.id].postErrors[0]}
            </div>
          )}
          <div className="mt-1 text-[10px] text-3">Kéo để di chuyển • Bấm đúp để mở CLI / OS</div>
        </div>
      )}

      {doc.devices.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center text-3">
          <div className="text-[14px] font-semibold text-2">Sơ đồ mạng đang trống</div>
          <p className="mt-1 max-w-sm text-[12px]">Kéo thiết bị từ thanh dưới thả vào đây, chọn 15 mẫu kiến trúc, hoặc nhờ Cú Trí Tuệ thiết kế giúp.</p>
        </div>
      )}
    </div>
  )
}
