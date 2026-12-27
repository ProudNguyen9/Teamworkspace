// Lớp phủ khi đi trong mô hình: tâm ngắm, gợi ý thao tác (bấm được trên màn cảm ứng), bản đồ nhỏ, bảng nối chân.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Cable, CircuitBoard, Hand, LogOut, MousePointer2, RotateCw, X } from 'lucide-react'
import { cx } from '../../../components/ui'
import { partDef, type CircuitDoc, type CircuitPart } from '../iotModel'
import { cablesOf, HUB, inputOnly, suggestPins } from './hub'
import type { ModelDoc } from './modelDoc'
import { bodySize } from './walk'
import type { WalkCtl } from './walkCtl'

function Plan({ model, circuit, ctl }: { model: ModelDoc; circuit: CircuitDoc; ctl: WalkCtl }) {
  const me = useRef<SVGGElement>(null), { w, d } = model.base
  useEffect(() => { ctl.onMove = (x, z, yaw) => me.current?.setAttribute('transform', `translate(${x} ${z}) rotate(${-yaw * 180 / Math.PI})`); ctl.wake(); return () => { ctl.onMove = () => {} } }, [ctl])
  const cables = useMemo(() => cablesOf(model, circuit), [model, circuit.wires]) // eslint-disable-line react-hooks/exhaustive-deps
  const u = Math.max(w, d) / 100, items = model.items.filter(i => !i.hidden && Math.abs(i.r[0]) < 1)
  const rect = (i: typeof items[number], c: string) => <rect key={i.id} x={-i.s[0] / 2} y={-i.s[2] / 2} width={i.s[0]} height={i.s[2]} transform={`translate(${i.p[0]} ${i.p[2]}) rotate(${-i.r[1]})`} className={c} />
  return <svg viewBox={`${-w / 2} ${-d / 2} ${w} ${d}`} role="img" aria-label="Sơ đồ mặt bằng và vị trí của bạn" className="max-h-28 w-36 rounded-md border border-app bg-surface/90">
    {items.filter(i => i.type === 'floor').map(i => rect(i, 'fill-ink-200 dark:fill-ink-700'))}
    {items.filter(i => /^(wall|glass-wall)/.test(i.type) && i.p[1] < 4).map(i => rect(i, 'fill-ink-700 dark:fill-ink-200'))}
    {cables.map(c => <polyline key={c.hub + c.part} points={c.pts.map(p => `${p[0]},${p[2]}`).join(' ')} fill="none" stroke="#d98a1f" strokeWidth={0.7 * u} />)}
    {model.items.filter(i => i.type === 'part' && !i.hidden && cables.some(c => c.part === i.part)).map(i => <circle key={i.id} cx={i.p[0]} cy={i.p[2]} r={1.3 * u} fill="#d98a1f" />)}
    {model.items.filter(i => i.type === HUB && !i.hidden).map(i => <rect key={i.id} x={i.p[0] - 2 * u} y={i.p[2] - 2 * u} width={4 * u} height={4 * u} fill="#ab1f24" />)}
    <g ref={me}><path d={`M0 ${-4 * u} L${2.6 * u} ${3 * u} L0 ${1.6 * u} L${-2.6 * u} ${3 * u} Z`} fill="#2c6fb3" stroke="#fff" strokeWidth={0.5 * u} /></g>
  </svg>
}
const Chip = ({ k, icon, children, onClick, main }: { k: string; icon: ReactNode; children: ReactNode; onClick: () => void; main?: boolean }) => (
  <button type="button" onClick={onClick} className={cx('pointer-events-auto flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[12px] font-medium', main ? 'border-dntu-600 bg-dntu-600 text-white' : 'border-app bg-surface/95 text-1 hover:border-dntu-400')}>
    {icon}{children}<kbd className={cx('rounded border px-1 font-mono text-[10px]', main ? 'border-white/40' : 'border-app text-3')}>{k}</kbd></button>
)
export function WalkHud({ ctl, model, circuit, onExit, onLock, narrow }: { narrow?: boolean; ctl: WalkCtl; model: ModelDoc; circuit: CircuitDoc; onExit: () => void; onLock: () => void }) {
  const h = useSyncExternalStore(ctl.subscribe, ctl.get), [coarse] = useState(() => matchMedia('(pointer: coarse)').matches)
  const pad = (k: string, n: string, I: typeof ArrowUp, at: string) => <button key={k} type="button" aria-label={n} className={cx('pointer-events-auto flex h-11 w-11 touch-none select-none items-center justify-center rounded-md border border-app bg-surface/90 text-1 active:bg-dntu-50 dark:active:bg-dntu-950', at)}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); ctl.press(k, true) }} onPointerUp={() => ctl.press(k, false)} onPointerCancel={() => ctl.press(k, false)} onContextMenu={e => e.preventDefault()}><I size={18} /></button>
  return <div className="pointer-events-none absolute inset-0 z-10 select-none">
    <span aria-hidden className={cx('absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/40', h.fits || h.take || h.open || h.use ? 'bg-amber-400' : 'bg-white')} />
    {!narrow && <div className="absolute left-2 top-2"><Plan model={model} circuit={circuit} ctl={ctl} /></div>}
    <div className="absolute right-2 top-2 flex gap-1.5">
      {!coarse && !narrow && !h.locked && <Chip k="L" icon={<MousePointer2 size={14} />} onClick={onLock}>Khoá chuột</Chip>}
      <Chip k="Esc" icon={<LogOut size={14} />} onClick={onExit}>Ra ngoài</Chip>
    </div>
    {coarse && <div className="absolute bottom-3 left-3 grid grid-cols-3 gap-1">{pad('f', 'Đi tới', ArrowUp, 'col-start-2')}{pad('l', 'Sang trái', ArrowLeft, 'col-start-1 row-start-2')}{pad('b', 'Lùi lại', ArrowDown, 'col-start-2 row-start-2')}{pad('r', 'Sang phải', ArrowRight, 'col-start-3 row-start-2')}</div>}
    <div className="absolute inset-x-2 bottom-2 flex flex-col items-center gap-1.5">
      <p role="status" className="max-w-full rounded-md bg-surface/90 px-2 py-1 text-center text-[12px] text-1 empty:hidden">
        {h.hold ? <>Đang cầm <b>{h.hold}</b>. {h.fits ? 'Đặt được ở đây.' : 'Đứng vừa tầm tay, ngắm vào tường, trần, bàn hoặc nền.'}</>
          : h.link ? <>Đang kéo dây từ <b>{h.link}</b>. {h.name ? <>Ngắm: {h.name}</> : 'Đi tới hộp mạch rồi bấm F.'}</>
            : h.name ? <><b>{h.name}</b>{h.note && <span className="font-mono text-[11.5px] text-2"> · {h.note}</span>}</> : null}</p>
      <div className="flex flex-wrap justify-center gap-1.5">
        {h.hold ? <><Chip main k="E" icon={<Hand size={14} />} onClick={() => ctl.act('take')}>Đặt xuống</Chip><Chip k="R" icon={<RotateCw size={14} />} onClick={() => ctl.act('spin')}>Xoay</Chip><Chip k="Q" icon={<X size={14} />} onClick={() => ctl.act('cancel')}>Trả về chỗ cũ</Chip></>
          : <>{h.open && !h.link && <Chip main k="E" icon={<CircuitBoard size={14} />} onClick={() => ctl.act('take')}>Mở bảng mạch</Chip>}
            {h.take && !h.link && <Chip main={!h.open} k={h.open ? 'G' : 'E'} icon={<Hand size={14} />} onClick={() => ctl.act('lift')}>{h.open ? 'Bê đi' : 'Cầm lên'}</Chip>}
            {h.use && !h.take && !h.open && <Chip main k="E" icon={<Hand size={14} />} onClick={() => ctl.act('use')}>{h.use}</Chip>}
            {h.use && h.take && !h.open && <Chip k="Bấm" icon={<Hand size={14} />} onClick={() => ctl.act('use')}>{h.use}</Chip>}
            {h.wire && <Chip main={!!h.link} k="F" icon={<Cable size={14} />} onClick={() => ctl.act('wire')}>{h.link ? 'Nối vào đây' : 'Kéo dây'}</Chip>}
            {h.link && <Chip k="Q" icon={<X size={14} />} onClick={() => ctl.act('cancel')}>Bỏ dây</Chip>}</>}
      </div>
      {!coarse && !narrow && <p className="rounded bg-surface/80 px-2 py-0.5 text-[11px] text-2">WASD để đi · Shift chạy · {h.locked ? 'rê chuột' : 'kéo chuột'} để nhìn quanh</p>}
    </div>
  </div>
}

/** Bảng đấu dây: mỗi chân thiết bị chọn một chân board. */
export function LinkPanel({ circuit, model, part, board, onSave, onClose }: { circuit: CircuitDoc; model: ModelDoc; part: CircuitPart; board: CircuitPart; onSave: (picks: Record<string, string>) => void; onClose: () => void }) {
  const rows = useMemo(() => suggestPins(circuit, part, board), [part.id, board.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [picks, set] = useState<Record<string, string>>(() => Object.fromEntries(rows.map(r => [r.pin.id, r.pick])))
  const pins = partDef(board).pins, box = useRef<HTMLFormElement>(null)
  useEffect(() => { box.current?.querySelector('select')?.focus() }, [])
  const others = (pin: string) => circuit.wires.flatMap(w => w.a.part === part.id && w.a.pin === pin ? [w.b] : w.b.part === part.id && w.b.pin === pin ? [w.a] : []).filter(q => q.part !== board.id)
  const m = cablesOf(model, circuit).find(c => c.part === part.id), size = bodySize(model.items)
  const busy = (id: string, pin: string) => pins.find(p => p.id === id)?.gpio != null && (Object.entries(picks).some(([k, v]) => k !== pin && v === id) || circuit.wires.some(w => [w.a, w.b].some(q => q.part === board.id && q.pin === id) && ![w.a, w.b].some(q => q.part === part.id)))
  return <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 p-3">
    <form ref={box} role="dialog" aria-label="Đấu dây" onSubmit={e => { e.preventDefault(); onSave(picks) }} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') onClose() }}
      className="max-h-full w-full max-w-sm overflow-y-auto rounded-md border border-app bg-surface p-3 shadow-xl">
      <h4 className="text-[14px] font-semibold text-1">Đấu dây {partDef(part).name}</h4>
      <p className="mb-2 mt-0.5 text-[11.5px] text-3">Vào {partDef(board).name}.{m ? ` Đường dây hiện dài khoảng ${(m.cm * size.m).toFixed(1)} m.` : ''} Nhớ dùng đúng số chân này trong code.</p>
      <div className="space-y-1.5">{rows.map(({ pin }) => { const id = picks[pin.id], ext = others(pin.id)
        return <label key={pin.id} className="grid grid-cols-[64px_1fr] items-center gap-x-2 text-[12px] text-2"><span className="font-mono font-semibold text-1">{pin.id}</span>
          <select className="input input-sm w-full text-[12px]" value={id} onChange={e => set({ ...picks, [pin.id]: e.target.value })}>
            <option value="">{ext.length ? `Đang nối ${ext.map(q => `${q.part}.${q.pin}`).join(', ')}` : 'Không nối'}</option>
            {pins.filter(p => p.id !== 'AREF').map(p => <option key={p.id} value={p.id}>{p.id}</option>)}</select>
          {id && busy(id, pin.id) && !/^(SDA|SCL)$/.test(pin.id) && <span className="col-start-2 text-[11px] text-amber-700 dark:text-amber-300">Chân này đã có dây khác.</span>}
          {id && inputOnly(board, id) && /^(IN\d?|SIG|TRIG|\+|A)$/.test(pin.id) && <span className="col-start-2 text-[11px] text-amber-700 dark:text-amber-300">{id} chỉ đọc vào, không xuất tín hiệu được.</span>}
        </label> })}
        {!rows.length && <p className="text-[12px] text-3">Thiết bị này không có chân để nối.</p>}</div>
      <div className="mt-3 flex justify-end gap-1.5"><button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Huỷ</button><button className="btn btn-primary btn-sm" disabled={!rows.length}>Đấu dây</button></div>
    </form>
  </div>
}
