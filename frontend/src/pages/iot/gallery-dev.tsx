// Trang chỉ dùng lúc phát triển (/iot-gallery-dev.html): thử thư viện mẫu không cần đăng nhập
// và chụp lại ảnh xem trước vào public/iot-previews.
import { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../../index.css'
import { buildNets, parseCircuit } from './iotModel'
import { MODEL_LABS } from './modelLabs'
import { MODEL_DEFS } from './model3d/catalog'
import ModelPalette from './model3d/ModelPalette'
import ModelStudio from './model3d/ModelStudio'
import ModelShot from './model3d/ModelShot'
import type { PreviewKind } from './model3d/previews'
import TemplateGallery, { galleryCards } from './model3d/TemplateGallery'
import { ItemShot } from './model3d/thumbs'
import { useModelWorld } from './model3d/useModelWorld'

const doc = parseCircuit(''), nop = () => {}, cards = galleryCards(MODEL_LABS), types = Object.keys(MODEL_DEFS)
async function save(kind: PreviewKind, id: string, src: string) {
  if (!src.startsWith('data:image/webp')) throw new Error('Trình duyệt không xuất được WebP')
  const r = await fetch(`/__iot-previews/${kind}/${id}`, { method: 'POST', body: await (await fetch(src)).blob() })
  if (!r.ok) throw new Error(`Không ghi được ảnh ${id}`)
}
function Baker() {
  const [i, setI] = useState(0), [j, setJ] = useState(0), [err, setErr] = useState('')
  const fail = (e: unknown) => setErr(String(e))
  return <div data-bake={err ? 'error' : i === cards.length && j === types.length ? 'done' : 'busy'}>Mẫu {i}/{cards.length} · Vật dụng {j}/{types.length} {err}
    {i < cards.length && <ModelShot card={cards[i]} passes={20} done={src => { save('templates', cards[i].id, src).then(() => setI(i + 1), fail) }} />}
    {i === cards.length && j < types.length && <ItemShot type={types[j]} done={src => { save('items', types[j], src).then(() => setJ(j + 1), fail) }} />}</div>
}
/** Lab 32 (nhà có hộp mạch): thử đi bộ và đổi dây. */
function House() {
  const [circuit, setCircuit] = useState(() => parseCircuit(MODEL_LABS.find(l => l.id === 'model-home')!.circuit)), [operate, setOperate] = useState(true), [sel, setSel] = useState<string[]>([])
  const env = useMemo(() => ({ nets: buildNets(circuit), pinStates: {}, running: false }), [circuit])
  const { world } = useModelWorld({ circuit, env, operate, ready: () => false, onSensed: nop })
  return <div className="h-[80vh]" data-wires={circuit.wires.map(w => `${w.a.part}.${w.a.pin}-${w.b.part}.${w.b.pin}`).join(' ')}>
    <ModelStudio circuit={circuit} env={env} world={world} operate={operate} onOperate={setOperate} sel={sel} onSel={setSel} onModel={model => setCircuit(c => ({ ...c, model }))} onCircuit={setCircuit} /></div>
}
function App() {
  const [open, setOpen] = useState(false), [pal, setPal] = useState(false), [house, setHouse] = useState(false), [bake, setBake] = useState(false), [dirty, setDirty] = useState(false), [msg, setMsg] = useState('')
  return <div className="space-y-3 p-4">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Mở thư viện</button>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setPal(true)}>Mở cột vật dụng</button>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setHouse(true)}>Mở nhà có hộp mạch</button>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setBake(true)}>Chụp lại ảnh</button>
      <label className="text-[13px]"><input type="checkbox" checked={dirty} onChange={e => setDirty(e.target.checked)} /> Có thay đổi chưa lưu</label><output>{msg}</output>
    </div>
    {bake && <Baker />}
    {house && <House />}
    {pal && <div className="h-[70vh] w-[230px] overflow-y-auto"><ModelPalette circuit={doc} onModel={nop} onSel={nop} /></div>}
    {open && <TemplateGallery open dirty={dirty} onClose={() => setOpen(false)} labs={MODEL_LABS} onModel={(_, n) => setMsg(`model:${n}`)} onLab={id => setMsg(`lab:${id}`)} />}
  </div>
}
createRoot(document.getElementById('root')!).render(<App />)
