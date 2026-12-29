// Thư viện mô hình ở cột trái: vật dụng, linh kiện của mạch chưa gắn, bộ tự lưu.
import { memo, useMemo, useState } from 'react'
import { PackagePlus, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from '../../../components/ui'
import { isBoardPart, partDef, type CircuitDoc } from '../iotModel'
import { CATS, fold, MODEL_DEFS } from './catalog'
import { HUB_K, hubOf, isInner, repackHub, scalePart, SENSOR_K } from './hub'
import { MAX_ITEMS, type ModelDoc } from './modelDoc'
import { mid, mountPart, newItem, placeKit, placeNew } from './modelOps'
import { Thumb, ThumbMaker } from './thumbs'

const ALL = Object.values(MODEL_DEFS).map(d => ({ d, key: fold(`${d.name} ${d.kw ?? ''} ${d.cat}`) }))
interface PaletteProps { circuit: CircuitDoc; onModel: (m: ModelDoc) => void; onSel: (ids: string[]) => void }
/** Số đo cảm biến thay `circuit` vài lần mỗi giây; danh sách này chỉ phụ thuộc mô hình và tên linh kiện. */
const sameParts = (a: CircuitDoc, b: CircuitDoc) => a.model === b.model && (a.parts === b.parts || (a.parts.length === b.parts.length && a.parts.every((p, i) => p.id === b.parts[i].id && p.type === b.parts[i].type)))
export const ModelPalette = memo(function ModelPalette({ circuit, onModel, onSel }: PaletteProps) {
  const [q, setQ] = useState(''), [cat, setCat] = useState('')
  const model = circuit.model
  const hit = useMemo(() => { const w = fold(q.trim()).split(/\s+/).filter(Boolean); return ALL.filter(x => (!cat || x.d.cat === cat) && w.every(k => x.key.includes(k))).map(x => x.d) }, [q, cat])
  const put = (r: ReturnType<typeof placeNew>) => { if (!r) { toast.err(`Mô hình tối đa ${MAX_ITEMS} vật.`); return } onModel(r.model); onSel(r.ids) }
  const mounted = new Set(model?.items.map(i => i.part)), loose = circuit.parts.filter(p => !mounted.has(p.id))
  const hasScene = !!model?.items.some(i => /^(wall|floor|road|booth|barrier|car|parking-slot|tree|tank)/.test(i.type))
  function mountAllFrom2D() {
    let cur: ModelDoc | undefined = model
    const ids: string[] = []
    for (const part of loose) {
      const r = mountPart(cur, part)
      if (!r) { toast.err(`Mô hình tối đa ${MAX_ITEMS} vật.`); break }
      cur = r.model
      const id = r.ids[0]
      ids.push(id)
      if (hasScene && !/^(soil|soil-cap|water)$/.test(part.type)) {
        cur = { ...cur, items: cur.items.map(it => it.id === id ? scalePart(it, isInner(part.type) ? Math.max(HUB_K, 0.32) : SENSOR_K) : it) }
      }
    }
    if (!cur) return
    let grouped = false
    if (circuit.parts.some(q => isBoardPart(q.type))) {
      const g = repackHub(cur, circuit, mid)
      if (g && g.items.length <= MAX_ITEMS) { cur = g; grouped = true }
    }
    onModel(cur)
    const hub = hubOf(cur)
    onSel(grouped && hub?.group ? cur.items.filter(i => i.group === hub.group).map(i => i.id) : ids)
    toast.ok(grouped
      ? `Đã đưa ${ids.length} linh kiện từ mạch 2D vào 3D và gom board/mạch vào hộp điều khiển.`
      : `Đã đưa ${ids.length} linh kiện từ mạch 2D vào 3D (tỉ lệ gọn thực tế).`)
  }
  function mountOne(p: CircuitDoc['parts'][number]) {
    const r = mountPart(model, p)
    if (!r) { toast.err(`Mô hình tối đa ${MAX_ITEMS} vật.`); return }
    let next = r.model
    if (hasScene && !/^(soil|soil-cap|water)$/.test(p.type)) {
      const id = r.ids[0]
      next = { ...next, items: next.items.map(it => it.id === id ? scalePart(it, isInner(p.type) ? Math.max(HUB_K, 0.32) : SENSOR_K) : it) }
    }
    onModel(next); onSel(r.ids)
  }
  const H = 'px-1 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-3'
  return (
    <div>
      <ThumbMaker />
      <label className="relative block"><Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-3" />
        <input className="input input-sm w-full pl-7 text-[12px]" placeholder="Tìm: mái, xe, cây…" aria-label="Tìm vật dụng" value={q} onChange={e => setQ(e.target.value)} /></label>
      <select className="input input-sm mt-1.5 w-full text-[12px]" value={cat} onChange={e => setCat(e.target.value)} aria-label="Nhóm vật dụng"><option value="">Tất cả nhóm</option>{CATS.map(c => <option key={c}>{c}</option>)}</select>
      {!q && !cat && !!loose.length && <><div className={H}>Linh kiện chưa gắn ({loose.length})</div>
        <button type="button" data-iot-model-sync2d="true" onClick={mountAllFrom2D}
          title="Đưa toàn bộ linh kiện từ mạch 2D sang 3D, gom board/relay/điện trở vào hộp điều khiển và tự đi dây gọn"
          className="mb-1.5 flex w-full items-center justify-center gap-1.5 rounded-md bg-dntu-600 px-2 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-dntu-700">
          <PackagePlus size={13} className="shrink-0" /> Đưa mạch 2D vào 3D
        </button>
        <div className="space-y-1">{loose.map(p => <button key={p.id} type="button" data-iot-model-loose={p.id} title="Gắn lên mô hình (tự thu nhỏ theo tỉ lệ cảnh)" onClick={() => mountOne(p)}
          className="flex w-full items-center gap-1.5 rounded-md border border-dashed border-app px-2 py-1.5 text-left text-[12px] text-1 hover:border-dntu-400 hover:bg-dntu-50 dark:hover:bg-dntu-950"><Plus size={12} className="shrink-0 text-3" /><span className="truncate">{partDef(p).name}</span></button>)}</div></>}
      {!q && !cat && !!model?.kits?.length && <><div className={H}>Bộ của nhóm</div>
        <div className="space-y-1">{model.kits.map(k => <div key={k.id} className="group flex items-center rounded-md border border-app hover:border-dntu-400">
          <button type="button" className="min-w-0 flex-1 truncate px-2 py-1.5 text-left text-[12px] text-1" title={`${k.name} (${k.items.length} vật)`} onClick={() => put(placeKit(model, k.items))}>{k.name}</button>
          <button type="button" className="px-1.5 text-3 opacity-0 hover:text-dntu-600 focus:opacity-100 group-hover:opacity-100" aria-label={`Xoá bộ ${k.name}`} title="Xoá bộ này" onClick={() => onModel({ ...model, kits: model.kits!.filter(x => x.id !== k.id) })}><Trash2 size={12} /></button></div>)}</div></>}
      {CATS.map(c => { const list = hit.filter(d => d.cat === c); return list.length ? <section key={c}><div className={H}>{c}</div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(66px,1fr))] gap-1">{list.map(d => <button key={d.type} type="button" data-iot-model-palette={d.type} title={`${d.name} · ${d.size.join(' × ')} cm`} onClick={() => { const i = newItem(d.type); if (i) put(placeNew(model, [i])) }}
          className="rounded-md border border-app bg-surface p-1 text-center hover:border-dntu-400 hover:bg-dntu-50 dark:hover:bg-dntu-950"><Thumb type={d.type} /><span className="line-clamp-2 text-[10.5px] leading-tight text-2">{d.name}</span></button>)}</div></section> : null })}
      {!hit.length && <p className="px-1 py-6 text-center text-[12px] text-3">Không có vật nào khớp “{q}”. Dùng nhóm “Vật liệu tự cắt” để tự dựng.</p>}
    </div>
  )
}, (a, b) => a.onModel === b.onModel && a.onSel === b.onSel && sameParts(a.circuit, b.circuit))
export default ModelPalette
