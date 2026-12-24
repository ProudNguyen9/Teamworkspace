// Bảng bên phải: thông số vật đang chọn khi lắp ghép; môi trường và số đo khi vận hành.
import { useState, useSyncExternalStore } from 'react'
import { Copy, EyeOff, Group, Lock, LockOpen, Magnet, PackagePlus, RotateCw, Trash2, Ungroup } from 'lucide-react'
import { partDef, type CircuitDoc } from '../iotModel'
import { actuatorOf, type PartEnv } from '../partIO'
import { defOf, isTank, paramOf, textOf } from './catalog'
import { IconBtn, Num, Sec, Slide, Txt } from './fields'
import { MATS } from './materials'
import type { ModelDoc, ModelItem, V3 } from './modelDoc'
import { partK, scalePart } from './hub'
import type { ModelWorld } from './useModelWorld'
import { airPeak, flip, leakOf, levelOf, litOf, obstacleRange, placed, senseProps, SENSES, senseText } from './world'

const COLORS = ['#ffffff', '#f4ead8', '#e8b923', '#e2742c', '#c3272e', '#8a5a34', '#c99a5b', '#4e8f3a', '#2f9e63', '#2c6fb3', '#20407c', '#8a93a5', '#474c55', '#24262b']
const BASES: [string, string][] = [['fomex', 'Fomex trắng'], ['wood', 'Gỗ'], ['carton', 'Bìa carton'], ['grass', 'Cỏ'], ['concrete', 'Xi măng'], ['paving', 'Gạch lát sân'], ['asphalt', 'Nhựa đường']]
export const nameOf = (it: ModelItem, circuit: CircuitDoc) => {
  if (it.name) return it.name
  if (it.type !== 'part') return defOf(it)?.name ?? 'Vật dụng không rõ loại'
  const p = circuit.parts.find(q => q.id === it.part)
  return p ? partDef(p).name : 'Linh kiện'
}
export interface InspectorProps {
  model: ModelDoc; circuit: CircuitDoc; env: PartEnv; world: ModelWorld; sel: string[]; operate: boolean; readOnly?: boolean
  onPatch: (ids: string[], f: (it: ModelItem) => ModelItem) => void
  onBase: (b: Partial<ModelDoc['base']>) => void
  act: (k: 'dup' | 'del' | 'hide' | 'lock' | 'group' | 'weld' | 'ungroup' | 'rot' | 'stand' | 'drop' | 'showAll') => void
  onSaveKit: (name: string) => void
}

export function Inspector(p: InspectorProps) {
  if (p.operate) return <Operate {...p} />
  const items = p.model.items.filter(i => p.sel.includes(i.id))
  if (!items.length) return <BasePanel {...p} />
  return <BuildPanel key={items.map(i => i.id).join()} {...p} items={items} />
}

function BasePanel({ model, onBase, act, circuit, readOnly }: InspectorProps) {
  const hidden = model.items.filter(i => i.hidden)
  return <>
    <Sec title="Tấm đế">
      {readOnly ? <p className="text-[12px] text-2">{model.base.w} × {model.base.d} cm · {model.items.length} vật</p> : <>
        <div className="grid grid-cols-2 gap-1.5"><Num label="Rộng (cm)" v={model.base.w} step={5} min={10} max={200} onSet={w => onBase({ w })} /><Num label="Sâu (cm)" v={model.base.d} step={5} min={10} max={200} onSet={d => onBase({ d })} /></div>
        <select className="input input-sm w-full text-[12px]" value={model.base.mat} onChange={e => onBase({ mat: e.target.value })} aria-label="Vật liệu tấm đế">{BASES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
      </>}
    </Sec>
    {!!hidden.length && <Sec title={`Đang ẩn (${hidden.length})`}><p className="text-[11.5px] text-3">{hidden.slice(0, 5).map(i => nameOf(i, circuit)).join(', ')}{hidden.length > 5 && '…'}</p>
      {!readOnly && <button type="button" className="btn btn-outline btn-sm w-full" onClick={() => act('showAll')}>Hiện lại tất cả</button>}</Sec>}
    {!readOnly && <Sec title="Thao tác">
      <ul className="space-y-1 text-[11.5px] leading-relaxed text-3">
        <li>Kéo vật để di chuyển, kéo nền để xoay góc nhìn.</li>
        <li>Kéo linh kiện chạm vào tường, mái, cột để dán lên đó.</li>
        <li>Giữ <b>Shift</b> để chọn nhiều vật, rồi <b>Ctrl+G</b> để dán thành khối.</li>
        <li>Chọn một mảnh rồi bấm <b>Ctrl+J</b> để dính luôn mọi mảnh đang chạm nó.</li>
      </ul>
    </Sec>}
  </>
}

function BuildPanel({ items, circuit, model, world, onPatch, act, onSaveKit, sel }: InspectorProps & { items: ModelItem[] }) {
  const one = items.length === 1 ? items[0] : null, def = one && defOf(one), part = one?.type === 'part' ? circuit.parts.find(q => q.id === one.part) : undefined
  const [kit, setKit] = useState('')
  const set = (f: (it: ModelItem) => ModelItem) => onPatch(sel, f)
  const at = (k: 'p' | 'r' | 's', i: number, v: number) => set(it => { const a = [...it[k]] as V3; a[i] = v; return { ...it, [k]: a } })
  const param = (k: string, v: number | string | boolean) => set(it => ({ ...it, params: { ...it.params, [k]: v } }))
  const lock = items.every(i => i.locked), solid = items.filter(i => i.type !== 'part')
  return <>
    <Sec title={one ? (part ? 'Linh kiện' : def?.cat ?? 'Vật dụng') : `${items.length} vật đang chọn`}>
      {one && <Txt label="Tên" v={one.name ?? ''} placeholder={nameOf(one, circuit)} onSet={v => set(it => { const { name: _, ...r } = it; return v.trim() ? { ...r, name: v.trim() } : r })} />}
      {def?.hint && <p className="text-[11px] leading-relaxed text-3">{def.hint}</p>}
      {one && !part && !def && <p className="text-[11px] text-amber-700 dark:text-amber-300">Loại vật này không còn trong thư viện nên chỉ hiện khung.</p>}
      <div className="flex flex-wrap gap-0.5">
        <IconBtn title="Xoay 90° (R) — giữ Shift để xoay 15°" onClick={() => act('rot')}><RotateCw size={14} /></IconBtn>
        {!part && <IconBtn title="Dựng đứng / đặt nằm (T)" onClick={() => act('stand')}>Dựng</IconBtn>}
        <IconBtn title="Hạ xuống vật ngay bên dưới (G)" onClick={() => act('drop')}>Hạ</IconBtn>
        {!part && <IconBtn title="Nhân bản (Ctrl+D)" onClick={() => act('dup')}><Copy size={14} /></IconBtn>}
        <IconBtn title="Dính mọi mảnh đang chạm nhau thành một khối (Ctrl+J)" onClick={() => act('weld')}><Magnet size={14} /></IconBtn>
        {items.length > 1 && <IconBtn title="Dán thành một khối (Ctrl+G)" onClick={() => act('group')}><Group size={14} /></IconBtn>}
        {items.some(i => i.group) && <IconBtn title="Tách khối (Ctrl+Shift+G)" onClick={() => act('ungroup')}><Ungroup size={14} /></IconBtn>}
        <IconBtn title="Ẩn để nhìn bên trong (H)" onClick={() => act('hide')}><EyeOff size={14} /></IconBtn>
        <IconBtn title={lock ? 'Mở khoá vị trí' : 'Khoá vị trí'} on={lock} onClick={() => act('lock')}>{lock ? <Lock size={14} /> : <LockOpen size={14} />}</IconBtn>
        <IconBtn title={part ? 'Gỡ khỏi mô hình (vẫn còn trong mạch)' : 'Xoá (Delete)'} onClick={() => act('del')}><Trash2 size={14} /></IconBtn>
      </div>
    </Sec>
    {one && <Sec title="Kích thước & vị trí (cm)">
      {!part && <div className="grid grid-cols-3 gap-1.5">{['Rộng', 'Cao', 'Sâu'].map((n, i) => <Num key={n} label={n} v={one.s[i]} min={0.05} max={300} onSet={v => at('s', i, v)} />)}</div>}
      <div className="grid grid-cols-3 gap-1.5"><Num label="Ngang" v={one.p[0]} onSet={v => at('p', 0, v)} /><Num label="Độ cao" v={one.p[1]} onSet={v => at('p', 1, v)} /><Num label="Trước/sau" v={one.p[2]} onSet={v => at('p', 2, v)} /></div>
      <div className="grid grid-cols-3 gap-1.5"><Num label="Xoay °" v={one.r[1]} step={15} min={-3600} max={3600} onSet={v => at('r', 1, v)} /><Num label="Ngả °" v={one.r[0]} step={15} min={-3600} max={3600} onSet={v => at('r', 0, v)} /><Num label="Nghiêng °" v={one.r[2]} step={15} min={-3600} max={3600} onSet={v => at('r', 2, v)} /></div>
    </Sec>}
    {def?.slots && one && <Sec title="Nối với linh kiện">
      {def.slots.map(s => {
        const ok = circuit.parts.filter(q => s.accepts.includes(q.type))
        return <label key={s.key} className="block text-[11.5px] text-2">{s.label}
          <select className="input input-sm mt-0.5 w-full text-[12px]" value={one.links?.[s.key] ?? ''} disabled={!ok.length}
            onChange={e => { const v = e.target.value; set(it => { const l = { ...it.links }; if (v) l[s.key] = v; else delete l[s.key]; return { ...it, links: l } }) }}>
            <option value="">{ok.length ? 'Chưa nối' : 'Mạch chưa có linh kiện phù hợp'}</option>{ok.map(q => <option key={q.id} value={q.id}>{partDef(q).name} · {q.id}</option>)}
          </select></label>
      })}
    </Sec>}
    {one && (def?.params?.length || def?.text) ? <Sec title="Thông số">
      {def?.text && <Txt label={def.text.label} v={textOf(one)} onSet={v => param(def.text!.key, v)} />}
      {def?.params?.map(q => <Slide key={q.key} label={q.label} v={paramOf(one, q.key)} min={q.min} max={q.max} step={q.step} unit={q.unit} onSet={v => param(q.key, v)} />)}
    </Sec> : null}
    {part && one && <Sec title="Tỉ lệ hiển thị"><Slide label="So với cỡ thật" v={Math.round(partK(one) * 100)} min={10} max={100} step={1} unit="%" onSet={v => set(it => scalePart(it, v / 100))} /></Sec>}
    {part && one && SENSES.has(part.type) && <Sec title="Cảm nhận từ mô hình">
      <label className="flex items-start gap-2 text-[11.5px] text-2"><input type="checkbox" className="mt-0.5 accent-dntu-600" checked={one.params?.auto !== false} onChange={e => param('auto', e.target.checked)} />Tự đo từ vật thể và môi trường quanh nó</label>
      {part.type === 'ir-obstacle' && <Slide label="Khoảng phát hiện" v={obstacleRange(one)} min={2} max={30} step={1} unit=" cm" onSet={v => param('range', v)} />}
      <p className="rounded-md border border-app bg-app px-2 py-1 font-mono text-[11px] text-2">{senseText(senseProps(one, part, model, world.live, performance.now()) ?? {})}</p>
    </Sec>}
    {!!solid.length && <Sec title="Màu & vật liệu">
      <div className="flex flex-wrap gap-1">{COLORS.map(c => <button key={c} type="button" aria-label={`Màu ${c}`} title={c} onClick={() => set(it => it.type === 'part' ? it : { ...it, color: c })}
        className={`h-5 w-5 rounded border ${one?.color === c ? 'border-dntu-600 ring-1 ring-dntu-600' : 'border-app'}`} style={{ background: c }} />)}
        <input type="color" aria-label="Chọn màu khác" title="Màu khác" className="h-5 w-7 cursor-pointer rounded border border-app bg-transparent p-0" defaultValue={one?.color ?? def?.color ?? '#ffffff'}
          onBlur={e => { const c = e.target.value; if (c !== (one?.color ?? def?.color)) set(it => it.type === 'part' ? it : { ...it, color: c }) }} /></div>
      {!def?.fixed && <select className="input input-sm w-full text-[12px]" aria-label="Vật liệu" value={one ? one.mat ?? def?.mat ?? '' : ''} onChange={e => { const v = e.target.value; if (v) set(it => it.type === 'part' ? it : { ...it, mat: v }) }}>
        {!one && <option value="">Đổi vật liệu…</option>}{Object.entries(MATS).map(([k, m]) => <option key={k} value={k}>{m.name}</option>)}
      </select>}
    </Sec>}
    {solid.length > 1 && <Sec title="Lưu thành bộ riêng">
      <form className="flex gap-1" onSubmit={e => { e.preventDefault(); if (kit.trim()) { onSaveKit(kit.trim()); setKit('') } }}>
        <input className="input input-sm min-w-0 flex-1 text-[12px]" placeholder="Tên bộ, ví dụ: Garage" value={kit} maxLength={60} onChange={e => setKit(e.target.value)} onKeyDown={e => e.stopPropagation()} />
        <button className="btn btn-outline btn-sm" disabled={!kit.trim()} title="Lưu để dùng lại trong thư viện"><PackagePlus size={14} /></button>
      </form>
    </Sec>}
  </>
}

function Operate({ model, circuit, env, world }: InspectorProps) {
  useSyncExternalStore(world.subscribe, world.version)
  const { live } = world, now = performance.now(), air = airPeak(live)
  const mounted = model.items.flatMap(it => { const part = it.type === 'part' ? circuit.parts.find(q => q.id === it.part) : undefined; return part ? [{ it, part }] : [] })
  const sensors = mounted.filter(m => SENSES.has(m.part.type)), tanks = model.items.filter(i => isTank(i.type))
  const acts = circuit.parts.flatMap(part => { const a = actuatorOf(env, part, live.steps[part.id]?.deg); return a ? [{ part, a }] : [] })
  const row = (key: string, n: string, v: string, on = false) => <div key={key} className="flex items-baseline justify-between gap-2 text-[11.5px]"><span className="min-w-0 truncate text-2" title={n}>{n}</span><span className={`shrink-0 font-mono text-[11px] ${on ? 'font-semibold text-dntu-600' : 'text-3'}`}>{v}</span></div>
  const E = live.env, events = model.items.filter(i => !i.hidden && (i.type === 'fire' || i.type === 'gas-tank'))
  return <>
    <Sec title="Môi trường">
      <Slide live label="Ánh sáng" v={E.light} min={0} max={100} step={5} unit="%" onSet={light => world.setEnv({ light })} />
      <Slide live label="Mưa" v={E.rain} min={0} max={100} step={5} unit="%" onSet={rain => world.setEnv({ rain })} />
      <Slide live label="Nhiệt độ" v={E.temp} min={0} max={60} step={1} unit="°C" onSet={temp => world.setEnv({ temp })} />
      <Slide live label="Độ ẩm không khí" v={E.hum} min={0} max={100} step={5} unit="%" onSet={hum => world.setEnv({ hum })} />
    </Sec>
    {!!events.length && <Sec title="Tạo tình huống">{events.map(it => {
      const fire = it.type === 'fire', on = fire ? litOf(it, live) : !!live.manual[it.id]
      return <div key={it.id} className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[11.5px] text-2" title={nameOf(it, circuit)}>{nameOf(it, circuit).replace(/ \(.*/, '')}{!fire && on && !leakOf(it, circuit, env, live) ? ' · van đã khoá' : ''}</span>
        <button type="button" aria-pressed={!!on} className={`btn btn-sm shrink-0 whitespace-nowrap ${on ? 'btn-outline' : 'btn-primary'}`} onClick={() => { flip(it, live); world.bump() }}>{fire ? on ? 'Dập lửa' : 'Châm lửa' : on ? 'Ngừng xả ga' : 'Xả ga'}</button>
      </div>
    })}</Sec>}
    <Sec title="Cảm biến đang đo">
      {sensors.length ? sensors.map(({ it, part }) => row(it.id, nameOf(it, circuit), it.params?.auto === false ? 'chỉnh tay' : senseText(senseProps(placed(it, live), part, model, live, now) ?? {}))) : <p className="text-[11.5px] text-3">Chưa gắn cảm biến nào lên mô hình.</p>}
    </Sec>
    {air && <Sec title="Không khí">{row('smoke', 'Khói đậm nhất', `${Math.round(air.smoke * 100)}%`, air.smoke > 0.15)}{row('gas', 'Khí ga đậm nhất', `${Math.round(air.gas * 100)}%`, air.gas > 0.15)}</Sec>}
    {!!tanks.length && <Sec title="Mực nước">{tanks.map(t => row(t.id, nameOf(t, circuit), `${Math.round(levelOf(t, live))}%`))}</Sec>}
    {!!acts.length && <Sec title="Cơ cấu chấp hành">{acts.map(({ part, a }) => row(part.id, partDef(part).name, a.angle != null ? `${Math.round(a.angle)}°` : a.on ? `${Math.round(a.on * 100)}%` : 'tắt', a.on > 0))}
      {!env.running && <p className="text-[11px] text-3">Mạch chưa chạy. Bấm “Biên dịch &amp; chạy” để code điều khiển mô hình.</p>}</Sec>}
  </>
}
