// Xưởng lắp ghép mô hình 3D: dựng mô hình trên bàn, gắn linh kiện của mạch, rồi vận hành cùng firmware.
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { Box as BoxIcon, Cable, Camera as CameraIcon, Download, Eye, FlipHorizontal2, Footprints, PackageOpen, Scissors, Hammer, House, LayoutTemplate, MoreHorizontal, PanelRight, Play, RotateCcw, SunMoon, Upload, Volume2, VolumeX } from 'lucide-react'
import { cx, Dropdown, EmptyState, MenuItem, toast, Spinner } from '../../../components/ui'
import { isBoardPart, type CircuitDoc, type CircuitPart } from '../iotModel'
import type { PartEnv } from '../partIO'
import { defOf } from './catalog'
import { IconBtn } from './fields'
import { hubOf, isInner, repackHub, rewire } from './hub'
import { Inspector, nameOf } from './Inspector'
import type { Cut, CutAxis } from './Section'
import { spanOf } from './walk'
import { WalkCtl } from './walkCtl'
import { HubBoard } from './HubBoard'
import { LinkPanel, WalkHud } from './WalkHud'
import { mid, touching } from './modelOps'
import { cloneItems, emptyModel, MAX_ITEMS, normalizeModel, restOn, round, snap, supportHeight, unionAabb, yawItems, type ModelDoc, type ModelItem, type V3 } from './modelDoc'
import { isRoof, Scene, type CamView } from './Scene'
import { useAlarmSound } from './sound'
import type { ModelWorld } from './useModelWorld'
import { setModelStudioHandle } from '../agentBridge'

/** Tách riêng để nhịp 10 lần/giây chỉ vẽ lại nút này. */
function SoundBtn({ circuit, model, env, world }: { circuit: CircuitDoc; model: ModelDoc; env: PartEnv; world: ModelWorld }) {
  const [on, toggle] = useAlarmSound(circuit, model, env, world, true)
  return <IconBtn title={on ? 'Tắt tiếng còi' : 'Bật tiếng còi'} on={on} onClick={toggle}>{on ? <Volume2 size={14} /> : <VolumeX size={14} />}</IconBtn>
}

export interface StudioProps {
  circuit: CircuitDoc
  env: PartEnv
  world: ModelWorld
  operate: boolean
  onOperate: (v: boolean) => void
  sel: string[]
  onSel: (ids: string[]) => void
  onModel: (m: ModelDoc) => void
  /** ghi dây nối khi đấu dây ngay trong mô hình */
  onCircuit?: (d: CircuitDoc) => void
  dev?: (part: CircuitPart, kind: string) => unknown
  onPress?: (part: CircuitPart, down: boolean, key?: string) => void
  onGallery?: () => void
  readOnly?: boolean
}

/** Máy không bật được WebGL thì báo rõ thay vì trắng khung. */
class Guard extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false }
  static getDerivedStateFromError() { return { err: true } }
  render() {
    return this.state.err
      ? <div className="flex h-full items-center justify-center"><EmptyState artwork="error" title="Không dựng được khung 3D" hint="Trình duyệt đang tắt tăng tốc đồ hoạ (WebGL). Bật lại trong cài đặt trình duyệt rồi thử tiếp. Bản thiết kế vẫn được giữ nguyên."
          action={<button type="button" className="btn btn-outline btn-sm" onClick={() => this.setState({ err: false })}>Thử lại</button>} /></div>
      : this.props.children
  }
}
function useDark() {
  const [d, set] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const m = new MutationObserver(() => set(document.documentElement.classList.contains('dark')))
    m.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => m.disconnect()
  }, [])
  return d
}
const VIEWS: [CamView, string][] = [['iso', 'Phối cảnh'], ['top', 'Từ trên xuống'], ['front', 'Mặt trước'], ['side', 'Mặt bên'], ['focus', 'Phóng tới vật đang chọn (F)']]

export function ModelStudio(p: StudioProps) {
  const { circuit, world, operate, readOnly, sel, onSel } = p, model = circuit.model ?? emptyModel()
  const dark = useDark(), box = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null)
  const [narrow, setNarrow] = useState(false), [side, setSide] = useState(!readOnly), [wires, setWires] = useState(true), [lift, setLift] = useState(false)
  const [view, setView] = useState<{ v: CamView; n: number; zoom?: number; yawDeg?: number; focusIds?: string[] }>({ v: 'iso', n: 0 })
  const [pulseIds, setPulseIds] = useState<Record<string, number>>({})
  const projectRef = useRef<((pt: V3) => { x: number; y: number } | null) | null>(null)
  const shotRef = useRef<(() => Promise<Blob | null>) | null>(null)
  const onProjectReady = useCallback((fn: ((pt: V3) => { x: number; y: number } | null) | null) => {
    projectRef.current = fn
  }, [])
  const onShotReady = useCallback((fn: (() => Promise<Blob | null>) | null) => {
    shotRef.current = fn
  }, [])
  const pulseItems = useCallback((ids: string[]) => {
    if (!ids.length) return
    const now = performance.now()
    setPulseIds(prev => {
      const next: Record<string, number> = {}
      for (const [k, v] of Object.entries(prev)) if (now - v < 500) next[k] = v
      for (const id of ids) next[id] = now
      return next
    })
  }, [])
  useEffect(() => {
    if (!box.current) return
    const o = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 480))
    o.observe(box.current)
    return () => o.disconnect()
  }, [])
  // mô hình vừa được nạp (lab, mẫu, nhập file) → canh lại khung nhìn
  const had = useRef(model.items.length)
  useEffect(() => { const n = model.items.length; if (Math.abs(n - had.current) > 3 || (!had.current && n)) setView(v => ({ v: 'iso', n: v.n + 1 })); had.current = n }, [model.items.length])
  useEffect(() => { if (operate) onSel([]) }, [operate]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- mặt cắt và đi bộ trong nhà ----
  const [cut, setCut] = useState<Cut | null>(null), [walk, setWalk] = useState<WalkCtl | null>(null), [link, setLink] = useState<{ part: string; board: string } | null>(null), [bench, setBench] = useState(false)
  const span = spanOf(model.items), ax = { x: 0, y: 1, z: 2 } as const
  /** Cắt ngang tầm mắt của tầng trệt, cắt dọc qua gian phía trước. */
  function cutBy(axis: CutAxis) {
    const walls = model.items.filter(i => /^(wall|glass-wall)/.test(i.type) && !i.hidden).sort((a, b) => a.p[1] - b.p[1]), w = walls[0], i = ax[axis], s = walls.length ? spanOf(walls) : span
    // lệch khỏi chính giữa để không trúng vách ngăn, thấy được cả căn phòng phía trước
    setCut({ axis, at: round(axis === 'y' ? w ? w.p[1] + w.s[1] * 0.66 : (s.min[1] + s.max[1]) / 2 : s.min[i] + (s.max[i] - s.min[i]) * 0.7, 1) })
  }
  function enter(at: V3 | null = null) {
    if (!model.items.length) { toast.err('Mô hình đang trống, chưa có chỗ để đi vào.'); return }
    if (!operate) p.onOperate(true)
    setWalk(new WalkCtl(at)); setTimeout(() => box.current?.focus({ preventScroll: true }), 0)
  }
  const leave = useCallback(() => { setWalk(null); setLink(null); setBench(false) }, [])
  const lockMouse = () => { const el = box.current?.querySelector('canvas'); try { void Promise.resolve(el?.requestPointerLock()).catch(() => toast.err('Trình duyệt không cho khoá chuột ở đây. Bạn vẫn kéo chuột để nhìn quanh được.')) } catch { toast.err('Trình duyệt không cho khoá chuột ở đây.') } }
  const lockRef = useRef(lockMouse); lockRef.current = lockMouse
  useEffect(() => { if (!operate) leave() }, [operate, leave])
  useEffect(() => {
    const el = box.current
    if (!walk || !el) return
    const MOVE: Record<string, string> = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' }
    const ACT: Record<string, 'take' | 'lift' | 'wire' | 'spin' | 'cancel'> = { KeyE: 'take', KeyG: 'lift', KeyF: 'wire', KeyR: 'spin', KeyQ: 'cancel', Escape: 'cancel' }
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, select, textarea, [role=dialog]')) return
      const m = MOVE[e.code], a = ACT[e.code]
      if (!m && !a && e.code !== 'KeyL') return
      e.preventDefault(); e.stopPropagation()
      if (m) walk.press(m, true)
      else if (e.repeat) return
      else if (e.code === 'KeyL') lockRef.current()
      else if (e.code !== 'KeyQ' || walk.hud.hold || walk.hud.link) walk.act(a)
    }
    // thả phím ở đâu cũng phải dừng, kể cả khi con trỏ đã rời khung
    const onUp = (e: KeyboardEvent) => { const m = MOVE[e.code]; if (m) walk.press(m, false) }
    const stop = () => { walk.keys.clear() }
    el.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp); window.addEventListener('blur', stop); el.addEventListener('focusout', stop)
    return () => { el.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', stop); el.removeEventListener('focusout', stop) }
  }, [walk])
  function onLink(a: string, b: string) {
    const A = circuit.parts.find(q => q.id === a), B = circuit.parts.find(q => q.id === b)
    if (!A || !B || !p.onCircuit) return
    const board = isBoardPart(A.type) ? A : isBoardPart(B.type) ? B : null
    if (!board || (isBoardPart(A.type) && isBoardPart(B.type))) { toast.err('Một đầu dây phải là hộp mạch hoặc board. Dây giữa hai linh kiện thì nối ở khung Mạch.'); return }
    if (document.pointerLockElement) document.exitPointerLock()
    walk?.keys.clear(); setLink({ part: board === A ? b : a, board: board.id })
  }
  const onBoard = () => { if (document.pointerLockElement) document.exitPointerLock(); walk?.keys.clear(); setBench(true) }
  const closeBench = () => { setBench(false); box.current?.focus({ preventScroll: true }) }
  const linked = link && { part: circuit.parts.find(q => q.id === link.part), board: circuit.parts.find(q => q.id === link.board) }
  const closeLink = () => { setLink(null); box.current?.focus({ preventScroll: true }) }
  const hasHub = !!hubOf(model)
  const canGather = !readOnly && !operate && circuit.parts.some(q => isBoardPart(q.type))
  function gather() {
    const m = repackHub(model, circuit, mid)
    if (!m) return
    if (m.items.length > MAX_ITEMS) { toast.err(`Mô hình tối đa ${MAX_ITEMS} vật.`); return }
    p.onModel(m); const h = hubOf(m)
    if (h) { onSel(m.items.filter(i => i.group === h.group).map(i => i.id)); setView(v => ({ v: 'focus', n: v.n + 1 })) }
    toast.ok(hasHub
      ? `Đã xếp lại ${circuit.parts.filter(q => isInner(q.type)).length} linh kiện mạch gọn đẹp trong hộp IoT.`
      : `Đã gom ${circuit.parts.filter(q => isInner(q.type)).length} linh kiện vào hộp. Dây ra cảm biến tự đi men tường.`)
  }

  const items = (list: ModelItem[]) => p.onModel({ ...model, items: list })
  const patch = (ids: string[], f: (it: ModelItem) => ModelItem) => items(model.items.map(i => ids.includes(i.id) ? f(i) : i))
  const chosen = model.items.filter(i => sel.includes(i.id)), rest = model.items.filter(i => !sel.includes(i.id))
  const swap = (next: ModelItem[]) => { const m = new Map(next.map(i => [i.id, i])); items(model.items.map(i => m.get(i.id) ?? i)) }
  const free = chosen.filter(i => !i.locked)

  function act(k: Parameters<React.ComponentProps<typeof Inspector>['act']>[0], fine = false) {
    if (readOnly || operate) return
    if (k === 'showAll') { items(model.items.map(({ hidden: _, ...i }) => i)); return }
    if (!chosen.length) return
    switch (k) {
      case 'rot': if (free.length) swap(yawItems(free, fine ? 15 : 90)); break
      case 'stand': if (free.length) swap(free.map(i => { const up = Math.abs(i.r[0] % 180) < 45, y = unionAabb([i]).min[1]; return i.type === 'part' ? i : restOn([{ ...i, r: [up ? 90 : 0, i.r[1], 0] }], y)[0] })); break
      case 'drop': if (free.length) swap(restOn(free, supportHeight(unionAabb(free), rest, true))); break
      case 'hide': items(model.items.map(i => sel.includes(i.id) ? { ...i, hidden: true } : i)); onSel([]); break
      case 'lock': { const on = !chosen.every(i => i.locked); patch(sel, ({ locked: _, ...i }) => on ? { ...i, locked: true } : i); break }
      case 'del': items(rest); onSel([]); break
      case 'dup': {
        const src = chosen.filter(i => i.type !== 'part')
        if (!src.length) break
        if (model.items.length + src.length > MAX_ITEMS) { toast.err(`Mô hình tối đa ${MAX_ITEMS} vật.`); break }
        const b = unionAabb(src), off: V3 = [snap(Math.min(20, b.max[0] - b.min[0] + 0.5), 0.5), 0, 0], c = cloneItems(src, mid, off)
        items([...model.items, ...c]); onSel(c.map(i => i.id)); break
      }
      case 'group': if (chosen.length > 1) { const g = mid(); patch(sel, i => ({ ...i, group: g })); toast.ok('Đã dán thành một khối.') } break
      case 'weld': { const ids = touching(model.items, sel); if (ids.length < 2) { toast.err('Không có mảnh nào đang chạm vào vật này.'); break } const g = mid(); patch(ids, i => ({ ...i, group: g })); onSel(ids); toast.ok(`Đã dính ${ids.length} mảnh thành một khối.`); break }
      case 'ungroup': patch(sel, ({ group: _, ...i }) => i); break
    }
  }
  const nudge = (d: V3) => { if (free.length) swap(free.map(i => ({ ...i, p: i.p.map((v, k) => round(v + d[k], 3)) as V3 }))) }
  function onKey(e: React.KeyboardEvent) {
    if ((e.target as HTMLElement).closest('input, select, textarea')) return
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), st = e.altKey ? 0.1 : 0.5
    const done = () => { e.preventDefault(); e.stopPropagation() }
    if (k === 'f' && !mod) { done(); setView(v => ({ v: 'focus', n: v.n + 1 })); return }
    if (readOnly || operate) return
    if (mod && k === 'd') { done(); act('dup') }
    else if (mod && k === 'j') { done(); act('weld') }
    else if (mod && k === 'g') { done(); act(e.shiftKey ? 'ungroup' : 'group') }
    else if (mod && k === 'a') { done(); onSel(model.items.filter(i => !i.hidden).map(i => i.id)) }
    else if (mod || !sel.length) return
    else if (k === 'escape') { done(); onSel([]) }
    else if (k === 'delete' || k === 'backspace') { done(); act('del') }
    else if (k === 'r') { done(); act('rot', e.shiftKey) }
    else if (k === 't') { done(); act('stand') }
    else if (k === 'h') { done(); act('hide') }
    else if (k === 'g') { done(); act('drop') }
    else if (k === 'pageup' || k === 'pagedown') { done(); nudge([0, k === 'pageup' ? st : -st, 0]) }
    else if (k.startsWith('arrow') && !(e.altKey && e.shiftKey)) { done(); nudge(k === 'arrowleft' ? [-st, 0, 0] : k === 'arrowright' ? [st, 0, 0] : k === 'arrowup' ? [0, 0, -st] : [0, 0, st]) }
  }

  function save(name: string, blob: Blob) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = name; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  function shot() {
    if (!shotRef.current) { toast.err('Không chụp được ảnh mô hình.'); return }
    void shotRef.current().then(b => b ? save('mo-hinh.png', b) : toast.err('Không chụp được ảnh mô hình.'))
  }
  async function load(f?: File) {
    if (!f) return
    try {
      const raw = JSON.parse(await f.text()), m = normalizeModel(raw?.model ?? raw)
      if (!m) throw new Error()
      const ids = new Set(circuit.parts.map(q => q.id)), lost = m.items.filter(i => i.type === 'part' && !ids.has(i.part ?? '')).length
      p.onModel(m); onSel([])
      toast.ok(lost ? `Đã nhập mô hình; bỏ qua ${lost} linh kiện không có trong mạch này.` : 'Đã nhập mô hình.')
    } catch { toast.err('File này không phải mô hình 3D của IoT Lab.') }
  }

  const dev = useCallback((part: CircuitPart, k: string) => p.dev?.(part, k), [p.dev]) // eslint-disable-line react-hooks/exhaustive-deps
  const night = world.live.env.light < 40

  // Đăng ký imperative handle cho Cú Trí Tuệ điều khiển camera/mặt cắt/đèn dây/đi bộ/chiếu 3D→2D/pulse mượt.
  const studioCtlRef = useRef({ cutBy, enter, leave })
  studioCtlRef.current = { cutBy, enter, leave }
  useEffect(() => {
    if (readOnly) return
    setModelStudioHandle({
      setCamera: (v, opts) => setView(x => ({ v, n: x.n + 1, zoom: opts?.zoom, yawDeg: opts?.yawDeg, focusIds: opts?.focusIds })),
      setLiftRoof: v => setLift(v),
      setShowWires: v => setWires(v),
      setInspector: v => setSide(v),
      setCut: c => {
        if (!c) { setCut(null); return }
        if (c.at != null && Number.isFinite(c.at)) setCut({ axis: c.axis, at: round(c.at, 1), flip: c.flip })
        else {
          studioCtlRef.current.cutBy(c.axis)
          if (c.flip != null) setCut(prev => prev ? { ...prev, flip: c.flip } : prev)
        }
      },
      setWalk: (on, at) => { if (on) studioCtlRef.current.enter(at ?? null); else studioCtlRef.current.leave() },
      project3D: pt => projectRef.current?.(pt) ?? null,
      pulseItems,
      dom: () => box.current,
    })
    return () => setModelStudioHandle(null)
  }, [readOnly, pulseItems])
  return (
    <div ref={box} tabIndex={0} onKeyDown={onKey} aria-label="Xưởng mô hình 3D" className="flex h-full min-h-0 flex-col overflow-hidden bg-app outline-none">
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-app bg-surface px-2 py-1">
        <div role="tablist" className="flex rounded-md border border-app p-px">
          {([[false, 'Lắp ghép', Hammer], [true, 'Vận hành', Play]] as const).map(([v, n, I]) => (
            <button key={n} type="button" role="tab" aria-selected={operate === v} onClick={() => p.onOperate(v)}
              className={cx('flex h-6 items-center gap-1 whitespace-nowrap rounded px-2 text-[11.5px] font-medium', operate === v ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}><I size={12} />{n}</button>))}
        </div>
        {!readOnly && !operate && p.onGallery && <button type="button" className="btn btn-outline btn-sm whitespace-nowrap" title="Mở thư viện mẫu mô hình" onClick={p.onGallery}><LayoutTemplate size={13} /> Thư viện mẫu</button>}
        {operate && <>
          <IconBtn title={night ? 'Chuyển sang ban ngày' : 'Chuyển sang ban đêm'} on={night} onClick={() => { world.setEnv({ light: night ? 80 : 10 }); setView(v => ({ ...v })) }}><SunMoon size={14} /></IconBtn>
          <IconBtn title="Đưa xe, người, nước, cửa về ban đầu" onClick={() => world.reset()}><RotateCcw size={14} /></IconBtn>
          <SoundBtn circuit={circuit} model={model} env={p.env} world={world} />
        </>}
        <IconBtn title={cut ? 'Tắt mặt cắt' : 'Mặt cắt: xem bên trong nhà'} on={!!cut && !walk} disabled={!!walk || !model.items.length} onClick={() => cut ? setCut(null) : cutBy('y')}><Scissors size={14} />{!narrow && 'Mặt cắt'}</IconBtn>
        <IconBtn title={walk ? 'Ra ngoài, xem toàn mô hình' : 'Đi trong nhà bằng góc nhìn thứ nhất (hoặc bấm đúp vào chỗ muốn đứng)'} on={!!walk} disabled={!model.items.length} onClick={() => walk ? leave() : enter()}><Footprints size={14} />{!narrow && 'Đi trong nhà'}</IconBtn>
        {canGather && <IconBtn title={hasHub ? 'Xếp lại board, relay, điện trở, nguồn gọn đẹp trong hộp IoT theo mạch 2D mới' : 'Gom board, relay, nguồn vào một hộp treo tường có thể bê đi khắp nhà'} onClick={gather}><PackageOpen size={14} />{!narrow && (hasHub ? 'Xếp lại hộp IoT' : 'Gom mạch vào hộp')}</IconBtn>}
        <span className="ml-auto flex items-center gap-0.5">
          {model.items.some(i => isRoof(i.type)) && <IconBtn title={lift ? 'Đậy mái lại' : 'Nhấc mái để nhìn vào trong (khói vẫn bị mái chặn)'} on={lift} onClick={() => setLift(v => !v)}><House size={14} /></IconBtn>}
          <IconBtn title={wires ? 'Ẩn dây nối' : 'Hiện dây nối'} on={wires} onClick={() => setWires(w => !w)}><Cable size={14} /></IconBtn>
          <Dropdown align="right" width={230} trigger={<button type="button" title="Góc nhìn" aria-label="Góc nhìn" className="flex h-7 w-7 items-center justify-center rounded-md text-2 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800"><Eye size={14} /></button>}>
            {close => <>{VIEWS.map(([v, n]) => <MenuItem key={v} label={n} disabled={v === 'focus' && !sel.length} onClick={() => { setView(x => ({ v, n: x.n + 1 })); close() }} />)}</>}
          </Dropdown>
          <Dropdown align="right" width={230} trigger={<button type="button" title="Tệp mô hình" aria-label="Tệp mô hình" className="flex h-7 w-7 items-center justify-center rounded-md text-2 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800"><MoreHorizontal size={14} /></button>}>
            {close => <>
              <MenuItem icon={<CameraIcon size={14} />} label="Chụp ảnh mô hình" onClick={() => { shot(); close() }} />
              <MenuItem icon={<Download size={14} />} label="Xuất mô hình (.json)" onClick={() => { save('mo-hinh.json', new Blob([JSON.stringify(model, null, 1)], { type: 'application/json' })); close() }} />
              {!readOnly && <MenuItem icon={<Upload size={14} />} label="Nhập mô hình (.json)" onClick={() => { file.current?.click(); close() }} />}
            </>}
          </Dropdown>
          <IconBtn title={side ? 'Ẩn bảng thông số' : 'Hiện bảng thông số'} on={side} onClick={() => setSide(s => !s)}><PanelRight size={14} /></IconBtn>
        </span>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { void load(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      <div className={cx('flex min-h-0 flex-1', narrow && 'flex-col')}>
        <div className="relative min-h-0 min-w-0 flex-1" onPointerDown={() => box.current?.focus({ preventScroll: true })}>
          {/* nằm dưới khung vẽ: chỉ thấy cho tới khi cảnh hiện ra */}
          <p className="absolute inset-0 flex items-center justify-center gap-2 text-[13px] text-3" aria-hidden><Spinner size={16} /> Đang dựng mô hình…</p>
          <Guard>
            <Canvas shadows={{ type: THREE.PCFShadowMap }} frameloop="demand" dpr={[1, 1.25]} camera={{ fov: 38, near: 0.5, far: 900, position: [40, 45, 65] }} gl={{ antialias: true, powerPreference: 'high-performance' }}
              onPointerMissed={() => { if (!operate) onSel([]) }}>
              <Scene cut={cut} onEnter={cut ? enter : undefined} walk={walk ? { ctl: walk, onLink, onBoard, say: t => toast.err(t), onExit: leave, nameOf: it => nameOf(it, circuit) } : null} lift={lift} model={model} circuit={circuit} env={p.env} world={world} operate={operate} readOnly={readOnly} dark={dark} sel={sel} onSel={onSel} onItems={items} showWires={wires} view={view}
                dev={dev} onPress={(q, d, k) => p.onPress?.(q, d, k)} onProjectReady={onProjectReady} onShotReady={onShotReady} pulseIds={pulseIds} />
            </Canvas>
          </Guard>
          {!model.items.length && <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3">
            <div className="rounded-lg border border-app bg-surface/95 [&>div]:py-7"><EmptyState icon={<BoxIcon size={34} strokeWidth={1.2} className="text-3" />} title={readOnly ? 'Bài này chưa có mô hình 3D' : 'Bàn lắp ghép đang trống'} hint={readOnly ? undefined : 'Chọn vật dụng ở cột bên trái, hoặc mở một mẫu dựng sẵn để bắt đầu nhanh.'}
              action={!readOnly && p.onGallery ? <button type="button" className="btn btn-primary btn-sm pointer-events-auto" onClick={p.onGallery}><LayoutTemplate size={14} /> Xem thư viện mẫu</button> : undefined} /></div>
          </div>}
          {walk && <WalkHud narrow={narrow} ctl={walk} model={model} circuit={circuit} onExit={leave} onLock={lockMouse} />}
          {walk && bench && <HubBoard circuit={circuit} env={p.env} onCircuit={readOnly ? undefined : p.onCircuit} onClose={closeBench} />}
          {linked?.part && linked.board && <LinkPanel circuit={circuit} model={model} part={linked.part} board={linked.board} onClose={closeLink}
            onSave={picks => { p.onCircuit?.(rewire(circuit, linked.part!, linked.board!, picks)); toast.ok('Đã đấu dây. Dây mới hiện cả ở khung Mạch.'); closeLink() }} />}
          {cut && !walk && <div className="absolute inset-x-2 top-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-app bg-surface/95 px-2 py-1 text-[11.5px] text-2">
            <div role="group" aria-label="Hướng cắt" className="flex max-w-full overflow-x-auto rounded-md border border-app p-px">{(narrow ? [['y', 'Bằng'], ['z', 'Trước'], ['x', 'Bên']] as const : [['y', 'Mặt bằng'], ['z', 'Cắt trước'], ['x', 'Cắt bên']] as const).map(([k, n]) =>
              <button key={k} type="button" aria-pressed={cut.axis === k} onClick={() => cutBy(k)} className={cx('h-6 whitespace-nowrap rounded px-2 font-medium', cut.axis === k ? 'bg-ink-100 text-1 dark:bg-ink-800' : 'text-3 hover:text-1')}>{n}</button>)}</div>
            <input type="range" aria-label="Vị trí mặt cắt" className="h-4 min-w-[90px] flex-1 accent-dntu-600" min={round(span.min[ax[cut.axis]] + 0.3, 1)} max={round(span.max[ax[cut.axis]] + 0.1, 1)} step={0.1} value={cut.at} onChange={e => setCut({ ...cut, at: Number(e.target.value) })} onKeyDown={e => e.stopPropagation()} />
            <span className="w-14 text-right font-mono text-[11px] text-3">{round(cut.at, 1)} cm</span>
            {cut.axis !== 'y' && <IconBtn title="Nhìn nửa bên kia" on={cut.flip} onClick={() => setCut({ ...cut, flip: !cut.flip })}><FlipHorizontal2 size={14} /></IconBtn>}
          </div>}
          {operate && !walk && !!model.items.length && <p className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-surface/85 px-2 py-1 text-[11px] text-2">
            {model.items.some(i => defOf(i)?.mobile) ? 'Kéo xe, người, vật cản để thử cảm biến. Bấm cửa, đèn chưa nối để bật tắt.' : 'Bấm cửa, đèn chưa nối linh kiện để bật tắt.'}{cut ? ' Bấm đúp để đứng vào chỗ đó.' : ''}</p>}
        </div>
        {side && <aside className={cx('shrink-0 overflow-y-auto border-app bg-surface', narrow ? 'max-h-[42%] border-t' : 'w-[216px] border-l')}>
          <Inspector model={model} circuit={circuit} env={p.env} world={world} sel={sel} operate={operate} readOnly={readOnly} onPatch={patch} onBase={b => p.onModel({ ...model, base: { ...model.base, ...b } })} act={act}
            onSaveKit={name => {
              const src = chosen.filter(i => i.type !== 'part').map(({ links: _, ...i }) => i)
              p.onModel({ ...model, kits: [...(model.kits ?? []), { id: mid(), name, items: src }].slice(-40) }); toast.ok(`Đã lưu bộ “${name}” vào thư viện.`)
            }} />
        </aside>}
      </div>
    </div>
  )
}
export default ModelStudio
