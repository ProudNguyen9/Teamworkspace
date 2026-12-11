// Canvas mạch SVG: vẽ ESP32 + linh kiện + dây nối, tương tác nối dây/kéo/nhấn nút.
import { useMemo, useRef, useState, type PointerEvent, type MouseEvent } from 'react'
import { cx } from '../../lib/utils'
import {
  buildNets, boardGpioFor, netOf, newId, partDef, pinPos, WIRE_COLORS,
  type CircuitDoc, type CircuitPart, type CircuitPin, type PinDef,
} from './iotModel'
import type { ElecResult } from './circuitSim'

interface Props {
  doc: CircuitDoc
  pinStates: Record<number, number>   // gpio -> 0|1 (từ pin socket QEMU)
  running: boolean
  onChange: (doc: CircuitDoc) => void
  onInjectPin: (gpio: number, level: number | null) => void
  onKeypad: (ref: { part: string; row: string; col: string }, down: boolean) => void
  onIrRemote?: (code: number) => void        // bấm nút remote → phát khung NEC
  onRfidTap?: (cardId: string, uid: string) => void  // thẻ chạm đầu đọc
  elec?: ElecResult | null                   // kết quả mô phỏng điện (áp/dòng nets)
  ic595?: Map<string, number>                // 74HC595: partId -> thanh ghi Q đang latch
  probeMode?: boolean                        // đồng hồ: click chân = que đo, không nối dây
  probeA?: CircuitPin | null
  probeB?: CircuitPin | null
  onProbePin?: (ref: CircuitPin) => void
}

const LED_COLORS: Record<string, { on: string; dim: string }> = {
  red: { on: '#f43f5e', dim: '#7f1d2b' },
  green: { on: '#22c55e', dim: '#14532d' },
  blue: { on: '#5d9cec', dim: '#1e3a5f' },
  yellow: { on: '#f5a524', dim: '#713f12' },
}

export function CircuitCanvas({ doc, pinStates, running, onChange, onInjectPin, onKeypad, onIrRemote, onRfidTap, elec, ic595, probeMode, probeA, probeB, onProbePin }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [pending, setPending] = useState<CircuitPin | null>(null)
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; kind: 'wire' | 'part'; id: string } | null>(null)
  const [hoverPin, setHoverPin] = useState<{ x: number; y: number; label: string; v: number | null } | null>(null)
  const drag = useRef<{ id: string; ox: number; oy: number; moved: boolean } | null>(null)

  const nets = useMemo(() => buildNets(doc), [doc])

  /** Mức logic của net: HIGH nếu có GPIO board = 1, LOW nếu GPIO = 0, GND/VCC theo vai trò.
   *  Fallback sang áp giải được từ mô phỏng điện (ví dụ ngõ ra 74HC595/L293D). */
  function netLevel(ref: CircuitPin): 0 | 1 | null {
    const net = netOf(nets, ref)
    if (!net) return null
    if (net.gnd) return 0
    if (net.gpios.length) return pinStates[net.gpios[0]] === 1 ? 1 : 0
    if (net.vcc) return 1
    const v = elec?.netV.get(net.key)
    if (v != null) return v >= 1.8 ? 1 : v <= 0.5 ? 0 : null
    return null
  }

  /** Áp trên net chứa chân này (V) — phục vụ multimeter/hiển thị. */
  const netVolt = (ref: CircuitPin): number | null => {
    const net = netOf(nets, ref)
    return net ? (elec?.netV.get(net.key) ?? null) : null
  }
  const isProbe = (ref: CircuitPin, probe?: CircuitPin | null) =>
    !!probe && probe.part === ref.part && probe.pin === ref.pin

  function toSvg(e: { clientX: number; clientY: number }) {
    const svg = svgRef.current!
    const r = svg.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * 1200, y: ((e.clientY - r.top) / r.height) * 720 }
  }

  function onPinDown(e: PointerEvent, ref: CircuitPin) {
    e.stopPropagation()
    if (probeMode) { onProbePin?.(ref); return }
    setPending(ref)
    setCursor(toSvg(e))
  }
  function onPinUp(e: PointerEvent, ref: CircuitPin) {
    e.stopPropagation()
    if (probeMode) return
    if (pending && (pending.part !== ref.part || pending.pin !== ref.pin)) {
      const used = new Set(doc.wires.map(w => w.color))
      const color = WIRE_COLORS.find(c => !used.has(c)) ?? WIRE_COLORS[doc.wires.length % WIRE_COLORS.length]
      onChange({ ...doc, wires: [...doc.wires, { id: newId('w'), a: pending, b: ref, color }] })
    }
    setPending(null); setCursor(null)
  }

  function partAt(id: string) { return doc.parts.find(p => p.id === id) }

  function onPartDown(e: PointerEvent, part: CircuitPart) {
    if ((e.target as HTMLElement).dataset.pin) return
    e.stopPropagation()
    const p = toSvg(e)
    drag.current = { id: part.id, ox: p.x - part.x, oy: p.y - part.y, moved: false }
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
  }
  function onMove(e: PointerEvent) {
    const p = toSvg(e)
    if (pending) setCursor(p)
    const d = drag.current
    if (!d) return
    const part = partAt(d.id)
    if (!part) return
    const nx = Math.round((p.x - d.ox) / 8) * 8
    const ny = Math.round((p.y - d.oy) / 8) * 8
    if (nx !== part.x || ny !== part.y) {
      d.moved = true
      onChange({ ...doc, parts: doc.parts.map(q => q.id === d.id ? { ...q, x: nx, y: ny } : q) })
    }
  }
  const rfidTapped = useRef<Record<string, number>>({})
  function onUp() {
    const d = drag.current
    drag.current = null; setPending(null); setCursor(null)
    // RFID: thả thẻ gần đầu đọc (< 110px) → quẹt thẻ
    if (d && onRfidTap) {
      const card = partAt(d.id)
      if (card?.type === 'rfid-card') {
        const reader = doc.parts.find(p => p.type === 'rfid-reader')
        if (reader && Math.hypot(card.x - reader.x, card.y - reader.y) < 110) {
          const last = rfidTapped.current[card.id] ?? 0
          if (Date.now() - last > 1200) {
            rfidTapped.current[card.id] = Date.now()
            setRfidHit(m => ({ ...m, [reader.id]: true }))
            setTimeout(() => setRfidHit(m => ({ ...m, [reader.id]: false })), 900)
            onRfidTap(card.id, String(card.props.uid ?? 'A1B2C3D4'))
          }
        }
      }
    }
  }

  function onCtx(e: MouseEvent, kind: 'wire' | 'part', id: string) {
    e.preventDefault(); e.stopPropagation()
    const p = toSvg(e)
    setMenu({ x: p.x, y: p.y, kind, id })
  }
  function doDelete() {
    if (!menu) return
    if (menu.kind === 'wire') onChange({ ...doc, wires: doc.wires.filter(w => w.id !== menu.id) })
    else onChange({ ...doc, parts: doc.parts.filter(p => p.id !== menu.id), wires: doc.wires.filter(w => w.a.part !== menu.id && w.b.part !== menu.id) })
    setMenu(null)
  }

  function gpioState(pin: PinDef): number | null {
    if (pin.gpio == null) return null
    return pinStates[pin.gpio] ?? null
  }

  // ---------- vẽ linh kiện ----------
  function renderPins(part: CircuitPart) {
    return partDef(part).pins.map(pin => {
      const st = gpioState(pin)
      const ref = { part: part.id, pin: pin.id }
      const pa = isProbe(ref, probeA), pb = isProbe(ref, probeB)
      const v = (pa || pb) ? netVolt(ref) : null
      return (
        <g key={pin.id} data-pin="1" transform={`translate(${part.x + pin.dx},${part.y + pin.dy})`}
          onPointerDown={e => onPinDown(e, ref)}
          onPointerUp={e => onPinUp(e, ref)}
          onPointerEnter={() => {
            const v2 = netVolt(ref)
            setHoverPin({ x: part.x + pin.dx, y: part.y + pin.dy, label: `${pin.label}${pin.gpio != null ? ` · GPIO${pin.gpio}` : ''}`, v: v2 })
          }}
          onPointerLeave={() => setHoverPin(null)}
          style={{ cursor: 'crosshair' }}>
          <circle r={11} fill="rgba(0,0,0,0)" data-pin="1" />
          <circle r={pin.gpio != null ? 5 : 4.5} data-pin="1"
            fill={st === 1 ? '#00a57d' : st === 0 ? '#1c1f26' : pin.role === 'gnd' ? '#24262b' : pin.role === 'pwr' ? '#ab1f24' : '#8a8f98'}
            stroke={pa ? '#e5484d' : pb ? '#1c1f26' : pending && pending.part === part.id && pending.pin === pin.id ? '#f5a524' : '#d5d8de'}
            strokeWidth={pa || pb || (pending && pending.part === part.id && pending.pin === pin.id) ? 2 : 1} />
          {(pa || pb) && <text y={-10} textAnchor="middle" fontSize={9} fontWeight={700}
            fill={pa ? '#e5484d' : '#1c1f26'}>{pa ? 'A' : 'B'}{v != null ? ` ${v.toFixed(2)}V` : ''}</text>}
          <title>{part.id}:{pin.id}{pin.gpio != null ? ` (GPIO${pin.gpio}${st != null ? ` = ${st}` : ''})` : ''}</title>
        </g>
      )
    })
  }

  function renderBoard(part: CircuitPart) {
    const def = partDef(part)
    const led2 = running && pinStates[2] === 1   // LED xanh trên board gắn GPIO2 như DevKit thật
    const mx = part.x, my = part.y, w = def.w, h = def.h
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)}
        style={{ cursor: 'grab' }}>
        {/* PCB đen */}
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={7} fill="#15181d" stroke="#3a4048" strokeWidth={1.5} />
        {/* lỗ bắt vít 4 góc */}
        {[[mx - 4, my + 8], [mx + w + 4, my + 8], [mx - 4, my + h - 8], [mx + w + 4, my + h - 8]].map(([hx, hy], i) => (
          <circle key={i} cx={hx} cy={hy} r={4} fill="#0a0c0f" stroke="#c9a227" strokeWidth={1.2} />
        ))}
        {/* cổng USB micro (bạc) nhô lên mép trên */}
        <rect x={mx + w / 2 - 22} y={my - 10} width={44} height={18} rx={3} fill="#b9bfc9" stroke="#6b7280" strokeWidth={1} />
        <rect x={mx + w / 2 - 17} y={my - 6} width={34} height={10} rx={2} fill="#5c6470" />
        {/* nút BOOT (trái) / EN (phải) cạnh USB */}
        {[mx + w / 2 - 52, mx + w / 2 + 36].map((bx, i) => (
          <g key={i}>
            <rect x={bx} y={my - 8} width={16} height={16} rx={2} fill="#c9cdd4" stroke="#6b7280" />
            <rect x={bx + 4} y={my - 4} width={8} height={8} rx={1.5} fill="#2c313a" />
            <text x={bx + 8} y={my + 16} textAnchor="middle" fontSize={5} fill="#8a8f98">{i === 0 ? 'BOOT' : 'EN'}</text>
          </g>
        ))}
        {/* module ESP32-WROOM: vùng antenna + nắp shield bạc */}
        <g>
          <rect x={mx + 42} y={my + 16} width={w - 84} height={36} fill="#15181d" stroke="#c9a227" strokeWidth={1} />
          {[0, 1, 2].map(i => (
            <path key={i} d={`M ${mx + 48 + i * 28} ${my + 20} h 10 v 8 h -10 v 8 h 10 v 8 h -10`}
              fill="none" stroke="#c9a227" strokeWidth={1.6} />
          ))}
          <rect x={mx + 42} y={my + 52} width={w - 84} height={92} rx={2} fill="#c9cdd4" stroke="#8a8f98" strokeWidth={1.2} />
          <rect x={mx + 48} y={my + 58} width={w - 96} height={80} rx={1} fill="#b4bac4" />
          <text x={mx + w / 2} y={my + 92} textAnchor="middle" fontSize={10} fontWeight={700} fill="#3a4048" fontFamily="monospace">ESP32</text>
          <text x={mx + w / 2} y={my + 104} textAnchor="middle" fontSize={6} fill="#5c6470" fontFamily="monospace">WROOM-32 · QEMU</text>
        </g>
        {/* LED PWR đỏ + LED xanh GPIO2 */}
        <circle cx={mx + w / 2 + 62} cy={my + 160} r={3} fill={running ? '#e5484d' : '#4a3038'} />
        <text x={mx + w / 2 + 62} y={my + 172} textAnchor="middle" fontSize={5} fill="#6b7280">PWR</text>
        {led2 && <circle cx={mx + w / 2 - 62} cy={my + 160} r={8} fill="#4d8fe5" opacity={0.35} />}
        <circle cx={mx + w / 2 - 62} cy={my + 160} r={3} fill={led2 ? '#4d8fe5' : '#26313d'} />
        <text x={mx + w / 2 - 62} y={my + 172} textAnchor="middle" fontSize={5} fill="#6b7280">IO2</text>
        {/* IC driver USB-UART + thạch anh giữa board */}
        <rect x={mx + w / 2 - 30} y={my + 196} width={60} height={24} rx={2} fill="#22262d" stroke="#3a4048" />
        <text x={mx + w / 2} y={my + 211} textAnchor="middle" fontSize={6} fill="#7d8fa6" fontFamily="monospace">CP2102</text>
        <rect x={mx + w / 2 - 14} y={my + 232} width={28} height={10} rx={2} fill="#c9cdd4" stroke="#8a8f98" />
        {/* hàng pad mạ vàng dưới mỗi chân (lỗ hàn header) */}
        {def.pins.map(pin => (
          <circle key={'pad' + pin.id} cx={mx + pin.dx} cy={my + pin.dy} r={7} fill="#0d0f12" stroke="#c9a227" strokeWidth={1.4} />
        ))}
        {/* silkscreen nhãn chân */}
        {def.pins.map(pin => (
          <text key={pin.id}
            x={mx + pin.dx + (pin.side === 'l' ? 10 : -10)} y={my + pin.dy + 2.5}
            textAnchor={pin.side === 'l' ? 'start' : 'end'} fontSize={6.5} fill="#c9cdd4" fontFamily="monospace"
            style={{ pointerEvents: 'none' }}>{pin.label}</text>
        ))}
        <text x={mx + w / 2} y={my + h - 10} textAnchor="middle" fontSize={7} fill="#5c6470" fontFamily="monospace">ESP32 DEVKIT V1</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderLed(part: CircuitPart) {
    const a = netLevel({ part: part.id, pin: 'A' })
    const k = netLevel({ part: part.id, pin: 'K' })
    const color = String(part.props.color ?? 'red')
    const c = LED_COLORS[color] ?? LED_COLORS.red
    // Mô phỏng điện: LED sáng theo DÒNG THẬT — thiếu trở → quá dòng → cháy.
    const st = elec?.ledState.get(`${part.id}:A`)
    const lit = running && (st ? st === 'ok' || st === 'burn' || st === 'dim' : a === 1 && k === 0)
    const burn = running && st === 'burn'
    const iMa = elec?.elemI.get(`${part.id}:A`)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {lit && <circle cx={part.x + 22} cy={part.y + 18} r={22} fill={burn ? '#ff6b35' : c.on} opacity={burn ? 0.5 : st === 'dim' ? 0.12 : 0.28} />}
        <line x1={part.x + 12} y1={part.y + 40} x2={part.x + 12} y2={part.y + 64} stroke="#8a8f98" strokeWidth={2} />
        <line x1={part.x + 32} y1={part.y + 36} x2={part.x + 32} y2={part.y + 64} stroke="#8a8f98" strokeWidth={2} />
        <path d={`M ${part.x + 8} ${part.y + 40} L ${part.x + 8} ${part.y + 30} A 14 14 0 0 1 ${part.x + 36} ${part.y + 30} L ${part.x + 36} ${part.y + 36} Z`}
          fill={lit ? (burn ? '#ff6b35' : c.on) : c.dim} stroke={lit ? (burn ? '#ff6b35' : c.on) : '#4a4f57'} strokeWidth={1.2} />
        <circle cx={part.x + 22} cy={part.y + 18} r={13} fill={lit ? (burn ? '#ff6b35' : c.on) : c.dim} stroke={lit ? (burn ? '#ff6b35' : c.on) : '#4a4f57'} />
        {/* highlight vòm trong đầu LED — giống vỏ nhựa trong thật */}
        <ellipse cx={part.x + 17.5} cy={part.y + 13} rx={4.5} ry={6.5} fill="#ffffff" opacity={lit ? 0.55 : 0.16} />
        <rect x={part.x + 8} y={part.y + 34} width={28} height={6} fill={lit ? (burn ? '#ff6b35' : c.on) : c.dim} stroke="#4a4f57" strokeWidth={0.8} />
        {burn && <>
          <path d={`M ${part.x + 18} ${part.y + 2} q 2 -5 0 -8 q -2 5 4 4`} fill="none" stroke="#8a8f98" strokeWidth={1.2} opacity={0.8} />
          <text x={part.x + 22} y={part.y - 6} textAnchor="middle" fontSize={6} fill="#ff6b35">CHÁY</text>
        </>}
        <text x={part.x + 22} y={part.y + 56} textAnchor="middle" fontSize={7} fill="#6b7280">
          LED{iMa != null && running ? ` ${iMa.toFixed(1)}mA` : ''}
        </text>
        {renderPins(part)}
      </g>
    )
  }

  const [pressed, setPressedMap] = useState<Record<string, boolean>>({})
  const [keyDown, setKeyDownMap] = useState<Record<string, string>>({})
  const setPressed = (id: string, v: boolean) => setPressedMap(m => ({ ...m, [id]: v }))
  const setKeyDown = (id: string, v: string | false) => setKeyDownMap(m => { const n = { ...m }; if (v === false) delete n[id]; else n[id] = v; return n })

  function renderButton(part: CircuitPart) {
    const gpio = boardGpioFor(nets, { part: part.id, pin: '1' })
    const pressedRef = !!pressed[part.id]
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 6} y={part.y + 6} width={40} height={40} rx={6} fill="#2c313a" stroke="#4a4f57" strokeWidth={1.2} />
        <rect x={part.x + 12} y={part.y + (pressedRef ? 16 : 12)} width={28} height={pressedRef ? 24 : 28} rx={4}
          fill={pressedRef ? '#ab1f24' : '#3d434e'} stroke="#596070" strokeWidth={1}
          onPointerDown={e => {
            e.stopPropagation()
            setPressed(part.id, true)
            if (gpio != null && running) onInjectPin(gpio, 0)
          }}
          onPointerUp={e => {
            e.stopPropagation()
            setPressed(part.id, false)
            if (gpio != null && running) onInjectPin(gpio, null)
          }}
          onPointerLeave={() => {
            if (pressedRef) { setPressed(part.id, false); if (gpio != null && running) onInjectPin(gpio, null) }
          }}
          style={{ cursor: 'pointer' }} />
        <text x={part.x + 26} y={part.y + 50} textAnchor="middle" fontSize={6.5} fill="#6b7280" style={{ pointerEvents: 'none' }}>
          {gpio != null ? `→GPIO${gpio}` : 'nút'}
        </text>
        {renderPins(part)}
      </g>
    )
  }

  function renderBuzzer(part: CircuitPart) {
    const p = netLevel({ part: part.id, pin: '+' })
    const active = running && p === 1
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={part.x + 32} cy={part.y + 24} r={24} fill="#1c1f26" stroke={active ? '#f5a524' : '#4a4f57'} strokeWidth={active ? 2.5 : 1.2} />
        <circle cx={part.x + 32} cy={part.y + 24} r={7} fill={active ? '#f5a524' : '#4a4f57'} />
        {active && <>
          <path d={`M ${part.x + 52} ${part.y + 12} A 18 18 0 0 1 ${part.x + 52} ${part.y + 36}`} fill="none" stroke="#f5a524" strokeWidth={2} opacity={0.8} />
          <path d={`M ${part.x + 58} ${part.y + 6} A 28 28 0 0 1 ${part.x + 58} ${part.y + 42}`} fill="none" stroke="#f5a524" strokeWidth={2} opacity={0.45} />
        </>}
        <text x={part.x + 32} y={part.y + 54} textAnchor="middle" fontSize={6.5} fill="#6b7280">BUZZER</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderServo(part: CircuitPart) {
    const gpio = boardGpioFor(nets, { part: part.id, pin: 'SIG' })
    const lv = gpio != null ? pinStates[gpio] : null
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 26} width={80} height={36} rx={5} fill="#1f4e79" stroke="#3a6ea5" strokeWidth={1.2} />
        <rect x={part.x + 30} y={part.y + 12} width={36} height={18} rx={4} fill="#2a5f8f" stroke="#3a6ea5" />
        <g transform={`rotate(${lv === 1 ? 40 : lv === 0 ? -40 : 0} ${part.x + 48} ${part.y + 20})`} style={{ transition: 'rotate .18s' }}>
          <rect x={part.x + 44} y={part.y} width={8} height={26} rx={3} fill="#d5d8de" stroke="#9aa0a8" />
        </g>
        <text x={part.x + 48} y={part.y + 50} textAnchor="middle" fontSize={6.5} fill="#b8c9dd">SERVO·SIG{gpio != null ? `→GPIO${gpio}` : ''}</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderRgbLed(part: CircuitPart) {
    const r = netLevel({ part: part.id, pin: 'R' }) === 1
    const g = netLevel({ part: part.id, pin: 'G' }) === 1
    const b = netLevel({ part: part.id, pin: 'B' }) === 1
    const on = running && (r || g || b)
    const fill = on ? `rgb(${r ? 244 : 30},${g ? 200 : 30},${b ? 236 : 60})` : '#3a3f47'
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {on && <circle cx={part.x + 40} cy={part.y + 20} r={26} fill={fill} opacity={0.25} />}
        {[10, 30, 50, 70].map((dx, i) => <line key={i} x1={part.x + dx} y1={part.y + 42} x2={part.x + dx} y2={part.y + 58} stroke="#8a8f98" strokeWidth={2} />)}
        <circle cx={part.x + 40} cy={part.y + 22} r={19} fill={fill} stroke={on ? fill : '#4a4f57'} strokeWidth={1.4} />
        <text x={part.x + 40} y={part.y + 26} textAnchor="middle" fontSize={8} fill={on ? '#1c1f26' : '#8a8f98'} fontWeight={700}>RGB</text>
        {renderPins(part)}
      </g>
    )
  }

  // vị trí 7 đoạn trong khung 74x110: a,b,c,d,e,f,g → [x1,y1,x2,y2]
  const SEGS: [number, number, number, number][] = [
    [14, 12, 50, 12], [54, 16, 54, 48], [54, 62, 54, 98], [14, 102, 50, 102],
    [10, 62, 10, 98], [10, 16, 10, 48], [14, 55, 50, 55],
  ]
  function renderSeg7(part: CircuitPart) {
    const lit = running ? ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(p => netLevel({ part: part.id, pin: p }) === 1) : Array(7).fill(false)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 6} y={part.y + 6} width={62} height={100} rx={5} fill="#16181d" stroke="#4a4f57" strokeWidth={1.2} />
        {SEGS.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={part.x + x1} y1={part.y + y1} x2={part.x + x2} y2={part.y + y2}
            stroke={lit[i] ? '#f43f5e' : '#2c313a'} strokeWidth={5} strokeLinecap="round" />
        ))}
        {renderPins(part)}
      </g>
    )
  }

  function renderPir(part: CircuitPart) {
    const gpio = boardGpioFor(nets, { part: part.id, pin: 'OUT' })
    const active = !!pirBusy[part.id]
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 5} y={part.y + 30} width={60} height={34} rx={3} fill="#2c313a" stroke="#4a4f57" />
        <g transform={`translate(${part.x + 35},${part.y + 20})`}
          onPointerDown={e => {
            e.stopPropagation()
            if (gpio == null || !running) return
            onInjectPin(gpio, 1)
            setPirBusy(m => ({ ...m, [part.id]: true }))
            setTimeout(() => { onInjectPin(gpio, 0); setPirBusy(m => ({ ...m, [part.id]: false })) }, 2500)
          }}
          style={{ cursor: 'pointer' }}>
          <circle r={16} fill={active ? '#f5a524' : '#d5d8de'} stroke={active ? '#f5a524' : '#9aa0a8'} strokeWidth={1.5} />
          <circle cx={-5} cy={-3} r={4} fill="#1c1f26" opacity={0.35} />
          <circle cx={5} cy={-3} r={4} fill="#1c1f26" opacity={0.35} />
          <title>PIR — nhấn để giả lập chuyển động (OUT=HIGH ~2.5s)</title>
        </g>
        <text x={part.x + 35} y={part.y + 56} textAnchor="middle" fontSize={6.5} fill="#6b7280">PIR{gpio != null ? `→GPIO${gpio}` : ''}</text>
        {renderPins(part)}
      </g>
    )
  }

  const [pirBusy, setPirBusy] = useState<Record<string, boolean>>({})

  function renderRelay(part: CircuitPart) {
    const on = running && netLevel({ part: part.id, pin: 'IN' }) === 1
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={84} height={48} rx={5} fill="#1f4e79" stroke="#3a6ea5" strokeWidth={1.2} />
        <rect x={part.x + 12} y={part.y + 14} width={30} height={28} rx={2} fill={on ? '#f5a524' : '#2a5f8f'} stroke="#3a6ea5" />
        {/* tiếp điểm: COM nối NC (off) hay NO (on) */}
        <line x1={part.x + 52} y1={part.y + 30} x2={part.x + (on ? 76 : 76)} y2={part.y + (on ? 16 : 44)} stroke="#d5d8de" strokeWidth={2.4} />
        <circle cx={part.x + 76} cy={part.y + 16} r={2.6} fill={on ? '#22c55e' : '#4a4f57'} />
        <circle cx={part.x + 76} cy={part.y + 30} r={2.6} fill="#9aa0a8" />
        <circle cx={part.x + 76} cy={part.y + 44} r={2.6} fill={on ? '#4a4f57' : '#22c55e'} />
        <text x={part.x + 46} y={part.y + 52} textAnchor="middle" fontSize={6.5} fill="#b8c9dd">RELAY {on ? 'ON' : ''}</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderDcMotor(part: CircuitPart) {
    const in1 = netLevel({ part: part.id, pin: 'IN1' }) === 1
    const in2 = netLevel({ part: part.id, pin: 'IN2' }) === 1
    const en = netLevel({ part: part.id, pin: 'EN' }) !== 0
    const spin = running && en && (in1 !== in2)
    const dir = in1 ? '→' : '←'
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={part.x + 56} cy={part.y + 30} r={26} fill="#2c313a" stroke={spin ? '#00a57d' : '#4a4f57'} strokeWidth={spin ? 2.5 : 1.2} />
        <text x={part.x + 56} y={part.y + 35} textAnchor="middle" fontSize={14} fill={spin ? '#00a57d' : '#6b7280'}>
          {spin ? dir : 'M'}
        </text>
        <text x={part.x + 56} y={part.y + 66} textAnchor="middle" fontSize={6.5} fill="#6b7280">
          DC {!en ? '· EN off' : in1 === in2 ? '· hãm' : '· quay'}
        </text>
        {renderPins(part)}
      </g>
    )
  }

  function renderUltrasonic(part: CircuitPart) {
    const dist = Number(part.props.distance ?? 40)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 2} y={part.y + 4} width={92} height={44} rx={4} fill="#1f4e79" stroke="#3a6ea5" strokeWidth={1.2} />
        <circle cx={part.x + 22} cy={part.y + 26} r={13} fill="#b8c9dd" stroke="#3a6ea5" />
        <circle cx={part.x + 22} cy={part.y + 26} r={8} fill="#2a5f8f" />
        <circle cx={part.x + 74} cy={part.y + 26} r={13} fill="#b8c9dd" stroke="#3a6ea5" />
        <circle cx={part.x + 74} cy={part.y + 26} r={8} fill="#2a5f8f" />
        <foreignObject x={part.x + 26} y={part.y + 2} width={44} height={20}>
          <input type="range" min={2} max={200} value={dist} title={`${dist} cm`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, distance: Number(e.target.value) } } : q) })}
            style={{ width: 42, height: 8, accentColor: '#ab1f24' }} />
        </foreignObject>
        <text x={part.x + 48} y={part.y + 44} textAnchor="middle" fontSize={7} fill="#b8c9dd">{dist}cm</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderLdr(part: CircuitPart) {
    const lux = Number(part.props.lux ?? 500)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={part.x + 28} cy={part.y + 20} r={16} fill="#8e5b32" stroke="#5b3a1e" strokeWidth={1.4} />
        <path d={`M ${part.x + 18} ${part.y + 14} q 10 -6 20 0 q -10 6 -20 0`} fill="none" stroke="#f5a524" strokeWidth={1.6} />
        <foreignObject x={part.x + 2} y={part.y + 38} width={52} height={18}>
          <input type="range" min={0} max={1000} value={lux} title={`${lux} lux (hành vi — QEMU thiếu ADC)`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, lux: Number(e.target.value) } } : q) })}
            style={{ width: 50, height: 8, accentColor: '#ab1f24' }} />
        </foreignObject>
        <text x={part.x + 28} y={part.y + 55} textAnchor="middle" fontSize={6.5} fill="#6b7280">LDR {lux}lx·hành vi</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderPot(part: CircuitPart) {
    const v = Number(part.props.value ?? 50)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={part.x + 28} cy={part.y + 20} r={17} fill="#2c313a" stroke="#4a4f57" strokeWidth={1.4} />
        <line x1={part.x + 28} y1={part.y + 20}
          x2={part.x + 28 + 12 * Math.cos((v / 100) * Math.PI * 1.5 - Math.PI * 0.75)}
          y2={part.y + 20 + 12 * Math.sin((v / 100) * Math.PI * 1.5 - Math.PI * 0.75)}
          stroke="#f5a524" strokeWidth={2.4} strokeLinecap="round" />
        <foreignObject x={part.x + 2} y={part.y + 38} width={52} height={18}>
          <input type="range" min={0} max={100} value={v} title={`${v}% (hành vi — QEMU thiếu ADC)`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, value: Number(e.target.value) } } : q) })}
            style={{ width: 50, height: 8, accentColor: '#ab1f24' }} />
        </foreignObject>
        <text x={part.x + 28} y={part.y + 56} textAnchor="middle" fontSize={6.5} fill="#6b7280">POT {v}%·hành vi</text>
        {renderPins(part)}
      </g>
    )
  }

  // ---- Linh kiện rời & IC (GĐ4) ----
  const BAND_COLORS = ['#24262b', '#7a4522', '#e5484d', '#f08a24', '#f5d024', '#22a55e', '#3a6fd8', '#8b5cf6', '#9aa0a8', '#e8edf4']
  function resistorBands(ohms: number): [number, number, number] {
    if (ohms < 10) return [0, Math.round(ohms), 0]
    const exp = Math.floor(Math.log10(ohms)) - 1
    const sig = Math.round(ohms / Math.pow(10, exp))
    const d1 = Math.floor(sig / 10), d2 = sig % 10
    return [Math.min(9, Math.max(0, d1)), Math.min(9, Math.max(0, d2)), Math.min(9, Math.max(0, exp))]
  }
  function renderResistor(part: CircuitPart) {
    const ohms = Number(part.props.ohms ?? 330)
    const [d1, d2, mul] = resistorBands(ohms)
    const iMa = elec?.elemI.get(part.id)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <line x1={part.x} y1={part.y + 12} x2={part.x + 8} y2={part.y + 12} stroke="#8a8f98" strokeWidth={2} />
        <line x1={part.x + 56} y1={part.y + 12} x2={part.x + 64} y2={part.y + 12} stroke="#8a8f98" strokeWidth={2} />
        <rect x={part.x + 8} y={part.y + 4} width={48} height={16} rx={7} fill="#d9c9a3" stroke="#a08c62" strokeWidth={1} />
        {[d1, d2, mul, 9].map((b, i) => (
          <rect key={i} x={part.x + 16 + i * 8} y={part.y + 4} width={4} height={16} fill={BAND_COLORS[b]} />
        ))}
        <text x={part.x + 32} y={part.y + 33} textAnchor="middle" fontSize={6.5} fill="#6b7280">
          {ohms >= 1000 ? `${ohms / 1000}kΩ` : `${ohms}Ω`}{iMa != null && running ? ` ${iMa.toFixed(1)}mA` : ''}
        </text>
        {renderPins(part)}
      </g>
    )
  }
  function renderCapacitor(part: CircuitPart) {
    const uf = Number(part.props.uf ?? 100)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <line x1={part.x + 12} y1={part.y + 20} x2={part.x + 12} y2={part.y + 38} stroke="#8a8f98" strokeWidth={2} />
        <line x1={part.x + 28} y1={part.y + 20} x2={part.x + 28} y2={part.y + 38} stroke="#8a8f98" strokeWidth={2} />
        <rect x={part.x + 6} y={part.y + 6} width={28} height={14} rx={3} fill="#1f4e79" stroke="#3a6ea5" />
        <line x1={part.x + 15} y1={part.y + 6} x2={part.x + 15} y2={part.y + 20} stroke="#b8c9dd" strokeWidth={2} />
        <line x1={part.x + 25} y1={part.y + 6} x2={part.x + 25} y2={part.y + 20} stroke="#b8c9dd" strokeWidth={2.6} />
        <text x={part.x + 20} y={part.y + 32} textAnchor="middle" fontSize={6.5} fill="#6b7280">{uf}µF</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderTransistor(part: CircuitPart) {
    const on = running && (elec?.transistorOn.get(part.id) ?? false)
    const npn = part.type === 'transistor-npn'
    const iMa = elec?.elemI.get(`${part.id}:ce`)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {[12, 28, 44].map(dx => <line key={dx} x1={part.x + dx} y1={part.y + 42} x2={part.x + dx} y2={part.y + 64} stroke="#8a8f98" strokeWidth={2} />)}
        <path d={`M ${part.x + 8} ${part.y + 42} L ${part.x + 8} ${part.y + 14} A 20 20 0 0 1 ${part.x + 48} ${part.y + 14} L ${part.x + 48} ${part.y + 42} Z`}
          fill={on ? '#1f4e79' : '#24262b'} stroke={on ? '#00a57d' : '#4a4f57'} strokeWidth={on ? 2 : 1.2} />
        <text x={part.x + 28} y={part.y + 28} textAnchor="middle" fontSize={9} fontWeight={700} fill={on ? '#00a57d' : '#8a8f98'}>{npn ? 'NPN' : 'PNP'}</text>
        <text x={part.x + 28} y={part.y + 38} textAnchor="middle" fontSize={6} fill="#6b7280">{npn ? 'S8050' : 'S8550'}</text>
        {on && <circle cx={part.x + 46} cy={part.y + 18} r={4} fill="#00a57d" />}
        <text x={part.x + 28} y={part.y + 56} textAnchor="middle" fontSize={6} fill="#6b7280">
          {on ? `ON${iMa != null ? ` ${iMa.toFixed(1)}mA` : ''}` : 'off'} E·B·C
        </text>
        {renderPins(part)}
      </g>
    )
  }
  function renderDiode(part: CircuitPart) {
    const iMa = elec?.elemI.get(part.id)
    const conducting = running && (iMa ?? 0) > 0.05
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <line x1={part.x} y1={part.y + 12} x2={part.x + 16} y2={part.y + 12} stroke="#8a8f98" strokeWidth={2} />
        <line x1={part.x + 40} y1={part.y + 12} x2={part.x + 56} y2={part.y + 12} stroke="#8a8f98" strokeWidth={2} />
        <rect x={part.x + 16} y={part.y + 5} width={24} height={14} rx={3} fill={conducting ? '#8a2020' : '#2c1215'} stroke={conducting ? '#e5484d' : '#4a3038'} />
        <rect x={part.x + 34} y={part.y + 5} width={4} height={14} fill="#c9cdd4" />
        <text x={part.x + 28} y={part.y + 32} textAnchor="middle" fontSize={6.5} fill="#6b7280">
          1N4007{iMa != null && running ? ` ${iMa.toFixed(1)}mA` : ''}
        </text>
        {renderPins(part)}
      </g>
    )
  }
  function renderNtc(part: CircuitPart) {
    const t = Number(part.props.temp ?? 25)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <line x1={part.x + 12} y1={part.y + 22} x2={part.x + 12} y2={part.y + 44} stroke="#8a8f98" strokeWidth={2} />
        <line x1={part.x + 32} y1={part.y + 22} x2={part.x + 32} y2={part.y + 44} stroke="#8a8f98" strokeWidth={2} />
        <circle cx={part.x + 22} cy={part.y + 12} r={11} fill={t > 60 ? '#a34a24' : t < 10 ? '#2a5f8f' : '#4a6b42'} stroke="#4a4f57" strokeWidth={1.2} />
        <foreignObject x={part.x - 2} y={part.y + 26} width={50} height={18}>
          <input type="range" min={-20} max={120} value={t} title={`${t}°C — NTC đổi trở kháng thật trong solver`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, temp: Number(e.target.value) } } : q) })}
            style={{ width: 48, height: 8, accentColor: '#ab1f24' }} />
        </foreignObject>
        <text x={part.x + 22} y={part.y + 58} textAnchor="middle" fontSize={6.5} fill="#6b7280">NTC {t}°C</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderHc595(part: CircuitPart) {
    const q = ic595?.get(part.id) ?? 0
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 6} width={104} height={98} rx={5} fill="#16181d" stroke="#4a4f57" strokeWidth={1.2} />
        <path d={`M ${part.x + 54} ${part.y + 6} a 6 6 0 0 0 12 0`} fill="#2c313a" stroke="#4a4f57" />
        <text x={part.x + 60} y={part.y + 24} textAnchor="middle" fontSize={9} fontWeight={700} fill="#c9cdd4" fontFamily="monospace">74HC595</text>
        <text x={part.x + 60} y={part.y + 34} textAnchor="middle" fontSize={6} fill="#6b7280">SHIFT REG</text>
        {/* 8 LED nhị phân hiển thị thanh ghi */}
        {Array.from({ length: 8 }, (_, i) => (
          <circle key={i} cx={part.x + 20 + i * 10.5} cy={part.y + 48} r={3.4}
            fill={(q >> (7 - i)) & 1 ? '#00a57d' : '#2c313a'} stroke="#4a4f57" strokeWidth={0.8} />
        ))}
        <text x={part.x + 60} y={part.y + 62} textAnchor="middle" fontSize={6.5} fill="#6b7280" fontFamily="monospace">
          Q=0x{q.toString(16).toUpperCase().padStart(2, '0')}
        </text>
        {renderPins(part)}
      </g>
    )
  }
  function renderL293d(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 10} y={part.y + 8} width={110} height={80} rx={5} fill="#16181d" stroke="#4a4f57" strokeWidth={1.2} />
        <path d={`M ${part.x + 58} ${part.y + 8} a 7 7 0 0 0 14 0`} fill="#2c313a" stroke="#4a4f57" />
        <text x={part.x + 65} y={part.y + 40} textAnchor="middle" fontSize={10} fontWeight={700} fill="#c9cdd4" fontFamily="monospace">L293D</text>
        <text x={part.x + 65} y={part.y + 52} textAnchor="middle" fontSize={6.5} fill="#6b7280">H-BRIDGE ×2</text>
        {renderPins(part)}
      </g>
    )
  }

  // mã NEC của remote 21 nút phổ biến (Car MP3 remote)
  const IR_BUTTONS: [string, number][] = [
    ['PWR', 0xFFA25D], ['MODE', 0xFF629D], ['VOL+', 0xFF906F], ['VOL−', 0xFFA857],
    ['1', 0xFF30CF], ['2', 0xFF18E7], ['3', 0xFF7A85], ['4', 0xFF10EF],
    ['5', 0xFF38C7], ['6', 0xFF5AA5], ['7', 0xFF42BD], ['8', 0xFF4AB5],
  ]
  const [irFlash, setIrFlash] = useState<string | null>(null)

  function renderIrReceiver(part: CircuitPart) {
    const gpio = boardGpioFor(nets, { part: part.id, pin: 'OUT' })
    const receiving = irFlash === part.id
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 12} width={36} height={22} rx={3} fill="#1c1f26" stroke={receiving ? '#e5484d' : '#4a4f57'} strokeWidth={receiving ? 2 : 1.2} />
        <circle cx={part.x + 22} cy={part.y + 12} r={7} fill="#2a2e36" stroke={receiving ? '#e5484d' : '#4a4f57'} />
        {receiving && <circle cx={part.x + 22} cy={part.y + 12} r={12} fill="none" stroke="#e5484d" strokeWidth={1.5} opacity={0.6} />}
        <text x={part.x + 22} y={part.y + 42} textAnchor="middle" fontSize={6} fill="#6b7280">IR{gpio != null ? `→GPIO${gpio}` : ''}</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderIrRemote(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 4} width={48} height={112} rx={8} fill="#24262b" stroke="#4a4f57" strokeWidth={1.2} />
        <circle cx={part.x + 32} cy={part.y + 10} r={4} fill="#e5484d" opacity={0.9} />
        {IR_BUTTONS.map(([label, code], i) => {
          const bx = part.x + 15 + (i % 3) * 12
          const by = part.y + 20 + Math.floor(i / 3) * 16
          return (
            <g key={label} transform={`translate(${bx},${by})`}
              onPointerDown={e => {
                e.stopPropagation()
                onIrRemote?.(code)
                const rx = doc.parts.find(p => p.type === 'ir-receiver')
                if (rx) { setIrFlash(rx.id); setTimeout(() => setIrFlash(null), 400) }
              }}
              style={{ cursor: 'pointer' }}>
              <rect width={10} height={11} rx={2.5} fill="#343942" stroke="#4a4f57" strokeWidth={0.6} />
              <text x={5} y={8} textAnchor="middle" fontSize={4.5} fill="#c9cdd4" fontFamily="monospace">{label}</text>
            </g>
          )
        })}
        <text x={part.x + 32} y={part.y + 112} textAnchor="middle" fontSize={6} fill="#6b7280">REMOTE NEC</text>
      </g>
    )
  }

  function renderRfidReader(part: CircuitPart) {
    const tapped = !!rfidHit[part.id]
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 6} y={part.y + 6} width={84} height={98} rx={5} fill="#1f4e79" stroke={tapped ? '#f5a524' : '#3a6ea5'} strokeWidth={tapped ? 2.5 : 1.2} />
        {[0, 1, 2, 3].map(i => <rect key={i} x={part.x + 16 + i * 6} y={part.y + 16 + i * 6} width={64 - i * 12} height={64 - i * 12} rx={4} fill="none" stroke={tapped ? '#f5a524' : '#3a6ea5'} strokeWidth={1} opacity={0.8} />)}
        <text x={part.x + 48} y={part.y + 52} textAnchor="middle" fontSize={7} fill="#b8c9dd">RC522</text>
        {tapped && <text x={part.x + 48} y={part.y + 60} textAnchor="middle" fontSize={5.5} fill="#f5a524">TAG</text>}
        {renderPins(part)}
      </g>
    )
  }

  const [rfidHit, setRfidHit] = useState<Record<string, boolean>>({})
  function renderRfidCard(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 6} width={76} height={40} rx={4} fill="#f4f1ea" stroke="#c9c4b8" strokeWidth={1.2} />
        <rect x={part.x + 10} y={part.y + 12} width={14} height={10} rx={1.5} fill="#f5a524" stroke="#b07a1a" />
        <text x={part.x + 48} y={part.y + 28} textAnchor="middle" fontSize={6.5} fill="#5b5243" fontFamily="monospace">{String(part.props.uid ?? 'A1B2C3D4')}</text>
        <text x={part.x + 48} y={part.y + 38} textAnchor="middle" fontSize={5} fill="#8a8272">kéo lại gần đầu đọc để quẹt</text>
      </g>
    )
  }

  const KEYS = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D']
  function renderKeypad(part: CircuitPart) {
    const pressedKey = keyDown[part.id]
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 8} width={152} height={174} rx={8} fill="#22252c" stroke="#4a4f57" strokeWidth={1.2} />
        {KEYS.map((k, i) => {
          const cx = part.x + 24 + (i % 4) * 34
          const cy = part.y + 24 + Math.floor(i / 4) * 40
          const down = pressedKey === k
          const row = `R${Math.floor(i / 4) + 1}`, col = `C${(i % 4) + 1}`
          return (
            <g key={k} transform={`translate(${cx},${cy})`}
              onPointerDown={e => { e.stopPropagation(); setKeyDown(part.id, k); onKeypad({ part: part.id, row, col }, true) }}
              onPointerUp={e => { e.stopPropagation(); setKeyDown(part.id, false); onKeypad({ part: part.id, row, col }, false) }}
              onPointerLeave={() => { if (pressedKey === k) { setKeyDown(part.id, false); onKeypad({ part: part.id, row, col }, false) } }}
              style={{ cursor: 'pointer' }}>
              <rect width={26} height={30} rx={4} y={down ? 2 : 0} fill={down ? '#ab1f24' : '#343942'} stroke="#4a4f57" />
              <text x={13} y={down ? 21 : 19} textAnchor="middle" fontSize={11} fill={down ? '#fff' : '#c9cdd4'} fontFamily="monospace">{k}</text>
            </g>
          )
        })}
        {renderPins(part)}
      </g>
    )
  }

  function renderPart(part: CircuitPart) {
    switch (part.type) {
      case 'esp32-devkit': return renderBoard(part)
      case 'led': return renderLed(part)
      case 'button': return renderButton(part)
      case 'buzzer': return renderBuzzer(part)
      case 'servo': return renderServo(part)
      case 'keypad': return renderKeypad(part)
      case 'rgb-led': return renderRgbLed(part)
      case 'seg7': return renderSeg7(part)
      case 'pir': return renderPir(part)
      case 'relay': return renderRelay(part)
      case 'dc-motor': return renderDcMotor(part)
      case 'ultrasonic': return renderUltrasonic(part)
      case 'ldr': return renderLdr(part)
      case 'pot': return renderPot(part)
      case 'resistor': return renderResistor(part)
      case 'capacitor': return renderCapacitor(part)
      case 'transistor-npn': case 'transistor-pnp': return renderTransistor(part)
      case 'diode': return renderDiode(part)
      case 'ntc': return renderNtc(part)
      case 'hc595': return renderHc595(part)
      case 'l293d': return renderL293d(part)
      case 'ir-receiver': return renderIrReceiver(part)
      case 'ir-remote': return renderIrRemote(part)
      case 'rfid-reader': return renderRfidReader(part)
      case 'rfid-card': return renderRfidCard(part)
      default:
        return (
          <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)}>
            <rect x={part.x} y={part.y} width={60} height={40} rx={6} fill="#2c313a" stroke="#4a4f57" />
            <text x={part.x + 30} y={part.y + 24} textAnchor="middle" fontSize={8} fill="#8a8f98">{part.type}</text>
            {renderPins(part)}
          </g>
        )
    }
  }

  const pendPos = pending ? pinPos(doc, pending) : null

  return (
    <svg ref={svgRef} viewBox="0 0 1200 720" className="h-full w-full select-none"
      onPointerMove={onMove} onPointerUp={onUp} onClick={() => setMenu(null)}
      style={{ background: 'radial-gradient(#d0d3d9 1.4px, transparent 1.4px) 0 0/22px 22px, var(--color-paper-50, #f6f5f1)' }}>
      {doc.wires.map(w => {
        const a = pinPos(doc, w.a), b = pinPos(doc, w.b)
        if (!a || !b) return null
        const mx = (a.x + b.x) / 2
        return (
          <g key={w.id}>
            <path d={`M ${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`}
              fill="none" stroke={w.color ?? '#5d9cec'} strokeWidth={5} strokeLinecap="round" opacity={0.25}
              style={{ pointerEvents: 'stroke', cursor: 'context-menu' }}
              onContextMenu={e => onCtx(e, 'wire', w.id)} />
            <path d={`M ${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`}
              fill="none" stroke={w.color ?? '#5d9cec'} strokeWidth={2.4} strokeLinecap="round"
              style={{ pointerEvents: 'none' }} />
            <circle cx={a.x} cy={a.y} r={3} fill={w.color ?? '#5d9cec'} />
            <circle cx={b.x} cy={b.y} r={3} fill={w.color ?? '#5d9cec'} />
          </g>
        )
      })}
      {pending && pendPos && cursor && (
        <path d={`M ${pendPos.x} ${pendPos.y} C ${(pendPos.x + cursor.x) / 2} ${pendPos.y}, ${(pendPos.x + cursor.x) / 2} ${cursor.y}, ${cursor.x} ${cursor.y}`}
          fill="none" stroke="#f5a524" strokeWidth={2} strokeDasharray="6 4" />
      )}
      {doc.parts.map(renderPart)}
      {!doc.parts.length && (
        <text x={600} y={360} textAnchor="middle" fontSize={14} fill="#8a8f98">
          Chọn linh kiện ở thanh bên để bắt đầu ráp mạch
        </text>
      )}
      {hoverPin && (
        <g transform={`translate(${Math.min(hoverPin.x + 12, 1120)},${Math.max(hoverPin.y - 30, 8)})`} style={{ pointerEvents: 'none' }}>
          <rect width={hoverPin.v != null ? 128 : 96} height={18} rx={4} fill="#24262b" opacity={0.92} />
          <text x={7} y={12.5} fontSize={8.5} fill="#e8edf4" fontFamily="monospace">
            {hoverPin.label}{hoverPin.v != null ? ` · ${hoverPin.v.toFixed(2)}V` : ''}
          </text>
        </g>
      )}
      <text x={1196} y={712} textAnchor="end" fontSize={8.5} fill="#a8adb8" style={{ pointerEvents: 'none' }}>
        kéo từ chân này sang chân khác = nối dây · chuột phải = xóa · kéo linh kiện = di chuyển
      </text>
      {menu && (
        <foreignObject x={Math.min(menu.x, 1050)} y={menu.y} width={150} height={40}>
          <button onClick={doDelete}
            className={cx('w-full rounded-md border border-app bg-card px-3 py-2 text-left text-[12px] text-dntu-600 shadow-lg hover:bg-app')}>
            Xóa {menu.kind === 'wire' ? 'dây nối' : 'linh kiện'}
          </button>
        </foreignObject>
      )}
    </svg>
  )
}
