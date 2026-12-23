// Thư viện mẫu: ảnh xem trước chụp từ chính mô hình 3D nên mở ra đúng như ảnh.
import { useEffect, useMemo, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Cable, Search } from 'lucide-react'
import { cx, Modal } from '../../../components/ui'
import type { IotLabPreset } from '../iotLabs'
import { parseCircuit, type CircuitDoc } from '../iotModel'
import { Backdrop, StaticModel } from './Board'
import { fold } from './catalog'
import { Lights } from './kit'
import { unionAabb, type ModelDoc } from './modelDoc'
import { Studio } from './studio'
import { MODEL_TEMPLATES } from './templates'

interface Card { id: string; name: string; desc: string; tag: string; count: number; model: ModelDoc; circuit?: CircuitDoc }
const shots: Record<string, string> = {}

function Shot({ card, done }: { card: Card; done: (src: string) => void }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera, b = unionAabb(card.model.items), w = card.model.base.w + 3, d = card.model.base.d + 3, top = Math.max(8, b.max[1])
    const t = new THREE.Vector3(0, top * 0.3, 0), dir = new THREE.Vector3(0.62, 0.58, 1).normalize()
    // lùi máy vừa đủ để cả tấm đế nằm trong khung
    cam.position.copy(t).addScaledVector(dir, 10); cam.lookAt(t); cam.updateMatrixWorld()
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), k = Math.tan(cam.fov * Math.PI / 360)
    let dist = 20
    for (const x of [-w / 2, w / 2]) for (const y of [-3.4, top * 0.8]) for (const z of [-d / 2, d / 2]) {
      const q = new THREE.Vector3(x * (y > 0 ? 0.8 : 1), y, z * (y > 0 ? 0.8 : 1)).sub(t)
      dist = Math.max(dist, q.dot(dir) + Math.max(Math.abs(q.dot(right)) / (k * cam.aspect), Math.abs(q.dot(up)) / k))
    }
    cam.position.copy(t).addScaledVector(dir, dist * 1.02); cam.updateMatrixWorld()
    const st = new Studio(gl)
    st.still(scene, cam, t, 20)
    st.dispose()
    const src = gl.domElement.toDataURL('image/webp', 0.88), id = window.setTimeout(() => done(src), 30)
    return () => clearTimeout(id)
  }, [card.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return <StaticModel model={card.model} circuit={card.circuit} />
}

export interface GalleryProps { open: boolean; onClose: () => void; labs: IotLabPreset[]; onModel: (m: ModelDoc, name: string) => void; onLab: (id: string) => void }
export function TemplateGallery({ open, onClose, labs, onModel, onLab }: GalleryProps) {
  const [, tick] = useState(0), [q, setQ] = useState(''), [tag, setTag] = useState('')
  const cards = useMemo<Card[]>(() => [
    ...MODEL_TEMPLATES.map(t => { const model = t.build(); return { id: t.id, name: t.name, desc: t.desc, tag: t.tag, count: model.items.length, model } }),
    ...labs.flatMap(l => { const circuit = parseCircuit(l.circuit), model = circuit.model; return model ? [{ id: l.id, name: l.name, desc: l.desc, tag: 'Có mạch và code', count: model.items.length, model, circuit }] : [] }),
  ], [labs])
  const tags = [...new Set(cards.map(c => c.tag))], w = fold(q.trim()), list = cards.filter(c => (!tag || c.tag === tag) && (!w || fold(`${c.name} ${c.desc} ${c.tag}`).includes(w)))
  const next = list.find(c => !shots[c.id]) ?? cards.find(c => !shots[c.id])
  const pick = (c: Card) => { if (c.circuit) onLab(c.id); else onModel(c.model, c.name); onClose() }
  const chip = (v: string, n: string) => <button key={n} type="button" aria-pressed={tag === v} onClick={() => setTag(v)} className={cx('h-7 rounded-md border px-2.5 text-[12px]', tag === v ? 'border-dntu-600 bg-dntu-600 text-white' : 'border-app text-2 hover:border-dntu-400 hover:text-1')}>{n}</button>
  return <Modal open={open} onClose={onClose} size="xl" title="Thư viện mẫu mô hình" description="Mở một mẫu rồi tháo, sửa, gắn linh kiện tuỳ ý. Mẫu “Có mạch và code” chạy được ngay.">
    <div className="mb-3 flex flex-wrap items-center gap-1.5">
      <label className="relative min-w-[180px] flex-1"><Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-3" /><input className="input input-sm w-full pl-7" placeholder="Tìm mẫu: hồ bơi, bãi xe…" aria-label="Tìm mẫu" value={q} onChange={e => setQ(e.target.value)} /></label>
      {chip('', 'Tất cả')}{tags.map(t => chip(t, t))}
    </div>
    <div className="-mx-1 grid max-h-[62vh] grid-cols-1 gap-3 overflow-y-auto px-1 pb-1 min-[460px]:grid-cols-2 md:grid-cols-3">
      {list.map(c => <button key={c.id} type="button" onClick={() => pick(c)} className="group overflow-hidden rounded-md border border-app bg-surface text-left transition-colors hover:border-dntu-500 focus-visible:border-dntu-600">
        {shots[c.id] ? <img src={shots[c.id]} alt={`Mô hình ${c.name}`} draggable={false} className="aspect-[8/5] w-full border-b border-app object-cover" /> : <span className="block aspect-[8/5] w-full animate-pulse border-b border-app bg-ink-100 dark:bg-ink-800" />}
        <span className="block px-2.5 py-2"><span className="block text-[13px] font-semibold leading-snug text-1 group-hover:text-dntu-600">{c.name}</span><span className="mt-0.5 line-clamp-2 block text-[11.5px] leading-snug text-3">{c.desc}</span>
          <span className="mt-1.5 flex items-center gap-1 text-[11px] text-3">{c.circuit && <Cable size={12} className="text-dntu-600" />}{c.tag} · {c.count} vật</span></span></button>)}
      {!list.length && <p className="col-span-full py-10 text-center text-[13px] text-3">Không có mẫu nào khớp “{q}”.</p>}
    </div>
    {open && next && <div aria-hidden className="pointer-events-none fixed -left-[900px] top-0 h-[300px] w-[480px]">
      <Canvas dpr={1.25} shadows={{ type: THREE.PCFShadowMap }} frameloop="never" camera={{ fov: 30, near: 1, far: 900 }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <Backdrop dark={false} span={70} /><Lights span={66} shadow={2048} />
        <Shot key={next.id} card={next} done={src => { shots[next.id] = src; tick(n => n + 1) }} />
      </Canvas></div>}
  </Modal>
}
export default TemplateGallery
