// Canvas mạch SVG: vẽ ESP32 + linh kiện + dây nối, tương tác nối dây/kéo/nhấn nút.
import { analogCommand, loadPower, netLevelOf } from './partIO'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type MouseEvent, type ReactNode } from 'react'
import { Minus, Plus, Scan, Unplug, X } from 'lucide-react'
import { cx } from '../../lib/utils'
import {
  buildNets, boardGpioFor, netOf, newId, partDef, pinPos, WIRE_COLORS,
  ANALOG_FEEDS, I2C_SENSOR_ADDR, I2C_FEEDS,
  type CircuitDoc, type CircuitPart, type CircuitPin, type CircuitWire, type PinDef,
} from './iotModel'

const snap8 = (v: number) => Math.round(v / 8) * 8
/** Khoảng cách điểm → đoạn thẳng (chọn segment để chèn điểm gấp dây). */
function distToSeg(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}
import type { ElecResult } from './circuitSim'
import type { DevTarget } from './simSpec'
import { WokwiEl } from './WokwiPart'
import { WOKWI_MAP, type WokwiCtx, type WokwiDef } from './wokwiMap'

// ---- Framebuffer hex → data URL (màn SPI/TFT nhanh, tránh hàng nghìn node SVG) ----
const fbCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null
const fbCtx = fbCanvas?.getContext('2d') ?? null
const fbUrlCache = new Map<string, string>()

/** TFT RGB565 hex → dataURL (ST7735 128×160, ILI9341 240×320). */
function tftUrl(hex: string, w = 128, h = 160): string {
  if (!fbCtx || !fbCanvas || hex.length < w * h * 4) return ''
  const key = `t${w}x${h}:${hex}`
  const hit = fbUrlCache.get(key)
  if (hit) return hit
  fbCanvas.width = w; fbCanvas.height = h
  const img = fbCtx.createImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    const v = parseInt(hex.slice(i * 4, i * 4 + 4), 16)
    img.data[i * 4] = ((v >> 11) & 0x1f) << 3
    img.data[i * 4 + 1] = ((v >> 5) & 0x3f) << 2
    img.data[i * 4 + 2] = (v & 0x1f) << 3
    img.data[i * 4 + 3] = 255
  }
  fbCtx.putImageData(img, 0, 0)
  const url = fbCanvas.toDataURL()
  if (fbUrlCache.size > 60) fbUrlCache.clear()
  fbUrlCache.set(key, url)
  return url
}
/** PCD8544 mono hex (504 byte, 6 page × 84 col, bit=pixel tối) → dataURL 84×48. */
function pcdUrl(hex: string): string {
  if (!fbCtx || !fbCanvas || hex.length < 1008) return ''
  const key = `p${hex}`
  const hit = fbUrlCache.get(key)
  if (hit) return hit
  fbCanvas.width = 84; fbCanvas.height = 48
  const img = fbCtx.createImageData(84, 48)
  for (let i = 0; i < 504; i++) {
    const b = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
    const col = i % 84, page = Math.floor(i / 84)
    for (let bit = 0; bit < 8; bit++) {
      const on = (b >> bit) & 1, y = page * 8 + bit, o = (y * 84 + col) * 4
      const c = on ? 40 : 205   // tối trên nền xanh nhạt
      img.data[o] = c * 0.4; img.data[o + 1] = c * 0.6; img.data[o + 2] = on ? c * 0.5 : c
      img.data[o + 3] = 255
    }
  }
  fbCtx.putImageData(img, 0, 0)
  const url = fbCanvas.toDataURL()
  if (fbUrlCache.size > 60) fbUrlCache.clear()
  fbUrlCache.set(key, url)
  return url
}
/** E-paper 2.9" SSD1680 mono (4736 byte: 16 byte-col × 296 row, bit=1 → trắng) → dataURL 128×296. */
function epdUrl(hex: string): string {
  if (!fbCtx || !fbCanvas || hex.length < 9472) return ''
  const key = `e${hex}`
  const hit = fbUrlCache.get(key)
  if (hit) return hit
  fbCanvas.width = 128; fbCanvas.height = 296
  const img = fbCtx.createImageData(128, 296)
  for (let i = 0; i < 4736; i++) {
    const b = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
    const col = i % 16, row = Math.floor(i / 16)
    for (let bit = 0; bit < 8; bit++) {
      const on = !((b >> (7 - bit)) & 1)   // bit=1 → trắng, 0 → mực đen
      const o = (row * 128 + col * 8 + bit) * 4
      const c = on ? 244 : 30
      img.data[o] = c; img.data[o + 1] = c; img.data[o + 2] = on ? c - 8 : c + 8
      img.data[o + 3] = 255
    }
  }
  fbCtx.putImageData(img, 0, 0)
  const url = fbCanvas.toDataURL()
  if (fbUrlCache.size > 60) fbUrlCache.clear()
  fbUrlCache.set(key, url)
  return url
}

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
  onEdges?: (f: (gpio: number, level: number) => void) => () => void  // nghe từng cạnh xung, không qua nhịp vẽ
  readOnly?: boolean                         // share view: không kéo/nối/xóa
  wiring?: boolean                           // bảng mạch mở từ hộp trong nhà: vừa khung khi mở, chỉ đổi dây chứ không xoá linh kiện
}

const LED_COLORS: Record<string, { on: string; dim: string }> = {
  red: { on: '#f43f5e', dim: '#7f1d2b' },
  green: { on: '#22c55e', dim: '#14532d' },
  blue: { on: '#5d9cec', dim: '#1e3a5f' },
  yellow: { on: '#f5a524', dim: '#713f12' },
}

export function CircuitCanvas({ doc, pinStates, running, onChange, onInjectPin, onKeypad, onIrRemote, onRfidTap, onPinCommand, elec, ic595, dev, pwm, devMap, probeMode, probeA, probeB, onProbePin, onEdges, readOnly, wiring }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [pending, setPending] = useState<CircuitPin | null>(null)
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; kind: 'wire' | 'part'; id: string } | null>(null)
  const [hoverPin, setHoverPin] = useState<{ x: number; y: number; label: string; v: number | null } | null>(null)
  // control overlay (slider cảm biến…) chỉ hiện khi hover part — canvas sạch kiểu Wokwi
  const [ovShow, setOvShow] = useState<string | null>(null)
  const ovTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ovEnter = (id: string) => { if (ovTimer.current) { clearTimeout(ovTimer.current); ovTimer.current = null } setOvShow(id) }
  const ovLeave = (id: string) => { ovTimer.current = setTimeout(() => setOvShow(v => v === id ? null : v), 180) }
  const drag = useRef<{ id: string; ox: number; oy: number; moved: boolean } | null>(null)
  const wireDrag = useRef<{ id: string; idx: number } | null>(null)
  /** Vừa nhấn vào dây: chỉ thành điểm gấp khi thật sự kéo đi, còn bấm thì là chọn dây. */
  const wirePress = useRef<{ w: CircuitWire; at: { x: number; y: number }; cx: number; cy: number; a: { x: number; y: number }; b: { x: number; y: number } } | null>(null)
  const [selWire, setSelWire] = useState<string | null>(null)
  /** Đầu dây đang rút ra khỏi chân, theo con trỏ. */
  const [plug, setPlug] = useState<{ id: string; end: 'a' | 'b' } | null>(null)
  const fresh = useRef(false), boxRef = useRef<HTMLDivElement>(null)
  // khung nhìn kiểu Wokwi: cuộn chuột = zoom tại con trỏ, kéo nền / chuột giữa = di chuyển, nút +/−/vừa khung
  const [view, setView] = useState({ x: 0, y: 0, k: 1 })
  const viewRef = useRef(view)
  viewRef.current = view
  const [panning, setPanning] = useState(false)
  const pan = useRef<{ cx: number; cy: number; ox: number; oy: number } | null>(null)
  const contentRef = useRef<SVGGElement>(null)

  const nets = useMemo(() => buildNets(doc), [doc])

  /** Mức logic của net: HIGH nếu có GPIO board = 1, LOW nếu GPIO = 0, GND/VCC theo vai trò.
   *  Fallback sang áp giải được từ mô phỏng điện (ví dụ ngõ ra 74HC595/L293D). */
  const netLevel = (ref: CircuitPin) => netLevelOf({ nets, pinStates, elec }, ref)

  /** Áp trên net chứa chân này (V) — phục vụ multimeter/hiển thị. */
  const netVolt = (ref: CircuitPin): number | null => {
    const net = netOf(nets, ref)
    return net ? (elec?.netV.get(net.key) ?? null) : null
  }
  const isProbe = (ref: CircuitPin, probe?: CircuitPin | null) =>
    !!probe && probe.part === ref.part && probe.pin === ref.pin

  /** Toạ độ chuột trong hệ viewBox của svg (chưa trừ pan/zoom). */
  function toVB(e: { clientX: number; clientY: number }) {
    const svg = svgRef.current!
    const ctm = svg.getScreenCTM()
    if (!ctm) return { x: 0, y: 0 }
    const pt = svg.createSVGPoint()
    pt.x = e.clientX; pt.y = e.clientY
    const q = pt.matrixTransform(ctm.inverse())
    return { x: q.x, y: q.y }
  }
  /** Toạ độ chuột trong hệ toạ độ mạch (đã bù pan/zoom) — dùng cho kéo thả, nối dây. */
  function toSvg(e: { clientX: number; clientY: number }) {
    const q = toVB(e), v = viewRef.current
    return { x: (q.x - v.x) / v.k, y: (q.y - v.y) / v.k }
  }
  const MIN_K = 0.25, MAX_K = 4
  function zoomAt(factor: number, at = { x: 600, y: 360 }) {
    const v = viewRef.current
    const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor))
    if (k === v.k) return
    setView({ k, x: at.x - (at.x - v.x) * (k / v.k), y: at.y - (at.y - v.y) * (k / v.k) })
  }
  function fitView() {
    const g = contentRef.current
    if (!g || !doc.parts.length) { setView({ x: 0, y: 0, k: 1 }); return }
    const b = g.getBBox(), pad = 56
    const k = Math.min(2.5, Math.max(MIN_K, Math.min(1200 / (b.width + pad * 2), 720 / (b.height + pad * 2))))
    setView({ k, x: 600 - (b.x + b.width / 2) * k, y: 360 - (b.y + b.height / 2) * k })
  }
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const h = (e: WheelEvent) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), toVB(e)) }
    svg.addEventListener('wheel', h, { passive: false })
    return () => svg.removeEventListener('wheel', h)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function onBgDown(e: PointerEvent) {
    const t = e.target as Element
    if (!(e.button === 1 || (e.button === 0 && (t === svgRef.current || t.hasAttribute('data-bg'))))) return
    e.preventDefault()
    pan.current = { cx: e.clientX, cy: e.clientY, ox: viewRef.current.x, oy: viewRef.current.y }
    setPanning(true)
    svgRef.current!.setPointerCapture(e.pointerId)
  }

  function onPinDown(e: PointerEvent, ref: CircuitPin) {
    e.stopPropagation()
    if (probeMode) { onProbePin?.(ref); return }
    if (readOnly) return
    // cảm ứng tự giữ con trỏ ở chân đầu: nhả ra để thả được vào chân khác
    ;(e.target as Element).releasePointerCapture?.(e.pointerId)
    setSelWire(null)
    fresh.current = !pending
    if (!pending) setPending(ref)
    setCursor(toSvg(e))
  }
  const samePin = (a: CircuitPin, b: CircuitPin) => a.part === b.part && a.pin === b.pin
  const joined = (a: CircuitPin, b: CircuitPin, skip?: string) => doc.wires.some(w => w.id !== skip && ((samePin(w.a, a) && samePin(w.b, b)) || (samePin(w.a, b) && samePin(w.b, a))))
  /** Chân gần con trỏ nhất, để thả đầu dây không cần trúng tuyệt đối. */
  function nearPin(p: { x: number; y: number }): CircuitPin | null {
    let best: CircuitPin | null = null, bd = Math.max(9, 16 / view.k)
    for (const q of doc.parts) for (const pin of partDef(q).pins) {
      const d = Math.hypot(q.x + pin.dx - p.x, q.y + pin.dy - p.y)
      if (d < bd) { bd = d; best = { part: q.id, pin: pin.id } }
    }
    return best
  }
  function dropPlug(p: { x: number; y: number }) {
    const w = plug && doc.wires.find(q => q.id === plug.id), to = nearPin(p)
    setPlug(null); setCursor(null)
    if (!w || !plug || !to || samePin(w[plug.end], to)) return
    const other = w[plug.end === 'a' ? 'b' : 'a']
    if (samePin(other, to) || joined(other, to, w.id)) return
    onChange({ ...doc, wires: doc.wires.map(q => q.id === w.id ? { ...q, [plug.end]: to } : q) })
  }
  const unplug = () => { onChange({ ...doc, wires: doc.wires.filter(w => w.id !== selWire) }); setSelWire(null) }
  function onKeys(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest('input, select, textarea')) return
    if (e.key === 'Escape' && (pending || plug || selWire)) { e.preventDefault(); e.stopPropagation(); setPending(null); setPlug(null); setCursor(null); setSelWire(null) }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && selWire && !readOnly) { e.preventDefault(); e.stopPropagation(); unplug() }
  }
  function onPinUp(e: PointerEvent, ref: CircuitPin) {
    e.stopPropagation()
    if (probeMode) return
    // bấm một cái rồi nhả tại chỗ: giữ đầu dây, chờ bấm chân thứ hai
    if (pending && samePin(pending, ref) && fresh.current) { fresh.current = false; return }
    if (pending && !samePin(pending, ref) && !joined(pending, ref)) {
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
  /** Kéo giữa dây → thêm điểm gấp tại segment gần nhất rồi kéo; kéo điểm cũ → di chuyển. */
  function onWireDown(e: PointerEvent, w: CircuitWire, a: { x: number; y: number }, b: { x: number; y: number }) {
    if (e.button !== 0 || readOnly || probeMode) return
    e.stopPropagation()
    const p = toSvg(e)
    const pts = w.points ?? []
    const grab = 14 / view.k
    let idx = pts.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < grab)
    if (idx < 0) {
      wirePress.current = { w, at: p, cx: e.clientX, cy: e.clientY, a, b }
      ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
      return
    }
    wireDrag.current = { id: w.id, idx }
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
  }
  function bendWire({ w, at: p, a, b }: NonNullable<typeof wirePress.current>) {
      const pts = w.points ?? []
      // segment gần nhất trong chuỗi [a, ...pts, b] → chèn waypoint mới
      const chain = [a, ...pts, b]
      let best = 0, bestD = Infinity
      for (let s = 0; s < chain.length - 1; s++) {
        const d = distToSeg(p, chain[s], chain[s + 1])
        if (d < bestD) { bestD = d; best = s }
      }
      const np = [...pts.slice(0, best), { x: snap8(p.x), y: snap8(p.y) }, ...pts.slice(best)]
      onChange({ ...doc, wires: doc.wires.map(q => q.id === w.id ? { ...q, points: np } : q) })
      wireDrag.current = { id: w.id, idx: best }
  }
  /** Nhấp đúp điểm gấp → xóa điểm (dây về đường thẳng hơn). */
  function onWirePointDbl(w: CircuitWire, idx: number) {
    if (readOnly) return
    const pts = (w.points ?? []).filter((_, i) => i !== idx)
    onChange({ ...doc, wires: doc.wires.map(q => q.id === w.id ? { ...q, points: pts } : q) })
  }
  function onMove(e: PointerEvent) {
    const pn = pan.current
    if (pn) {
      const a = svgRef.current!.getScreenCTM()?.a || 1
      setView(v => ({ ...v, x: pn.ox + (e.clientX - pn.cx) / a, y: pn.oy + (e.clientY - pn.cy) / a }))
      return
    }
    const p = toSvg(e)
    if (pending || plug) setCursor(p)
    const wp = wirePress.current
    if (wp) { if (Math.hypot(e.clientX - wp.cx, e.clientY - wp.cy) > 4) { wirePress.current = null; bendWire(wp) } return }
    const wd = wireDrag.current
    if (wd) {
      const w = doc.wires.find(q => q.id === wd.id)
      if (w?.points) {
        const pts = w.points.map((q, i) => i === wd.idx ? { x: snap8(p.x), y: snap8(p.y) } : q)
        onChange({ ...doc, wires: doc.wires.map(q => q.id === wd.id ? { ...q, points: pts } : q) })
      }
      return
    }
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
  function onUp(e: PointerEvent) {
    if (pan.current) {
      const p0 = pan.current
      pan.current = null; setPanning(false)
      if (Math.hypot(e.clientX - p0.cx, e.clientY - p0.cy) < 4) { setSelWire(null); setPending(null); setCursor(null) }
      return
    }
    if (plug) { dropPlug(toSvg(e)); return }
    const wp = wirePress.current
    if (wp) { wirePress.current = null; setPending(null); setCursor(null); setSelWire(wp.w.id); boxRef.current?.focus({ preventScroll: true }); return }
    const d = drag.current
    drag.current = null; wireDrag.current = null; setPending(null); setCursor(null)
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
    if (readOnly || (wiring && kind === 'part')) return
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
  /** Linh kiện có artwork phóng to: chân vẽ riêng ngoài nhóm phóng nên luôn đúng cỡ. */
  function renderPins(part: CircuitPart) {
    const sc = partDef(part).s
    return sc && sc !== 1 ? null : pinsLayer(part)
  }
  function headerStrip(part: CircuitPart) {
    const def = partDef(part)
    if (!def.hdr) return null
    return (['t', 'b', 'l', 'r'] as const).map(sd => {
      const ps = def.pins.filter(q => q.side === sd)
      if (!ps.length) return null
      const xs = ps.map(q => part.x + q.dx), ys = ps.map(q => part.y + q.dy), pad = 11
      const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad
      return <rect key={sd} x={x0} y={y0} width={Math.max(...xs) + pad - x0} height={Math.max(...ys) + pad - y0} rx={2.5}
        fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.8} style={{ pointerEvents: 'none' }} />
    })
  }
  function pinsLayer(part: CircuitPart) {
    // part render bằng @wokwi/elements: chân đã được element vẽ (lỗ header ~4px),
    // chỉ cần hit-ring nhỏ đúng tâm — tránh chồng lấn ở pitch 9.5 px.
    // Khi đang kéo dây (pending) hiện mọi marker để dễ bắt chân.
    const wk = part.type in WOKWI_MAP
    const showWk = !!pending || !!probeMode
    const hitR = wk ? 5.2 : 11, ringR = wk ? 4.6 : undefined, dotR = wk ? 1.5 : 2.1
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
          <circle r={hitR} fill="rgba(0,0,0,0)" data-pin="1" />
          {/* lỗ mạ vàng: vành annular + lỗ tối, màu trạng thái phát ra từ lỗ */}
          {st === 1 && <circle r={wk ? 5.5 : 7.5} fill="#00a57d" opacity={0.3} data-pin="1" />}
          <circle r={ringR ?? (pin.gpio != null ? 5 : 4.5)} data-pin="1"
            fill={wk && !showWk ? 'rgba(0,0,0,0)' : '#0a0c0f'}
            stroke={pa ? '#e5484d' : pb ? '#1c1f26' : pending && pending.part === part.id && pending.pin === pin.id ? '#f5a524' : wk && !showWk ? 'rgba(0,0,0,0)' : 'url(#gold)'}
            strokeWidth={pa || pb || (pending && pending.part === part.id && pending.pin === pin.id) ? 2 : 1.4} />
          <circle r={dotR} data-pin="1"
            fill={st === 1 ? '#00d89e' : st === 0 ? '#16181d' : wk && !showWk ? 'rgba(0,0,0,0)' : pin.role === 'gnd' ? '#1c1f26' : pin.role === 'pwr' ? '#ab1f24' : '#4a5058'} />
          {/* silkscreen tên chân — kiểu Wokwi: in trắng trong vùng header */}
          {!wk && <text data-pin="1"
            x={pin.side === 'l' ? 10 : pin.side === 'r' ? -10 : 0}
            y={pin.side === 'b' ? -8.5 : pin.side === 't' ? 11.5 : 2.5}
            textAnchor={pin.side === 'l' ? 'start' : pin.side === 'r' ? 'end' : 'middle'}
            fontSize={4.5} fill="#aeb8c8" fontFamily="monospace"
            style={{ pointerEvents: 'none' }}>{pin.label}</text>}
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
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={6} fill="url(#pcbBlack)" stroke="#39414c" strokeWidth={1.2} />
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
          fill={lit ? (burn ? '#ff6b35' : c.on) : c.dim} stroke={lit ? (burn ? '#ff6b35' : c.on) : '#4a4f57'} strokeWidth={1} filter={lit ? undefined : undefined} />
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
        <rect x={part.x + 6} y={part.y + 6} width={40} height={40} rx="5" fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} />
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
        <circle cx={part.x + 32} cy={part.y + 24} r={24} fill="url(#plastic)" stroke={active ? '#f5a524' : '#4a4f57'} strokeWidth={active ? 2.5 : 1.4} />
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
        <rect x={part.x + 8} y={part.y + 26} width={80} height={36} rx={5} fill="#2a6cb0" stroke="#16406e" strokeWidth={1.2} />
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
        <rect x={part.x + 6} y={part.y + 6} width={62} height={100} rx={5} fill="#15161c" stroke="#4a4f57" strokeWidth={1.2} />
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
        <rect x={part.x + 5} y={part.y + 34} width={60} height="30" rx="3" fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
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
        <rect x={part.x + 4} y={part.y + 4} width={84} height={48} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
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
        <circle cx={part.x + 56} cy={part.y + 30} r={26} fill="url(#metal)" stroke={spin ? '#00a57d' : '#5c6470'} strokeWidth={spin ? 2.5 : 1.4} />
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
        <rect x={part.x + 2} y={part.y + 4} width={92} height={44} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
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
        <foreignObject overflow="visible" x={part.x + 26} y={part.y + 2} width={44} height={20}>
          <input type="range" min={2} max={200} value={dist} title={`${dist} cm`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, distance: Number(e.target.value) } } : q) })}
            style={rangeStyle(part, 42)} />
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
        <circle cx={part.x + 28} cy={part.y + 20} r={16} fill="#8e5b32" stroke="#5b3a1e" strokeWidth={1.4} />
        <circle cx={part.x + 28} cy={part.y + 20} r={13.5} fill="none" stroke="#7a4522" strokeWidth={0.7} />
        {/* serpentine photoresist phủ mặt */}
        {[8, 14, 20, 26, 32].map(dy => (
          <path key={dy} d={`M ${part.x + 19} ${part.y + dy} q 9 -6 18 0 q -9 6 -18 0`} fill="none" stroke="#f5d024" strokeWidth={1.1} />
        ))}
        <ellipse cx={part.x + 22} cy={part.y + 13} rx={4} ry={6} fill="#fff" opacity={0.18} />
        <foreignObject overflow="visible" x={part.x + 2} y={part.y + 38} width={52} height={18}>
          <input type="range" min={0} max={1000} value={lux} title={`${lux} lux`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => apply(Number(e.target.value))}
            style={rangeStyle(part, 50)} />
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
        <rect x={part.x + 8} y={part.y + 4} width={40} height={32} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
        <rect x={part.x + 8} y={part.y + 4} width={40} height={10} rx={4} fill="#3a7cc2" opacity={0.45} />
        <circle cx={part.x + 28} cy={part.y + 20} r={12.5} fill="#eef0e8" stroke="#b7b0a0" strokeWidth={1} />
        <circle cx={part.x + 28} cy={part.y + 20} r={9.5} fill="#e2ded2" stroke="#c9c4b8" strokeWidth={0.6} />
        <g transform={`rotate(${(v / 100) * 270 - 135} ${part.x + 28} ${part.y + 20})`}>
          <line x1={part.x + 28} y1={part.y + 13} x2={part.x + 28} y2={part.y + 27} stroke="#8a8272" strokeWidth={1.6} />
          <line x1={part.x + 21} y1={part.y + 20} x2={part.x + 35} y2={part.y + 20} stroke="#8a8272" strokeWidth={1.6} />
        </g>
        <circle cx={part.x + 28} cy={part.y + 20} r={2.2} fill="#5c6470" />
        <foreignObject overflow="visible" x={part.x + 2} y={part.y + 38} width={52} height={18}>
          <input type="range" min={0} max={100} value={v} title={`${v}%`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => apply(Number(e.target.value))}
            style={rangeStyle(part, 50)} />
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
        <rect x={part.x + 5} y={part.y + 4} width={30} height="17" rx="4" fill="#1c1f26" stroke="#343942" />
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
          fill={on ? '#1f4e79' : 'url(#plastic)'} stroke={on ? '#00a57d' : '#4a4f57'} strokeWidth={on ? 2 : 1.2} />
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
        <rect x={part.x + 14} y={part.y + 4} width={28} height={16} rx={6} fill={conducting ? '#8a2020' : '#3a1a1e'} stroke={conducting ? '#e5484d' : '#5a3238'} />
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
        <circle cx={part.x + 22} cy={part.y + 12} r="11" fill={t > 60 ? '#a34a24' : t < 10 ? '#2a5f8f' : '#3d6b4a'} stroke="#4a4f57" strokeWidth={1.2} />
        <ellipse cx={part.x + 18} cy={part.y + 8} rx="3.5" ry="5" fill="#fff" opacity="0.2" />
        <foreignObject overflow="visible" x={part.x - 2} y={part.y + 26} width={50} height={18}>
          <input type="range" min={-20} max={120} value={t} title={`${t}°C — NTC đổi trở kháng thật trong solver`}
            onPointerDown={e => e.stopPropagation()}
            onChange={e => onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, temp: Number(e.target.value) } } : q) })}
            style={rangeStyle(part, 48)} />
        </foreignObject>
        <text x={part.x + 22} y={part.y + 58} textAnchor="middle" fontSize={6.5} fill="#6b7280">NTC {t}°C</text>
        {renderPins(part)}
      </g>
    )
  }
  /** IC DIP đúng kích thước: thân 6.35 mm, chân 2.54 mm, hai hàng cách 7.62 mm. */
  function renderDip(part: CircuitPart, title: string, sub: string, extra?: ReactNode) {
    const def = partDef(part), x = part.x, y = part.y, w = def.w, h = def.h
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {def.pins.map(pin => {
          const left = pin.side === 'l'
          return <rect key={'ld' + pin.id} x={left ? x : x + w - 16} y={y + pin.dy - 3.2} width={16} height={6.4} rx={1} fill="#b9bfc9" stroke="#7d8390" strokeWidth={0.6} />
        })}
        <rect x={x + 8} y={y + 2} width={w - 16} height={h - 4} rx={3} fill="url(#pcbBlack)" stroke="#4a4f57" strokeWidth={1.2} />
        <rect x={x + 8} y={y + 2} width={w - 16} height={h - 4} rx={3} fill="url(#sheen)" style={{ pointerEvents: 'none' }} />
        <path d={`M ${x + w / 2 - 7} ${y + 2} a 7 7 0 0 0 14 0`} fill="#0c0e12" stroke="#4a4f57" />
        <circle cx={x + 18} cy={y + 17} r={2.4} fill="#3a4048" />
        <g transform={`translate(${x + w / 2},${y + h / 2}) rotate(-90)`} style={{ pointerEvents: 'none' }}>
          <text y={-1} textAnchor="middle" fontSize={12} fontWeight={700} fill="#c9cdd4" fontFamily="monospace">{title}</text>
          <text y={11} textAnchor="middle" fontSize={7} fill="#6b7280" fontFamily="monospace">{sub}</text>
        </g>
        {extra}
        {renderPins(part)}
      </g>
    )
  }
  function renderHc595(part: CircuitPart) {
    const q = ic595?.get(part.id) ?? 0
    const def = partDef(part)
    return renderDip(part, '74HC595', 'SHIFT REG · Q=0x' + q.toString(16).toUpperCase().padStart(2, '0'), (
      <>
        {def.pins.filter(pn => /^Q[0-7]$/.test(pn.id)).map(pn => (
          <circle key={pn.id} cx={part.x + (pn.side === 'l' ? 20 : def.w - 20)} cy={part.y + pn.dy} r={3.4}
            fill={(q >> Number(pn.id[1])) & 1 ? '#00d89e' : '#2c313a'} stroke="#4a4f57" strokeWidth={0.8} />
        ))}
      </>
    ))
  }
  function renderL293d(part: CircuitPart) {
    return renderDip(part, 'L293D', 'H-BRIDGE ×2')
  }

  // ---------- Phase C: linh kiện QEMU-slave ----------
  /** Trạng thái slave của part theo devMap (idx gán lúc build SimSpec). */
  function devOf(part: CircuitPart, kind: DevTarget['kind']) {
    const t = devMap?.get(part.id)
    return t && t.kind === kind ? dev?.[`${kind}:${t.idx}`] : undefined
  }
  /** Inject mV vào kênh ADC của GPIO mà chân ref nối vào. */
  function setAnalog(ref: CircuitPin, mv: number) {
    const c = analogCommand(doc, nets, ref, mv)
    if (c) onPinCommand?.(c)
  }
  /** PWM trên GPIO mà chân ref nối vào (route+pwm events). */
  function pwmOf(ref: CircuitPin) {
    const g = boardGpioFor(nets, ref)
    return g != null ? pwm?.[g] : undefined
  }
  /** Slider trong artwork bị phóng: co ngược để thanh trượt giữ độ dày bình thường nhưng vẫn dài bằng vùng artwork. */
  function rangeStyle(part: CircuitPart, w: number): React.CSSProperties {
    const sc = partDef(part).s ?? 1
    return { width: w * sc, height: 8, accentColor: '#ab1f24', maxWidth: 'none', transform: sc !== 1 ? `scale(${1 / sc})` : undefined, transformOrigin: '0 50%' }
  }
  /** Slider chỉnh prop của part (foreignObject input range). */
  function propSlider(part: CircuitPart, x: number, y: number, w: number,
    min: number, max: number, value: number, prop: string, onAfter?: (v: number, p: CircuitPart) => void) {
    return (
      <foreignObject overflow="visible" x={x} y={y} width={w} height={18}>
        <input type="range" min={min} max={max} value={value}
          onPointerDown={e => e.stopPropagation()}
          onChange={e => {
            const v = Number(e.target.value)
            const np = { ...part, props: { ...part.props, [prop]: v } }
            onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? np : q) })
            onAfter?.(v, np)
          }}
          style={rangeStyle(part, w - 4)} />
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
        <rect x={part.x + 24} y={part.y + 2} width={52} height={56} rx={4} fill="#f4f1ea" stroke="#b7b0a0" strokeWidth={1.2} />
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
        <rect x={part.x + 2} y={part.y + 2} width={136} height={82} rx={5} fill="#101318" stroke="#4a4f57" strokeWidth={1.2} />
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
        <rect x={part.x + 2} y={part.y + 2} width={172} height={56} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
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
        <rect x={part.x + 2} y={part.y + 2} width={100} height={88} rx={5} fill="#101318" stroke="#4a4f57" strokeWidth={1.2} />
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
        <rect x={part.x + 6} y={part.y + 6} width={88} height={88} rx={6} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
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
          fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} />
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
        <circle cx={part.x + 44} cy={part.y + 26} r={21} fill="url(#meshCap)" stroke="#5c6470" strokeWidth={1.4} />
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
        <rect x={part.x + 6} y={part.y + 4} width={64} height={28} rx={3} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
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
        <rect x={part.x + 8} y={part.y + 8} width={44} height={20} rx={4} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} />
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
        <rect x={part.x + 4} y={part.y + 8} width={88} height={36} rx={4} fill="#ab1f24" stroke="#7a1519" strokeWidth={1.2} />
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
        <rect x={part.x + 4} y={part.y + 12} width={52} height={34} rx={3} fill="url(#metal)" stroke="#8a8f98" strokeWidth={1} />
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
  const stepperGpio = (id: string) => ['IN1', 'IN2', 'IN3', 'IN4'].map(pin => boardGpioFor(nets, { part: id, pin }))
  /** Cộng dồn bước theo pha mới của 4 cuộn dây. */
  function turnStepper(id: string, mask: number) {
    const prev = stepPos.current[id] ?? { steps: 0, last: -1 }, idx = STEP_PHASES.indexOf(mask)
    const d = running && idx >= 0 && prev.last >= 0 ? (idx - prev.last + 8) % 8 : 0
    return stepPos.current[id] = { steps: prev.steps + (d <= 4 ? d : d - 8), last: idx }
  }
  function renderStepper(part: CircuitPart) {
    const lv = (p: string) => netLevel({ part: part.id, pin: p })
    const mask = ((lv('IN1') ? 8 : 0) | (lv('IN2') ? 4 : 0) | (lv('IN3') ? 2 : 0) | (lv('IN4') ? 1 : 0))
    // nối thẳng vào chân board thì đã đếm theo từng cạnh; qua IC trung gian thì suy từ mức điện khi vẽ
    const direct = !!onEdges && stepperGpio(part.id).every(g => g != null)
    const prev = direct ? stepPos.current[part.id] ?? { steps: 0, last: -1 } : turnStepper(part.id, mask)
    const ang = (prev.steps * (360 / 2048) * 8) % 360   // 8 nửa-bước/pulse-seq → ~5.625°/bước thu nhỏ hiển thị
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* bo ULN2003 + động cơ 28BYJ có tai mặt bích + trục + dây màu */}
        <rect x={part.x + 6} y={part.y + 44} width={104} height={30} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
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
        <circle cx={part.x + 58} cy={part.y + 26} r={18} fill="url(#metal)" stroke="#8a8f98" strokeWidth={1.4} />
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
        <rect x={part.x + 6} y={part.y + 4} width={64} height={40} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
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
        <rect x={part.x + 4} y={part.y + 4} width={76} height={36} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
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
    return renderDip(part, '24C256', 'EEPROM 32KB', running && !wired
      ? <text x={part.x + partDef(part).w / 2} y={part.y + partDef(part).h + 14} textAnchor="middle" fontSize={7} fill="#f5a524">chưa nối I2C</text>
      : undefined)
  }

  function renderUno(part: CircuitPart) {
    const def = partDef(part)
    const led13 = running && pinStates[13] === 1
    const mx = part.x, my = part.y, w = def.w, h = def.h, cx = mx + w / 2
    const rails = (['l', 'r'] as const).map(sd => {
      const ps = def.pins.filter(q => q.side === sd)
      const y0 = Math.min(...ps.map(q => q.dy)) - 12, y1 = Math.max(...ps.map(q => q.dy)) + 12
      return <rect key={sd} x={sd === 'l' ? mx - 10 : mx + w - 10} y={my + y0} width={20} height={y1 - y0} rx={2.5} fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.8} />
    })
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={7} fill="url(#unoPcb)" stroke="#0a5a68" strokeWidth={1.5} />
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={7} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        <rect x={mx - 12} y={my} width={w + 24} height={h} rx={7} fill="url(#sheen)" style={{ pointerEvents: 'none' }} />
        {/* lỗ bắt vít */}
        {[[mx - 2, my + 22], [mx + w + 2, my + 22], [mx + 36, my + h - 22], [mx + w - 36, my + h - 22]].map(([hx, hy], i) => (
          <g key={i}>
            <circle cx={hx} cy={hy} r={9} fill="#0d4a56" stroke="#c9a227" strokeWidth={1.4} />
            <circle cx={hx} cy={hy} r={4.2} fill="#083038" />
          </g>
        ))}
        {/* cổng USB-B (12×16 mm) nhô ra mép trên */}
        <rect x={mx + 44} y={my - 14} width={108} height={136} rx={4} fill="url(#metal)" stroke="#8a8f98" strokeWidth={1.4} />
        <rect x={mx + 54} y={my - 4} width={88} height={108} rx={2} fill="#9aa0a8" />
        <rect x={mx + 62} y={my + 4} width={72} height={90} rx={1.5} fill="#2c313a" />
        <rect x={mx + 76} y={my + 12} width={44} height={70} fill="#0d1013" />
        {/* jack DC (9×14 mm) */}
        <rect x={mx + w - 150} y={my - 14} width={104} height={124} rx={5} fill="#1c1f26" stroke="#4a4f57" strokeWidth={1.2} />
        <circle cx={mx + w - 98} cy={my + 52} r={30} fill="#101318" stroke="#3a4048" strokeWidth={2} />
        <circle cx={mx + w - 98} cy={my + 52} r={12} fill="#05070a" stroke="#5c6470" strokeWidth={1.2} />
        {/* nút reset + LED L / TX / RX / ON */}
        <rect x={mx + 178} y={my + 34} width={44} height={44} rx={5} fill="url(#metal)" stroke="#8a8f98" />
        <rect x={mx + 186} y={my + 42} width={28} height={28} rx={14} fill="#c43b3b" stroke="#7d2323" />
        <text x={mx + 200} y={my + 92} textAnchor="middle" fontSize={9} fill="#c9cdd4" fontFamily="monospace">RESET</text>
        {[['L', led13 ? '#f5d024' : '#3a4048', 0], ['TX', '#3a4048', 1], ['RX', '#3a4048', 2], ['ON', running ? '#22c55e' : '#2c313a', 3]].map(([t, c, i], k) => (
          <g key={k}>
            <rect x={cx - 36 + (i as number) * 26} y={my + 150} width={14} height={8} rx={1.5} fill={c as string} stroke="#8a8f98" strokeWidth={0.8} />
            {led13 && t === 'L' && <circle cx={cx - 29} cy={my + 154} r={14} fill="#f5d024" opacity={0.3} />}
            <text x={cx - 29 + (i as number) * 26} y={my + 172} textAnchor="middle" fontSize={8} fill="#e8edf4" fontFamily="monospace">{t as string}</text>
          </g>
        ))}
        {/* ICSP 2×3 */}
        <rect x={cx + 36} y={my + 236} width={46} height={32} rx={2} fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.8} />
        {[0, 1, 2].map(c => [0, 1].map(r => <circle key={c + '-' + r} cx={cx + 47 + c * 12} cy={my + 245 + r * 14} r={3.2} fill="#0a0c0f" stroke="#c9a227" strokeWidth={0.8} />))}
        {/* ATmega328P DIP-28 dựng đứng: thân 7.5 mm, hai hàng chân cách 7.62 mm */}
        <g>
          {Array.from({ length: 14 }, (_, i) => (
            <g key={i}>
              <rect x={cx - 42} y={my + 250 + i * 22 - 3} width={16} height={6} rx={1} fill="#b9bfc9" stroke="#7d8390" strokeWidth={0.5} />
              <rect x={cx + 26} y={my + 250 + i * 22 - 3} width={16} height={6} rx={1} fill="#b9bfc9" stroke="#7d8390" strokeWidth={0.5} />
            </g>
          ))}
          <rect x={cx - 34} y={my + 238} width={68} height={316} rx={3} fill="url(#pcbBlack)" stroke="#3a4048" />
          <path d={`M ${cx - 7} ${my + 238} a 7 7 0 0 0 14 0`} fill="#0c0e12" stroke="#3a4048" />
          <g transform={`translate(${cx},${my + 396}) rotate(-90)`} style={{ pointerEvents: 'none' }}>
            <text textAnchor="middle" fontSize={13} fontWeight={700} fill="#c9cdd4" fontFamily="monospace">ATmega328P</text>
            <text y={13} textAnchor="middle" fontSize={8} fill="#6b7280" fontFamily="monospace">avr8js · 16 MHz</text>
          </g>
        </g>
        {/* thạch anh 16 MHz + tụ hóa cạnh jack */}
        <rect x={mx + 60} y={my + h - 130} width={52} height={22} rx={5} fill="url(#metal)" stroke="#8a8f98" />
        {[0, 1].map(i => (
          <g key={i}>
            <rect x={mx + 66 + i * 48} y={my + 150} width={38} height={44} rx={8} fill="#22262d" stroke="#3a4048" />
            <rect x={mx + 66 + i * 48} y={my + 150} width={38} height={14} rx={6} fill="url(#metal)" opacity={0.9} />
          </g>
        ))}
        {rails}
        {def.pins.map(pin => (
          <rect key={'cell' + pin.id} x={mx + pin.dx - 8} y={my + pin.dy - 9} width={16} height={18} fill="none" stroke="#1e232b" strokeWidth={0.8} />
        ))}
        {def.pins.map(pin => (
          <circle key={'pad' + pin.id} cx={mx + pin.dx} cy={my + pin.dy} r={6.8} fill="#0d0f12" stroke="#c9a227" strokeWidth={1.4} />
        ))}
        {def.pins.map(pin => (
          <text key={pin.id}
            x={mx + pin.dx + (pin.side === 'l' ? 14 : -14)} y={my + pin.dy + 3}
            textAnchor={pin.side === 'l' ? 'start' : 'end'} fontSize={8} fill="#e8edf4" fontFamily="monospace"
            style={{ pointerEvents: 'none' }}>{pin.label}</text>
        ))}
        <text x={cx} y={my + h - 10} textAnchor="middle" fontSize={13} fontWeight={700} fill="#e8edf4" fontFamily="monospace" letterSpacing={2}>ARDUINO UNO R3</text>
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
        <rect x={part.x + 4} y={part.y + 14} width={36} height={22} rx={3} fill="url(#plastic)" stroke={receiving ? '#e5484d' : '#4a4f57'} strokeWidth={receiving ? 2 : 1.2} />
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
        <rect x={part.x + 8} y={part.y + 4} width={48} height={112} rx={10} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} />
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
        <rect x={part.x + 6} y={part.y + 6} width={84} height={98} rx={5} fill="url(#pcbBlue)" stroke={tapped ? '#f5a524' : '#16406e'} strokeWidth={tapped ? 2.5 : 1.2} />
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
        <rect x={part.x + 4} y={part.y + 6} width={76} height={40} rx={4} fill="#f4f1ea" stroke="#c9c4b8" strokeWidth={1.2} />
        <rect x={part.x + 4} y={part.y + 6} width={76} height={10} rx={4} fill="#ab1f24" opacity={0.9} />
        <rect x={part.x + 10} y={part.y + 22} width={14} height={10} rx={1.5} fill="url(#gold)" stroke="#b07a1a" />
        <text x={part.x + 50} y={part.y + 30} textAnchor="middle" fontSize={6.5} fill="#5b5243" fontFamily="monospace">{String(part.props.uid ?? 'A1B2C3D4')}</text>
        <text x={part.x + 46} y={part.y + 38} textAnchor="middle" fontSize={4.4} fill="#8a8272">kéo lại gần đầu đọc để quẹt</text>
      </g>
    )
  }

  const KEYS = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D']
  function renderKeypad(part: CircuitPart) {
    const pressedKey = keyDown[part.id]
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 8} width={152} height={174} rx={10} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} />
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

  // ================= Phase F: linh kiện mở rộng (Wokwi-style) =================
  const [clkBlink, setClkBlink] = useState<Record<string, boolean>>({})
  const stepCount = useRef<Record<string, number>>({})
  const sr165 = useRef<Map<string, number>>(new Map()).current
  const hc165Ph = useRef<Record<string, { latched: number; bit: number }>>({})
  const prevGpio = useRef<Record<number, number>>({})
  const clkRef = useRef<Record<string, { v: number; last: number }>>({})
  const [spinAng, setSpinAng] = useState(0)
  const spins = doc.parts.some(p => p.type === 'fan' || p.type === 'vibro' || p.type === 'nema17')
  useEffect(() => {
    if (!running || !spins) return
    const t = setInterval(() => setSpinAng(a => (a + 22) % 360), 50)
    return () => clearInterval(t)
  }, [running, spins])
  // clock-gen: phát xung vuông vào chân OUT theo props.hz
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => {
      const now = performance.now()
      for (const p of doc.parts) {
        if (p.type !== 'clock-gen') continue
        const hz = Math.max(1, Math.min(1000, Number(p.props.hz ?? 1)))
        const st = clkRef.current[p.id] ?? (clkRef.current[p.id] = { v: 0, last: now })
        if (now - st.last >= 500 / hz) {
          st.last = now; st.v = st.v ? 0 : 1
          injectTo(p, 'OUT', st.v)
          setClkBlink(m => ({ ...m, [p.id]: !!st.v }))
        }
      }
    }, 15)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, doc])
  // Giải mã cạnh lên: A4988 đếm STEP; 74HC165 latch + shift-out bit vào chân Q7
  function onEdge(levels: Record<number, number>, prev: Record<number, number>) {
    for (const p of doc.parts) {
      if (p.type === 'a4988') {
        const g = boardGpioFor(nets, { part: p.id, pin: 'STEP' })
        if (g != null && levels[g] === 1 && prev[g] !== 1)
          stepCount.current[p.id] = (stepCount.current[p.id] ?? 0) + 1
      } else if (p.type === 'stepper') {
        const io = stepperGpio(p.id)
        if (io.every(g => g != null) && io.some(g => levels[g!] !== prev[g!])) turnStepper(p.id, io.reduce<number>((m, g) => m << 1 | (levels[g!] ? 1 : 0), 0))
      } else if (p.type === 'hc165') {
        const pl = boardGpioFor(nets, { part: p.id, pin: 'PL' })
        const cp = boardGpioFor(nets, { part: p.id, pin: 'CP' })
        const q7 = boardGpioFor(nets, { part: p.id, pin: 'Q7' })
        const ph = hc165Ph.current[p.id] ?? (hc165Ph.current[p.id] = { latched: 0, bit: 0 })
        if (pl != null && levels[pl] === 0 && prev[pl] !== 0) { ph.latched = Number(p.props.sw ?? 0); ph.bit = 0 }
        if (cp != null && levels[cp] === 1 && prev[cp] !== 1 && ph.bit < 8 && q7 != null) {
          onInjectPin(q7, (ph.latched >> (7 - ph.bit)) & 1); ph.bit++
          sr165.set(p.id, (ph.latched >> (7 - ph.bit)) & 0xff)
        }
      }
    }
  }
  const edgeRef = useRef(onEdge)
  edgeRef.current = onEdge
  const feed = !!onEdges
  useEffect(() => onEdges?.((g, v) => {
    const prev = prevGpio.current
    prevGpio.current = { ...prev, [g]: v }
    edgeRef.current(prevGpio.current, prev)
  }), [onEdges])
  // nơi không cấp luồng cạnh xung: suy ra từ mức chân giữa hai lần vẽ
  useEffect(() => {
    if (!running) { prevGpio.current = {}; return }
    if (feed) return
    onEdge(pinStates, prevGpio.current)
    prevGpio.current = { ...pinStates }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinStates, doc, running, nets, feed])

  /** Inject mức logic lên GPIO nối với chân `pinId` của part (nếu đang chạy). */
  function injectTo(part: CircuitPart, pinId: string, v: number | null) {
    const g = boardGpioFor(nets, { part: part.id, pin: pinId })
    if (g != null && running) onInjectPin(g, v)
  }
  /** Mức logic trên net của chân pinId. */
  const lv = (part: CircuitPart, pinId: string) => netLevel({ part: part.id, pin: pinId })
  /** PWM trên net của chân pinId. */
  const pwmOfPin = (part: CircuitPart, pinId: string) => pwmOf({ part: part.id, pin: pinId })
  /** Công suất cấp cho tải: áp thật giữa '+' và '−' (relay hở thì tải tắt). */
  const powered = (part: CircuitPart) => loadPower({ nets, pinStates, pwm, elec, running }, part.id)
  /** PCB module nhỏ: bo xanh + lỗ vít 4 góc + silkscreen tên. */
  function modPcb(part: CircuitPart, inner: ReactNode, opt?: { label?: string; pcb?: 'blue' | 'red' | 'purple' | 'black' }) {
    const def = partDef(part)
    const s = def.s ?? 1
    const w = def.w / s, h = def.h / s
    const fill = opt?.pcb === 'red' ? '#7d2323' : opt?.pcb === 'purple' ? '#3d2a66' : opt?.pcb === 'black' ? 'url(#pcbBlack)' : 'url(#pcbBlue)'
    const stroke = opt?.pcb === 'red' ? '#5a1818' : opt?.pcb === 'purple' ? '#2a1d47' : opt?.pcb === 'black' ? '#4a4f57' : '#16406e'
    const ink = opt?.pcb === 'black' || opt?.pcb === 'purple' ? '#c9cdd4' : '#b8c9dd'
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 2} y={part.y + 2} width={w - 4} height={h - 4} rx={3} fill={fill} stroke={stroke} strokeWidth={1.2} />
        {/* bevel cạnh: sáng trên-trái, tối dưới-phải → PCB có độ dày */}
        <path d={`M ${part.x + 4} ${part.y + h - 5} L ${part.x + 4} ${part.y + 5} Q ${part.x + 4} ${part.y + 4} ${part.x + 5} ${part.y + 4} L ${part.x + w - 5} ${part.y + 4}`}
          fill="none" stroke="#ffffff" strokeOpacity={0.16} strokeWidth={1.1} />
        <path d={`M ${part.x + w - 4} ${part.y + 5} L ${part.x + w - 4} ${part.y + h - 5} Q ${part.x + w - 4} ${part.y + h - 4} ${part.x + w - 5} ${part.y + h - 4} L ${part.x + 5} ${part.y + h - 4}`}
          fill="none" stroke="#000000" strokeOpacity={0.3} strokeWidth={1.1} />
        <rect x={part.x + 2} y={part.y + 2} width={w - 4} height={h - 4} rx={3} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        <rect x={part.x + 2} y={part.y + 2} width={w - 4} height={h - 4} rx={3} fill="url(#sheen)" style={{ pointerEvents: 'none' }} />
        {[[7, 7], [w - 7, 7], [7, h - 7], [w - 7, h - 7]].map(([hx, hy], i) => (
          <g key={i}>
            <circle cx={part.x + hx} cy={part.y + hy} r={3} fill="none" stroke="url(#gold)" strokeWidth={1.1} />
            <circle cx={part.x + hx} cy={part.y + hy} r={1.7} fill="#0a0c0f" />
          </g>
        ))}
        {inner}
        <text x={part.x + w / 2} y={part.y + h - 4} textAnchor="middle" fontSize={4.5} fill={ink} fontFamily="monospace" style={{ pointerEvents: 'none' }}>{opt?.label ?? def.name}</text>
        {renderPins(part)}
      </g>
    )
  }
  /** Chip SMD nhỏ trên module. */
  const smdChip = (part: CircuitPart, x: number, y: number, w: number, label: string) => (
    <g>
      <rect x={part.x + x} y={part.y + y} width={w} height={10} rx={1} fill="#1c1f26" stroke="#343942" strokeWidth={0.7} />
      {Array.from({ length: 4 }, (_, i) => (
        <line key={i} x1={part.x + x + 2 + i * ((w - 4) / 3)} y1={part.y + y + 10} x2={part.x + x + 2 + i * ((w - 4) / 3)} y2={part.y + y + 12} stroke="#8a8f98" strokeWidth={0.8} />
      ))}
      <text x={part.x + x + w / 2} y={part.y + y + 7.5} textAnchor="middle" fontSize={3.4} fill="#7d8fa6" fontFamily="monospace">{label}</text>
    </g>
  )
  /** LED trạng thái nhỏ trên module. */
  const stLed = (part: CircuitPart, x: number, y: number, on: boolean, c = '#22c55e') => (
    <g>
      <circle cx={part.x + x} cy={part.y + y} r={2.6} fill={on ? c : '#2c313a'} stroke="#343942" strokeWidth={0.5} />
      {on && <circle cx={part.x + x} cy={part.y + y} r={4.6} fill={c} opacity={0.3} />}
    </g>
  )
  /** Biến trở tinh chỉnh (trim pot) trên module. */
  const trimPot = (part: CircuitPart, x: number, y: number, c = '#f08a24') => (
    <g>
      <rect x={part.x + x} y={part.y + y} width={10} height={10} rx={1.5} fill={c} stroke="#b07a1a" strokeWidth={0.6} />
      <line x1={part.x + x + 2.5} y1={part.y + y + 5} x2={part.x + x + 7.5} y2={part.y + y + 5} stroke="#b07a1a" strokeWidth={1} />
    </g>
  )
  /** Đẩy giá trị thanh ghi I2C hiện tại của part vào sim (sau khi đổi props). */
  function armI2c(part: CircuitPart) {
    const addr = I2C_SENSOR_ADDR[part.type]
    const fn = I2C_FEEDS[part.type]
    if (addr == null || !fn || !running) return
    for (const [r, v] of fn(part.props)) onPinCommand?.(`i2cset ${addr.toString(16)} ${r.toString(16)} ${(v & 0xff).toString(16)}`)
  }
  /** Slider analog cho part có ANALOG_FEEDS. */
  function feedSlider(part: CircuitPart, x: number, y: number, w: number, min: number, max: number, prop: string) {
    const f = ANALOG_FEEDS[part.type]
    return propSlider(part, x, y, w, min, max, Number(part.props[prop] ?? 0), prop, (_v, np) => {
      if (f) setAnalog({ part: part.id, pin: f.pin }, f.mv(np.props))
    })
  }
  /** Slider đổi prop rồi arm lại thanh ghi I2C. */
  function i2cSlider(part: CircuitPart, x: number, y: number, w: number, min: number, max: number, value: number, prop: string) {
    return propSlider(part, x, y, w, min, max, value, prop, (_v, np) => armI2c(np))
  }

  // ---- Nhập liệu ----
  function renderButton6(part: CircuitPart) {
    const down = !!pressed[part.id]
    const g = boardGpioFor(nets, { part: part.id, pin: '1' })
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 6} width={32} height={28} rx={3} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1} />
        {[[9, 11], [31, 11], [9, 29], [31, 29]].map(([cx, cy], i) => <circle key={i} cx={part.x + cx} cy={part.y + cy} r={1.6} fill="#3a4048" />)}
        <g onPointerDown={e => { e.stopPropagation(); setPressed(part.id, true); if (g != null && running) onInjectPin(g, 0) }}
          onPointerUp={e => { e.stopPropagation(); setPressed(part.id, false); if (g != null && running) onInjectPin(g, null) }}
          onPointerLeave={() => { if (down) { setPressed(part.id, false); if (g != null && running) onInjectPin(g, null) } }}
          style={{ cursor: 'pointer' }}>
          <rect x={part.x + 13} y={part.y + (down ? 15 : 12)} width={14} height={10} rx={1.5} fill={down ? '#7a1519' : '#ab1f24'} stroke="#5a1115" strokeWidth={0.7} />
        </g>
        {renderPins(part)}
      </g>
    )
  }
  function renderDip8(part: CircuitPart) {
    const sw = Number(part.props.sw ?? 0)
    const def = partDef(part)
    const toggle = (i: number) => {
      const nx = sw ^ (1 << i)
      onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, sw: nx } } : q) })
      const aG = boardGpioFor(nets, { part: part.id, pin: `${i + 1}A` })
      if (aG == null || !running) return
      const src = netLevel({ part: part.id, pin: `${i + 1}B` })
      onInjectPin(aG, ((nx >> i) & 1) ? (src ?? null) : null)
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {def.pins.map(pin => (
          <rect key={'lg' + pin.id} x={pin.side === 'l' ? part.x : part.x + def.w - 10} y={part.y + pin.dy - 2.5} width={10} height={5} rx={0.8} fill="#b9bfc9" stroke="#7d8390" strokeWidth={0.5} />
        ))}
        <rect x={part.x + 5} y={part.y + 4} width={def.w - 10} height={def.h - 8} rx={4} fill="#ab1f24" stroke="#7a1519" strokeWidth={1.2} />
        <text x={part.x + def.w / 2} y={part.y + 14} textAnchor="middle" fontSize={5.5} fill="#f4f1ea" fontFamily="monospace" fontWeight={700}>ON</text>
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} onPointerDown={e => { e.stopPropagation(); toggle(i) }} style={{ cursor: 'pointer' }}>
            <rect x={part.x + 12} y={part.y + 18 + i * 20} width={def.w - 24} height={16} rx={2} fill="#f4f1ea" stroke="#c9c4b8" strokeWidth={0.6} />
            <rect x={part.x + ((sw >> i) & 1 ? def.w - 28 : 14)} y={part.y + 20 + i * 20} width={14} height={12} rx={1.5} fill="#3d434e" />
            <text x={part.x + def.w / 2} y={part.y + 30 + i * 20} textAnchor="middle" fontSize={5} fill="#6b7280" fontFamily="monospace">{i + 1}</text>
          </g>
        ))}
        {renderPins(part)}
      </g>
    )
  }
  function renderSlidePot(part: CircuitPart) {
    const v = Number(part.props.value ?? 50)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 2} y={part.y + 8} width={96} height={16} rx={2.5} fill="#1c1f26" stroke="#4a4f57" strokeWidth={1} />
        <rect x={part.x + 8} y={part.y + 14} width={84} height={4} rx={2} fill="#0a0c0f" />
        <line x1={part.x + 10} y1={part.y + 16} x2={part.x + 90} y2={part.y + 16} stroke="#5c6470" strokeWidth={0.8} />
        <rect x={part.x + 12 + (v / 100) * 68} y={part.y + 10} width={10} height={12} rx={2} fill="url(#knob)" stroke="#6b7280" />
        {propSlider(part, part.x + 8, part.y + 26, 84, 0, 100, v, 'value', (nv) => setAnalog({ part: part.id, pin: 'W' }, (nv / 100) * 3300))}
        {renderPins(part)}
      </g>
    )
  }
  const KEYS34 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']
  function renderKeypad34(part: CircuitPart) {
    const pressedKey = keyDown[part.id]
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 8} width={152} height={174} rx={10} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} />
        <rect x={part.x + 16} y={part.y + 16} width={136} height={158} rx={6} fill="#16181d" />
        {KEYS34.map((k, i) => {
          const cx = part.x + 24 + (i % 3) * 46
          const cy = part.y + 24 + Math.floor(i / 3) * 40
          const down = pressedKey === k
          const row = `R${Math.floor(i / 3) + 1}`, col = `C${(i % 3) + 1}`
          return (
            <g key={k} transform={`translate(${cx},${cy})`}
              onPointerDown={e => { e.stopPropagation(); setKeyDown(part.id, k); onKeypad({ part: part.id, row, col }, true) }}
              onPointerUp={e => { e.stopPropagation(); setKeyDown(part.id, false); onKeypad({ part: part.id, row, col }, false) }}
              onPointerLeave={() => { if (pressedKey === k) { setKeyDown(part.id, false); onKeypad({ part: part.id, row, col }, false) } }}
              style={{ cursor: 'pointer' }}>
              <rect width={34} height={30} rx={5} y={down ? 2 : 0} fill={down ? '#ab1f24' : '#2c313a'} stroke="#1c1f26" strokeWidth={1} />
              <rect width={28} height={24} rx={3} x={3} y={down ? 5 : 3} fill={down ? '#c91f26' : '#343942'} />
              <text x={17} y={down ? 21 : 20} textAnchor="middle" fontSize={11} fill={down ? '#fff' : '#c9cdd4'} fontFamily="monospace">{k}</text>
            </g>
          )
        })}
        {renderPins(part)}
      </g>
    )
  }
  /** Digital toggle: đảo prop + inject OUT/DO. */
  function digToggle(part: CircuitPart, pinId: string, prop: string) {
    const on = !part.props[prop]
    onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, [prop]: on } } : q) })
    injectTo(part, pinId, on ? 1 : 0)
  }
  function renderTouch(part: CircuitPart) {
    const g = boardGpioFor(nets, { part: part.id, pin: 'OUT' })
    const down = !!pressed[part.id]
    return modPcb(part, (
      <>
        <g onPointerDown={e => { e.stopPropagation(); setPressed(part.id, true); if (g != null && running) onInjectPin(g, 1) }}
          onPointerUp={e => { e.stopPropagation(); setPressed(part.id, false); if (g != null && running) onInjectPin(g, 0) }}
          onPointerLeave={() => { if (down) { setPressed(part.id, false); if (g != null && running) onInjectPin(g, 0) } }}
          style={{ cursor: 'pointer' }}>
          <circle cx={part.x + 38} cy={part.y + 24} r={13} fill="none" stroke={down ? '#f5d024' : '#5c9ce6'} strokeWidth={2} />
          <circle cx={part.x + 38} cy={part.y + 24} r={8} fill="none" stroke={down ? '#f5d024' : '#5c9ce6'} strokeWidth={1.4} />
          <circle cx={part.x + 38} cy={part.y + 24} r={3} fill={down ? '#f5d024' : '#5c9ce6'} />
          <title>TTP223 — nhấn giữ để OUT=HIGH</title>
        </g>
        {smdChip(part, 18, 36, 16, 'TTP223')}
        {stLed(part, 62, 30, down, '#e5484d')}
      </>
    ))
  }
  function renderTilt(part: CircuitPart) {
    const on = !!part.props.on
    return modPcb(part, (
      <>
        <g onPointerDown={e => { e.stopPropagation(); digToggle(part, 'DO', 'on') }} style={{ cursor: 'pointer' }}>
          <g transform={`rotate(${on ? -24 : 24} ${part.x + 38} ${part.y + 26})`} style={{ transition: 'rotate .3s' }}>
            <rect x={part.x + 33} y={part.y + 12} width={10} height={28} rx={4} fill="url(#metal)" stroke="#7d8390" />
            <circle cx={part.x + 38} cy={part.y + 36} r={4} fill="#c9a227" />
          </g>
          <title>Nghiêng — click để đảo trạng thái</title>
        </g>
        {stLed(part, 60, 26, on)}
        {smdChip(part, 18, 42, 14, 'LM393')}
      </>
    ))
  }
  function renderReed(part: CircuitPart) {
    const on = !!part.props.on
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}
        onClick={e => { e.stopPropagation(); digToggle(part, '1', 'on') }}>
        <line x1={part.x} y1={part.y + 12} x2={part.x + 10} y2={part.y + 12} stroke="#9aa0a8" strokeWidth={1.6} />
        <line x1={part.x + 50} y1={part.y + 12} x2={part.x + 60} y2={part.y + 12} stroke="#9aa0a8" strokeWidth={1.6} />
        <rect x={part.x + 10} y={part.y + 5} width={40} height={14} rx={7} fill="#cfe8f5" opacity={0.5} stroke="#8ab4cc" strokeWidth={0.8} />
        <line x1={part.x + 12} y1={part.y + 12} x2={part.x + 30} y2={part.y + (on ? 12 : 8)} stroke="#c9a227" strokeWidth={1.4} />
        <line x1={part.x + 30} y1={part.y + 12} x2={part.x + 48} y2={part.y + 12} stroke="#c9a227" strokeWidth={1.4} />
        <text x={part.x + 30} y={part.y - 2} textAnchor="middle" fontSize={6} fill="#6b7280">REED {on ? 'đóng' : 'hở'}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderHall(part: CircuitPart) {
    const on = !!part.props.on
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}
        onClick={e => { e.stopPropagation(); injectTo(part, 'OUT', on ? 0 : 1); digToggle(part, 'OUT', 'on') }}>
        {[14, 22, 30].map(dx => <line key={dx} x1={part.x + dx} y1={part.y + 40} x2={part.x + dx} y2={part.y + 64} stroke="#9aa0a8" strokeWidth={1.6} />)}
        <path d={`M ${part.x + 6} ${part.y + 40} L ${part.x + 6} ${part.y + 20} A 16 16 0 0 1 ${part.x + 38} ${part.y + 20} L ${part.x + 38} ${part.y + 40} Z`}
          fill="url(#plastic)" stroke={on ? '#f5d024' : '#4a4f57'} strokeWidth={1.2} />
        <text x={part.x + 22} y={part.y + 32} textAnchor="middle" fontSize={7} fill={on ? '#f5d024' : '#8a8f98'} fontFamily="monospace" fontWeight={700}>A3144</text>
        {on && <><circle cx={part.x + 22} cy={part.y + 10} r={5} fill="#e5484d" /><circle cx={part.x + 22} cy={part.y + 10} r={2} fill="#f4f1ea" /></>}
        <title>Hall — click để đưa nam châm lại gần</title>
        {renderPins(part)}
      </g>
    )
  }
  function renderIrObstacle(part: CircuitPart) {
    const on = !!part.props.on
    return modPcb(part, (
      <>
        <g onPointerDown={e => { e.stopPropagation(); digToggle(part, 'OUT', 'on') }} style={{ cursor: 'pointer' }}>
          <circle cx={part.x + 28} cy={part.y + 18} r={7} fill="#e8edf4" stroke="#9aa0a8" strokeWidth={0.8} />
          <circle cx={part.x + 48} cy={part.y + 18} r={7} fill="#2c313a" stroke={on ? '#f5d024' : '#4a4f57'} strokeWidth={1} />
          {on && <line x1={part.x + 36} y1={part.y + 18} x2={part.x + 40} y2={part.y + 18} stroke="#e5484d" strokeWidth={1.4} strokeDasharray="2 1.4" />}
          <title>Vật cản IR — click để đặt vật trước mặt</title>
        </g>
        {on && <rect x={part.x + 30} y={part.y + 6} width={16} height={8} rx={1} fill="#8a8f98" opacity={0.6} />}
        {trimPot(part, 20, 38)}{trimPot(part, 46, 38)}
        {stLed(part, 64, 42, on, '#e5484d')}
      </>
    ))
  }
  function renderTrack(part: CircuitPart) {
    const gray = Number(part.props.gray ?? 50)
    const on = gray < 40
    return modPcb(part, (
      <>
        <rect x={part.x + 20} y={part.y + 10} width={20} height={16} rx={2} fill="#1c1f26" stroke="#343942" />
        <circle cx={part.x + 26} cy={part.y + 18} r={4} fill="#e8edf4" />
        <circle cx={part.x + 34} cy={part.y + 18} r={4} fill="#2c313a" stroke="#4a4f57" />
        <rect x={part.x + 44} y={part.y + 8} width={24} height={20} rx={2} fill={`hsl(0 0% ${gray}%)`} stroke="#4a4f57" strokeWidth={0.8} />
        <text x={part.x + 56} y={part.y + 22} textAnchor="middle" fontSize={4.5} fill={gray > 50 ? '#1c1f26' : '#c9cdd4'}>vạch</text>
        {feedSlider(part, part.x + 14, part.y + 32, 48, 0, 100, 'gray')}
        {stLed(part, 68, 40, on)}
        {smdChip(part, 12, 44, 14, 'LM393')}
      </>
    ))
  }
  function renderClockGen(part: CircuitPart) {
    const hz = Number(part.props.hz ?? 1)
    return modPcb(part, (
      <>
        <rect x={part.x + 18} y={part.y + 8} width={24} height={14} rx={2} fill="url(#metal)" stroke="#8a8f98" />
        <rect x={part.x + 18} y={part.y + 8} width={24} height={5} rx={1.5} fill="#eceff4" opacity={0.6} />
        <text x={part.x + 30} y={part.y + 18} textAnchor="middle" fontSize={4} fill="#3a4048">XTAL</text>
        {stLed(part, 56, 16, clkBlink[part.id] ?? false, '#f5d024')}
        {propSlider(part, part.x + 10, part.y + 30, 56, 1, 100, hz, 'hz')}
        <text x={part.x + 38} y={part.y + 44} textAnchor="middle" fontSize={4.5} fill="#8a8f98">{hz}Hz → OUT</text>
      </>
    ))
  }

  // ---- Analog sensors ----
  function to92(part: CircuitPart, label: string, inner?: ReactNode) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {[14, 22, 30].map(dx => <line key={dx} x1={part.x + dx} y1={part.y + 40} x2={part.x + dx} y2={part.y + 64} stroke="#9aa0a8" strokeWidth={1.6} />)}
        <path d={`M ${part.x + 6} ${part.y + 40} L ${part.x + 6} ${part.y + 20} A 16 16 0 0 1 ${part.x + 38} ${part.y + 20} L ${part.x + 38} ${part.y + 40} Z`}
          fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.2} />
        <text x={part.x + 22} y={part.y + 32} textAnchor="middle" fontSize={6.5} fill="#8a8f98" fontFamily="monospace" fontWeight={700}>{label}</text>
        {inner}
        {renderPins(part)}
      </g>
    )
  }
  function renderLm35(part: CircuitPart) {
    const t = Number(part.props.temp ?? 25)
    return to92(part, 'LM35', (
      <>
        <text x={part.x + 22} y={part.y + 52} textAnchor="middle" fontSize={6} fill="#6b7280">{t}°C</text>
        {propSlider(part, part.x - 4, part.y + 40, 48, -40, 150, t, 'temp', (v) => setAnalog({ part: part.id, pin: 'OUT' }, v * 10))}
      </>
    ))
  }
  function renderFlame(part: CircuitPart) {
    const f = Number(part.props.flame ?? 0)
    return modPcb(part, (
      <>
        <circle cx={part.x + 38} cy={part.y + 16} r={9} fill="#05070a" stroke="#3a4048" strokeWidth={1} />
        <circle cx={part.x + 38} cy={part.y + 16} r={5} fill="url(#glassDome)" />
        {f > 30 && <circle cx={part.x + 38} cy={part.y + 16} r={12} fill="none" stroke="#f5a524" strokeWidth={1.4} opacity={0.7} />}
        {feedSlider(part, part.x + 10, part.y + 30, 56, 0, 100, 'flame')}
        {stLed(part, 64, 44, f > 30, '#e5484d')}
        {smdChip(part, 14, 40, 14, 'LM393')}
      </>
    ))
  }
  function renderRain(part: CircuitPart) {
    const r = Number(part.props.rain ?? 0)
    return modPcb(part, (
      <>
        {[0, 1, 2, 3, 4].map(i => <line key={i} x1={part.x + 18 + i * 10} y1={part.y + 8} x2={part.x + 18 + i * 10} y2={part.y + 26} stroke="#c9a227" strokeWidth={2.4} strokeDasharray="2.5 2" />)}
        {r > 30 && <ellipse cx={part.x + 40} cy={part.y + 17} rx={16} ry={5} fill="#5d9cec" opacity={0.35} />}
        {feedSlider(part, part.x + 10, part.y + 32, 56, 0, 100, 'rain')}
        {stLed(part, 66, 40, r > 30, '#5d9cec')}
      </>
    ))
  }
  function renderSound(part: CircuitPart) {
    const db = Number(part.props.db ?? 30)
    return modPcb(part, (
      <>
        <circle cx={part.x + 30} cy={part.y + 16} r={10} fill="url(#metal)" stroke="#7d8390" strokeWidth={0.8} />
        <circle cx={part.x + 30} cy={part.y + 16} r={5.5} fill="#1a1e24" />
        {db > 60 && <><path d={`M ${part.x + 46} ${part.y + 10} A 10 10 0 0 1 ${part.x + 46} ${part.y + 22}`} fill="none" stroke="#f5a524" strokeWidth={1.6} /><path d={`M ${part.x + 50} ${part.y + 6} A 16 16 0 0 1 ${part.x + 50} ${part.y + 26}`} fill="none" stroke="#f5a524" strokeWidth={1.6} opacity={0.6} /></>}
        {feedSlider(part, part.x + 10, part.y + 32, 56, 0, 120, 'db')}
        {stLed(part, 66, 42, db > 60)}
        {smdChip(part, 12, 42, 14, 'LM393')}
      </>
    ))
  }
  const MQ_COLORS: Record<string, string> = { mq3: '#e5484d', mq5: '#f5a524', mq7: '#8b5cf6', mq9: '#00a57d', mq135: '#5d9cec' }
  function renderMqX(part: CircuitPart) {
    const ppm = Number(part.props.ppm ?? 200)
    const c = MQ_COLORS[part.type] ?? '#8a8f98'
    const label = part.type.toUpperCase()
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 34} width={72} height={20} rx={4} fill="url(#pcbBlue)" stroke="#16406e" strokeWidth={1.2} />
        <circle cx={part.x + 44} cy={part.y + 18} r={17} fill="url(#meshCap)" stroke="#8a8f98" strokeWidth={1} />
        {[-12, -6, 0, 6, 12].map(dx => <line key={'v' + dx} x1={part.x + 44 + dx} y1={part.y + (Math.abs(dx) > 8 ? 6 : 2)} x2={part.x + 44 + dx} y2={part.y + (Math.abs(dx) > 8 ? 30 : 34)} stroke="#7d8390" strokeWidth={0.6} />)}
        {[6, 12, 18, 24, 30].map(dy => <line key={'h' + dy} x1={part.x + 30} y1={part.y + dy} x2={part.x + 58} y2={part.y + dy} stroke="#7d8390" strokeWidth={0.6} />)}
        <rect x={part.x + 33} y={part.y + 30} width={22} height={7} rx={2} fill="#1c1f26" stroke="#343942" strokeWidth={0.6} />
        {ppm > 800 && <circle cx={part.x + 44} cy={part.y + 18} r={20} fill={c} opacity={0.12} />}
        {smdChip(part, 14, 40, 14, 'LM393')}
        {trimPot(part, 58, 38)}
        {stLed(part, 68, 44, ppm > 800, '#e5484d')}
        <text x={part.x + 44} y={part.y + 62} textAnchor="middle" fontSize={6.5} fill="#6b7280">{label} {ppm}ppm</text>
        {feedSlider(part, part.x + 8, part.y + 52, 72, 50, part.type === 'mq135' ? 400 : 2000, 'ppm')}
        {renderPins(part)}
      </g>
    )
  }
  function renderWater(part: CircuitPart) {
    const wl = Number(part.props.level ?? 40)
    return modPcb(part, (
      <>
        <rect x={part.x + 14} y={part.y + 6} width={20} height={34} rx={1.5} fill="#0e8a5f" stroke="#0a6b49" />
        {Array.from({ length: 8 }, (_, i) => <line key={i} x1={part.x + 16} y1={part.y + 9 + i * 4} x2={part.x + 32} y2={part.y + 9 + i * 4} stroke="#c9a227" strokeWidth={1.2} opacity={wl / 100 > i / 8 ? 1 : 0.3} />)}
        {feedSlider(part, part.x + 40, part.y + 12, 30, 0, 100, 'level')}
      </>
    ))
  }
  function renderFlex(part: CircuitPart) {
    const b = Number(part.props.bend ?? 0)
    const bend = (b / 100) * 40
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <path d={`M ${part.x + 4} ${part.y + 8} Q ${part.x + 50} ${part.y + 8 + bend} ${part.x + 96} ${part.y + 8}`} fill="none" stroke="#8a5a2b" strokeWidth={9} strokeLinecap="round" />
        <path d={`M ${part.x + 4} ${part.y + 8} Q ${part.x + 50} ${part.y + 8 + bend} ${part.x + 96} ${part.y + 8}`} fill="none" stroke="#a06a35" strokeWidth={6} />
        <rect x={part.x + 88} y={part.y + 2} width={10} height={14} rx={1.5} fill="url(#metal)" stroke="#7d8390" />
        {propSlider(part, part.x + 20, part.y + 14, 60, 0, 100, b, 'bend', (_v, np) => setAnalog({ part: part.id, pin: 'SIG' }, 800 + (Number(np.props.bend) / 100) * 1800))}
        <text x={part.x + 50} y={part.y + 30} textAnchor="middle" fontSize={5.5} fill="#6b7280">FLEX {b}°</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderForce(part: CircuitPart) {
    const f = Number(part.props.force ?? 0)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={part.x + 30} cy={part.y + 24} r={24} fill="#1c1f26" stroke={f > 60 ? '#f5a524' : '#4a4f57'} strokeWidth={1.4} />
        <circle cx={part.x + 30} cy={part.y + 24} r={17} fill="#2a2e36" />
        {f > 0 && <circle cx={part.x + 30} cy={part.y + 24} r={10 + f / 14} fill="none" stroke="#f5a524" strokeWidth={1.2} opacity={0.5} />}
        {propSlider(part, part.x + 8, part.y + 44, 44, 0, 100, f, 'force', (_v, np) => setAnalog({ part: part.id, pin: 'SIG' }, (Number(np.props.force) / 100) * 3300))}
        <text x={part.x + 30} y={part.y + 56} textAnchor="middle" fontSize={5.5} fill="#6b7280">FSR {f}%</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderPulse(part: CircuitPart) {
    const bpm = Number(part.props.bpm ?? 72)
    return modPcb(part, (
      <>
        <circle cx={part.x + 30} cy={part.y + 18} r={11} fill="#16181d" stroke="#4a4f57" strokeWidth={1.4} />
        <path d={`M ${part.x + 24} ${part.y + 18} h 3 l 2 -6 l 3 12 l 2 -6 h 3`} fill="none" stroke="#e5484d" strokeWidth={1.2} />
        {feedSlider(part, part.x + 10, part.y + 32, 56, 40, 180, 'bpm')}
        <text x={part.x + 56} y={part.y + 44} textAnchor="middle" fontSize={5} fill="#6b7280">{bpm}bpm</text>
      </>
    ))
  }
  function renderMic(part: CircuitPart) {
    return modPcb(part, (
      <>
        <rect x={part.x + 28} y={part.y + 6} width={20} height={20} rx={10} fill="url(#metal)" stroke="#7d8390" />
        {[0, 1, 2].map(i => <circle key={i} cx={part.x + 33 + i * 5} cy={part.y + 16} r={1.2} fill="#0a0c0f" />)}
        {smdChip(part, 14, 32, 14, part.type === 'mic' ? 'MAX9814' : 'MAX4466')}
        {feedSlider(part, part.x + 10, part.y + 44, 56, 0, 100, 'db')}
      </>
    ))
  }
  function renderAcs712(part: CircuitPart) {
    const a = Number(part.props.amps ?? 0)
    return modPcb(part, (
      <>
        {smdChip(part, 34, 10, 18, 'ACS712')}
        <rect x={part.x + 14} y={part.y + 10} width={12} height={22} rx={1.5} fill="#0e8a5f" stroke="#0a6b49" />
        {[14, 24].map(cy => <circle key={cy} cx={part.x + 20} cy={part.y + cy} r={3.6} fill="#0a6b49" />)}
        {feedSlider(part, part.x + 10, part.y + 38, 56, -30, 30, 'amps')}
        <text x={part.x + 46} y={part.y + 52} textAnchor="middle" fontSize={4.5} fill="#8a8f98">{a}A</text>
      </>
    ))
  }
  function renderVoltDiv(part: CircuitPart) {
    const v = Number(part.props.vin ?? 12)
    return modPcb(part, (
      <>
        <rect x={part.x + 30} y={part.y + 10} width={16} height={10} rx={1} fill="#22262d" stroke="#3a4048" />
        <text x={part.x + 38} y={part.y + 18} textAnchor="middle" fontSize={4} fill="#8a8f98">30k/7.5k</text>
        {feedSlider(part, part.x + 10, part.y + 28, 56, 0, 25, 'vin')}
        <text x={part.x + 38} y={part.y + 44} textAnchor="middle" fontSize={5} fill="#b8c9dd">{v}V</text>
      </>
    ))
  }
  function renderTurbidity(part: CircuitPart) {
    const ntu = Number(part.props.ntu ?? 50)
    return modPcb(part, (
      <>
        <rect x={part.x + 16} y={part.y + 8} width={16} height={24} rx={6} fill="#cfe8f5" opacity={0.7} stroke="#8ab4cc" />
        <rect x={part.x + 16} y={part.y + (8 + 24 * Math.min(1, ntu / 300))} width={16} height={24 * (1 - Math.min(1, ntu / 300))} rx={4} fill="#a06a35" opacity={0.5} />
        {feedSlider(part, part.x + 38, part.y + 14, 32, 0, 300, 'ntu')}
        {stLed(part, 58, 36, ntu > 150, '#f5a524')}
      </>
    ))
  }
  function renderPh(part: CircuitPart) {
    const ph = Number(part.props.ph ?? 7)
    return modPcb(part, (
      <>
        <rect x={part.x + 16} y={part.y + 8} width={14} height={26} rx={6} fill={ph < 7 ? '#e5484d' : '#5d9cec'} opacity={0.7} stroke="#4a4f57" />
        <rect x={part.x + 34} y={part.y + 10} width={10} height={22} rx={1.5} fill="#22262d" stroke="#3a4048" />
        {feedSlider(part, part.x + 10, part.y + 40, 56, 0, 14, 'ph')}
        <text x={part.x + 58} y={part.y + 36} textAnchor="middle" fontSize={5} fill="#b8c9dd">pH {ph}</text>
      </>
    ))
  }
  function renderUv(part: CircuitPart) {
    const uvi = Number(part.props.uvi ?? 0)
    return modPcb(part, (
      <>
        <rect x={part.x + 30} y={part.y + 8} width={16} height={14} rx={1.5} fill="#3d2a66" stroke="#2a1d47" />
        <rect x={part.x + 34} y={part.y + 11} width={8} height={8} rx={1} fill="#8b5cf6" opacity={uvi > 2 ? 0.9 : 0.35} />
        {feedSlider(part, part.x + 10, part.y + 30, 56, 0, 15, 'uvi')}
        <text x={part.x + 38} y={part.y + 46} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">UV {uvi}</text>
      </>
    ))
  }
  function renderSoilCap(part: CircuitPart) {
    const m = Number(part.props.moist ?? 40)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <path d={`M ${part.x + 8} ${part.y + 6} L ${part.x + 68} ${part.y + 6} L ${part.x + 68} ${part.y + 40} L ${part.x + 38} ${part.y + 72} L ${part.x + 8} ${part.y + 40} Z`}
          fill="url(#pcbBlack)" stroke="#4a4f57" strokeWidth={1.2} />
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1={part.x + 12} y1={part.y + 34 + i * 4} x2={part.x + 64} y2={part.y + 34 + i * 4} stroke="#3a4048" strokeWidth={0.8} opacity={0.7} />)}
        <rect x={part.x + 30} y={part.y + 10} width={16} height={12} rx={1} fill="#22262d" stroke="#3a4048" />
        {stLed(part, 56, 16, m > 60, '#00a57d')}
        <text x={part.x + 38} y={part.y + 30} textAnchor="middle" fontSize={5.5} fill="#c9cdd4">{m}%</text>
        {feedSlider(part, part.x + 10, part.y + 44, 56, 0, 100, 'moist')}
        {renderPins(part)}
      </g>
    )
  }

  // ---- Truyền động / hiển thị / nguồn ----
  function renderFan(part: CircuitPart) {
    const on = powered(part)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={72} height={72} rx={8} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.4} />
        {[[10, 10], [70, 10], [10, 70], [70, 70]].map(([hx, hy], i) => <circle key={i} cx={part.x + hx} cy={part.y + hy} r={5} fill="#22262d" stroke="#4a4f57" />)}
        <g transform={`rotate(${on ? spinAng : 0} ${part.x + 40} ${part.y + 40})`}>
          {[0, 72, 144, 216, 288].map(a => (
            <ellipse key={a} cx={part.x + 40} cy={part.y + 26} rx={7} ry={15} fill="#3a4048" stroke="#22262d" transform={`rotate(${a} ${part.x + 40} ${part.y + 40})`} />
          ))}
        </g>
        <circle cx={part.x + 40} cy={part.y + 40} r={9} fill="#22262d" stroke="#4a4f57" />
        <circle cx={part.x + 40} cy={part.y + 40} r={3.5} fill="#8a8f98" />
        <text x={part.x + 40} y={part.y + 84} textAnchor="middle" fontSize={5.5} fill="#6b7280">FAN {on > 0 ? 'ON' : ''}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderPump(part: CircuitPart) {
    const on = powered(part)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 10} y={part.y + 8} width={44} height={48} rx={20} fill="url(#plastic)" stroke={on ? '#5d9cec' : '#4a4f57'} strokeWidth={1.4} />
        <rect x={part.x + 26} y={part.y} width={12} height={14} rx={2} fill="#22262d" stroke="#3a4048" />
        <path d={`M ${part.x + 20} ${part.y + 30} q 10 ${on ? -10 : 0} 10 0 q 10 ${on ? 10 : 0} 10 0`} fill="none" stroke="#5d9cec" strokeWidth={2} opacity={on ? 0.9 : 0.3} />
        <text x={part.x + 32} y={part.y + 64} textAnchor="middle" fontSize={5.5} fill="#6b7280">PUMP {on ? 'ON' : ''}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderVibro(part: CircuitPart) {
    const on = powered(part)
    const jx = on ? Math.sin(spinAng * 0.6) * 1.5 : 0
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={part.x + 24 + jx} cy={part.y + 24} r={20} fill="url(#metal)" stroke={on ? '#f5a524' : '#7d8390'} strokeWidth={1.4} />
        <path d={`M ${part.x + 24 + jx} ${part.y + 24} A 11 11 0 0 1 ${part.x + 35 + jx} ${part.y + 24} L ${part.x + 24 + jx} ${part.y + 24} Z`} fill="#4a4f57" />
        <line x1={part.x + 8} y1={part.y + 40} x2={part.x + 4} y2={part.y + 48} stroke="#e5484d" strokeWidth={1.6} />
        <line x1={part.x + 40} y1={part.y + 40} x2={part.x + 44} y2={part.y + 48} stroke="#3d7dd8" strokeWidth={1.6} />
        <text x={part.x + 24} y={part.y + 52} textAnchor="middle" fontSize={5.5} fill="#6b7280">VIBRO</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderSolenoid(part: CircuitPart) {
    const on = powered(part)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 12} width={44} height={28} rx={3} fill="#1c1f26" stroke={on ? '#f5a524' : '#4a4f57'} strokeWidth={1.4} />
        {[0, 1, 2, 3].map(i => <line key={i} x1={part.x + 14 + i * 9} y1={part.y + 14} x2={part.x + 14 + i * 9} y2={part.y + 38} stroke="#c9a227" strokeWidth={3} opacity={0.8} />)}
        <rect x={part.x + (on ? 30 : 12)} y={part.y + 20} width={40} height={12} rx={5} fill="url(#metal)" stroke="#7d8390" style={{ transition: 'x .15s' }} />
        <text x={part.x + 40} y={part.y + 52} textAnchor="middle" fontSize={5.5} fill="#6b7280">SOLENOID {on ? 'HÚT' : ''}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderSpeaker(part: CircuitPart) {
    const pw = pwmOfPin(part, '+')
    const on = powered(part)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={part.x + 40} cy={part.y + 36} r={32} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.4} />
        <circle cx={part.x + 40} cy={part.y + 36} r={24} fill="#1a1e24" />
        <circle cx={part.x + 40} cy={part.y + 36} r={on ? 14 : 10} fill="#2c313a" stroke="#3a4048" style={{ transition: 'r .1s' }} />
        <circle cx={part.x + 40} cy={part.y + 36} r={5} fill="url(#metal)" />
        {on && <>
          <path d={`M ${part.x + 74} ${part.y + 24} A 16 16 0 0 1 ${part.x + 74} ${part.y + 48}`} fill="none" stroke="#f5a524" strokeWidth={2} />
          <path d={`M ${part.x + 80} ${part.y + 18} A 24 24 0 0 1 ${part.x + 80} ${part.y + 54}`} fill="none" stroke="#f5a524" strokeWidth={2} opacity={0.6} />
        </>}
        <text x={part.x + 40} y={part.y + 74} textAnchor="middle" fontSize={5.5} fill="#6b7280">8Ω{pw && pw.duty > 0.01 ? ` ${Math.round(pw.freq)}Hz` : ''}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderIrLed(part: CircuitPart) {
    const a = lv(part, 'A'), k = lv(part, 'K')
    const lit = running && a === 1 && k === 0
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {lit && <circle cx={part.x + 22} cy={part.y + 18} r={20} fill="#e5484d" opacity={0.15} />}
        <line x1={part.x + 12} y1={part.y + 38} x2={part.x + 12} y2={part.y + 64} stroke="#9aa0a8" strokeWidth={1.8} />
        <line x1={part.x + 32} y1={part.y + 34} x2={part.x + 32} y2={part.y + 64} stroke="#9aa0a8" strokeWidth={1.8} />
        <path d={`M ${part.x + 9} ${part.y + 36} L ${part.x + 9} ${part.y + 30} A 13 13 0 0 1 ${part.x + 35} ${part.y + 30} L ${part.x + 35} ${part.y + 36} Z`}
          fill={lit ? '#7d2323' : '#3a3f47'} stroke="#4a4f57" strokeWidth={1} />
        <text x={part.x + 22} y={part.y + 58} textAnchor="middle" fontSize={6.5} fill="#6b7280">IR-LED</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderServoMg996(part: CircuitPart) {
    const gpio = boardGpioFor(nets, { part: part.id, pin: 'SIG' })
    const lv2 = gpio != null ? pinStates[gpio] : null
    const pw = pwmOfPin(part, 'SIG')
    let angle = lv2 === 1 ? 40 : lv2 === 0 ? -40 : 0
    if (pw && pw.freq >= 40 && pw.freq <= 400) {
      const us = pw.duty * (1_000_000 / pw.freq)
      angle = Math.max(-90, Math.min(90, ((us - 500) / 2000) * 180 - 90))
    }
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 8} y={part.y + 26} width={80} height={36} rx={5} fill="#3a2a1a" stroke="#5a4028" strokeWidth={1.2} />
        <rect x={part.x} y={part.y + 28} width={12} height={11} rx={2.5} fill="#4a3520" stroke="#5a4028" />
        <rect x={part.x + 84} y={part.y + 28} width={12} height={11} rx={2.5} fill="#4a3520" stroke="#5a4028" />
        <rect x={part.x + 26} y={part.y + 34} width={44} height={22} rx={1.5} fill="#e8e4dc" />
        <text x={part.x + 48} y={part.y + 42} textAnchor="middle" fontSize={6.5} fontWeight={700} fill="#5a1818">MG996R</text>
        <text x={part.x + 48} y={part.y + 50} textAnchor="middle" fontSize={4} fill="#6b7280">METAL GEAR</text>
        <rect x={part.x + 30} y={part.y + 12} width={36} height={18} rx={4} fill="#4a3520" stroke="#5a4028" />
        <g transform={`rotate(${angle} ${part.x + 48} ${part.y + 20})`} style={{ transition: 'rotate .18s' }}>
          <rect x={part.x + 44} y={part.y - 2} width={8} height={28} rx={3.5} fill="#d8dce2" stroke="#8a8f98" />
        </g>
        <text x={part.x + 48} y={part.y + 70} textAnchor="middle" fontSize={6.5} fill="#6b7280">MG996R{pw ? ` ${Math.round(angle + 90)}°` : ''}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderNema17(part: CircuitPart) {
    const a1 = lv(part, 'AP'), b1 = lv(part, 'BP')
    const spinning = running && (a1 === 1 || b1 === 1)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 6} y={part.y + 4} width={72} height={64} rx={4} fill="url(#plastic)" stroke="#4a4f57" strokeWidth={1.4} />
        {[[12, 10], [72, 10], [12, 62], [72, 62]].map(([hx, hy], i) => <circle key={i} cx={part.x + hx} cy={part.y + hy} r={4} fill="#22262d" stroke="#4a4f57" />)}
        <rect x={part.x + 14} y={part.y + 12} width={56} height={48} rx={3} fill="#2c313a" stroke="#4a4f57" />
        <g transform={`rotate(${spinning ? spinAng / 2 : 0} ${part.x + 42} ${part.y + 36})`} style={{ transition: 'rotate .1s' }}>
          <rect x={part.x + 39} y={part.y + 18} width={6} height={36} rx={3} fill="url(#metal)" stroke="#7d8390" />
          <circle cx={part.x + 42} cy={part.y + 36} r={6} fill="#8a8f98" stroke="#5c6470" />
          <rect x={part.x + 40} y={part.y + 14} width={4} height={8} fill="#e5484d" />
        </g>
        <text x={part.x + 42} y={part.y + 76} textAnchor="middle" fontSize={5.5} fill="#6b7280">NEMA17 {[a1, b1].map(v => v ? '▮' : '▯').join('')}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderL298n(part: CircuitPart) {
    const en1 = lv(part, 'EN1'), en2 = lv(part, 'EN2')
    const ins = [1, 2, 3, 4].map(i => lv(part, `IN${i}`))
    return modPcb(part, (
      <>
        <rect x={part.x + 46} y={part.y + 14} width={38} height={40} rx={2} fill="url(#metal)" stroke="#7d8390" strokeWidth={1} />
        {[0, 1, 2, 3, 4].map(i => <line key={i} x1={part.x + 50 + i * 7.4} y1={part.y + 16} x2={part.x + 50 + i * 7.4} y2={part.y + 52} stroke="#8a8f98" strokeWidth={0.7} />)}
        <text x={part.x + 65} y={part.y + 36} textAnchor="middle" fontSize={5} fill="#3a4048">L298N</text>
        <rect x={part.x + 12} y={part.y + 60} width={24} height={16} rx={1.5} fill="#0e8a5f" stroke="#0a6b49" />
        <rect x={part.x + 94} y={part.y + 60} width={24} height={16} rx={1.5} fill="#0e8a5f" stroke="#0a6b49" />
        {[0, 1].map(i => <circle key={'l' + i} cx={part.x + 20 + i * 8} cy={part.y + 68} r={3} fill="#0a6b49" />)}
        {[0, 1].map(i => <circle key={'r' + i} cx={part.x + 102 + i * 8} cy={part.y + 68} r={3} fill="#0a6b49" />)}
        {ins.map((v, i) => <g key={'in' + i}>{stLed(part, 30 + i * 24, 82, v === 1, '#5d9cec')}</g>)}
        {stLed(part, 20, 30, en1 === 1, '#f5a524')}{stLed(part, 110, 30, en2 === 1, '#f5a524')}
      </>
    ), { pcb: 'red', label: 'L298N H-BRIDGE' })
  }
  function renderUln2003(part: CircuitPart) {
    const ins = [1, 2, 3, 4].map(i => lv(part, `IN${i}`))
    return modPcb(part, (
      <>
        {smdChip(part, 42, 20, 30, 'ULN2003A')}
        {ins.map((v, i) => <g key={'a' + i}>{stLed(part, 22 + i * 24, 18, v === 1)}</g>)}
        {ins.map((v, i) => <g key={'b' + i}>{stLed(part, 22 + i * 24, 32, v === 1, '#f5d024')}</g>)}
        <rect x={part.x + 20} y={part.y + 48} width={80} height={10} rx={2} fill="url(#headerBlk)" stroke="#0a0c0f" />
      </>
    ), { label: 'ULN2003 ×4' })
  }
  function renderA4988(part: CircuitPart) {
    const steps = stepCount.current[part.id] ?? 0
    const dir = lv(part, 'DIR')
    return renderDip(part, 'A4988', `STEP·DIR ${dir === 1 ? 'CW' : 'CCW'}`, (
      <>
        <circle cx={part.x + 33} cy={part.y + 20} r={6} fill="url(#knob)" stroke="#6b7280" strokeWidth={0.6} />
        <line x1={part.x + 33} y1={part.y + 20} x2={part.x + 37} y2={part.y + 16} stroke="#e5484d" strokeWidth={1} />
        <text x={part.x + 33} y={part.y + partDef(part).h - 6} textAnchor="middle" fontSize={4.5} fill="#8a8f98">{steps} steps</text>
      </>
    ))
  }
  function renderHc165(part: CircuitPart) {
    const sw = Number(part.props.sw ?? 0)
    const toggle = (i: number) => onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, sw: sw ^ (1 << i) } } : q) })
    const latched = sr165.get(part.id) ?? 0
    return renderDip(part, '74HC165', 'IN→SHIFT Q=0x' + latched.toString(16).toUpperCase().padStart(2, '0'), (
      <>
        {Array.from({ length: 8 }, (_, i) => {
          const pin = partDef(part).pins.find(p => p.id === `D${i}`)
          if (!pin) return null
          const on = (sw >> i) & 1
          return (
            <g key={i} onPointerDown={e => { e.stopPropagation(); toggle(i) }} style={{ cursor: 'pointer' }}>
              <rect x={part.x + (pin.side === 'l' ? 4 : partDef(part).w - 12)} y={part.y + pin.dy - 4} width={8} height={8} rx={1}
                fill={on ? '#00a57d' : '#2c313a'} stroke="#4a4f57" strokeWidth={0.6} />
              <title>D{i} = {on}</title>
            </g>
          )
        })}
      </>
    ))
  }
  function renderRelayN(part: CircuitPart, n: number) {
    const st = (i: number) => running && lv(part, `IN${i}`) === 1
    const per = Math.ceil(n / (n <= 2 ? 1 : 2))
    return modPcb(part, (
      <>
        {Array.from({ length: n }, (_, i) => {
          const cx2 = part.x + 10 + (i % per) * 40
          const cy2 = part.y + 8 + Math.floor(i / per) * 24
          const on = st(i + 1)
          return (
            <g key={i}>
              <rect x={cx2} y={cy2} width={34} height={20} rx={2} fill="#1c4f8a" stroke={on ? '#f5a524' : '#16406e'} strokeWidth={on ? 1.4 : 0.8} />
              <text x={cx2 + 17} y={cy2 + 9} textAnchor="middle" fontSize={4.5} fill="#e8edf4" fontFamily="monospace">SRD</text>
              <text x={cx2 + 17} y={cy2 + 16} textAnchor="middle" fontSize={4} fill="#8ab4dc">05VDC</text>
              <circle cx={cx2 + 40} cy={cy2 + 10} r={2.4} fill={on ? '#e5484d' : '#2c313a'} />
            </g>
          )
        })}
      </>
    ), { label: `RELAY ×${n}` })
  }
  function renderLedBar(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 8} width={232} height={30} rx={3} fill="#2c313a" stroke="#4a4f57" strokeWidth={1.2} />
        {Array.from({ length: 10 }, (_, i) => {
          const on = running && lv(part, `A${i + 1}`) === 1
          return (
            <g key={i}>
              <rect x={part.x + 14 + i * 22} y={part.y + 13} width={16} height={20} rx={1.5}
                fill={on ? '#f43f5e' : '#4a2428'} stroke="#1c1f26" strokeWidth={0.7} />
              {on && <rect x={part.x + 15.5 + i * 22} y={part.y + 14.5} width={13} height={17} rx={1} fill="#f8a4b0" opacity={0.35} />}
            </g>
          )
        })}
        {renderPins(part)}
      </g>
    )
  }
  function renderSeg7x4(part: CircuitPart) {
    const segs = 'ABCDEFG'.split('').map(s => lv(part, s) === 1)
    const dp = lv(part, 'DP') === 1
    const dgs = [1, 2, 3, 4].map(i => lv(part, `D${i}`) === 1)
    const SEGD: [number, number, number, number][] = [[6, 0, 20, 4], [28, 4, 4, 14], [28, 22, 4, 14], [6, 38, 20, 4], [0, 22, 4, 14], [0, 4, 4, 14], [6, 19, 20, 4]]
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 6} width={168} height={54} rx={4} fill="#16181d" stroke="#4a4f57" strokeWidth={1.2} />
        {dgs.map((dg, di) => (
          <g key={di} transform={`translate(${part.x + 14 + di * 40},${part.y + 12})`}>
            {SEGD.map(([dx, dy, w, h], si) => (
              <rect key={si} x={dx} y={dy} width={w} height={h} rx={2}
                fill={running && dg && segs[si] ? '#f43f5e' : '#33272a'} />
            ))}
            <circle cx={36} cy={38} r={3} fill={running && dg && dp ? '#f43f5e' : '#33272a'} />
          </g>
        ))}
        {renderPins(part)}
      </g>
    )
  }
  function renderBat9v(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 6} y={part.y + 8} width={52} height={66} rx={6} fill="#2c313a" stroke="#4a4f57" strokeWidth={1.4} />
        <rect x={part.x + 6} y={part.y + 8} width={52} height={20} rx={6} fill="#4a4f57" />
        <text x={part.x + 32} y={part.y + 46} textAnchor="middle" fontSize={10} fontWeight={700} fill="#c9cdd4" transform={`rotate(-90 ${part.x + 32} ${part.y + 46})`}>9V</text>
        <rect x={part.x + 16} y={part.y + 56} width={8} height={4} rx={1} fill="#f5a524" />
        <rect x={part.x + 40} y={part.y + 56} width={8} height={4} rx={1} fill="#5d9cec" />
        {renderPins(part)}
      </g>
    )
  }
  function renderHolderAa(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 8} width={92} height={46} rx={5} fill="#16181d" stroke="#4a4f57" strokeWidth={1.2} />
        {[0, 1, 2, 3].map(i => (
          <g key={i}>
            <rect x={part.x + 8 + i * 22} y={part.y + 12} width={18} height={38} rx={4} fill={i % 2 ? '#2c313a' : '#3a4048'} stroke="#4a4f57" />
            <rect x={part.x + 14 + i * 22} y={part.y + (i % 2 ? 14 : 46)} width={6} height={4} rx={1} fill="#c9cdd4" />
          </g>
        ))}
        <line x1={part.x - 6} y1={part.y + 30} x2={part.x + 4} y2={part.y + 30} stroke="#e5484d" strokeWidth={2} />
        <line x1={part.x + 96} y1={part.y + 30} x2={part.x + 106} y2={part.y + 30} stroke="#1c1f26" strokeWidth={2} />
        {renderPins(part)}
      </g>
    )
  }
  function renderSolar(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={92} height={64} rx={3} fill="#1a2f5c" stroke="#0f1d3d" strokeWidth={1.4} />
        {Array.from({ length: 5 }, (_, r) => Array.from({ length: 6 }, (_, c) => (
          <rect key={`${r}-${c}`} x={part.x + 8 + c * 14} y={part.y + 8 + r * 12} width={12} height={10} fill="#2a4a8a" stroke="#1a2f5c" strokeWidth={0.5} />
        )))}
        <rect x={part.x + 8} y={part.y + 8} width={80} height={8} fill="#3a5a9c" opacity={0.5} />
        <text x={part.x + 50} y={part.y + 76} textAnchor="middle" fontSize={5} fill="#6b7280">SOLAR 5V</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderBuck2596(part: CircuitPart) {
    const vout = Number(part.props.vout ?? 5)
    return modPcb(part, (
      <>
        <rect x={part.x + 28} y={part.y + 10} width={16} height={16} rx={1} fill="#22262d" stroke="#3a4048" />
        <circle cx={part.x + 58} cy={part.y + 18} r={8} fill="#8a5a2b" stroke="#6b4a24" />
        <circle cx={part.x + 58} cy={part.y + 18} r={5} fill="#a06a35" />
        {smdChip(part, 44, 34, 16, 'LM2596')}
        <circle cx={part.x + 20} cy={part.y + 40} r={5} fill="url(#knob)" stroke="#6b7280" />
        {i2cSlider(part, part.x + 10, part.y + 44, 56, 1.5, 35, vout, 'vout')}
        <text x={part.x + 66} y={part.y + 42} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">{vout}V</text>
      </>
    ))
  }

  // ---- I2C modules ----
  function renderBh1750(part: CircuitPart) {
    const lx = Number(part.props.lux ?? 500)
    return modPcb(part, (
      <>
        <rect x={part.x + 28} y={part.y + 8} width={20} height={14} rx={1.5} fill="#16181d" stroke="#3a4048" />
        <rect x={part.x + 33} y={part.y + 11} width={10} height={8} rx={0.8} fill="#2a3a5c" />
        {i2cSlider(part, part.x + 10, part.y + 28, 56, 0, 10000, lx, 'lux')}
        <text x={part.x + 38} y={part.y + 44} textAnchor="middle" fontSize={5} fill="#b8c9dd">{lx}lx</text>
      </>
    ))
  }
  function renderSht31(part: CircuitPart) {
    const t = Number(part.props.temp ?? 25), h = Number(part.props.hum ?? 60)
    return modPcb(part, (
      <>
        <rect x={part.x + 30} y={part.y + 6} width={16} height={10} rx={1} fill="#16181d" stroke="#3a4048" />
        {[0, 1, 2, 3].map(i => <line key={i} x1={part.x + 32 + i * 3.4} y1={part.y + 8} x2={part.x + 32 + i * 3.4} y2={part.y + 14} stroke="#3a4a6c" strokeWidth={1} />)}
        {i2cSlider(part, part.x + 4, part.y + 22, 34, -40, 125, t, 'temp')}
        {i2cSlider(part, part.x + 40, part.y + 22, 34, 0, 100, h, 'hum')}
        <text x={part.x + 38} y={part.y + 38} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">{t}°C {h}%</text>
      </>
    ))
  }
  function renderBmp280(part: CircuitPart) {
    const pr = Number(part.props.press ?? 1013), t = Number(part.props.temp ?? 25)
    return modPcb(part, (
      <>
        <rect x={part.x + 30} y={part.y + 6} width={16} height={10} rx={1} fill="#c0c8d8" stroke="#8a8f98" />
        <circle cx={part.x + 38} cy={part.y + 11} r={2.4} fill="#5c6470" />
        {i2cSlider(part, part.x + 4, part.y + 22, 34, 300, 1100, pr, 'press')}
        {i2cSlider(part, part.x + 40, part.y + 22, 34, -40, 85, t, 'temp')}
        <text x={part.x + 38} y={part.y + 38} textAnchor="middle" fontSize={4.2} fill="#b8c9dd">{pr}hPa</text>
      </>
    ))
  }
  function renderBmp180(part: CircuitPart) {
    const t = Number(part.props.temp ?? 25)
    return modPcb(part, (
      <>
        <rect x={part.x + 28} y={part.y + 6} width={20} height={12} rx={1} fill="#c0c8d8" stroke="#8a8f98" />
        {i2cSlider(part, part.x + 10, part.y + 26, 56, -40, 85, t, 'temp')}
        <text x={part.x + 38} y={part.y + 42} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">{t}°C</text>
      </>
    ))
  }
  function renderRtcNew(part: CircuitPart) {
    const d = new Date()
    const label = part.type === 'ds3231' ? 'DS3231' : 'PCF8563'
    return modPcb(part, (
      <>
        <circle cx={part.x + 24} cy={part.y + 16} r={9} fill="#1c1f26" stroke="#3a4048" />
        <circle cx={part.x + 24} cy={part.y + 16} r={7} fill="#0e8a5f" />
        <rect x={part.x + 44} y={part.y + 8} width={22} height={8} rx={1} fill="url(#metal)" stroke="#8a8f98" />
        <text x={part.x + 38} y={part.y + 34} textAnchor="middle" fontSize={5.5} fill="#b8c9dd" fontFamily="monospace">{`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`}</text>
        <text x={part.x + 38} y={part.y + 44} textAnchor="middle" fontSize={4} fill="#7d8fa6">{label}</text>
      </>
    ))
  }
  function renderAds1115(part: CircuitPart) {
    const a0 = Number(part.props.a0 ?? 1650)
    return modPcb(part, (
      <>
        {smdChip(part, 30, 10, 16, 'ADS1115')}
        {i2cSlider(part, part.x + 10, part.y + 30, 56, 0, 3300, a0, 'a0')}
        <text x={part.x + 38} y={part.y + 46} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">A0 {(a0 / 1000).toFixed(2)}V</text>
      </>
    ))
  }
  function renderAccelMod(part: CircuitPart, chip: string) {
    const ax = Number(part.props.ax ?? 0), ay = Number(part.props.ay ?? 0), az = Number(part.props.az ?? 100)
    const tilt = Math.atan2(ax, ay || 0.01) * 57.3
    return modPcb(part, (
      <>
        {smdChip(part, 28, 8, 20, chip)}
        <circle cx={part.x + 38} cy={part.y + 30} r={12} fill="#16181d" stroke="#3a4048" />
        <g transform={`rotate(${tilt} ${part.x + 38} ${part.y + 30})`}>
          <line x1={part.x + 38} y1={part.y + 30} x2={part.x + 38} y2={part.y + 20} stroke="#f5a524" strokeWidth={1.6} />
        </g>
        {i2cSlider(part, part.x + 2, part.y + 42, 24, -100, 100, ax, 'ax')}
        {i2cSlider(part, part.x + 28, part.y + 42, 24, -100, 100, ay, 'ay')}
        {i2cSlider(part, part.x + 54, part.y + 42, 24, -100, 100, az, 'az')}
      </>
    ))
  }
  function renderCompass(part: CircuitPart, chip: string) {
    const mx = Number(part.props.mx ?? 0)
    return modPcb(part, (
      <>
        <circle cx={part.x + 38} cy={part.y + 18} r={13} fill="#16181d" stroke="#3a4048" />
        <g transform={`rotate(${mx} ${part.x + 38} ${part.y + 18})`}>
          <line x1={part.x + 38} y1={part.y + 18} x2={part.x + 38} y2={part.y + 8} stroke="#e5484d" strokeWidth={1.6} />
          <line x1={part.x + 38} y1={part.y + 18} x2={part.x + 38} y2={part.y + 28} stroke="#5d9cec" strokeWidth={1.6} />
        </g>
        {i2cSlider(part, part.x + 10, part.y + 34, 56, -180, 180, mx, 'mx')}
        <text x={part.x + 38} y={part.y + 48} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">{chip} {mx}°</text>
      </>
    ))
  }
  function renderIna(part: CircuitPart, chip: string) {
    const v = Number(part.props.volts ?? 12), a = Number(part.props.amps ?? 0)
    return modPcb(part, (
      <>
        <rect x={part.x + 30} y={part.y + 8} width={16} height={10} rx={1} fill="#22262d" stroke="#3a4048" />
        <rect x={part.x + 14} y={part.y + 24} width={48} height={10} rx={1} fill="#c9a227" stroke="#8a6d1f" opacity={0.6} />
        <text x={part.x + 38} y={part.y + 32} textAnchor="middle" fontSize={4.5} fill="#3a2a0a">R100</text>
        {i2cSlider(part, part.x + 4, part.y + 40, 34, 0, 26, v, 'volts')}
        {i2cSlider(part, part.x + 40, part.y + 40, 34, 0, 20, a, 'amps')}
        <text x={part.x + 38} y={part.y + 56} textAnchor="middle" fontSize={4.2} fill="#b8c9dd">{chip} {v}V {a}A</text>
      </>
    ))
  }
  function renderMlx90614(part: CircuitPart) {
    const t = Number(part.props.temp ?? 32)
    return modPcb(part, (
      <>
        <circle cx={part.x + 38} cy={part.y + 16} r={11} fill="url(#metal)" stroke="#7d8390" />
        <circle cx={part.x + 38} cy={part.y + 16} r={6} fill="#1a1e24" />
        <circle cx={part.x + 38} cy={part.y + 16} r={2.5} fill="#e5484d" opacity={t > 30 ? 0.9 : 0.3} />
        {i2cSlider(part, part.x + 10, part.y + 32, 56, -70, 380, t, 'temp')}
        <text x={part.x + 38} y={part.y + 48} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">{t}°C</text>
      </>
    ))
  }
  function renderVl53l0x(part: CircuitPart) {
    const mm = Number(part.props.mm ?? 200)
    return modPcb(part, (
      <>
        <rect x={part.x + 30} y={part.y + 6} width={16} height={10} rx={1} fill="#16181d" stroke="#3a4048" />
        <circle cx={part.x + 34} cy={part.y + 11} r={2.4} fill="#5d9cec" opacity={0.8} />
        <circle cx={part.x + 42} cy={part.y + 11} r={2.4} fill="#8a8f98" />
        {i2cSlider(part, part.x + 10, part.y + 24, 56, 30, 2000, mm, 'mm')}
        <text x={part.x + 38} y={part.y + 40} textAnchor="middle" fontSize={5} fill="#b8c9dd">{mm}mm</text>
      </>
    ))
  }
  function renderMax30102(part: CircuitPart) {
    return modPcb(part, (
      <>
        <circle cx={part.x + 38} cy={part.y + 16} r={10} fill="#5a1d1f" stroke="#7d2323" strokeWidth={1.2} />
        <circle cx={part.x + 38} cy={part.y + 16} r={5} fill="#e5484d" opacity={0.7} />
        <text x={part.x + 38} y={part.y + 36} textAnchor="middle" fontSize={5} fill="#e5484d">♥ SpO2</text>
        {i2cSlider(part, part.x + 10, part.y + 40, 56, 0, 100, Number(part.props.spo2 ?? 98), 'spo2')}
      </>
    ))
  }
  function renderAht20(part: CircuitPart) {
    const t = Number(part.props.temp ?? 25), h = Number(part.props.hum ?? 60)
    return modPcb(part, (
      <>
        <rect x={part.x + 30} y={part.y + 6} width={16} height={10} rx={1} fill="#f4f1ea" stroke="#b7b0a0" />
        {[0, 1, 2, 3].map(i => <circle key={i} cx={part.x + 33 + i * 3.4} cy={part.y + 11} r={0.9} fill="#b7b0a0" />)}
        {i2cSlider(part, part.x + 4, part.y + 22, 34, -40, 125, t, 'temp')}
        {i2cSlider(part, part.x + 40, part.y + 22, 34, 0, 100, h, 'hum')}
        <text x={part.x + 38} y={part.y + 38} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">{t}°C {h}%</text>
      </>
    ))
  }
  function renderSgp30(part: CircuitPart) {
    const co2 = Number(part.props.co2 ?? 400)
    return modPcb(part, (
      <>
        <rect x={part.x + 30} y={part.y + 6} width={16} height={10} rx={1} fill="#1c1f26" stroke="#3a4048" />
        <circle cx={part.x + 38} cy={part.y + 11} r={2.4} fill={co2 > 1000 ? '#e5484d' : '#00a57d'} />
        {i2cSlider(part, part.x + 10, part.y + 22, 56, 400, 2000, co2, 'co2')}
        <text x={part.x + 38} y={part.y + 38} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">{co2}ppm CO2</text>
      </>
    ))
  }
  function renderAs5600(part: CircuitPart) {
    const deg = Number(part.props.deg ?? 0)
    return modPcb(part, (
      <>
        <circle cx={part.x + 38} cy={part.y + 16} r={10} fill="#16181d" stroke="#3a4048" />
        <g transform={`rotate(${deg} ${part.x + 38} ${part.y + 16})`}>
          <line x1={part.x + 38} y1={part.y + 16} x2={part.x + 38} y2={part.y + 8} stroke="#f5a524" strokeWidth={1.8} />
        </g>
        <circle cx={part.x + 38} cy={part.y + 16} r={3} fill="#8a8f98" />
        {i2cSlider(part, part.x + 10, part.y + 30, 56, 0, 360, deg, 'deg')}
        <text x={part.x + 38} y={part.y + 46} textAnchor="middle" fontSize={4.5} fill="#b8c9dd">{deg}°</text>
      </>
    ))
  }
  function renderIrRx38(part: CircuitPart) {
    const gpio = boardGpioFor(nets, { part: part.id, pin: 'OUT' })
    const receiving = irFlash === part.id
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {[10, 22, 34].map(dx => <line key={dx} x1={part.x + dx} y1={part.y + 26} x2={part.x + dx} y2={part.y + 40} stroke="#9aa0a8" strokeWidth={1.4} />)}
        <rect x={part.x + 6} y={part.y + 8} width={32} height={18} rx={2} fill="url(#plastic)" stroke={receiving ? '#e5484d' : '#4a4f57'} />
        <path d={`M ${part.x + 14} ${part.y + 10} A 8 8 0 0 1 ${part.x + 30} ${part.y + 10} L ${part.x + 30} ${part.y + 16} L ${part.x + 14} ${part.y + 16} Z`} fill={receiving ? '#5a1d1f' : '#2a2e36'} />
        <text x={part.x + 22} y={part.y + 34} textAnchor="middle" fontSize={5} fill="#6b7280">VS1838{gpio != null ? `→${gpio}` : ''}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderNano(part: CircuitPart) {
    const def = partDef(part)
    const led13 = running && pinStates[13] === 1
    const mx = part.x, my = part.y, w = def.w, h = def.h
    const rails = (['l', 'r'] as const).map(sd => (
      <rect key={sd} x={sd === 'l' ? mx - 10 : mx + w - 10} y={my + 34} width={20} height={340} rx={2.5} fill="url(#headerBlk)" stroke="#0a0c0f" strokeWidth={0.8} />
    ))
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={mx - 10} y={my} width={w + 20} height={h} rx={5} fill="url(#unoPcb)" stroke="#0a5a68" strokeWidth={1.2} />
        <rect x={mx - 10} y={my} width={w + 20} height={h} rx={5} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        <rect x={mx + w / 2 - 16} y={my - 8} width={32} height={14} rx={2} fill="url(#metal)" stroke="#8a8f98" />
        <rect x={mx + w / 2 - 10} y={my - 5} width={20} height={8} rx={1} fill="#20242b" />
        <rect x={mx + w / 2 - 26} y={my + 120} width={52} height={52} rx={2} fill="#1a1e24" stroke="#3a4048" strokeWidth={1} />
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i}>
            <line x1={mx + w / 2 - 30} y1={my + 128 + i * 5.4} x2={mx + w / 2 - 26} y2={my + 128 + i * 5.4} stroke="#8a8f98" strokeWidth={0.8} />
            <line x1={mx + w / 2 + 26} y1={my + 128 + i * 5.4} x2={mx + w / 2 + 30} y2={my + 128 + i * 5.4} stroke="#8a8f98" strokeWidth={0.8} />
            <line x1={mx + w / 2 - 18 + i * 5.2} y1={my + 116} x2={mx + w / 2 - 18 + i * 5.2} y2={my + 120} stroke="#8a8f98" strokeWidth={0.8} />
            <line x1={mx + w / 2 - 18 + i * 5.2} y1={my + 172} x2={mx + w / 2 - 18 + i * 5.2} y2={my + 176} stroke="#8a8f98" strokeWidth={0.8} />
          </g>
        ))}
        <circle cx={mx + w / 2 - 20} cy={my + 126} r={2} fill="#4a5058" />
        <text x={mx + w / 2} y={my + 150} textAnchor="middle" fontSize={8} fill="#c9cdd4" fontFamily="monospace">ATmega328P</text>
        <text x={mx + w / 2} y={my + 160} textAnchor="middle" fontSize={5} fill="#6b7280" fontFamily="monospace">avr8js</text>
        {[['L', led13 ? '#f5d024' : '#3a4048', 0], ['TX', '#3a4048', 1], ['RX', '#3a4048', 2], ['PWR', running ? '#22c55e' : '#2c313a', 3]].map(([t, c, i]) => (
          <g key={t as string}>
            <rect x={mx + 20 + (i as number) * 30} y={my + 210} width={14} height={8} rx={1.5} fill={c as string} stroke="#8a8f98" strokeWidth={0.4} />
            <text x={mx + 27 + (i as number) * 30} y={my + 232} textAnchor="middle" fontSize={6} fill="#e8edf4" fontFamily="monospace">{t as string}</text>
          </g>
        ))}
        <rect x={mx + w / 2 - 14} y={my + 250} width={28} height={10} rx={2} fill="url(#metal)" stroke="#8a8f98" />
        <rect x={mx + w / 2 - 12} y={my + 300} width={24} height={10} rx={2} fill="url(#metal)" stroke="#8a8f98" />
        <rect x={mx + w / 2 - 8} y={my + 302} width={16} height={6} rx={1} fill="#c43b3b" />
        {rails}
        {def.pins.map(pin => (
          <text key={'t' + pin.id} x={mx + pin.dx + (pin.side === 'l' ? 12 : -12)} y={my + pin.dy + 2.5} textAnchor={pin.side === 'l' ? 'start' : 'end'}
            fontSize={6} fill="#c9cdd4" fontFamily="monospace" style={{ pointerEvents: 'none' }}>{pin.label}</text>
        ))}
        <text x={mx + w / 2} y={my + h - 8} textAnchor="middle" fontSize={7} fill="#5c6470" fontFamily="monospace">ARDUINO NANO</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderPart(part: CircuitPart) {
    const art = renderPartArt(part)
    const def = partDef(part), sc = def.s ?? 1
    const shaded = <g style={{ filter: 'drop-shadow(0px 3.5px 3px rgba(10,14,22,.30))' }}>{art}</g>
    if (sc === 1) return shaded
    return (
      <g key={part.id}>
        <g transform={`translate(${part.x},${part.y}) scale(${sc}) translate(${-part.x},${-part.y})`}>{shaded}</g>
        {headerStrip(part)}
        {pinsLayer(part)}
      </g>
    )
  }

  // ---------- Linh kiện giao thức (engine AVR decode trong browser) ----------
  /** Màu LED NeoPixel: dev['ws:i'] = number[] RGB packed → #rrggbb. */
  const wsColor = (c: number | undefined) =>
    c == null ? '#16181d' : `#${(c & 0xffffff).toString(16).padStart(6, '0')}`

  function renderWs2812(part: CircuitPart) {
    const n = Math.max(1, Math.min(64, Number(part.props.leds ?? 8)))
    const cols = devOf(part, 'ws') as number[] | undefined
    const cw = Math.min(18, (partDef(part).w - 26) / n)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x} y={part.y} width={partDef(part).w} height={partDef(part).h} rx={3} fill="#101215" stroke="#3a4048" strokeWidth={1} />
        {Array.from({ length: n }, (_, i) => (
          <g key={i}>
            <rect x={part.x + 12 + i * cw + 1} y={part.y + 7} width={cw - 2} height={14} rx={2} fill="#e8e8e4" stroke="#b9bcb9" strokeWidth={0.5} />
            <rect x={part.x + 12 + i * cw + 3} y={part.y + 9} width={cw - 6} height={10} rx={1.5} fill={running ? wsColor(cols?.[i]) : '#d9dcd8'} />
          </g>
        ))}
        <text x={part.x + partDef(part).w / 2} y={part.y + 30} textAnchor="middle" fontSize={7} fill="#5a616a">WS2812 ×{n}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderLedRing(part: CircuitPart) {
    const cols = devOf(part, 'ws') as number[] | undefined
    const cx = part.x + 55, cy = part.y + 50, R = 34
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <circle cx={cx} cy={cy} r={46} fill="#101215" stroke="#3a4048" strokeWidth={1.4} />
        <circle cx={cx} cy={cy} r={24} fill="none" stroke="#2c313a" strokeWidth={10} />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2 - Math.PI / 2
          return <circle key={i} cx={cx + Math.cos(a) * R} cy={cy + Math.sin(a) * R} r={6}
            fill={running ? wsColor(cols?.[i]) : '#2c313a'} stroke="#e8e8e4" strokeWidth={0.6} />
        })}
        {renderPins(part)}
      </g>
    )
  }
  function renderLedMatrixWs(part: CircuitPart) {
    const cols = devOf(part, 'ws') as number[] | undefined
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x} y={part.y} width={130} height={130} rx={4} fill="#101215" stroke="#3a4048" strokeWidth={1.2} />
        {Array.from({ length: 64 }, (_, i) => {
          const r = Math.floor(i / 8), c = i % 8
          return <circle key={i} cx={part.x + 18 + c * 13.5} cy={part.y + 16 + r * 13.5} r={5}
            fill={running ? wsColor(cols?.[i]) : '#1c1f26'} />
        })}
        {renderPins(part)}
      </g>
    )
  }
  function renderDs18b20(part: CircuitPart) {
    const temp = Number(part.props.temp ?? 25)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        {/* thân TO-92: mặt phẳng đen bán nguyệt */}
        <path d={`M${part.x + 8} ${part.y + 34} a17 26 0 0 1 34 0 Z`} fill="#16181d" stroke="#4a4f57" strokeWidth={1.2} />
        <text x={part.x + 25} y={part.y + 24} textAnchor="middle" fontSize={7.5} fill="#8a8f98">18B20</text>
        <text x={part.x + 25} y={part.y + 31} textAnchor="middle" fontSize={7} fill="#5a616a">{temp}°C</text>
        {propSlider(part, part.x + 4, part.y + 38, 42, -55, 125, temp, 'temp', v => {
          const g = boardGpioFor(nets, { part: part.id, pin: 'DAT' })
          if (g != null) onPinCommand?.(`ds18 ${g} ${Math.round(v * 1000)}`)
        })}
        {renderPins(part)}
      </g>
    )
  }
  function renderTm1637(part: CircuitPart) {
    const dg = (devOf(part, 'tm') as number[] | undefined) ?? []
    const SEGD: [number, number, number, number][] = [[6, 0, 20, 4], [28, 4, 4, 14], [28, 22, 4, 14], [6, 38, 20, 4], [0, 22, 4, 14], [0, 4, 4, 14], [6, 19, 20, 4]]
    const colonOn = running && ((dg[1] ?? 0) & 0x80) !== 0
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x} y={part.y} width={120} height={52} rx={4} fill="#101215" stroke="#3a4048" strokeWidth={1.2} />
        {[0, 1, 2, 3].map(di => {
          const segs = dg[di] ?? 0
          return (
            <g key={di} transform={`translate(${part.x + 9 + di * 28},${part.y + 7})`}>
              {SEGD.map(([dx, dy, w, h], si) => (
                <rect key={si} x={dx} y={dy} width={w} height={h} rx={2}
                  fill={running && (segs & (1 << si)) ? '#f43f5e' : '#2c2023'} />
              ))}
              <circle cx={36} cy={38} r={2.6} fill={running && (segs & 0x80) ? '#f43f5e' : '#2c2023'} />
            </g>
          )
        })}
        <circle cx={part.x + 9 + 2 * 28 - 3} cy={part.y + 18} r={2} fill={colonOn ? '#f43f5e' : '#2c2023'} />
        <circle cx={part.x + 9 + 2 * 28 - 3} cy={part.y + 33} r={2} fill={colonOn ? '#f43f5e' : '#2c2023'} />
        {renderPins(part)}
      </g>
    )
  }
  function renderHx711(part: CircuitPart) {
    const w = Number(part.props.weight ?? 0)
    const raw = devOf(part, 'hx') as number | undefined
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={88} height={38} rx={3} fill="#1f8a4c" stroke="#136332" strokeWidth={1} />
        <text x={part.x + 48} y={part.y + 18} textAnchor="middle" fontSize={8} fontWeight={700} fill="#e8e8e4">HX711</text>
        <text x={part.x + 48} y={part.y + 28} textAnchor="middle" fontSize={6.5} fill="#bfe5cd">{raw != null && running ? `raw ${raw}` : `${w} g`}</text>
        {/* load cell minh họa */}
        <rect x={part.x + 96} y={part.y + 10} width={30} height={10} rx={2} fill="#8a8f98" stroke="#4a4f57" />
        {propSlider(part, part.x + 8, part.y + 46, 80, 0, 10000, w, 'weight', v => {
          const sck = boardGpioFor(nets, { part: part.id, pin: 'SCK' })
          const dt = boardGpioFor(nets, { part: part.id, pin: 'DT' })
          if (sck != null && dt != null) onPinCommand?.(`hx711 ${sck} ${dt} ${Math.round(v * 1000)}`)
        })}
        {renderPins(part)}
      </g>
    )
  }
  function renderNokia5110(part: CircuitPart) {
    const hex = (devOf(part, 'pcd') as string | undefined) ?? ''
    const url = running && hex ? pcdUrl(hex) : ''
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={122} height={78} rx={4} fill="#20436e" stroke="#12283f" strokeWidth={1.2} />
        <rect x={part.x + 13} y={part.y + 10} width={104} height={60} rx={2} fill="#9ec4d8" />
        {url && <image href={url} x={part.x + 14} y={part.y + 11} width={102} height={58} style={{ imageRendering: 'pixelated' }} />}
        {renderPins(part)}
      </g>
    )
  }
  function renderSt7735(part: CircuitPart) {
    const hex = (devOf(part, 'tft') as string | undefined) ?? ''
    const url = running && hex ? tftUrl(hex) : ''
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={132} height={76} rx={4} fill="#101215" stroke="#3a4048" strokeWidth={1.2} />
        <rect x={part.x + 13} y={part.y + 8} width={114} height={64} rx={2} fill="#000" />
        {url && <image href={url} x={part.x + 13} y={part.y + 8} width={114} height={64} preserveAspectRatio="none" style={{ imageRendering: 'pixelated' }} />}
        <text x={part.x + 70} y={part.y + 76} textAnchor="middle" fontSize={6.5} fill="#5a616a">ST7735</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderIli9341(part: CircuitPart) {
    const hex = (devOf(part, 'tft') as string | undefined) ?? ''
    const url = running && hex ? tftUrl(hex, 240, 320) : ''
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={132} height={90} rx={4} fill="#101215" stroke="#3a4048" strokeWidth={1.2} />
        <rect x={part.x + 30} y={part.y + 8} width={80} height={76} rx={2} fill="#000" />
        {url && <image href={url} x={part.x + 30} y={part.y + 8} width={80} height={76} preserveAspectRatio="none" style={{ imageRendering: 'pixelated' }} />}
        <text x={part.x + 70} y={part.y + 90} textAnchor="middle" fontSize={6.5} fill="#5a616a">ILI9341</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderDs1302(part: CircuitPart) {
    const d = new Date()
    const hh = String(Math.round(Number(part.props.hour ?? d.getHours()))).padStart(2, '0')
    const mm = String(Math.round(Number(part.props.min ?? d.getMinutes()))).padStart(2, '0')
    const ss = String(Math.round(Number(part.props.sec ?? d.getSeconds()))).padStart(2, '0')
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={88} height={44} rx={3} fill="url(#pcbBlue)" stroke="#12283f" strokeWidth={1.2} />
        <rect x={part.x + 4} y={part.y + 4} width={88} height={44} rx={3} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        {/* tinh thể thạch anh 32.768kHz: vỏ kim loại trụ nằm + 2 chân */}
        <rect x={part.x + 10} y={part.y + 9} width={16} height={6.5} rx={3.2} fill="url(#metal)" stroke="#7a808a" strokeWidth={0.6} />
        <rect x={part.x + 10} y={part.y + 9} width={16} height={2} rx={3} fill="#fff" opacity={0.35} />
        {/* chip DS1302 DIP-8 */}
        <rect x={part.x + 34} y={part.y + 7} width={24} height={14} rx={1.5} fill="#1a1d24" stroke="#33383f" strokeWidth={0.6} />
        {Array.from({ length: 4 }, (_, i) => (
          <g key={i}>
            <rect x={part.x + 36 + i * 6} y={part.y + 5} width={2.4} height={2.4} fill="#b8bec8" />
            <rect x={part.x + 36 + i * 6} y={part.y + 20.6} width={2.4} height={2.4} fill="#b8bec8" />
          </g>
        ))}
        <circle cx={part.x + 37.5} cy={part.y + 9.5} r={1.2} fill="#4a4f57" />
        <text x={part.x + 46} y={part.y + 16.5} textAnchor="middle" fontSize={4.5} fill="#8a919c" fontFamily="monospace">DS1302</text>
        <text x={part.x + 48} y={part.y + 38} textAnchor="middle" fontSize={9} fill="#7dd3fc" fontFamily="monospace">{hh}:{mm}:{ss}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderGps(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={92} height={56} rx={3} fill="url(#pcbBlue)" stroke="#12305a" strokeWidth={1.2} />
        <rect x={part.x + 4} y={part.y + 4} width={92} height={56} rx={3} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        {/* shield kim loại che RF section */}
        <rect x={part.x + 42} y={part.y + 10} width={44} height={30} rx={2} fill="url(#metal)" stroke="#787f8a" strokeWidth={0.7} />
        <rect x={part.x + 42} y={part.y + 10} width={44} height={8} rx={2} fill="#fff" opacity={0.18} />
        <text x={part.x + 64} y={part.y + 22} textAnchor="middle" fontSize={7} fontWeight={700} fill="#4a5058" fontFamily="monospace">u-blox</text>
        <text x={part.x + 64} y={part.y + 30} textAnchor="middle" fontSize={5.5} fill="#6a7078" fontFamily="monospace">NEO-6M</text>
        {/* ăng-ten gốm màu ngà + vết hàn trung tâm */}
        <rect x={part.x + 12} y={part.y + 10} width={24} height={24} rx={1.5} fill="#e8dfc8" stroke="#b0a480" strokeWidth={0.8} />
        <rect x={part.x + 12} y={part.y + 10} width={24} height={6} rx={1.5} fill="#fff" opacity={0.4} />
        <circle cx={part.x + 24} cy={part.y + 22} r={3.2} fill="none" stroke="#9a8a5a" strokeWidth={1.2} />
        {/* LED lock xanh nháy */}
        <circle cx={part.x + 88} cy={part.y + 50} r={3} fill={running ? '#22c55e' : '#1d4a2c'} stroke="#0d3320" strokeWidth={0.5} />
        {running && <circle cx={part.x + 88} cy={part.y + 50} r={5} fill="#22c55e" opacity={0.25} />}
        <text x={part.x + 40} y={part.y + 52} textAnchor="middle" fontSize={6.5} fill="#a8b6cc">{running ? 'NMEA 9600' : 'GPS'}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderHc05(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={88} height={44} rx={3} fill="url(#pcbBlue)" stroke="#12307a" strokeWidth={1.2} />
        <rect x={part.x + 4} y={part.y + 4} width={88} height={44} rx={3} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        {/* ăng-ten PCB zigzag mạ vàng ở mép trên */}
        <path d={`M ${part.x + 10} ${part.y + 9} l 4 -3 l 4 3 l 4 -3 l 4 3 l 4 -3 l 4 3 l 4 -3 l 4 3 l 4 -3 l 4 3 l 4 -3 l 4 3 l 4 -3 l 4 3`}
          fill="none" stroke="url(#gold)" strokeWidth={1.6} />
        {/* module con + nút EN */}
        <rect x={part.x + 12} y={part.y + 14} width={40} height={22} rx={1.5} fill="#16181d" stroke="#2a2f38" strokeWidth={0.7} />
        <text x={part.x + 32} y={part.y + 27} textAnchor="middle" fontSize={5.5} fill="#7d8fa6" fontFamily="monospace">BC417</text>
        <rect x={part.x + 78} y={part.y + 14} width={8} height={8} rx={1.5} fill="#d8dde4" stroke="#8a8f98" strokeWidth={0.6} />
        <circle cx={part.x + 82} cy={part.y + 18} r={2} fill="#3a4048" />
        <text x={part.x + 48} y={part.y + 42} textAnchor="middle" fontSize={6.5} fill="#bfdbfe" fontFamily="monospace">HC-05 · SPP 9600</text>
        <circle cx={part.x + 10} cy={part.y + 40} r={2.8} fill={running ? '#f43f5e' : '#5a2028'} stroke="#2a1015" strokeWidth={0.5} />
        {running && <circle cx={part.x + 10} cy={part.y + 40} r={4.6} fill="#f43f5e" opacity={0.3} />}
        {renderPins(part)}
      </g>
    )
  }
  function renderMicrosd(part: CircuitPart) {
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={102} height={60} rx={3} fill="#1f8a4c" stroke="#136332" strokeWidth={1.2} />
        <rect x={part.x + 4} y={part.y + 4} width={102} height={60} rx={3} fill="url(#hatch)" style={{ pointerEvents: 'none' }} />
        {/* vỏ khe thẻ kim loại có nắp lật + rãnh */}
        <rect x={part.x + 12} y={part.y + 9} width={38} height={34} rx={2} fill="url(#metal)" stroke="#6a7078" strokeWidth={0.8} />
        <rect x={part.x + 15} y={part.y + 12} width={32} height={20} rx={1} fill="#3a4048" />
        {[18, 24, 30, 36, 42].map(cx => (
          <rect key={cx} x={part.x + cx} y={part.y + 28} width={2.6} height={3} fill="#c8cdd4" />
        ))}
        <line x1={part.x + 14} y1={part.y + 14} x2={part.x + 46} y2={part.y + 14} stroke="#8a919c" strokeWidth={0.6} />
        {/* chip level shifter */}
        <rect x={part.x + 58} y={part.y + 12} width={16} height={12} rx={1} fill="#1a1d24" stroke="#33383f" strokeWidth={0.6} />
        <text x={part.x + 80} y={part.y + 26} textAnchor="middle" fontSize={8} fontWeight={700} fill="#e8e8e4">microSD</text>
        <text x={part.x + 80} y={part.y + 36} textAnchor="middle" fontSize={6.5} fill="#bfe5cd">SPI</text>
        <text x={part.x + 30} y={part.y + 54} textAnchor="middle" fontSize={6} fill="#0d4a24">{running ? 'mounted' : ''}</text>
        {renderPins(part)}
      </g>
    )
  }
  function renderEpaper29(part: CircuitPart) {
    const hex = (devOf(part, 'epd') as string | undefined) ?? ''
    const url = running && hex ? epdUrl(hex) : ''
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}>
        <rect x={part.x + 4} y={part.y + 4} width={112} height={116} rx={3} fill="#e8e8e2" stroke="#9a9e96" strokeWidth={1.2} />
        <rect x={part.x + 4} y={part.y + 4} width={112} height={116} rx={3} fill="url(#sheen)" style={{ pointerEvents: 'none' }} />
        {/* màn hình có viền bezel nhựa xám nhạt */}
        <rect x={part.x + 10} y={part.y + 8} width={100} height={100} rx={2} fill="#c9cdc4" />
        <rect x={part.x + 12} y={part.y + 10} width={96} height={96} rx={1} fill="#f4f4ec" stroke="#b8bcb0" />
        {url && <image href={url} x={part.x + 12} y={part.y + 10} width={96} height={96} preserveAspectRatio="none" style={{ imageRendering: 'pixelated' }} />}
        {/* cáp mềm FPC cam ở cạnh dưới */}
        <rect x={part.x + 44} y={part.y + 104} width={32} height={8} rx={1} fill="#d8a034" stroke="#a87820" strokeWidth={0.6} />
        <text x={part.x + 60} y={part.y + 116} textAnchor="middle" fontSize={6.5} fill="#8a8f98">EPD 2.9"</text>
        {renderPins(part)}
      </g>
    )
  }

  // ---------- @wokwi/elements: render giống y đúc wokwi.com ----------
  function wokwiCtx(part: CircuitPart): WokwiCtx {
    return {
      part, running, elec,
      lvl: pinId => netLevel({ part: part.id, pin: pinId }),
      pwm: pinId => pwmOf({ part: part.id, pin: pinId }) ?? null,
      gpio: pinId => boardGpioFor(nets, { part: part.id, pin: pinId }),
      pinState: g => pinStates[g] ?? null,
      dev: kind => devOf(part, kind as DevTarget['kind']),
      down: k => !!pressed[k] || keyDown[part.id] === k,
    }
  }
  /** Vùng tương tác vô hình phủ trên element — giữ nguyên hành vi nhấn/kéo của renderer cũ. */
  function wokwiOverlay(part: CircuitPart, wd: WokwiDef): ReactNode {
    const x = part.x, y = part.y
    // slider/điều khiển cảm biến chỉ hiện khi hover — mặc định canvas sạch như Wokwi
    const showOv = ovShow === part.id
    const hit = (key: string, rx: number, ry: number, rw: number, rh: number,
      h: { down?: (e: PointerEvent<SVGRectElement>) => void; up?: () => void; leave?: () => void }) => (
      <rect key={key} x={x + rx} y={y + ry} width={rw} height={rh} fill="rgba(0,0,0,0)"
        style={{ cursor: 'pointer' }}
        onPointerDown={e => { e.stopPropagation(); h.down?.(e) }}
        onPointerUp={e => { e.stopPropagation(); h.up?.() }}
        onPointerLeave={() => h.leave?.()} />
    )
    const dragVal = (rx: number, ry: number, rw: number, rh: number, val: (nx: number, ny: number) => void) => (
      <rect x={x + rx} y={y + ry} width={rw} height={rh} fill="rgba(0,0,0,0)" style={{ cursor: 'pointer' }}
        onPointerDown={e => {
          e.stopPropagation()
          const upd = (ev: { clientX: number; clientY: number }) => {
            const p = toSvg(ev)
            val(
              Math.max(0, Math.min(100, Math.round(((p.x - x - rx) / rw) * 100))),
              Math.max(0, Math.min(100, Math.round(((p.y - y - ry) / rh) * 100))),
            )
          }
          upd(e)
          const mm = (ev: globalThis.PointerEvent) => upd(ev)
          const up = () => { window.removeEventListener('pointermove', mm); window.removeEventListener('pointerup', up) }
          window.addEventListener('pointermove', mm); window.addEventListener('pointerup', up)
        }} />
    )
    switch (part.type) {
      case 'button': case 'button-6': {
        const g = boardGpioFor(nets, { part: part.id, pin: '1' })
        const press = (v: boolean) => { setPressed(part.id, v); if (g != null && running) onInjectPin(g, v ? 0 : null) }
        return hit('b', 0, 0, wd.w, wd.h, { down: () => press(true), up: () => press(false), leave: () => press(false) })
      }
      case 'keypad': case 'keypad-3x4': {
        const keys = part.type === 'keypad' ? KEYS : KEYS34
        const cols = part.type === 'keypad' ? 4 : 3, rows = Math.ceil(keys.length / cols)
        const kw = (wd.w - 40) / cols, kh = (wd.h - 70) / rows
        return keys.map((k, i) => {
          const row = `R${Math.floor(i / cols) + 1}`, col = `C${(i % cols) + 1}`
          const downKey = keyDown[part.id] === k
          return hit(k, 20 + (i % cols) * kw, 14 + Math.floor(i / cols) * kh, kw, kh, {
            down: () => { setKeyDown(part.id, k); onKeypad({ part: part.id, row, col }, true) },
            up: () => { setKeyDown(part.id, false); onKeypad({ part: part.id, row, col }, false) },
            leave: () => { if (downKey) { setKeyDown(part.id, false); onKeypad({ part: part.id, row, col }, false) } },
          })
        })
      }
      case 'joystick': {
        const sw = `sw:${part.id}`
        const cx = wd.w / 2, cy = wd.h * 0.38
        return <>
          {dragVal(4, 4, wd.w - 8, wd.h * 0.75, (nx, ny) => {
            onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, x: nx, y: ny } } : q) })
            setAnalog({ part: part.id, pin: 'VRX' }, (nx / 100) * 3300)
            setAnalog({ part: part.id, pin: 'VRY' }, (ny / 100) * 3300)
          })}
          {hit('sw', cx - 11, cy - 11, 22, 22, {
            down: () => { setPressed(sw, true); injectTo(part, 'SW', 0) },
            up: () => { setPressed(sw, false); injectTo(part, 'SW', null) },
            leave: () => { if (pressed[sw]) { setPressed(sw, false); injectTo(part, 'SW', null) } },
          })}
        </>
      }
      case 'rotary': {
        const aG = boardGpioFor(nets, { part: part.id, pin: 'A' })
        const bG = boardGpioFor(nets, { part: part.id, pin: 'B' })
        const sw = `rot:${part.id}`
        const step = (dir: 1 | -1) => {
          if (aG == null || bG == null || !running) return
          rotSeq.current[part.id] = (rotSeq.current[part.id] ?? 0) + dir
          const seq: [number, number | null][] = dir > 0
            ? [[aG, 0], [bG, 0], [aG, null], [bG, null]]
            : [[bG, 0], [aG, 0], [bG, null], [aG, null]]
          seq.forEach(([g, v], i) => setTimeout(() => onInjectPin(g, v), 8 + i * 8))
          onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, rot: rotSeq.current[part.id] } } : q) })
        }
        return <>
          <rect x={x} y={y} width={wd.w} height={wd.h * 0.6} fill="rgba(0,0,0,0)" style={{ cursor: 'pointer' }}
            onPointerDown={e => e.stopPropagation()}
            onWheel={e => { e.stopPropagation(); step(e.deltaY >= 0 ? 1 : -1) }} />
          {hit('sw', wd.w / 2 - 13, 8, 26, 26, {
            down: () => { setPressed(sw, true); injectTo(part, 'SW', 0) },
            up: () => { setPressed(sw, false); injectTo(part, 'SW', null) },
            leave: () => { if (pressed[sw]) { setPressed(sw, false); injectTo(part, 'SW', null) } },
          })}
          {showOv && <>
            <text x={x + wd.w / 2 - 26} y={y + wd.h - 10} fontSize={9} fill="#5d9cec" style={{ cursor: 'pointer' }}
              onPointerDown={e => { e.stopPropagation(); step(-1) }}>◀</text>
            <text x={x + wd.w / 2 + 18} y={y + wd.h - 10} fontSize={9} fill="#5d9cec" style={{ cursor: 'pointer' }}
              onPointerDown={e => { e.stopPropagation(); step(1) }}>▶</text>
          </>}
        </>
      }
      case 'slide-switch': {
        const pos = Number(part.props.pos ?? 0)
        const apply = (p: number) => {
          onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, pos: p } } : q) })
          const cG = boardGpioFor(nets, { part: part.id, pin: 'C' })
          if (cG == null || !running) return
          if (p === 1) { onInjectPin(cG, null); return }
          const src = netLevel({ part: part.id, pin: p === 0 ? 'L' : 'R' })
          onInjectPin(cG, src ?? null)
        }
        return hit('sw', 0, 0, wd.w, wd.h * 0.7, { down: () => apply(pos === 2 ? 0 : pos + 1) })
      }
      case 'dip8': {
        const sw = Number(part.props.sw ?? 0)
        const toggle = (i: number) => {
          const nx = sw ^ (1 << i)
          onChange({ ...doc, parts: doc.parts.map(q => q.id === part.id ? { ...q, props: { ...q.props, sw: nx } } : q) })
          const aG = boardGpioFor(nets, { part: part.id, pin: `${i + 1}A` })
          if (aG == null || !running) return
          const src = netLevel({ part: part.id, pin: `${i + 1}B` })
          onInjectPin(aG, ((nx >> i) & 1) ? (src ?? null) : null)
        }
        return <>{Array.from({ length: 8 }, (_, i) => hit(`s${i}`, 5 + i * 9.6, 12, 7.6, 30, { down: () => toggle(i) }))}</>
      }
      case 'pir': {
        const g = boardGpioFor(nets, { part: part.id, pin: 'OUT' })
        return hit('pir', 14, 6, wd.w - 28, wd.h * 0.55, {
          down: () => {
            if (g == null || pirBusy[part.id]) return
            setPirBusy(m => ({ ...m, [part.id]: true }))
            onInjectPin(g, 1)
            setTimeout(() => { onInjectPin(g, 0); setPirBusy(m => ({ ...m, [part.id]: false })) }, 2500)
          },
        })
      }
      case 'tilt':
        return hit('t', 0, 0, wd.w, wd.h * 0.72, { down: () => digToggle(part, 'DO', 'on') })
      case 'ir-remote':
        return <>{IR_BUTTONS.map(([label, code], i) => hit(label, 22 + (i % 3) * 38, 70 + Math.floor(i / 3) * 54, 34, 48, {
          down: () => {
            onIrRemote?.(code)
            const rx = doc.parts.find(p => p.type === 'ir-receiver' || p.type === 'ir-rx38')
            if (rx) { setIrFlash(rx.id); setTimeout(() => setIrFlash(null), 400) }
          },
        }))}</>
      case 'ultrasonic': {
        const dist = Number(part.props.distance ?? 40)
        return showOv && propSlider(part, x + 6, y + wd.h - 16, 58, 2, 200, dist, 'distance')
      }
      case 'flame': return showOv && feedSlider(part, x + 8, y + wd.h - 16, 70, 0, 100, 'flame')
      case 'mq2': case 'mq3': case 'mq5': case 'mq7': case 'mq9': case 'mq135':
        return showOv && feedSlider(part, x + 8, y + wd.h - 16, 70, 50, part.type === 'mq135' ? 400 : 2000, 'ppm')
      case 'sound': case 'mic': case 'mic4466':
        return showOv && feedSlider(part, x + 8, y + wd.h - 14, 60, 0, 120, 'db')
      case 'pulse': return showOv && feedSlider(part, x + 10, y + wd.h - 16, 60, 40, 180, 'bpm')
      case 'dht22': {
        const t = Number(part.props.temp ?? 23.5), h = Number(part.props.hum ?? 60)
        const g = boardGpioFor(nets, { part: part.id, pin: 'DAT' })
        const arm = (np: CircuitPart) => {
          if (g != null) onPinCommand?.(`dht ${g} ${Math.round(Number(np.props.temp ?? 0) * 10)} ${Math.round(Number(np.props.hum ?? 0) * 10)}`)
        }
        return showOv && <>
          {propSlider(part, x + 2, y + wd.h - 14, 26, -10, 80, t, 'temp', (_v, np) => arm(np))}
          {propSlider(part, x + 30, y + wd.h - 14, 26, 0, 100, h, 'hum', (_v, np) => arm(np))}
        </>
      }
      case 'mpu6050': {
        const setG = (k: string, v: number, np: CircuitPart) => {
          void np
          const s = Math.round((v / 100) * 16384)
          const reg = k === 'ax' ? 0x3b : k === 'ay' ? 0x3d : 0x3f
          onPinCommand?.(`i2cset 68 ${reg.toString(16)} ${((s >> 8) & 0xff).toString(16)}`)
          onPinCommand?.(`i2cset 68 ${(reg + 1).toString(16)} ${(s & 0xff).toString(16)}`)
        }
        return showOv && <>
          {propSlider(part, x - 2, y + wd.h + 2, 28, -100, 100, Number(part.props.ax ?? 0), 'ax', (v, np) => setG('ax', v, np))}
          {propSlider(part, x + 27, y + wd.h + 2, 28, -100, 100, Number(part.props.ay ?? 0), 'ay', (v, np) => setG('ay', v, np))}
          {propSlider(part, x + 56, y + wd.h + 2, 28, -100, 100, Number(part.props.az ?? 100), 'az', (v, np) => setG('az', v, np))}
        </>
      }
      case 'hx711': {
        const sck = boardGpioFor(nets, { part: part.id, pin: 'SCK' })
        const dt = boardGpioFor(nets, { part: part.id, pin: 'DT' })
        return showOv && propSlider(part, x + 60, y + wd.h - 20, 100, 0, 10000, Number(part.props.w ?? 1000), 'w',
          v => { if (sck != null && dt != null) onPinCommand?.(`hx711 ${sck} ${dt} ${v}`) })
      }
      case 'pot': case 'slide-pot':
        return showOv && propSlider(part, x + 8, y + wd.h + 4, wd.w - 16, 0, 100, Number(part.props.value ?? 50), 'value',
          nv => setAnalog({ part: part.id, pin: 'W' }, (nv / 100) * 3300))
      default: return null
    }
  }

  function renderWokwi(part: CircuitPart, wd: WokwiDef) {
    const ctx = wokwiCtx(part)
    return (
      <g key={part.id} onPointerDown={e => onPartDown(e, part)} onContextMenu={e => onCtx(e, 'part', part.id)} style={{ cursor: 'grab' }}
        onPointerEnter={() => ovEnter(part.id)} onPointerLeave={() => ovLeave(part.id)}>
        <foreignObject x={part.x} y={part.y} width={wd.w} height={wd.h} style={{ pointerEvents: 'none' }}>
          <WokwiEl el={wd.el} w={wd.w} h={wd.h} attrs={wd.attrs?.(ctx)}
            apply={wd.apply ? (el: HTMLElement) => wd.apply!(el, ctx) : undefined} />
        </foreignObject>
        {/* hit-rect vô hình: element có pointerEvents:none → cần vùng bắt để hover/drag/enter hoạt động */}
        <rect x={part.x} y={part.y} width={wd.w} height={wd.h} fill="rgba(0,0,0,0)" />
        {wokwiOverlay(part, wd)}
        {renderPins(part)}
      </g>
    )
  }

  function renderPartArt(part: CircuitPart) {
    const wd = WOKWI_MAP[part.type]
    if (wd) return renderWokwi(part, wd)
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
      // ---- Phase F ----
      case 'button-6': return renderButton6(part)
      case 'dip8': return renderDip8(part)
      case 'slide-pot': return renderSlidePot(part)
      case 'keypad-3x4': return renderKeypad34(part)
      case 'touch': return renderTouch(part)
      case 'tilt': return renderTilt(part)
      case 'reed': return renderReed(part)
      case 'hall': return renderHall(part)
      case 'ir-obstacle': return renderIrObstacle(part)
      case 'track': return renderTrack(part)
      case 'clock-gen': return renderClockGen(part)
      case 'lm35': return renderLm35(part)
      case 'flame': return renderFlame(part)
      case 'rain': return renderRain(part)
      case 'sound': return renderSound(part)
      case 'mq3': case 'mq5': case 'mq7': case 'mq9': case 'mq135': return renderMqX(part)
      case 'water': return renderWater(part)
      case 'flex': return renderFlex(part)
      case 'force': return renderForce(part)
      case 'pulse': return renderPulse(part)
      case 'mic': case 'mic4466': return renderMic(part)
      case 'acs712': return renderAcs712(part)
      case 'volt-div': return renderVoltDiv(part)
      case 'turbidity': return renderTurbidity(part)
      case 'ph': return renderPh(part)
      case 'uv': return renderUv(part)
      case 'soil-cap': return renderSoilCap(part)
      case 'fan': return renderFan(part)
      case 'pump': return renderPump(part)
      case 'vibro': return renderVibro(part)
      case 'solenoid': return renderSolenoid(part)
      case 'speaker': return renderSpeaker(part)
      case 'ir-led': return renderIrLed(part)
      case 'servo-mg996': return renderServoMg996(part)
      case 'nema17': return renderNema17(part)
      case 'l298n': return renderL298n(part)
      case 'uln2003': return renderUln2003(part)
      case 'a4988': return renderA4988(part)
      case 'hc165': return renderHc165(part)
      case 'relay-2': return renderRelayN(part, 2)
      case 'relay-4': return renderRelayN(part, 4)
      case 'led-bar': return renderLedBar(part)
      case 'seg7-4': return renderSeg7x4(part)
      case 'bat9v': return renderBat9v(part)
      case 'holder-aa': return renderHolderAa(part)
      case 'solar': return renderSolar(part)
      case 'buck2596': return renderBuck2596(part)
      case 'bh1750': return renderBh1750(part)
      case 'sht31': case 'hdc1080': return renderSht31(part)
      case 'bmp280': return renderBmp280(part)
      case 'bmp180': return renderBmp180(part)
      case 'ds3231': case 'pcf8563': return renderRtcNew(part)
      case 'ads1115': return renderAds1115(part)
      case 'adxl345': return renderAccelMod(part, 'ADXL345')
      case 'lsm6ds3': return renderAccelMod(part, 'LSM6DS3')
      case 'hmc5883': return renderCompass(part, 'HMC5883')
      case 'qmc5883': return renderCompass(part, 'QMC5883')
      case 'ina219': return renderIna(part, 'INA219')
      case 'ina226': return renderIna(part, 'INA226')
      case 'mlx90614': return renderMlx90614(part)
      case 'vl53l0x': return renderVl53l0x(part)
      case 'max30102': return renderMax30102(part)
      case 'mcp23017': return renderDip(part, 'MCP23017', 'I2C GPIO EXP')
      case 'aht20': return renderAht20(part)
      case 'sgp30': return renderSgp30(part)
      case 'as5600': return renderAs5600(part)
      case 'tsl2561': return renderBh1750(part)
      case 'ir-rx38': return renderIrRx38(part)
      case 'arduino-nano': return renderNano(part)
      case 'ws2812': return renderWs2812(part)
      case 'led-ring': return renderLedRing(part)
      case 'led-matrix-ws': return renderLedMatrixWs(part)
      case 'ds18b20': return renderDs18b20(part)
      case 'tm1637': return renderTm1637(part)
      case 'hx711': return renderHx711(part)
      case 'nokia5110': return renderNokia5110(part)
      case 'st7735': return renderSt7735(part)
      case 'ili9341': return renderIli9341(part)
      case 'ds1302': return renderDs1302(part)
      case 'gps-neo6m': return renderGps(part)
      case 'hc05': return renderHc05(part)
      case 'microsd': return renderMicrosd(part)
      case 'epaper-29': return renderEpaper29(part)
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
  const selW = selWire ? doc.wires.find(w => w.id === selWire) : undefined, aim = plug && cursor ? nearPin(cursor) : null, aimPos = aim && pinPos(doc, aim)
  const ends = selW && { a: pinPos(doc, selW.a), b: pinPos(doc, selW.b) }
  const pinName = (r: CircuitPin) => { const q = partAt(r.part); return q ? <>{partDef(q).name} <b className="font-mono font-semibold text-1">{r.pin}</b></> : r.pin }
  // mở bảng mạch từ hộp: canh vừa khung một lần khi linh kiện đã vẽ xong
  useEffect(() => { if (!wiring) return; const id = window.setTimeout(fitView, 60); return () => window.clearTimeout(id) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={boxRef} tabIndex={-1} onKeyDown={onKeys} className="relative h-full w-full outline-none">
    <svg ref={svgRef} viewBox="0 0 1200 720" className="h-full w-full select-none"
      onPointerDown={onBgDown} onPointerMove={onMove} onPointerUp={onUp} onClick={() => setMenu(null)}
      style={{ background: 'var(--color-paper-50, #f6f5f1)', cursor: panning ? 'grabbing' : undefined, touchAction: 'none' }}>
      <defs>
        <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="11" cy="11" r="1.4" fill="#d0d3d9" /></pattern>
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
      <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
      <rect data-bg x={-12000} y={-12000} width={24000} height={24000} fill="url(#dots)" style={{ cursor: panning ? 'grabbing' : 'grab' }} />
      <g ref={contentRef}>
      {doc.wires.map(w => {
        const a = pinPos(doc, w.a), b = pinPos(doc, w.b)
        if (!a || !b) return null
        const pts = w.points ?? []
        const d = pts.length
          ? `M ${a.x} ${a.y} ${pts.map(q => `L ${q.x} ${q.y}`).join(' ')} L ${b.x} ${b.y}`
          : `M ${a.x} ${a.y} C ${(a.x + b.x) / 2} ${a.y}, ${(a.x + b.x) / 2} ${b.y}, ${b.x} ${b.y}`
        const col = w.color ?? '#5d9cec'
        return (
          <g key={w.id}>
            <path d={d} fill="none" stroke={col} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" opacity={0.22} style={{ pointerEvents: 'none' }} />
            <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(7, 12 / view.k)} strokeLinecap="round"
              style={{ pointerEvents: 'stroke', cursor: readOnly ? 'context-menu' : 'grab' }}
              onPointerDown={e => onWireDown(e, w, a, b)}
              onDoubleClick={e => {
                if (readOnly) return
                const p = toSvg(e), pts0 = w.points ?? []
                const i = pts0.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < 14 / view.k)
                if (i >= 0) onWirePointDbl(w, i)
              }}
              onContextMenu={e => onCtx(e, 'wire', w.id)} />
            <path d={d} fill="none" stroke="rgba(0,0,0,.38)" strokeWidth={4.2} strokeLinecap="round" strokeLinejoin="round"
              style={{ pointerEvents: 'none' }} />
            <path d={d} fill="none" stroke={col} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
              style={{ pointerEvents: 'none' }} />
            <path d={d} fill="none" stroke="#fff" strokeOpacity={0.22} strokeWidth={0.9} strokeLinecap="round" strokeLinejoin="round"
              transform="translate(-0.6,-0.7)" style={{ pointerEvents: 'none' }} />
            {pts.map((q, i) => (
              <circle key={i} cx={q.x} cy={q.y} r={7 / view.k + 3} fill="transparent" style={{ cursor: 'grab' }}
                onPointerDown={e => { e.stopPropagation(); if (!readOnly) { wireDrag.current = { id: w.id, idx: i }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId) } }}
                onDoubleClick={e => { e.stopPropagation(); onWirePointDbl(w, i) }}
                onContextMenu={e => { e.preventDefault(); e.stopPropagation(); if (!readOnly) onWirePointDbl(w, i) }} />
            ))}
            {pts.map((q, i) => (
              <rect key={i} x={q.x - 3} y={q.y - 3} width={6} height={6} rx={1.5} fill={col} stroke="#fff" strokeWidth={1} style={{ pointerEvents: 'none' }} />
            ))}
            <circle cx={a.x} cy={a.y} r={3.4} fill="url(#gold)" stroke="#6b5510" strokeWidth={0.5} />
            <circle cx={a.x} cy={a.y} r={1.4} fill="#14171c" />
            <circle cx={b.x} cy={b.y} r={3.4} fill="url(#gold)" stroke="#6b5510" strokeWidth={0.5} />
            <circle cx={b.x} cy={b.y} r={1.4} fill="#14171c" />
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
      </g>
      {/* dây đang chọn: nổi lên trên linh kiện, hai đầu cắm nắm kéo được */}
      {selW && ends?.a && ends.b && (() => {
        const col = selW.color ?? '#5d9cec', at = { a: plug?.end === 'a' ? (aimPos ?? cursor ?? ends.a) : ends.a, b: plug?.end === 'b' ? (aimPos ?? cursor ?? ends.b) : ends.b }
        const pts = plug ? [] : selW.points ?? [], r = Math.max(5.5, 8 / view.k)
        const d = pts.length ? `M ${at.a.x} ${at.a.y} ${pts.map(q => `L ${q.x} ${q.y}`).join(' ')} L ${at.b.x} ${at.b.y}` : `M ${at.a.x} ${at.a.y} C ${(at.a.x + at.b.x) / 2} ${at.a.y}, ${(at.a.x + at.b.x) / 2} ${at.b.y}, ${at.b.x} ${at.b.y}`
        return <g>
          <path d={d} fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" style={{ pointerEvents: 'none' }} />
          <path d={d} fill="none" stroke={col} strokeWidth={3.4} strokeLinecap="round" strokeDasharray={plug ? '7 4' : undefined} style={{ pointerEvents: 'none' }} />
          {!readOnly && (['a', 'b'] as const).map(k => <circle key={k} data-plug={k} cx={at[k].x} cy={at[k].y} r={plug?.end === k ? r * 1.25 : r} fill={col} fillOpacity={0.35} stroke="#fff" strokeWidth={2.4 / view.k} paintOrder="stroke" style={{ cursor: plug ? 'grabbing' : 'grab' }}
            onPointerDown={e => { if (e.button !== 0) return; e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); setPlug({ id: selW.id, end: k }); setCursor(toSvg(e)) }}
            onLostPointerCapture={() => setPlug(null)}><title>Kéo sang chân khác để đổi chỗ cắm</title></circle>)}
        </g>
      })()}
      </g>
      {hoverPin && (
        <g transform={`translate(${Math.max(8, hoverPin.x * view.k + view.x + 12)},${Math.max(hoverPin.y * view.k + view.y - 30, 8)})`} style={{ pointerEvents: 'none' }}>
          <rect width={hoverPin.v != null ? 128 : 96} height={18} rx={4} fill="#24262b" opacity={0.92} />
          <text x={7} y={12.5} fontSize={8.5} fill="#e8edf4" fontFamily="monospace">
            {hoverPin.label}{hoverPin.v != null ? ` · ${hoverPin.v.toFixed(2)}V` : ''}
          </text>
        </g>
      )}
      <text x={1196} y={712} textAnchor="end" fontSize={8.5} fill="#a8adb8" style={{ pointerEvents: 'none' }} display={wiring ? 'none' : undefined}>
        bấm vào dây = chọn, kéo đầu dây để đổi chân · kéo chân này sang chân khác = nối dây · kéo giữa dây = thêm điểm gấp · đúp chuột/phải điểm = xóa điểm · cuộn = zoom · kéo nền = pan
      </text>
      {menu && (
        <foreignObject x={Math.min(menu.x * view.k + view.x, 1050)} y={menu.y * view.k + view.y} width={150} height={40}>
          <button onClick={doDelete}
            className={cx('w-full rounded-md border border-app bg-card px-3 py-2 text-left text-[12px] text-dntu-600 shadow-lg hover:bg-app')}>
            Xóa {menu.kind === 'wire' ? 'dây nối' : 'linh kiện'}
          </button>
        </foreignObject>
      )}
    </svg>
    {selW && !readOnly && <div role="status" className="absolute left-1/2 top-2 flex max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-2 rounded-md border border-app bg-surface px-2.5 py-1.5 text-[12px] text-2 shadow-sm">
      <span className="min-w-0">{plug ? aim ? <>Cắm vào {pinName(aim)}</> : 'Thả vào chân muốn cắm' : <>{pinName(selW.a)} nối {pinName(selW.b)}</>}</span>
      {!plug && <><button type="button" className="btn btn-outline btn-sm shrink-0 whitespace-nowrap" title="Rút dây này (Delete)" onClick={unplug}><Unplug size={13} /> Rút dây</button>
        <button type="button" aria-label="Bỏ chọn dây" className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-3 hover:text-1" onClick={() => setSelWire(null)}><X size={13} /></button></>}
    </div>}
    <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-px rounded-md border border-app bg-surface/95 p-0.5 text-[12px] shadow-sm backdrop-blur" role="group" aria-label="Thu phóng mạch">
      <button type="button" className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded text-2 hover:bg-app hover:text-1" title="Thu nhỏ" aria-label="Thu nhỏ" onClick={() => zoomAt(1 / 1.25)}><Minus size={14} /></button>
      <button type="button" className="pointer-events-auto h-7 min-w-[46px] rounded px-1 text-center font-mono text-[11.5px] tabular-nums text-2 hover:bg-app hover:text-1" title="Về 100%" onClick={() => setView({ x: 0, y: 0, k: 1 })}>{Math.round(view.k * 100)}%</button>
      <button type="button" className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded text-2 hover:bg-app hover:text-1" title="Phóng to" aria-label="Phóng to" onClick={() => zoomAt(1.25)}><Plus size={14} /></button>
      <span className="mx-0.5 h-4 w-px bg-(--tw-border)" aria-hidden />
      <button type="button" className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded text-2 hover:bg-app hover:text-1" title="Vừa khung — thấy toàn bộ mạch" aria-label="Vừa khung" onClick={fitView}><Scan size={14} /></button>
    </div>
    </div>
  )
}
