// Canvas mạch SVG: vẽ ESP32 + linh kiện + dây nối, tương tác nối dây/kéo/nhấn nút.
import { useMemo, useRef, useState, type PointerEvent, type MouseEvent } from 'react'
import { cx } from '../../lib/utils'
import {
  buildNets, boardGpioFor, netOf, newId, partDef, pinPos, WIRE_COLORS, adcChannelOf,
  type CircuitDoc, type CircuitPart, type CircuitPin, type PinDef,
} from './iotModel'
import type { ElecResult } from './circuitSim'
import type { DevTarget } from './simSpec'

interface Props {
  doc: CircuitDoc
  pinStates: Record<number, number>   // gpio -> 0|1 (từ pin socket QEMU)
  running: boolean
  onChange: (doc: CircuitDoc) => void
  onInjectPin: (gpio: number, level: number | null) => void
  onKeypad: (ref: { part: string; row: string; col: string }, down: boolean) => void
  onIrRemote?: (code: number) => void        // bấm nút remote → phát khung NEC
  onRfidTap?: (cardId: string, uid: string) => void  // thẻ chạm đầu đọc
  onPinCommand?: (cmd: string) => void       // lệnh pin socket thô: adc/dht/i2cset/rfid…
  elec?: ElecResult | null                   // kết quả mô phỏng điện (áp/dòng nets)
  ic595?: Map<string, number>                // 74HC595: partId -> thanh ghi Q đang latch
  dev?: Record<string, unknown>              // trạng thái slave: disp:/lcd:/mtx:/rfid:<idx>
  pwm?: Record<number, { freq: number; duty: number }>  // gpio → {freq Hz, duty 0..1} (route+pwm events)
  devMap?: Map<string, DevTarget>            // partId → {kind,idx} của slave QEMU
  probeMode?: boolean                        // đồng hồ: click chân = que đo, không nối dây
  probeA?: CircuitPin | null
  probeB?: CircuitPin | null
  onProbePin?: (ref: CircuitPin) => void
  readOnly?: boolean                         // share view: không kéo/nối/xóa
}

const LED_COLORS: Record<string, { on: string; dim: string }> = {
  red: { on: '#f43f5e', dim: '#7f1d2b' },
  green: { on: '#22c55e', dim: '#14532d' },
  blue: { on: '#5d9cec', dim: '#1e3a5f' },
  yellow: { on: '#f5a524', dim: '#713f12' },
}

export function CircuitCanvas({ doc, pinStates, running, onChange, onInjectPin, onKeypad, onIrRemote, onRfidTap, onPinCommand, elec, ic595, dev, pwm, devMap, probeMode, probeA, probeB, onProbePin, readOnly }: Props) {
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
    if (readOnly) return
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
    if (readOnly) return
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
    if (readOnly) return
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
          {/* lỗ mạ vàng: vành annular + lỗ tối, màu trạng thái phát ra từ lỗ */}
          {st === 1 && <circle r={7.5} fill="#00a57d" opacity={0.3} data-pin="1" />}
          <circle r={pin.gpio != null ? 5 : 4.5} data-pin="1"
            fill="#0a0c0f"
            stroke={pa ? '#e5484d' : pb ? '#1c1f26' : pending && pending.part === part.id && pending.pin === pin.id ? '#f5a524' : 'url(#gold)'}
            strokeWidth={pa || pb || (pending && pending.part === part.id && pending.pin === pin.id) ? 2 : 1.4} />
          <circle r={2.1} data-pin="1"
            fill={st === 1 ? '#00d89e' : st === 0 ? '#16181d' : pin.role === 'gnd' ? '#1c1f26' : pin.role === 'pwr' ? '#ab1f24' : '#4a5058'} />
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
        {/* PCB đen: solder mask + hatch vân mạch + sheen */}
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={6} fill="url(#pcbBlack)" stroke="#39414c" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={6} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={6} fill="url(#sheen)" style={{ pointerEvents: 'none' }} />
        {/* lỗ bắt vít 4 góc —   +  */}
        {[[mx - 4, my + 8], [mx + w + 4, my + 8], [mx - 4, my + h - 8], [mx + w + 4, my + h - 8]].map(([hx, hy], i) => (
          <g key={i}>
            <circle cx={hx} cy={hy} r={4.4} fill="#0a0c0f" stroke="url(#gold)" strokeWidth={1.3} />
            <circle cx={hx} cy={hy} r={2} fill="#0a0c0f" />
          </g>
        ))}
        {/* cổng USB micro hình thang, miệng hình thang ngược */}
        <path d={`M ${mx + w / 2 - 24} ${my - 11} h 48 l -3 21 h -42 Z`} fill="url(#metal)" stroke="#6b7280" />
        <path d={`M ${mx + w / 2 - 17} ${my - 7} h 34 l -2.5 13 h -29 Z`} fill="#20242b" />
        <path d={`M ${mx + w / 2 - 12} ${my - 3.5} h 24 l -1.5 7 h -21 Z`} fill="#0b0d10" />
        <path d={`M ${mx + w / 2 - 9} ${my - 3} h 18 l -1 4.5 h -16 Z`} fill="#8a8272" />
        {/* nút BOOT (trái) / EN (phải) — thân bạc + núm đen */}
        {[mx + w / 2 - 54, mx + w / 2 + 37].map((bx, i) => (
          <g key={i}>
            <rect x={bx} y={my - 7} width={17} height={17} rx={2.5} fill="url(#metal)" stroke="#8a8f98" />
            <rect x={bx + 3.5} y={my - 3.5} width={10} height={10} rx={2} fill="#22262d" stroke="#000" strokeWidth={0.5} />
            <text x={bx + 8.5} y={my + 18} textAnchor="middle" fontSize={5.5} fill="#8a8f98">{i === 0 ? 'BOOT' : 'EN'}</text>
          </g>
        ))}
        {/* ăng-ten serpentine mảnh trên đỉnh board */}
        {[0, 1, 2, 3].map(i => (
          <path key={i} d={`M ${mx + 52 + i * 24} ${my + 14} h 14 v 5 h -14 v 5 h 14 v 5 h -14 v 5 h 14`}
            fill="none" stroke="url(#copper)" strokeWidth={1.6} opacity={0.9} />
        ))}
        <rect x={mx + 48} y={my + 12} width={104} height={26} fill="none" stroke="#4a4f57" strokeWidth={0.5} strokeDasharray="3 3" opacity={0.6} />
        {/* nắp shield ESP32-WROOM:  +  */}
        <rect x={mx + 42} y={my + 48} width={w - 84} height={96} rx={2} fill="url(#metal)" stroke="#7d8390" strokeWidth={1.2} />
        <rect x={mx + 46} y={my + 52} width={w - 92} height={88} rx={1} fill="none" stroke="#9aa0a8" strokeWidth={0.6} opacity={0.7} />
        <line x1={mx + 46} y1={my + 98} x2={mx + 130} y2={my + 98} stroke="#9aa0a8" strokeWidth={0.6} opacity={0.7} />
        <text x={mx + w / 2} y={my + 88} textAnchor="middle" fontSize={11} fontWeight={700} fill="#3a4048" fontFamily="monospace">ESP32</text>
        <text x={mx + w / 2} y={my + 100} textAnchor="middle" fontSize={6} fill="#5c6470" fontFamily="monospace">WROOM-32</text>
        <text x={mx + w / 2} y={my + 134} textAnchor="middle" fontSize={5} fill="#7d8390" fontFamily="monospace">ESPRESSIF</text>
        {/* rail header nhựa đen 2 bên (ô vuông quanh lỗ pin) */}
        <rect x={mx - 9} y={my + 58} width={18} height={h - 74} rx={2} fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.8} />
        <rect x={mx + w - 9} y={my + 58} width={18} height={h - 74} rx={2} fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.8} />
        {def.pins.map(pin => (
          <rect key={'cell' + pin.id} x={mx + pin.dx - 7} y={my + pin.dy - 8} width={14} height={16}
            fill="none" stroke="#1e232b" strokeWidth={0.8} />
        ))}
        {/* LED PWR đỏ + LED xanh GPIO2 */}
        <circle cx={mx + w / 2 + 62} cy={my + 160} r={3} fill={running ? '#e5484d' : '#4a3038'} />
        {running && <circle cx={mx + w / 2 + 62} cy={my + 160} r="7" fill="#e5484d" opacity="0.25" />}
        <text x={mx + w / 2 + 62} y={my + 172} textAnchor="middle" fontSize={5} fill="#6b7280">PWR</text>
        {led2 && <circle cx={mx + w / 2 - 62} cy={my + 160} r={9} fill="#4d8fe5" opacity={0.35} />}
        <circle cx={mx + w / 2 - 62} cy={my + 160} r={3} fill={led2 ? '#4d8fe5' : '#26313d'} />
        <text x={mx + w / 2 - 62} y={my + 172} textAnchor="middle" fontSize={5} fill="#6b7280">IO2</text>
        {/* IC driver USB-UART CP2102: thân QFN + pad 4 cạnh */}
        <rect x={mx + w / 2 - 30} y={my + 200} width={60} height={24} rx={2} fill="#1a1e24" stroke="#3a4048" />
        {[-30, 30].map(sx => [204, 212, 220].map(yy => (
          <line key={sx + '-' + yy} x1={mx + w / 2 + sx} y1={my + yy} x2={mx + w / 2 + sx + (sx < 0 ? -6 : 6)} y2={my + yy} stroke="#8a8f98" strokeWidth={1.4} />
        )))}
        {[204, 220].map(yy => [-18, -6, 6, 18].map(sx => (
          <line key={yy + '-' + sx} x1={mx + w / 2 + sx} y1={my + yy + (yy === 204 ? -4 : 4)} x2={mx + w / 2 + sx} y2={my + yy} stroke="#8a8f98" strokeWidth={1.3} />
        )))}
        <circle cx={mx + w / 2 - 24} cy={my + 206} r={1.4} fill="#4a5058" />
        <text x={mx + w / 2} y={my + 215} textAnchor="middle" fontSize={6.5} fill="#7d8fa6" fontFamily="monospace">CP2102</text>
        {/* thạch anh + ổn áp AMS1117 + vài linh kiện SMD */}
        <rect x={mx + w / 2 - 14} y={my + 234} width={28} height={11} rx={2.5} fill="url(#metal)" stroke="#8a8f98" />
        <rect x={mx + w / 2 - 14} y={my + 234} width={28} height={4} rx={1.5} fill="#eceff4" opacity={0.6} />
        <rect x={mx + w / 2 - 52} y={my + 240} width={16} height={10} rx={1.5} fill="#22262d" stroke="#3a4048" />
        <rect x={mx + w / 2 - 52} y={my + 235} width={16} height={5} fill="url(#metal)" stroke="#8a8f98" strokeWidth={0.6} />
        {[[-70, 168], [-64, 176], [66, 168], [58, 176], [-78, 158]].map(([sx, sy], i) => (
          <rect key={i} x={mx + w / 2 + sx} y={my + sy} width={5} height={3} rx={0.6} fill="#3a4048" stroke="#22262d" strokeWidth={0.4} />
        ))}
        {/* hàng pad mạ vàng dưới mỗi chân (lỗ hàn header) */}
        {def.pins.map(pin => (
          <g key={'pad' + pin.id}>
            <circle cx={mx + pin.dx} cy={my + pin.dy} r={6.8} fill="#0a0c0f" stroke="url(#gold)" strokeWidth={1.4} />
            <circle cx={mx + pin.dx} cy={my + pin.dy} r={2.8} fill="#05070a" />
          </g>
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
        {/* chân: anode dài hơn cathode (đúng thật) */}
        <line x1={part.x + 12} y1={part.y + 38} x2={part.x + 12} y2={part.y + 64} stroke="#9aa0a8" strokeWidth={1.8} />
        <line x1={part.x + 32} y1={part.y + 34} x2={part.x + 32} y2={part.y + 64} stroke="#9aa0a8" strokeWidth={1.8} />
        {/* vành đế */}
        <rect x={part.x + 7} y={part.y + 33} width={30} height={6.5} rx={2} fill={lit ? (burn ? '#ff6b35' : c.on) : c.dim} stroke="#4a4f57" strokeWidth={0.7} />
        {/* thân epoxy: trụ + đầu bán cầu */}
        <path d={`M ${part.x + 9} ${part.y + 36} L ${part.x + 9} ${part.y + 30} A 13 13 0 0 1 ${part.x + 35} ${part.y + 30} L ${part.x + 35} ${part.y + 34} Z`}
          fill={lit ? (burn ? '#ff6b35' : c.on) : c.dim} stroke={lit ? (burn ? '#ff6b35' : c.on) : '#4a4f57'} strokeWidth={1} filter={lit ? undefined : 'url(#sh)'} />
        {/* lõi phản quang (anvil cup + post) nhìn xuyên vỏ */}
        <path d={`M ${part.x + 17} ${part.y + 34} L ${part.x + 20.5} ${part.y + 21} L ${part.x + 26} ${part.y + 21} L ${part.x + 28.5} ${part.y + 34} Z`}
          fill="#ffffff" opacity={lit ? 0.3 : 0.16} />
        <rect x={part.x + 13.5} y={part.y + 24} width={2.6} height={10} rx={1} fill="#ffffff" opacity={lit ? 0.28 : 0.14} />
        {/* specular + rim trong suốt */}
        <ellipse cx={part.x + 17} cy={part.y + 14} rx={3.6} ry={5.8} fill="#ffffff" opacity={lit ? 0.65 : 0.4} />
        <path d={`M ${part.x + 9} ${part.y + 36} L ${part.x + 9} ${part.y + 30} A 13 13 0 0 1 ${part.x + 35} ${part.y + 30} L ${part.x + 35} ${part.y + 34} Z`}
          fill="url(#ledLens)" opacity={lit ? 0.35 : 0.5} />
        <line x1={part.x + 33.5} y1={part.y + 26} x2={part.x + 33.5} y2={part.y + 35} stroke="#000" strokeWidth={0.9} opacity={0.25} />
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
        {/* nút nhấn 4 chân: thân + núm tròn */}
        {[[4, 4], [42, 4], [4, 42], [42, 42]].map(([lx, ly], i) => (
          <rect key={i} x={part.x + lx} y={part.y + ly} width={6} height={6} rx={1} fill="#9aa0a8" />
        ))}
        <rect x={part.x + 6} y={part.y + 6} width={40} height={40} rx="5" fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 9} y={part.y + 9} width={34} height={34} rx={3} fill="none" stroke="#1a1d23" strokeWidth={1.6} />
        <rect x={part.x + 6} y={part.y + 6} width={40} height={40} rx={5} fill="none" stroke="#000" strokeWidth={0.5} opacity={0.4} />
        <rect x={part.x + 15} y={part.y + (pressedRef ? 18 : 15)} width={22} height={pressedRef ? 20 : 22} rx={11}
          fill={pressedRef ? '#ab1f24' : 'url(#knob)'} stroke={pressedRef ? '#7a1519' : '#000'} strokeWidth={1}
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
    const pw = pwmOf({ part: part.id, pin: '+' })
    const active = running && (p === 1 || (pw && pw.duty > 0.01))
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* loa piezo: vành nhựa + đĩa đồng + lỗ thoát âm */}
        <circle cx={part.x + 32} cy={part.y + 24} r={24} fill="url(#plastic)" stroke={active ? '#f5a524' : '#4a4f57'} strokeWidth={active ? 2.5 : 1.4} filter="url(#sh)" />
        <circle cx={part.x + 32} cy={part.y + 24} r={19} fill="url(#metal)" stroke="#6b7280" strokeWidth={0.8} />
        <circle cx={part.x + 32} cy={part.y + 24} r={13.5} fill="#14171c" />
        <circle cx={part.x + 32} cy={part.y + 24} r={6.5} fill={active ? '#f5a524' : '#05070a'} stroke="#343942" strokeWidth={0.8} />
        {active && <circle cx={part.x + 32} cy={part.y + 24} r={3} fill="#b07a1a" />}
        <text x={part.x + 32} y={part.y + 47} textAnchor="middle" fontSize={5} fill="#6b7280" fontFamily="monospace">+</text>
        {active && <>
          <path d={`M ${part.x + 52} ${part.y + 12} A 18 18 0 0 1 ${part.x + 52} ${part.y + 36}`} fill="none" stroke="#f5a524" strokeWidth={2} opacity={0.8} />
          <path d={`M ${part.x + 58} ${part.y + 6} A 28 28 0 0 1 ${part.x + 58} ${part.y + 42}`} fill="none" stroke="#f5a524" strokeWidth={2} opacity={0.45} />
        </>}
        <text x={part.x + 32} y={part.y + 54} textAnchor="middle" fontSize={6.5} fill="#6b7280">
          BUZZER{pw && pw.duty > 0.01 ? ` ${Math.round(pw.freq)}Hz` : ''}
        </text>
        {renderPins(part)}
      </g>
    )
  }

  function renderServo(part: CircuitPart) {
    const gpio = boardGpioFor(nets, { part: part.id, pin: 'SIG' })
    const lv = gpio != null ? pinStates[gpio] : null
    const pw = pwmOf({ part: part.id, pin: 'SIG' })
    // PWM thật: 50Hz + duty 2.5%..12.5% → 0..180° (LED permille → duty = pm/1000)
    let angle = lv === 1 ? 40 : lv === 0 ? -40 : 0
    if (pw && pw.freq >= 40 && pw.freq <= 400) {
      const us = pw.duty * (1_000_000 / pw.freq)
      angle = Math.max(-90, Math.min(90, ((us - 500) / 2000) * 180 - 90))
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* 3-   */}
        <path d={`M ${part.x + 26} ${part.y + 60} q -2 8 -8 10`} fill="none" stroke="#8a5a2b" strokeWidth={2} />
        <path d={`M ${part.x + 32} ${part.y + 62} q 0 8 -4 12`} fill="none" stroke="#c92a2a" strokeWidth={2} />
        <path d={`M ${part.x + 38} ${part.y + 62} q 2 8 0 13`} fill="none" stroke="#f08a24" strokeWidth={2} />
        {/* thân servo: 2 tai bắt vít + tem nhãn + nắp trục */}
        <rect x={part.x + 8} y={part.y + 26} width={80} height={36} rx={5} fill="#2a6cb0" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x} y={part.y + 28} width={12} height={11} rx={2.5} fill="#2a5f8f" stroke="#16406e" />
        <circle cx={part.x + 6} cy={part.y + 33.5} r={2.4} fill="#16406e" />
        <rect x={part.x + 84} y={part.y + 28} width={12} height={11} rx={2.5} fill="#2a5f8f" stroke="#16406e" />
        <circle cx={part.x + 90} cy={part.y + 33.5} r={2.4} fill="#16406e" />
        {/* tem giấy */}
        <rect x={part.x + 26} y={part.y + 34} width={44} height={22} rx={1.5} fill="#eef1f6" />
        <text x={part.x + 48} y={part.y + 42} textAnchor="middle" fontSize={6.5} fontWeight={700} fill="#16406e">SG90</text>
        <text x={part.x + 48} y={part.y + 50} textAnchor="middle" fontSize={4.5} fill="#6b7280">TOWER PRO</text>
        <rect x={part.x + 8} y={part.y + 26} width={80} height={10} rx={5} fill="#3a7cc2" opacity={0.5} />
        <rect x={part.x + 30} y={part.y + 12} width={36} height={18} rx={4} fill="#2a5f8f" stroke="#16406e" />
        <circle cx={part.x + 48} cy={part.y + 20} r={6} fill="#d8dce2" stroke="#8a8f98" />
        <g transform={`rotate(${angle} ${part.x + 48} ${part.y + 20})`} style={{ transition: 'rotate .18s' }}>
          <rect x={part.x + 44} y={part.y - 2} width={8} height={28} rx={3.5} fill="#eef1f6" stroke="#9aa0a8" />
          <circle cx={part.x + 48} cy={part.y + 2} r={2.4} fill="#9aa0a8" />
          <rect x={part.x + 44.8} y={part.y + 6} width={6.4} height={2.4} rx={1} fill="#9aa0a8" opacity={0.7} />
        </g>
        <text x={part.x + 48} y={part.y + 70} textAnchor="middle" fontSize={6.5} fill="#6b7280">
          SERVO{pw ? ` ${Math.round(angle + 90)}°` : gpio != null ? `→GPIO${gpio}` : ''}
        </text>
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
        {[10, 30, 50, 70].map((dx, i) => <line key={i} x1={part.x + dx} y1={part.y + 40} x2={part.x + dx} y2={part.y + 58} stroke="#9aa0a8" strokeWidth={1.6} />)}
        <rect x={part.x + 21} y={part.y + 36} width={38} height={6} rx={2} fill={on ? fill : '#3a3f47'} stroke="#4a4f57" strokeWidth={0.6} />
        {/* vỏ epoxy trong + 3 die nhỏ bên trong */}
        <circle cx={part.x + 40} cy={part.y + 22} r={18} fill={fill} stroke={on ? fill : '#4a4f57'} strokeWidth={1.2} />
        {[[-6, 0], [0, -2], [6, 0]].map(([dx, dy], i) => (
          <rect key={i} x={part.x + 40 + dx - 2.4} y={part.y + 26 + dy} width={4.8} height={4} rx={0.8}
            fill={['#f43f5e', '#22c55e', '#5d9cec'][i]} opacity={on ? 0.9 : 0.3} />
        ))}
        <ellipse cx={part.x + 34} cy={part.y + 14} rx={4.2} ry={6} fill="#ffffff" opacity={on ? 0.55 : 0.35} />
        <circle cx={part.x + 40} cy={part.y + 22} r={18} fill="url(#ledLens)" opacity={on ? 0.3 : 0.45} />
        {renderPins(part)}
      </g>
    )
  }

  // vị trí 7 đoạn trong khung 74x110: a,b,c,d,e,f,g → [x1,y1,x2,y2]
  const SEGS: [number, number, number, number][] = [
    [14, 12, 50, 12], [54, 16, 54, 48], [54, 62, 54, 98], [14, 102, 50, 102],
    [10, 62, 10, 98], [10, 16, 10, 48], [14, 55, 50, 55],
  ]
  /** Đoạn LED hình lục giác vát đầu — giống thanh khuếch tán thật. */
  const segPoly = (x1: number, y1: number, x2: number, y2: number) =>
    y1 === y2
      ? `M ${x1 - 3.5} ${y1} L ${x1 + 1.5} ${y1 - 4.6} L ${x2 - 1.5} ${y1 - 4.6} L ${x2 + 3.5} ${y1} L ${x2 - 1.5} ${y1 + 4.6} L ${x1 + 1.5} ${y1 + 4.6} Z`
      : `M ${x1} ${y1 - 3.5} L ${x1 - 4.6} ${y1 + 1.5} L ${x1 - 4.6} ${y2 - 1.5} L ${x1} ${y2 + 3.5} L ${x1 + 4.6} ${y2 - 1.5} L ${x1 + 4.6} ${y1 + 1.5} Z`
  function renderSeg7(part: CircuitPart) {
    const lit = running ? ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(p => netLevel({ part: part.id, pin: p }) === 1) : Array(7).fill(false)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* chân DIP 2 hàng */}
        {Array.from({ length: 5 }, (_, i) => (
          <g key={i}>
            <rect x={part.x + 16 + i * 10} y={part.y + 2} width={4} height={6} fill="#9aa0a8" />
            <rect x={part.x + 16 + i * 10} y={part.y + 104} width={4} height={6} fill="#9aa0a8" />
          </g>
        ))}
        <rect x={part.x + 6} y={part.y + 6} width={62} height={100} rx={5} fill="#15161c" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 10} y={part.y + 10} width={54} height={92} rx={3} fill="#1a0d10" />
        <rect x={part.x + 10} y={part.y + 10} width={54} height={92} rx={3} fill="none" stroke="#000" strokeWidth={0.6} opacity={0.5} />
        {SEGS.map(([x1, y1, x2, y2], i) => (
          <path key={i} d={segPoly(part.x + x1, part.y + y1, part.x + x2, part.y + y2)}
            fill={lit[i] ? '#f43f5e' : '#2c1215'}
            style={lit[i] ? { filter: 'drop-shadow(0 0 3px rgba(244,63,94,.85))' } : undefined} />
        ))}
        <circle cx={part.x + 58} cy={part.y + 98} r={3.2} fill="#2c1215" />
        {renderPins(part)}
      </g>
    )
  }

  function renderPir(part: CircuitPart) {
    const gpio = boardGpioFor(nets, { part: part.id, pin: 'OUT' })
    const active = !!pirBusy[part.id]
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* PCB + dome fresnel vân đồng tâm + gân dọc */}
        <rect x={part.x + 5} y={part.y + 34} width={60} height="30" rx="3" fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 5} y={part.y + 34} width={60} height="30" rx="3" fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        <g transform={`translate(${part.x + 35},${part.y + 20})`}
          onPointerDown={e => {
            e.stopPropagation()
            if (gpio == null || !running) return
            onInjectPin(gpio, 1)
            setPirBusy(m => ({ ...m, [part.id]: true }))
            setTimeout(() => { onInjectPin(gpio, 0); setPirBusy(m => ({ ...m, [part.id]: false })) }, 2500)
          }}
          style={{ cursor: 'pointer' }}>
          <path d="M -24 18 A 24 24 0 0 1 24 18 Z" fill={active ? '#f5d024' : '#eef1f6'} stroke={active ? '#f5a524' : '#c9cdd4'} strokeWidth={1.2} />
          {[20, 15, 10, 5].map(r => (
            <path key={r} d={`M ${-r} 18 A ${r} ${r} 0 0 1 ${r} 18`} fill="none" stroke="#cfd4dc" strokeWidth={0.8} />
          ))}
          {[-14, -7, 0, 7, 14].map(x => (
            <line key={x} x1={x} y1={17} x2={x * 0.35} y2={-8 + Math.abs(x) * 0.28} stroke="#cfd4dc" strokeWidth={0.6} />
          ))}
          <ellipse cx="-5" cy="0" rx="6" ry="9" fill="url(#glassDome)" />
          <title>PIR — nhấn để giả lập chuyển động (OUT=HIGH ~2.5s)</title>
        </g>
        {/* chip + tụ + 2 biến trở cam trên PCB */}
        <rect x={part.x + 38} y={part.y + 42} width={12} height={9} rx={1} fill="#1c1f26" stroke="#343942" />
        <circle cx={part.x + 58} cy={part.y + 44} r={3.4} fill="#22262d" stroke="#3a4048" />
        <rect x={part.x + 12} y={part.y + 44} width={9} height={9} rx={1.5} fill="#f08a24" stroke="#b07a1a" />
        <line x1={part.x + 14.5} y1={part.y + 46.5} x2={part.x + 18.5} y2={part.y + 50.5} stroke="#b07a1a" strokeWidth={0.8} />
        <rect x={part.x + 26} y={part.y + 44} width={9} height={9} rx={1.5} fill="#f08a24" stroke="#b07a1a" />
        <line x1={part.x + 28.5} y1={part.y + 46.5} x2={part.x + 32.5} y2={part.y + 50.5} stroke="#b07a1a" strokeWidth={0.8} />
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
        <rect x={part.x + 4} y={part.y + 4} width={84} height={48} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 4} y={part.y + 4} width={84} height={48} rx={4} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        {/* khối relay đen SRD + nắp sáng */}
        <rect x={part.x + 10} y={part.y + 10} width={34} height={34} rx={2} fill="#1c1f26" stroke={on ? '#f5a524' : '#343942'} strokeWidth={on ? 1.6 : 1} />
        <rect x={part.x + 10} y={part.y + 10} width={34} height={9} rx={2} fill="#22262d" />
        <text x={part.x + 27} y={part.y + 26} textAnchor="middle" fontSize={5.5} fill="#e8edf4" fontFamily="monospace">SRD-</text>
        <text x={part.x + 27} y={part.y + 33} textAnchor="middle" fontSize={5.5} fill="#e8edf4" fontFamily="monospace">05VDC</text>
        <text x={part.x + 27} y={part.y + 40} textAnchor="middle" fontSize={4} fill="#8a8f98" fontFamily="monospace">10A 250VAC</text>
        {/* opto + LED trạng thái + diode */}
        <rect x={part.x + 48} y={part.y + 12} width={8} height={8} rx={1} fill="#22262d" stroke="#3a4048" />
        <rect x={part.x + 48} y={part.y + 24} width={5} height={8} rx={1} fill="#3a1a1e" stroke="#5a3238" strokeWidth={0.5} />
        <circle cx={part.x + 52} cy={part.y + 36} r={2.6} fill={on ? '#22c55e' : '#2c313a'} />
        {on && <circle cx={part.x + 52} cy={part.y + 36} r={5} fill="#22c55e" opacity={0.3} />}
        {/* header trắng ngõ vào IN */}
        <rect x={part.x + 4} y={part.y + 22} width={6} height={16} rx={1} fill="#eef1f6" stroke="#c9cdd4" strokeWidth={0.6} />
        {/* cage xanh 3 screw NO/COM/NC */}
        <rect x={part.x + 62} y={part.y + 10} width="22" height={34} rx={2} fill="#0e8a5f" stroke="#0a6b49" />
        {[18, 27, 36].map(cy => (
          <g key={cy}>
            <circle cx={part.x + 73} cy={part.y + cy} r={4.2} fill="#0a6b49" />
            <circle cx={part.x + 73} cy={part.y + cy} r={2.4} fill="url(#metal)" stroke="#5c6470" strokeWidth={0.4} />
            <line x1={part.x + 71} y1={part.y + cy} x2={part.x + 75} y2={part.y + cy} stroke="#3a4048" strokeWidth={0.9} />
          </g>
        ))}
        <text x={part.x + 46} y={part.y + 52} textAnchor="middle" fontSize={6.5} fill="#b8c9dd">RELAY {on ? 'ON' : ''}</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderDcMotor(part: CircuitPart) {
    const in1 = netLevel({ part: part.id, pin: 'IN1' }) === 1
    const in2 = netLevel({ part: part.id, pin: 'IN2' }) === 1
    const pw = pwmOf({ part: part.id, pin: 'EN' })
    const en = pw ? pw.duty > 0.02 : netLevel({ part: part.id, pin: 'EN' }) !== 0
    const spin = running && en && (in1 !== in2)
    const spd = pw ? ` ${Math.round(pw.duty * 100)}%` : ''
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={part.x + 56} cy={part.y + 30} r={26} fill="url(#metal)" stroke={spin ? '#00a57d' : '#5c6470'} strokeWidth={spin ? 2.5 : 1.4} filter="url(#sh)" />
        {/* 2 tai tiếp điểm + vành nắp sau */}
        <rect x={part.x + 26} y={part.y + 24} width={7} height={12} rx={1.5} fill="url(#gold)" stroke="#8a6d14" strokeWidth={0.5} />
        <rect x={part.x + 26} y={part.y + 40} width={7} height={12} rx={1.5} fill="url(#gold)" stroke="#8a6d14" strokeWidth={0.5} />
        <circle cx={part.x + 56} cy={part.y + 30} r={23.5} fill="none" stroke="#8a919e" strokeWidth={0.8} opacity={0.7} />
        <circle cx={part.x + 56} cy={part.y + 30} r={20} fill="#dfe3ea" stroke="#b9bfc9" strokeWidth={0.7} />
        {spin ? (
          <g className="spin" style={{ animationDuration: `${Math.max(.25, 1 - (pw ? pw.duty : .5))}s`, animationDirection: in1 ? 'normal' : 'reverse' }}>
            <ellipse cx={part.x + 56} cy={part.y + 30} rx={4} ry={16} fill="#f5a524" opacity={0.9} />
            <ellipse cx={part.x + 56} cy={part.y + 30} rx={16} ry={4} fill="#f5a524" opacity="0.9" />
          </g>
        ) : (
          <>
            <circle cx={part.x + 56} cy={part.y + 30} r={11} fill="none" stroke="#b9bfc9" strokeWidth={0.8} />
            <text x={part.x + 56} y={part.y + 34.5} textAnchor="middle" fontSize={12} fill="#6b7280">M</text>
          </>
        )}
        <circle cx={part.x + 56} cy={part.y + 30} r={4} fill="#5c6470" stroke="#343942" strokeWidth={0.6} />
        <text x={part.x + 56} y={part.y + 66} textAnchor="middle" fontSize={6.5} fill="#6b7280">
          DC {!en ? '· EN off' : in1 === in2 ? '· hãm' : `· quay${spd}`}
        </text>
        {renderPins(part)}
      </g>
    )
  }

  function renderUltrasonic(part: CircuitPart) {
    const dist = Number(part.props.distance ?? 40)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 2} y={part.y + 4} width={92} height={44} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 2} y={part.y + 4} width={92} height={44} rx={4} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        {/* lỗ bắt vít 4 góc */}
        {[[6, 8], [90, 8], [6, 44], [90, 44]].map(([hx, hy], i) => (
          <circle key={i} cx={part.x + hx} cy={part.y + hy} r={2.4} fill="#0d4a80" stroke="#c9a227" strokeWidth={0.7} />
        ))}
        {/* 2 "mắt" siêu âm — cap bạc có vòng đồng tâm + nan hướng tâm */}
        {[22, 74].map(cx => (
          <g key={cx}>
            <circle cx={part.x + cx} cy={part.y + 26} r={13} fill="url(#meshCap)" stroke="#5c6470" strokeWidth={1.2} />
            {[0, 45, 90, 135].map(a => (
              <line key={a} x1={part.x + cx} y1={part.y + 26 - 11}
                x2={part.x + cx} y2={part.y + 26 + 11}
                stroke="#8a919e" strokeWidth={0.6} opacity={0.75}
                transform={`rotate(${a} ${part.x + cx} ${part.y + 26})`} />
            ))}
            <circle cx={part.x + cx} cy={part.y + 26} r={9.5} fill="none" stroke="#5c6470" strokeWidth={0.8} />
            <circle cx={part.x + cx} cy={part.y + 26} r={6} fill="none" stroke="#5c6470" strokeWidth={0.8} />
            <circle cx={part.x + cx} cy={part.y + 26} r={2.6} fill="#4a5058" />
            <ellipse cx={part.x + cx - 4} cy={part.y + 20} rx={3.5} ry={2} fill="#fff" opacity={0.5} />
          </g>
        ))}
        <text x={part.x + 22} y={part.y + 45} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">T</text>
        <text x={part.x + 74} y={part.y + 45} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">R</text>
        {/* chip + thạch anh giữa */}
        <rect x={part.x + 40} y={part.y + 10} width={16} height={10} rx={1.5} fill="#22262d" stroke="#3a4048" />
        <rect x={part.x + 42} y={part.y + 12} width={12} height={6} rx={0.8} fill="none" stroke="#3a4048" strokeWidth={0.5} />
        <rect x={part.x + 30} y={part.y + 10} width={7} height={4} rx={1} fill="url(#metal)" stroke="#8a8f98" strokeWidth={0.5} />
        {/* hàng header đen cắm xuống breadboard */}
        <rect x={part.x + 10} y={part.y + 44} width={76} height={8} rx={1.5} fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.6} />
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
    const apply = (v: number) => {
      onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, lux: v } } : q) })
      // LDR + trở kéo xuống: tối → áp cao, sáng → áp thấp
      setAnalog({ part: part.id, pin: '2' }, 3300 * Math.exp(-v / 300))
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={part.x + 28} cy={part.y + 20} r={16} fill="#8e5b32" stroke="#5b3a1e" strokeWidth={1.4} filter="url(#sh)" />
        <circle cx={part.x + 28} cy={part.y + 20} r={13.5} fill="none" stroke="#7a4522" strokeWidth={0.7} />
        {/* serpentine photoresist phủ mặt */}
        {[8, 14, 20, 26, 32].map(dy => (
          <path key={dy} d={`M ${part.x + 19} ${part.y + dy} q 9 -6 18 0 q -9 6 -18 0`} fill="none" stroke="#f5d024" strokeWidth={1.1} />
        ))}
        <ellipse cx={part.x + 22} cy={part.y + 13} rx={4} ry={6} fill="#fff" opacity={0.18} />
        <foreignObject x={part.x + 2} y={part.y + 38} width={52} height={18}>
          <input type="range" min={0} max={1000} value={lux} title={`${lux} lux`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => apply(Number(e.target.value))}
            style={{ width: 50, height: 8, accentColor: '#ab1f24' }} />
        </foreignObject>
        <text x={part.x + 28} y={part.y + 55} textAnchor="middle" fontSize={6.5} fill="#6b7280">LDR {lux}lx</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderPot(part: CircuitPart) {
    const v = Number(part.props.value ?? 50)
    const apply = (nv: number) => {
      onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, value: nv } } : q) })
      setAnalog({ part: part.id, pin: 'W' }, (nv / 100) * 3300)
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* trimmer Bourns: hộp xanh + bánh sứ trắng có rãnh chữ thập */}
        <rect x={part.x + 8} y={part.y + 4} width={40} height={32} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 8} y={part.y + 4} width={40} height={10} rx={4} fill="#3a7cc2" opacity={0.45} />
        <circle cx={part.x + 28} cy={part.y + 20} r={12.5} fill="#eef0e8" stroke="#b7b0a0" strokeWidth={1} />
        <circle cx={part.x + 28} cy={part.y + 20} r={9.5} fill="#e2ded2" stroke="#c9c4b8" strokeWidth={0.6} />
        <g transform={`rotate(${(v / 100) * 270 - 135} ${part.x + 28} ${part.y + 20})`}>
          <line x1={part.x + 28} y1={part.y + 13} x2={part.x + 28} y2={part.y + 27} stroke="#8a8272" strokeWidth={1.6} />
          <line x1={part.x + 21} y1={part.y + 20} x2={part.x + 35} y2={part.y + 20} stroke="#8a8272" strokeWidth={1.6} />
        </g>
        <circle cx={part.x + 28} cy={part.y + 20} r={2.2} fill="#5c6470" />
        <foreignObject x={part.x + 2} y={part.y + 38} width={52} height={18}>
          <input type="range" min={0} max={100} value={v} title={`${v}%`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => apply(Number(e.target.value))}
            style={{ width: 50, height: 8, accentColor: '#ab1f24' }} />
        </foreignObject>
        <text x={part.x + 28} y={part.y + 56} textAnchor="middle" fontSize={6.5} fill="#6b7280">POT {v}%</text>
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
        <line x1={part.x} y1={part.y + 12} x2={part.x + 8} y2={part.y + 12} stroke="#9aa0a8" strokeWidth={1.8} />
        <line x1={part.x + 56} y1={part.y + 12} x2={part.x + 64} y2={part.y + 12} stroke="#9aa0a8" strokeWidth={1.8} />
        <rect x={part.x + 8} y={part.y + 4} width={48} height={16} rx={8} fill="#d9c9a3" stroke="#a08c62" strokeWidth={1} />
        <rect x={part.x + 8} y={part.y + 4} width={48} height={7} rx="3.5" fill="#e8ddc4" opacity={0.6} />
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
        <line x1={part.x + 12} y1={part.y + 18} x2={part.x + 12} y2={part.y + 38} stroke="#9aa0a8" strokeWidth={1.8} />
        <line x1={part.x + 28} y1={part.y + 18} x2={part.x + 28} y2={part.y + 38} stroke="#9aa0a8" strokeWidth={1.8} />
        {/*  - :    +   */}
        <rect x={part.x + 5} y={part.y + 4} width={30} height="17" rx="4" fill="#1c1f26" stroke="#343942" filter="url(#sh)" />
        <rect x={part.x + 5} y={part.y + 4} width={30} height={6} rx="3" fill="url(#metal)" opacity="0.9" />
        {/* vạch khắc chữ K trên nắp tụ */}
        <path d={`M ${part.x + 11} ${part.y + 5.5} l 4 3 M ${part.x + 15} ${part.y + 5.5} l -4 3`} stroke="#5c6470" strokeWidth={0.7} />
        <rect x={part.x + 23} y={part.y + 5} width="10" height="15" fill="#c9cdd4" opacity="0.85" />
        <line x1={part.x + 28} y1={part.y + 7} x2={part.x + 28} y2={part.y + 18} stroke="#3a4048" strokeWidth="1" />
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
        {[12, 28, 44].map(dx => <line key={dx} x1={part.x + dx} y1={part.y + 42} x2={part.x + dx} y2={part.y + 64} stroke="#9aa0a8" strokeWidth={1.8} />)}
        <path d={`M ${part.x + 8} ${part.y + 42} L ${part.x + 8} ${part.y + 14} A 20 20 0 0 1 ${part.x + 48} ${part.y + 14} L ${part.x + 48} ${part.y + 42} Z`}
          fill={on ? '#1f4e79' : 'url(#plastic)'} stroke={on ? '#00a57d' : '#4a4f57'} strokeWidth={on ? 2 : 1.2} filter="url(#sh)" />
        <rect x={part.x + 8} y={part.y + 20} width="5" height="22" fill="#0c0e12" opacity="0.6" />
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
        <line x1={part.x} y1={part.y + 12} x2={part.x + 14} y2={part.y + 12} stroke="#9aa0a8" strokeWidth={1.8} />
        <line x1={part.x + 42} y1={part.y + 12} x2={part.x + 56} y2={part.y + 12} stroke="#9aa0a8" strokeWidth={1.8} />
        <rect x={part.x + 14} y={part.y + 4} width={28} height={16} rx={6} fill={conducting ? '#8a2020' : '#3a1a1e'} stroke={conducting ? '#e5484d' : '#5a3238'} filter="url(#sh)" />
        <rect x={part.x + 14} y={part.y + 5} width={28} height={6} rx="3" fill="#fff" opacity={0.12} />
        <rect x={part.x + 35} y={part.y + 4} width={5} height={16} fill="#c9cdd4" />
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
        <line x1={part.x + 12} y1={part.y + 20} x2={part.x + 12} y2={part.y + 44} stroke="#9aa0a8" strokeWidth={1.8} />
        <line x1={part.x + 32} y1={part.y + 20} x2={part.x + 32} y2={part.y + 44} stroke="#9aa0a8" strokeWidth={1.8} />
        <circle cx={part.x + 22} cy={part.y + 12} r="11" fill={t > 60 ? '#a34a24' : t < 10 ? '#2a5f8f' : '#3d6b4a'} stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <ellipse cx={part.x + 18} cy={part.y + 8} rx="3.5" ry="5" fill="#fff" opacity="0.2" />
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
        {/*  DIP16 */}
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i}>
            <rect x={part.x + 2} y={part.y + 14 + i * 10.5} width={6} height={4} fill="#9aa0a8" />
            <rect x={part.x + 112} y={part.y + 14 + i * 10.5} width={6} height={4} fill="#9aa0a8" />
          </g>
        ))}
        <rect x={part.x + 8} y={part.y + 6} width={104} height={98} rx={5} fill="url(#pcbBlack)" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <path d={`M ${part.x + 54} ${part.y + 6} a 6 6 0 0 0 12 0`} fill="#0c0e12" stroke="#4a4f57" />
        <circle cx={part.x + 16} cy={part.y + 14} r={1.8} fill="#3a4048" />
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
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i}>
            <rect x={part.x + 4} y={part.y + 12 + i * 9.5} width={6} height={4} fill="#9aa0a8" />
            <rect x={part.x + 120} y={part.y + 12 + i * 9.5} width={6} height={4} fill="#9aa0a8" />
          </g>
        ))}
        <rect x={part.x + 10} y={part.y + 8} width={110} height={80} rx={5} fill="url(#pcbBlack)" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <path d={`M ${part.x + 58} ${part.y + 8} a 7 7 0 0 0 14 0`} fill="#0c0e12" stroke="#4a4f57" />
        <circle cx={part.x + 17} cy={part.y + 15} r={1.8} fill="#3a4048" />
        <text x={part.x + 65} y={part.y + 40} textAnchor="middle" fontSize={10} fontWeight={700} fill="#c9cdd4" fontFamily="monospace">L293D</text>
        <text x={part.x + 65} y={part.y + 52} textAnchor="middle" fontSize={6.5} fill="#6b7280">H-BRIDGE ×2</text>
        {renderPins(part)}
      </g>
    )
  }

  // ---------- Phase C: linh kiện QEMU-slave ----------
  /** Trạng thái slave của part theo devMap (idx gán lúc build SimSpec). */
  function devOf(part: CircuitPart, kind: DevTarget['kind']) {
    const t = devMap?.get(part.id)
    return t && t.kind === kind ? dev?.[`${kind}:${t.idx}`] : undefined
  }
  /** Inject mV vào kênh ADC của GPIO mà chân ref nối vào. */
  function setAnalog(ref: CircuitPin, mv: number) {
    const g = boardGpioFor(nets, ref)
    const ch = g != null ? adcChannelOf(g) : null
    if (ch) onPinCommand?.(`adc ${ch.unit} ${ch.ch} ${Math.round(mv)}`)
  }
  /** PWM trên GPIO mà chân ref nối vào (route+pwm events). */
  function pwmOf(ref: CircuitPin) {
    const g = boardGpioFor(nets, ref)
    return g != null ? pwm?.[g] : undefined
  }
  /** Slider chỉnh prop của part (foreignObject input range). */
  function propSlider(part: CircuitPart, x: number, y: number, w: number,
    min: number, max: number, value: number, prop: string, onAfter?: (v: number, p: CircuitPart) => void) {
    return (
      <foreignObject x={x} y={y} width={w} height={18}>
        <input type="range" min={min} max={max} value={value}
          onPointerDown={e => e.stopPropagation()}
          onChange={e => {
            const v = Number(e.target.value)
            const np = { ...part, props: { ...part.props, [prop]: v } }
            onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? np : q) })
            onAfter?.(v, np)
          }}
          style={{ width: w - 4, height: 8, accentColor: '#ab1f24' }} />
      </foreignObject>
    )
  }

  function renderDht22(part: CircuitPart) {
    const t = Number(part.props.temp ?? 23.5), h = Number(part.props.hum ?? 60)
    const g = boardGpioFor(nets, { part: part.id, pin: 'DAT' })
    const arm = (tt: number, hh: number) => {
      if (g != null) onPinCommand?.(`dht ${g} ${Math.round(tt * 10)} ${Math.round(hh * 10)}`)
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* vỏ AM2302 trắng + lưới ô vuông thoáng + dải xanh */}
        <rect x={part.x + 24} y={part.y + 2} width={52} height={56} rx={4} fill="#f4f1ea" stroke="#b7b0a0" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 24} y={part.y + 2} width={52} height={10} rx={4} fill="#ffffff" opacity={0.5} />
        {Array.from({ length: 5 }, (_, r) =>
          Array.from({ length: 6 }, (_, c) => (
            <rect key={`${r}-${c}`} x={part.x + 29 + c * 7.4} y={part.y + 8 + r * 7} width={5.4} height={5}
              rx={0.8} fill="#d6d1c5" stroke="#b7b0a0" strokeWidth={0.5} />
          ))
        )}
        <rect x={part.x + 24} y={part.y + 44} width={52} height={14} fill="#3a6ea5" />
        <text x={part.x + 50} y={part.y + 54} textAnchor="middle" fontSize={6.5} fill="#fff" fontFamily="monospace" fontWeight={700}>AM2302</text>
        <text x={part.x + 50} y={part.y + 64} textAnchor="middle" fontSize={6.5} fill="#6b7280">
          {t.toFixed(0)}°C · {h.toFixed(0)}%{g == null ? ' ·chưa nối' : ''}
        </text>
        {propSlider(part, part.x + 2, part.y + 56, 46, -10, 80, t, 'temp', v => arm(v, h))}
        {propSlider(part, part.x + 52, part.y + 56, 46, 0, 100, h, 'hum', v => arm(t, v))}
        {renderPins(part)}
      </g>
    )
  }

  /** SSD1306 framebuffer hex → các pixel đang sáng (sparse). */
  function oledPixels(hex: string): { x: number; y: number }[] {
    const out: { x: number; y: number }[] = []
    for (let i = 0; i + 1 < hex.length && i / 2 < 1024; i += 2) {
      const b = parseInt(hex.slice(i, i + 2), 16)
      if (!b) continue
      const page = Math.floor(i / 2 / 128), col = (i / 2) % 128
      for (let bit = 0; bit < 8; bit++)
        if (b & (1 << bit)) out.push({ x: col, y: page * 8 + bit })
    }
    return out
  }

  function renderSsd1306(part: CircuitPart) {
    const hex = typeof devOf(part, 'disp') === 'string' ? devOf(part, 'disp') as string : ''
    const px = useMemoPixel(hex)
    const wired = devMap?.get(part.id)?.kind === 'disp'
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* module OLED: PCB + bezel + kính + lỗ vít + header */}
        <rect x={part.x + 2} y={part.y + 2} width={136} height={82} rx={5} fill="#101318" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        {[[7, 7], [133, 7], [7, 79], [133, 79]].map(([hx, hy], i) => (
          <circle key={i} cx={part.x + hx} cy={part.y + hy} r={2.6} fill="#0a0c0f" stroke="#3a4048" strokeWidth={0.8} />
        ))}
        <rect x={part.x + 8} y={part.y + 8} width={124} height={66} rx={2} fill="#22262d" stroke="#000" strokeWidth={1} />
        <rect x={part.x + 10} y={part.y + 10} width={120} height={62} fill="#05070c" />
        <rect x={part.x + 10} y={part.y + 10} width={120} height={62} fill="none" stroke="#2b3542" strokeWidth={0.5} />
        {/* 128×64 → scale 0.94px/px */}
        <g transform={`translate(${part.x + 10},${part.y + 12}) scale(0.9375)`}>
          {px.map((p, i) => <rect key={i} x={p.x} y={p.y} width={1.15} height={1.15} fill="#7fd4ff" />)}
        </g>
        <text x={part.x + 70} y={part.y + 86} textAnchor="middle" fontSize={6} fill="#6b7280">
          SSD1306{running && !wired ? ' ·chưa nối I2C' : ''}
        </text>
        {renderPins(part)}
      </g>
    )
  }

  const pixelCache = useRef<{ hex: string; px: { x: number; y: number }[] }>({ hex: '', px: [] })
  function useMemoPixel(hex: string) {
    if (pixelCache.current.hex !== hex)
      pixelCache.current = { hex, px: oledPixels(hex) }
    return pixelCache.current.px
  }

  function renderLcd1602(part: CircuitPart) {
    const d = devOf(part, 'lcd') as { l0: string; l1: string } | undefined
    const line = (h?: string) => {
      if (!h) return ' '.repeat(16)
      let s = ''
      for (let i = 0; i + 1 < h.length && i / 2 < 16; i += 2) {
        const c = parseInt(h.slice(i, i + 2), 16)
        s += c >= 32 && c < 127 ? String.fromCharCode(c) : ' '
      }
      return s.padEnd(16, ' ')
    }
    const wired = devMap?.get(part.id)?.kind === 'lcd'
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 2} y={part.y + 2} width={172} height={56} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 2} y={part.y + 2} width={172} height={56} rx={4} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        {[[8, 8], [168, 8], [8, 52], [168, 52]].map(([hx, hy], i) => (
          <circle key={i} cx={part.x + hx} cy={part.y + hy} r={2.6} fill="#0d4a80" stroke="#c9a227" strokeWidth={0.7} />
        ))}
        {/* bezel đen + màn LCD xanh lá + ô ký tự mờ */}
        <rect x={part.x + 10} y={part.y + 8} width={156} height={44} rx={1.5} fill="#0c0e12" stroke="#3a4048" strokeWidth={1} />
        <rect x={part.x + 12} y={part.y + 10} width={152} height={40} rx={1} fill={wired && running ? '#9ec96f' : '#5f7d4e'} />
        {Array.from({ length: 16 }, (_, i) => (
          <rect key={i} x={part.x + 15 + i * 9.2} y={part.y + 12.5} width={8} height={14}
            fill="none" stroke={wired && running ? '#86b056' : '#52703f'} strokeWidth={0.3} />
        ))}
        {Array.from({ length: 16 }, (_, i) => (
          <rect key={i} x={part.x + 15 + i * 9.2} y={part.y + 32} width={8} height={14}
            fill="none" stroke={wired && running ? '#86b056' : '#52703f'} strokeWidth={0.3} />
        ))}
        <text x={part.x + 16} y={part.y + 27} fontSize={13} fontFamily="monospace" fill="#1c2b12" style={{ letterSpacing: 1.5 }}>{line(d?.l0)}</text>
        <text x={part.x + 16} y={part.y + 45} fontSize={13} fontFamily="monospace" fill="#1c2b12" style={{ letterSpacing: 1.5 }}>{line(d?.l1)}</text>
        <text x={part.x + 88} y={part.y + 66} textAnchor="middle" fontSize={6} fill="#b8c9dd">
          LCD1602·PCF8574{running && !wired ? ' ·chưa nối I2C' : ''}
        </text>
        {renderPins(part)}
      </g>
    )
  }

  function renderMax7219(part: CircuitPart) {
    const cols = devOf(part, 'mtx') as number[] | undefined
    const wired = devMap?.get(part.id)?.kind === 'mtx'
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* module matrix: PCB + khung bezel + pip lõm trong giếng */}
        <rect x={part.x + 2} y={part.y + 2} width={100} height={88} rx={5} fill="#101318" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 7} y={part.y + 7} width={90} height={78} rx={3} fill="#22262d" stroke="#000" strokeWidth={0.8} />
        <rect x={part.x + 10} y={part.y + 10} width={84} height={72} rx={2} fill="#1a0d10" />
        {Array.from({ length: 8 }, (_, r) =>
          Array.from({ length: 8 }, (_, c) => {
            const lit = running && cols && (cols[c] ?? 0) & (1 << r)
            return (
              <g key={`${r}-${c}`}>
                <circle cx={part.x + 14 + c * 10.5} cy={part.y + 14 + r * 10} r={4.2} fill="#120608" />
                <circle cx={part.x + 14 + c * 10.5} cy={part.y + 14 + r * 10}
                  r={3.3} fill={lit ? '#f43f5e' : '#2c1215'}
                  style={lit ? { filter: 'drop-shadow(0 0 2.5px rgba(244,63,94,.9))' } : undefined} />
              </g>
            )
          })
        )}
        <text x={part.x + 52} y={part.y + 98} textAnchor="middle" fontSize={6} fill="#6b7280">
          MAX7219{running && !wired ? ' ·chưa nối SPI' : ''}
        </text>
        {renderPins(part)}
      </g>
    )
  }

  function renderJoystick(part: CircuitPart) {
    const jx = Number(part.props.x ?? 50), jy = Number(part.props.y ?? 50)
    const sw = !!pressed[`sw:${part.id}`]
    const swGpio = boardGpioFor(nets, { part: part.id, pin: 'SW' })
    const move = (nx: number, ny: number) => {
      onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, x: nx, y: ny } } : q) })
      setAnalog({ part: part.id, pin: 'VRX' }, (nx / 100) * 3300)
      setAnalog({ part: part.id, pin: 'VRY' }, (ny / 100) * 3300)
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* module joystick: PCB + 2 hộp pot cạnh + vùng gimbal giữa */}
        <rect x={part.x + 6} y={part.y + 6} width={88} height={88} rx={6} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 10} y={part.y + 38} width={9} height={30} rx={1.5} fill="#22262d" stroke="#3a4048" />
        <rect x={part.x + 81} y={part.y + 38} width={9} height={30} rx={1.5} fill="#22262d" stroke="#3a4048" />
        <rect x={part.x + 12} y={part.y + 10} width={12} height={12} rx={1.5} fill="#22262d" stroke="#3a4048" />
        <g transform={`translate(${part.x + 16},${part.y + 16})`}
          onPointerDown={e => {
            e.stopPropagation()
            const upd = (ev: { clientX: number; clientY: number }) => {
              const p = toSvg(ev)
              const nx = Math.max(0, Math.min(100, Math.round(((p.x - part.x - 16) / 68) * 100)))
              const ny = Math.max(0, Math.min(100, Math.round(((p.y - part.y - 16) / 68) * 100)))
              move(nx, ny)
            }
            upd(e)
            const mm = (ev: globalThis.PointerEvent) => upd(ev)
            const up = () => { window.removeEventListener('pointermove', mm); window.removeEventListener('pointerup', up) }
            window.addEventListener('pointermove', mm)
            window.addEventListener('pointerup', up)
          }}
          style={{ cursor: 'pointer' }}>
          <rect width={68} height={68} rx={4} fill="#14171c" stroke="#2c313a" />
          <line x1={34} y1={2} x2={34} y2={66} stroke="#22262d" strokeWidth={1} />
          <line x1={2} y1={34} x2={66} y2={34} stroke="#22262d" strokeWidth={1} />
          <circle cx={34} cy={34} r={5} fill="none" stroke="#22262d" strokeWidth={1} />
          {/* núm cầu lồi: viền đen + đỉnh lõm xám */}
          <circle cx={4 + (jx / 100) * 60} cy={4 + (jy / 100) * 60} r={11}
            fill={sw ? '#ab1f24' : 'url(#knob)'} stroke="#0d0f12" strokeWidth={1.4}
            onPointerDown={e => {
              e.stopPropagation()
              setPressed(`sw:${part.id}`, true)
              if (swGpio != null && running) onInjectPin(swGpio, 0)
            }}
            onPointerUp={e => {
              e.stopPropagation()
              setPressed(`sw:${part.id}`, false)
              if (swGpio != null && running) onInjectPin(swGpio, null)
            }}
            onClick={e => e.stopPropagation()} />
          <ellipse cx={4 + (jx / 100) * 60 - 3} cy={4 + (jy / 100) * 60 - 4} rx={4} ry={3} fill="#5a6270" opacity={0.6} />
        </g>
        <text x={part.x + 50} y={part.y + 104} textAnchor="middle" fontSize={6} fill="#6b7280">
          JOY X{jx} Y{jy}{sw ? ' ·SW' : ''}
        </text>
        {renderPins(part)}
      </g>
    )
  }

  function renderTmp36(part: CircuitPart) {
    const t = Number(part.props.temp ?? 25)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {[8, 22, 36].map(dx => <line key={dx} x1={part.x + dx} y1={part.y + 40} x2={part.x + dx} y2={part.y + 64} stroke="#9aa0a8" strokeWidth={1.8} />)}
        <path d={`M ${part.x + 6} ${part.y + 40} L ${part.x + 6} ${part.y + 16} A 16 16 0 0 1 ${part.x + 38} ${part.y + 16} L ${part.x + 38} ${part.y + 40} Z`}
          fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 6} y={part.y + 22} width="5" height="18" fill="#0c0e12" opacity="0.6" />
        <text x={part.x + 22} y={part.y + 30} textAnchor="middle" fontSize={7} fill="#c9cdd4">TMP36</text>
        {propSlider(part, part.x - 4, part.y + 40, 48, -40, 125, t, 'temp', v => setAnalog({ part: part.id, pin: 'OUT' }, 500 + v * 10))}
        <text x={part.x + 22} y={part.y + 52} textAnchor="middle" fontSize={6} fill="#6b7280" style={{ pointerEvents: 'none' }}>{t}°C</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderMq2(part: CircuitPart) {
    const ppm = Number(part.props.ppm ?? 300)
    const d0 = boardGpioFor(nets, { part: part.id, pin: 'D0' })
    const th = Number(part.props.thresh ?? 800)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* chân can cắm PCB + đế */}
        {[28, 40, 52].map(lx => <rect key={lx} x={part.x + lx} y={part.y + 42} width={4} height={12} fill="#9aa0a8" />)}
        <rect x={part.x + 8} y={part.y + 34} width={72} height={20} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
        <circle cx={part.x + 44} cy={part.y + 26} r={21} fill="url(#meshCap)" stroke="#5c6470" strokeWidth={1.4} filter="url(#sh)" />
        <ellipse cx={part.x + 36} cy={part.y + 16} rx={6} ry={4} fill="#fff" opacity={0.45} />
        <g clipPath={`circle(19px at ${part.x + 44}px ${part.y + 26}px)`}>
          {Array.from({ length: 7 }, (_, i) => (
            <line key={i} x1={part.x + 26 + i * 6} y1={part.y + 10} x2={part.x + 26 + i * 6} y2={part.y + 42} stroke="#5c6470" strokeWidth={0.7} opacity={0.8} />
          ))}
          {Array.from({ length: 5 }, (_, i) => (
            <line key={i} x1={part.x + 24} y1={part.y + 14 + i * 6} x2={part.x + 64} y2={part.y + 14 + i * 6} stroke="#5c6470" strokeWidth={0.7} opacity={0.8} />
          ))}
        </g>
        <circle cx={part.x + 44} cy={part.y + 26} r={21} fill="none" stroke="#5c6470" strokeWidth={1.4} />
        {propSlider(part, part.x + 8, part.y + 52, 72, 100, 2000, ppm, 'ppm', (v, np) => {
          setAnalog({ part: part.id, pin: 'A0' }, 300 + (v / 2000) * 3000)
          if (d0 != null && running) onInjectPin(d0, v > th ? 0 : 1)
          void np
        })}
        <text x={part.x + 44} y={part.y + 74} textAnchor="middle" fontSize={6} fill="#6b7280">MQ2 {ppm}ppm</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderSoil(part: CircuitPart) {
    const m = Number(part.props.moist ?? 40)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* que dò mạ vàng nhọn + vân serpentine */}
        {[0, 1, 2].map(i => (
          <g key={i}>
            <path d={`M ${part.x + 9 + i * 16} ${part.y + 30} L ${part.x + 9 + i * 16} ${part.y + 62} L ${part.x + 13.5 + i * 16} ${part.y + 70} L ${part.x + 18 + i * 16} ${part.y + 62} L ${part.x + 18 + i * 16} ${part.y + 30} Z`}
              fill="url(#gold)" stroke="#8a6d14" strokeWidth={0.7} />
            <path d={`M ${part.x + 10.5 + i * 16} ${part.y + 40} q 3 4 0 8 M ${part.x + 10.5 + i * 16} ${part.y + 52} q 3 4 0 8`}
              fill="none" stroke="#8a6d14" strokeWidth={0.6} />
          </g>
        ))}
        <rect x={part.x + 6} y={part.y + 4} width={64} height={28} rx={3} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 12} y={part.y + 10} width={12} height={10} rx={1.5} fill="#22262d" stroke="#3a4048" />
        <circle cx={part.x + 34} cy={part.y + 15} r={2.6} fill={m > 60 ? '#22c55e' : '#3a4048'} />
        <circle cx={part.x + 42} cy={part.y + 15} r={2.6} fill={m > 30 ? '#f5a524' : '#3a4048'} />
        <text x={part.x + 56} y={part.y + 20} textAnchor="middle" fontSize={5} fill="#b8c9dd">SM</text>
        {propSlider(part, part.x + 2, part.y + 40, 60, 0, 100, m, 'moist', v => setAnalog({ part: part.id, pin: 'A0' }, 3300 - (v / 100) * 2100))}
        <text x={part.x + 38} y={part.y + 62} textAnchor="middle" fontSize={6} fill="#6b7280">SOIL {m}%</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderSlideSwitch(part: CircuitPart) {
    const pos = Number(part.props.pos ?? 0)   // 0=trái 1=giữa(hở) 2=phải
    const cGpio = boardGpioFor(nets, { part: part.id, pin: 'C' })
    const apply = (p: number) => {
      onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, pos: p } } : q) })
      if (cGpio == null || !running) return
      if (p === 1) { onInjectPin(cGpio, null); return }
      const src = netLevel({ part: part.id, pin: p === 0 ? 'L' : 'R' })
      onInjectPin(cGpio, src ?? null)
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* 3 chân dưới */}
        {[14, 30, 46].map(lx => <rect key={lx} x={part.x + lx} y={part.y + 28} width={4} height={9} fill="#9aa0a8" />)}
        <rect x={part.x + 8} y={part.y + 8} width={44} height={20} rx={4} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 12} y={part.y + 12} width={36} height={12} rx={6} fill="#0c0e12" stroke="#000" strokeWidth={0.6} />
        <text x={part.x + 15} y={part.y + 18} fontSize={4} fill="#8a8f98" fontFamily="monospace">ON</text>
        <rect x={part.x + (pos === 0 ? 13 : pos === 2 ? 33 : 23)} y={part.y + 13.5} width={12} height={9} rx={2}
          fill="url(#metal)" stroke="#8a8f98" strokeWidth={0.7} style={{ cursor: 'pointer' }}
          onPointerDown={e => { e.stopPropagation(); apply(pos === 2 ? 0 : pos + 1) }} />
        <text x={part.x + 30} y={part.y + 36} textAnchor="middle" fontSize={5.5} fill="#6b7280">SW{pos === 0 ? '·1' : pos === 2 ? '·2' : '·off'}</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderDip4(part: CircuitPart) {
    const sw = Number(part.props.sw ?? 0)
    const toggle = (i: number) => {
      const nx = sw ^ (1 << i)
      onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, sw: nx } } : q) })
      const on = (nx >> i) & 1
      const aG = boardGpioFor(nets, { part: part.id, pin: `${i + 1}A` })
      if (aG == null || !running) return
      const src = netLevel({ part: part.id, pin: `${i + 1}B` })
      onInjectPin(aG, on ? (src ?? null) : null)
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* chân cắm 2 bên */}
        {Array.from({ length: 4 }, (_, i) => (
          <g key={'leg' + i}>
            <rect x={part.x + 14 + i * 20} y={part.y + 2} width={5} height={8} fill="#9aa0a8" />
            <rect x={part.x + 14 + i * 20} y={part.y + 42} width={5} height={8} fill="#9aa0a8" />
          </g>
        ))}
        <rect x={part.x + 4} y={part.y + 8} width={88} height={36} rx={4} fill="#ab1f24" stroke="#7a1519" strokeWidth={1.2} filter="url(#sh)" />
        <text x={part.x + 10} y={part.y + 20} fontSize={4.5} fill="#f4f1ea" fontFamily="monospace">ON</text>
        {Array.from({ length: 4 }, (_, i) => (
          <g key={i} onPointerDown={e => { e.stopPropagation(); toggle(i) }} style={{ cursor: 'pointer' }}>
            <rect x={part.x + 12 + i * 22} y={part.y + 14} width={14} height={24} rx={2} fill="#f4f1ea" stroke="#c9c4b8" />
            <rect x={part.x + 15 + i * 22} y={part.y + ((sw >> i) & 1 ? 15 : 27)} width={8} height={10} rx={1.5} fill="#3d434e" />
            <text x={part.x + 19 + i * 22} y={part.y + 50} textAnchor="middle" fontSize={5.5} fill="#6b7280">{i + 1}</text>
          </g>
        ))}
        {renderPins(part)}
      </g>
    )
  }

  const rotSeq = useRef<Record<string, number>>({})
  function renderRotary(part: CircuitPart) {
    const aG = boardGpioFor(nets, { part: part.id, pin: 'A' })
    const bG = boardGpioFor(nets, { part: part.id, pin: 'B' })
    const swG = boardGpioFor(nets, { part: part.id, pin: 'SW' })
    const sw = !!pressed[`rot:${part.id}`]
    const angle = ((rotSeq.current[part.id] ?? 0) % 24) * 15
    const step = (dir: 1 | -1) => {
      if (aG == null || bG == null || !running) return
      rotSeq.current[part.id] = (rotSeq.current[part.id] ?? 0) + dir
      // Quadrature: CW  A↓ B↓ A↑ B↑ ; CCW  B↓ A↓ B↑ A↑
      const seq: [number, number | null][] = dir > 0
        ? [[aG, 0], [bG, 0], [aG, null], [bG, null]]
        : [[bG, 0], [aG, 0], [bG, null], [aG, null]]
      seq.forEach(([g, v], i) => setTimeout(() => onInjectPin(g, v), 8 + i * 8))
      onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q } : q) })
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* đế vuông nhôm + tai gá + núm xoay có rãnh knurl */}
        <rect x={part.x + 4} y={part.y + 12} width={52} height={34} rx={3} fill="url(#metal)" stroke="#8a8f98" strokeWidth={1} filter="url(#sh)" />
        <rect x={part.x} y={part.y + 20} width={6} height={18} rx={1.5} fill="#c9cdd4" stroke="#8a8f98" strokeWidth={0.7} />
        <rect x={part.x + 54} y={part.y + 20} width={6} height={18} rx={1.5} fill="#c9cdd4" stroke="#8a8f98" strokeWidth={0.7} />
        <circle cx={part.x + 30} cy={part.y + 28} r={24} fill="url(#metal)" stroke="#5c6470" strokeWidth={1.4} />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return <line key={i} x1={part.x + 30 + Math.cos(a) * 21} y1={part.y + 28 + Math.sin(a) * 21}
            x2={part.x + 30 + Math.cos(a) * 24} y2={part.y + 28 + Math.sin(a) * 24} stroke="#8a8f98" strokeWidth={1.6} />
        })}
        <g transform={`rotate(${angle} ${part.x + 30} ${part.y + 28})`}>
          <circle cx={part.x + 30} cy={part.y + 28} r={16} fill="url(#knob)" stroke="#0d0f12" />
          <line x1={part.x + 30} y1={part.y + 15} x2={part.x + 30} y2={part.y + 25} stroke="#f5a524" strokeWidth={2.6} strokeLinecap="round" />
        </g>
        <text x={part.x + 8} y={part.y + 58} fontSize={7} fill="#5d9cec" style={{ cursor: 'pointer' }}
          onPointerDown={e => { e.stopPropagation(); step(-1) }}>◀ CCW</text>
        <text x={part.x + 36} y={part.y + 58} fontSize={7} fill="#5d9cec" style={{ cursor: 'pointer' }}
          onPointerDown={e => { e.stopPropagation(); step(1) }}>CW ▶</text>
        <circle cx={part.x + 30} cy={part.y + 28} r={7} fill={sw ? '#ab1f24' : 'rgba(0,0,0,0)'}
          onPointerDown={e => { e.stopPropagation(); setPressed(`rot:${part.id}`, true); if (swG != null && running) onInjectPin(swG, 0) }}
          onPointerUp={e => { e.stopPropagation(); setPressed(`rot:${part.id}`, false); if (swG != null && running) onInjectPin(swG, null) }}
          style={{ cursor: 'pointer' }} />
        {renderPins(part)}
      </g>
    )
  }

  // 28BYJ-48 half-step: mức IN1-4 → vị trí rotor (8 pha)
  const STEP_PHASES = [0b1000, 0b1100, 0b0100, 0b0110, 0b0010, 0b0011, 0b0001, 0b1001]
  function renderStepper(part: CircuitPart) {
    const lv = (p: string) => netLevel({ part: part.id, pin: p })
    const mask = ((lv('IN1') ? 8 : 0) | (lv('IN2') ? 4 : 0) | (lv('IN3') ? 2 : 0) | (lv('IN4') ? 1 : 0))
    const prev = stepPos.current[part.id] ?? { steps: 0, last: -1 }
    const idx = STEP_PHASES.indexOf(mask)
    if (running && idx >= 0 && prev.last >= 0 && idx !== prev.last) {
      const d = (idx - prev.last + 8) % 8
      const dd = d <= 4 ? d : d - 8
      prev.steps += dd
    }
    stepPos.current[part.id] = { steps: prev.steps, last: idx }
    const ang = (prev.steps * (360 / 2048) * 8) % 360   // 8 nửa-bước/pulse-seq → ~5.625°/bước thu nhỏ hiển thị
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* bo ULN2003 + động cơ 28BYJ có tai mặt bích + trục + dây màu */}
        <rect x={part.x + 6} y={part.y + 44} width={104} height={30} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 90} y={part.y + 50} width={16} height={14} rx={1.5} fill="#f4f1ea" stroke="#c9c4b8" />
        {/* bó dây màu từ JST lên động cơ */}
        {(['#f08a24', '#f5d024', '#f43f5e', '#8a5a2b'] as const).map((cw, i) => (
          <path key={i} d={`M ${part.x + 93 + i * 3} ${part.y + 50} q ${i * 1.5 - 2} -6 -6 -10`} fill="none" stroke={cw} strokeWidth={1.3} />
        ))}
        {['IN1', 'IN2', 'IN3', 'IN4'].map((p, i) => (
          <circle key={p} cx={part.x + 16 + i * 12} cy={part.y + 52} r={2.2}
            fill={netLevel({ part: part.id, pin: p }) ? '#f5a524' : '#16406e'} />
        ))}
        <text x={part.x + 40} y={part.y + 66} textAnchor="middle" fontSize={7} fill="#b8c9dd">ULN2003</text>
        {/* tai mặt bích 2 bên thân động cơ */}
        <rect x={part.x + 34} y={part.y + 16} width={9} height={18} rx={2} fill="url(#metal)" stroke="#8a8f98" />
        <circle cx={part.x + 38.5} cy={part.y + 22} r={2} fill="#a0a6b0" />
        <rect x={part.x + 73} y={part.y + 16} width={9} height={18} rx={2} fill="url(#metal)" stroke="#8a8f98" />
        <circle cx={part.x + 77.5} cy={part.y + 22} r={2} fill="#a0a6b0" />
        {/* thân trụ + nắp trục có vấu */}
        <circle cx={part.x + 58} cy={part.y + 26} r={18} fill="url(#metal)" stroke="#8a8f98" strokeWidth={1.4} filter="url(#sh)" />
        <circle cx={part.x + 58} cy={part.y + 26} r={13} fill="#c9cdd4" stroke="#a0a6b0" strokeWidth={0.6} />
        <g transform={`rotate(${ang} ${part.x + 58} ${part.y + 26})`} style={{ transition: 'rotate .1s' }}>
          <rect x={part.x + 55.5} y={part.y + 15} width={5} height={12} rx={2} fill="#ab1f24" />
        </g>
        <circle cx={part.x + 58} cy={part.y + 26} r={2.6} fill="#5c6470" />
        <text x={part.x + 58} y={part.y + 86} textAnchor="middle" fontSize={6} fill="#6b7280">
          STEPPER·{running ? `${Math.round(prev.steps)} steps` : 'idle'}
        </text>
        {renderPins(part)}
      </g>
    )
  }
  const stepPos = useRef<Record<string, { steps: number; last: number }>>({})

  function renderRtc(part: CircuitPart) {
    const wired = devMap?.has(part.id)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 6} y={part.y + 4} width={64} height={40} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 6} y={part.y + 4} width={64} height={40} rx={4} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        {/* pin CR2032 + thạch anh */}
        <circle cx={part.x + 52} cy={part.y + 16} r={8} fill="url(#metal)" stroke="#8a8f98" />
        <circle cx={part.x + 52} cy={part.y + 16} r={5.5} fill="none" stroke="#a0a6b0" strokeWidth={0.7} />
        <rect x={part.x + 10} y={part.y + 12} width={18} height={8} rx={1.5} fill="url(#metal)" stroke="#8a8f98" />
        <rect x={part.x + 12} y={part.y + 24} width={12} height={10} rx={1.5} fill="#1c1f26" stroke="#343942" />
        <text x={part.x + 38} y={part.y + 38} textAnchor="middle" fontSize={6.5} fill="#b8c9dd">DS1307 RTC</text>
        {running && !wired && <text x={part.x + 38} y={part.y + 52} textAnchor="middle" fontSize={5.5} fill="#f5a524">chưa nối I2C</text>}
        {renderPins(part)}
      </g>
    )
  }

  function renderMpu6050(part: CircuitPart) {
    const ax = Number(part.props.ax ?? 0), ay = Number(part.props.ay ?? 0), az = Number(part.props.az ?? 100)
    const wired = devMap?.has(part.id)
    // i2cset vào regs accel 0x3B..0x40 (int16 BE, ±16384/g)
    const setG = (k: string, g: number) => {
      const reg = k === 'ax' ? 0x3b : k === 'ay' ? 0x3d : 0x3f
      const v = Math.round(g * 163.84) & 0xffff
      onPinCommand?.(`i2cset 68 ${reg.toString(16)} ${((v >> 8) & 0xff).toString(16)}`)
      onPinCommand?.(`i2cset 68 ${(reg + 1).toString(16)} ${(v & 0xff).toString(16)}`)
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={76} height={36} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} filter="url(#sh)" />
        {/* chip MPU6050 đen + điểm pin1 */}
        <rect x={part.x + 30} y={part.y + 10} width={24} height={18} rx={2} fill="#1c1f26" stroke="#343942" />
        <circle cx={part.x + 33.5} cy={part.y + 13.5} r={1.2} fill="#5c6470" />
        <text x={part.x + 42} y={part.y + 22} textAnchor="middle" fontSize={6} fill="#e8edf4" fontFamily="monospace">MPU</text>
        {/* hàng lỗ header trái/phải */}
        {[0, 1, 2].map(i => <circle key={'lh' + i} cx={part.x + 10} cy={part.y + 12 + i * 9} r={1.8} fill="#0d0f12" stroke="#c9a227" strokeWidth={0.6} />)}
        {[0, 1, 2].map(i => <circle key={'rh' + i} cx={part.x + 74} cy={part.y + 12 + i * 9} r={1.8} fill="#0d0f12" stroke="#c9a227" strokeWidth={0.6} />)}
        {wired && running ? (
          <>
            {propSlider(part, part.x - 6, part.y + 38, 46, -100, 100, ax, 'ax', v => setG('ax', v))}
            {propSlider(part, part.x + 42, part.y + 38, 46, -100, 100, ay, 'ay', v => setG('ay', v))}
          </>
        ) : <text x={part.x + 42} y={part.y + 50} textAnchor="middle" fontSize={6} fill="#f5a524">{running ? 'chưa nối I2C' : `MPU6050 z=${az}`}</text>}
        {renderPins(part)}
      </g>
    )
  }

  function renderEeprom(part: CircuitPart) {
    const wired = devMap?.has(part.id)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* chân DIP8 2 bên */}
        {[0, 1, 2, 3].map(i => (
          <g key={i}>
            <rect x={part.x + 2} y={part.y + 10 + i * 8} width={6} height={3.5} fill="#9aa0a8" />
            <rect x={part.x + 60} y={part.y + 10 + i * 8} width={6} height={3.5} fill="#9aa0a8" />
          </g>
        ))}
        <rect x={part.x + 8} y={part.y + 6} width={52} height={36} rx={4} fill="url(#pcbBlack)" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <path d={`M ${part.x + 30} ${part.y + 6} a 4 4 0 0 0 8 0`} fill="#0c0e12" stroke="#4a4f57" />
        <text x={part.x + 34} y={part.y + 22} textAnchor="middle" fontSize={7} fill="#c9cdd4" fontFamily="monospace">24C256</text>
        <text x={part.x + 34} y={part.y + 32} textAnchor="middle" fontSize={5.5} fill="#6b7280">EEPROM 32KB</text>
        {running && !wired && <text x={part.x + 34} y={part.y + 50} textAnchor="middle" fontSize={5.5} fill="#f5a524">chưa nối I2C</text>}
        {renderPins(part)}
      </g>
    )
  }

  function renderUno(part: CircuitPart) {
    const def = partDef(part)
    const led13 = running && pinStates[13] === 1
    const mx = part.x, my = part.y, w = def.w, h = def.h
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={7} fill="url(#unoPcb)" stroke="#0a5a68" strokeWidth={1.5} filter="url(#sh)" />
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={7} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={7} fill="url(#sheen)" style={{ pointerEvents: 'none' }} />
        {/* lỗ bắt vít */}
        {[[mx - 4, my + 8], [mx + w + 4, my + 8], [mx - 4, my + h - 8], [mx + w + 4, my + h - 8]].map(([hx, hy], i) => (
          <g key={i}>
            <circle cx={hx} cy={hy} r={3.8} fill="#0d4a56" stroke="#c9a227" strokeWidth={1} />
            <circle cx={hx} cy={hy} r={1.7} fill="#083038" />
          </g>
        ))}
        {/* cổng USB-B vuông, miệng lõm */}
        <rect x={mx - 15} y={my + 22} width={36} height={42} rx={3} fill="url(#metal)" stroke="#8a8f98" strokeWidth={1.2} />
        <rect x={mx - 11} y={my + 27} width={28} height={32} rx={1.5} fill="#9aa0a8" />
        <rect x={mx - 8} y={my + 30} width={22} height={26} rx={1} fill="#2c313a" />
        <rect x={mx - 4} y={my + 33} width={8} height={20} fill="#0d1013" />
        {/* jack DC tròn */}
        <rect x={mx - 15} y={my + 78} width={32} height={40} rx={4} fill="#1c1f26" stroke="#4a4f57" />
        <circle cx={mx + 1} cy={my + 98} r={10} fill="#101318" stroke="#3a4048" strokeWidth={1.4} />
        <circle cx={mx + 1} cy={my + 98} r={4} fill="#05070a" stroke="#5c6470" strokeWidth={0.8} />
        {/* ICSP 2×3 giữa board */}
        <rect x={mx + 108} y={my + 96} width={26} height={18} rx={2} fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.7} />
        {[0, 1, 2].map(c => [0, 1].map(r => <circle key={c + '-' + r} cx={mx + 115 + c * 8} cy={my + 101.5 + r * 9} r={1.9} fill="#0a0c0f" stroke="#c9a227" strokeWidth={0.5} />))}
        {/* thạch anh 16MHz */}
        <rect x={mx + 40} y={my + h - 76} width={16} height={7} rx={1.5} fill="url(#metal)" stroke="#8a8f98" strokeWidth={0.7} />
        {/* tụ hóa cạnh jack */}
        {[my + 126, my + 146].map((cy, i) => (
          <g key={i}>
            <rect x={mx + 34} y={cy} width={14} height={15} rx={3} fill="#22262d" stroke="#3a4048" />
            <rect x={mx + 34} y={cy} width={14} height={5} rx={2} fill="url(#metal)" opacity={0.9} />
          </g>
        ))}
        {/* ATmega328P DIP */}
        <rect x={mx + 60} y={my + h - 66} width={120} height={34} rx={3} fill="url(#pcbBlack)" stroke="#3a4048" />
        <path d={`M ${mx + 72} ${my + h - 66} a 5 5 0 0 0 10 0`} fill="#0c0e12" stroke="#3a4048" />
        {Array.from({ length: 14 }, (_, i) => (
          <g key={i}>
            <rect x={mx + 66 + i * 8} y={my + h - 70} width={5} height={4} fill="#9aa0a8" />
            <rect x={mx + 66 + i * 8} y={my + h - 32} width={5} height={4} fill="#9aa0a8" />
          </g>
        ))}
        <text x={mx + 120} y={my + h - 45} textAnchor="middle" fontSize={7} fill="#8a8f98" fontFamily="monospace">ATmega328P · avr8js</text>
        {/* LED L (D13) + TX/RX + PWR */}
        <circle cx={mx + w / 2 + 40} cy={my + 30} r={4} fill={led13 ? '#f5d024' : '#3a4048'} stroke="#8a8f98" />
        <text x={mx + w / 2 + 40} y={my + 44} textAnchor="middle" fontSize={5.5} fill="#c9cdd4">L</text>
        <circle cx={mx + 24} cy={my + 30} r={3.4} fill={running ? '#22c55e' : '#2c313a'} />
        <text x={mx + 24} y={my + 44} textAnchor="middle" fontSize={5.5} fill="#c9cdd4">ON</text>
        {/* nút reset */}
        <rect x={mx + w - 26} y={my + h - 30} width={20} height={12} rx={2} fill="#c9cdd4" stroke="#8a8f98" />
        <text x={mx + w - 16} y={my + h - 34} textAnchor="middle" fontSize={5} fill="#c9cdd4">RESET</text>
        {/* rail header cái nhựa đen dọc 2 mép + ô vuông */}
        <rect x={mx - 10} y={my + 54} width={20} height={h - 62} rx={2.5} fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.8} />
        <rect x={mx + w - 10} y={my + 54} width={20} height={h - 62} rx={2.5} fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.8} />
        {def.pins.map(pin => (
          <rect key={'cell' + pin.id} x={mx + pin.dx - 7.5} y={my + pin.dy - 8} width={15} height={16}
            fill="none" stroke="#1e232b" strokeWidth={0.8} />
        ))}
        {/* pad mạ + silkscreen */}
        {def.pins.map(pin => (
          <circle key={'pad' + pin.id} cx={mx + pin.dx} cy={my + pin.dy} r={6.4} fill="#0d0f12" stroke="#c9a227" strokeWidth={1.3} />
        ))}
        {def.pins.map(pin => (
          <text key={pin.id}
            x={mx + pin.dx + (pin.side === 'l' ? 9.5 : -9.5)} y={my + pin.dy + 2.5}
            textAnchor={pin.side === 'l' ? 'start' : 'end'} fontSize={6} fill="#e8edf4" fontFamily="monospace"
            style={{ pointerEvents: 'none' }}>{pin.label}</text>
        ))}
        <text x={mx + w / 2} y={my + h - 8} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#e8edf4" fontFamily="monospace">ARDUINO UNO R3</text>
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
        {/* TSOP: vòm bán cầu đen + mặt phẳng + 3 chân */}
        {[10, 22, 34].map(dx => <line key={dx} x1={part.x + dx} y1={part.y + 36} x2={part.x + dx} y2={part.y + 50} stroke="#9aa0a8" strokeWidth={1.6} />)}
        <rect x={part.x + 4} y={part.y + 14} width={36} height={22} rx={3} fill="url(#plastic)" stroke={receiving ? '#e5484d' : '#4a4f57'} strokeWidth={receiving ? 2 : 1.2} filter="url(#sh)" />
        <path d={`M ${part.x + 12} ${part.y + 16} A 10 10 0 0 1 ${part.x + 32} ${part.y + 16} L ${part.x + 32} ${part.y + 22} L ${part.x + 12} ${part.y + 22} Z`}
          fill={receiving ? '#5a1d1f' : '#2a2e36'} stroke={receiving ? '#e5484d' : '#343942'} />
        <ellipse cx={part.x + 18} cy={part.y + 15} rx={3.5} ry={4.5} fill="url(#glassDome)" opacity={0.5} />
        {receiving && <circle cx={part.x + 22} cy={part.y + 12} r={12} fill="none" stroke="#e5484d" strokeWidth={1.5} opacity={0.6} />}
        <text x={part.x + 22} y={part.y + 42} textAnchor="middle" fontSize={6} fill="#6b7280">IR{gpio != null ? `→GPIO${gpio}` : ''}</text>
        {renderPins(part)}
      </g>
    )
  }

  function renderIrRemote(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 4} width={48} height={112} rx={10} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <circle cx={part.x + 32} cy={part.y + 10} r={4} fill="#e5484d" opacity={0.9} />
        <circle cx={part.x + 32} cy={part.y + 10} r={1.8} fill="#7a1519" />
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
              <rect width={10} height={11} rx={3.5} fill="#1a1d23" stroke="#4a4f57" strokeWidth={0.6} />
              <text x={5} y={8} textAnchor="middle" fontSize={4.5} fill="#e8edf4" fontFamily="monospace">{label}</text>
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
        <rect x={part.x + 6} y={part.y + 6} width={84} height={98} rx={5} fill="url(#pcbBlue)" stroke={tapped ? '#f5a524' : '#16406e'} strokeWidth={tapped ? 2.5 : 1.2} filter="url(#sh)" />
        {/* vòng ăng-ten đồng nhiều vòng mảnh */}
        {[0, 1, 2, 3, 4].map(i => <rect key={i} x={part.x + 13 + i * 4} y={part.y + 13 + i * 4} width={70 - i * 8} height={70 - i * 8} rx={5 - i} fill="none" stroke={tapped ? '#f5a524' : 'url(#copper)'} strokeWidth={0.8} opacity={0.85} />)}
        {/* chip MFRC522 */}
        <rect x={part.x + 38} y={part.y + 44} width={20} height={20} rx={2} fill="#1c1f26" stroke="#343942" />
        <circle cx={part.x + 41.5} cy={part.y + 47.5} r={1} fill="#5c6470" />
        <text x={part.x + 48} y={part.y + 96} textAnchor="middle" fontSize={7} fill="#b8c9dd">RC522</text>
        {tapped && <text x={part.x + 48} y={part.y + 40} textAnchor="middle" fontSize={5.5} fill="#f5a524">TAG</text>}
        {renderPins(part)}
      </g>
    )
  }

  const [rfidHit, setRfidHit] = useState<Record<string, boolean>>({})
  function renderRfidCard(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 6} width={76} height={40} rx={4} fill="#f4f1ea" stroke="#c9c4b8" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 4} y={part.y + 6} width={76} height={10} rx={4} fill="#ab1f24" opacity={0.9} />
        <rect x={part.x + 10} y={part.y + 22} width={14} height={10} rx={1.5} fill="url(#gold)" stroke="#b07a1a" />
        <text x={part.x + 50} y={part.y + 30} textAnchor="middle" fontSize={6.5} fill="#5b5243" fontFamily="monospace">{String(part.props.uid ?? 'A1B2C3D4')}</text>
        <text x={part.x + 48} y={part.y + 38} textAnchor="middle" fontSize={5} fill="#8a8272">kéo lại gần đầu đọc để quẹt</text>
      </g>
    )
  }

  const KEYS = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D']
  function renderKeypad(part: CircuitPart) {
    const pressedKey = keyDown[part.id]
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 8} width={152} height={174} rx={10} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} filter="url(#sh)" />
        <rect x={part.x + 16} y={part.y + 16} width={136} height={158} rx={6} fill="#16181d" />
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
              <rect width={26} height={30} rx={5} y={down ? 2 : 0} fill={down ? '#ab1f24' : '#2c313a'} stroke="#1c1f26" strokeWidth={1} />
              <rect width={20} height={24} rx={3} x={3} y={down ? 5 : 3} fill={down ? '#c91f26' : '#343942'} />
              <text x={13} y={down ? 21 : 20} textAnchor="middle" fontSize={11} fill={down ? '#fff' : '#c9cdd4'} fontFamily="monospace">{k}</text>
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
      case 'arduino-uno': return renderUno(part)
      case 'dht22': return renderDht22(part)
      case 'ssd1306': return renderSsd1306(part)
      case 'lcd1602': return renderLcd1602(part)
      case 'max7219': return renderMax7219(part)
      case 'joystick': return renderJoystick(part)
      case 'tmp36': return renderTmp36(part)
      case 'mq2': return renderMq2(part)
      case 'soil': return renderSoil(part)
      case 'slide-switch': return renderSlideSwitch(part)
      case 'dip4': return renderDip4(part)
      case 'rotary': return renderRotary(part)
      case 'stepper': return renderStepper(part)
      case 'rtc': return renderRtc(part)
      case 'mpu6050': return renderMpu6050(part)
      case 'eeprom': return renderEeprom(part)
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
      <defs>
        <filter id="sh" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" floodColor="#1c1f26" floodOpacity="0.25" />
        </filter>
        {/* texture vân mạch (copper pour hatch) — phủ mờ trên PCB */}
        <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" stroke="#ffffff" strokeOpacity="0.028" strokeWidth="0.9" />
        </pattern>
        {/* ánh sheen nhẹ góc trái-trên — bóng mặt solder mask */}
        <radialGradient id="sheen" cx="0.25" cy="0.15" r="1.1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.10" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.03" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="headerBlk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#22262d" /><stop offset="1" stopColor="#0e1116" />
        </linearGradient>
        <linearGradient id="copper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e0b04a" /><stop offset="1" stopColor="#b07f1e" />
        </linearGradient>
        {/* vỏ kính LED: lõi trắng mờ + viền sẫm */}
        <radialGradient id="ledLens" cx="0.5" cy="0.4" r="0.75">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.28" />
        </radialGradient>
        <radialGradient id="knob" cx="0.4" cy="0.32" r="0.95">
          <stop offset="0" stopColor="#5a6270" /><stop offset="0.6" stopColor="#2c313a" /><stop offset="1" stopColor="#14171c" />
        </radialGradient>
        <linearGradient id="pcbBlack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#262b33" /><stop offset="1" stopColor="#12151a" />
        </linearGradient>
        <linearGradient id="pcbBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2e6cb5" /><stop offset="1" stopColor="#1b4a80" />
        </linearGradient>
        <linearGradient id="unoPcb" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1593a8" /><stop offset="1" stopColor="#0b6b7c" />
        </linearGradient>
        <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eceff4" /><stop offset=".5" stopColor="#bcc2cc" /><stop offset="1" stopColor="#8f96a3" />
        </linearGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eccb60" /><stop offset=".55" stopColor="#c9a227" /><stop offset="1" stopColor="#8a6d14" />
        </linearGradient>
        <linearGradient id="plastic" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#454c59" /><stop offset="1" stopColor="#22252c" />
        </linearGradient>
        <radialGradient id="glassDome" cx=".35" cy=".28" r=".95">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".9" /><stop offset=".55" stopColor="#ffffff" stopOpacity=".25" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="meshCap" cx=".4" cy=".35" r=".9">
          <stop offset="0" stopColor="#e6eaf0" /><stop offset=".7" stopColor="#aab1bd" /><stop offset="1" stopColor="#787f8c"/>
        </radialGradient>
      </defs>
      <style>{`.spin{animation:canvspin .8s linear infinite;transform-box:fill-box;transform-origin:center}@keyframes canvspin{to{transform:rotate(360deg)}}`}</style>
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
