// Thư viện mẫu: ảnh chụp sẵn từ chính mô hình 3D, cuộn tới đâu tải tới đó.
import { lazy, memo, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Box, Cable, Search, X } from 'lucide-react'
import { cx, Modal } from '../../../components/ui'
import type { IotLabPreset } from '../iotLabs'
import { parseCircuit, type CircuitDoc } from '../iotModel'
import { fold } from './catalog'
import type { ModelDoc } from './modelDoc'
import { previewUrl } from './previews'
import { MODEL_TEMPLATES } from './templates'

const ModelShot = lazy(() => import('./ModelShot'))

interface Card { id: string; name: string; desc: string; tag: string; key: string; count: number; model: ModelDoc; circuit?: CircuitDoc }
/** Danh sách mẫu không đổi trong phiên làm việc: dựng một lần, lần mở sau dùng lại. */
const built = new WeakMap<IotLabPreset[], Card[]>()
export function galleryCards(labs: IotLabPreset[]) {
  let cards = built.get(labs)
  if (!cards) {
    const card = (c: Omit<Card, 'key' | 'count'>): Card => ({ ...c, key: fold(`${c.name} ${c.desc} ${c.tag}`), count: c.model.items.length })
    built.set(labs, cards = [
      ...labs.flatMap(l => { const circuit = parseCircuit(l.circuit), model = circuit.model; return model ? [card({ id: l.id, name: l.name, desc: l.desc, tag: '', model, circuit })] : [] }),
      ...MODEL_TEMPLATES.map(t => card({ id: t.id, name: t.name, desc: t.desc, tag: t.tag, model: t.build() })),
    ])
  }
  return cards
}
/** Ảnh dựng tại chỗ cho mẫu chưa có ảnh chụp sẵn. */
const shots: Record<string, string> = {}
const PIC = 'aspect-[8/5] w-full border-b border-app'

const Tile = memo(function Tile({ c, shot, onPick, onMissing }: { c: Card; shot?: string; onPick: (c: Card) => void; onMissing: (id: string) => void }) {
  const [state, setState] = useState<'wait' | 'ok' | 'missing'>('wait')
  return <button type="button" data-tile onClick={() => onPick(c)}
    className="group flex flex-col overflow-hidden rounded-md border border-app bg-surface text-left transition-colors hover:border-dntu-500 focus-visible:border-dntu-600">
    <span className={cx(PIC, 'relative block bg-ink-100 dark:bg-ink-800')}>
      {(state !== 'missing' || shot) && <img src={shot ?? previewUrl('templates', c.id)} alt="" width={600} height={375} loading="lazy" decoding="async" draggable={false}
        onLoad={() => setState('ok')} onError={() => { setState('missing'); onMissing(c.id) }} className={cx('h-full w-full object-cover transition-opacity duration-150', state === 'wait' && 'opacity-0')} />}
      {state === 'missing' && !shot && <span className="absolute inset-0 flex items-center justify-center text-3"><Box size={26} strokeWidth={1.3} /></span>}
    </span>
    <span className="block px-2.5 py-2"><span className="block text-[13px] font-semibold leading-snug text-1 group-hover:text-dntu-600">{c.name}</span><span className="mt-0.5 line-clamp-2 block text-[12px] leading-snug text-3">{c.desc}</span>
      <span className="mt-1.5 flex items-center gap-1 text-[11.5px] text-3">{c.circuit ? <><Cable size={12} className="text-dntu-600" />Có mạch và code</> : c.tag} · {c.count} vật</span></span>
  </button>
})

export interface GalleryProps {
  open: boolean; onClose: () => void; labs: IotLabPreset[]; onModel: (m: ModelDoc, name: string) => void; onLab: (id: string) => void
  /** đang có thay đổi chưa lưu → hỏi lại trước khi bài lab thay cả code lẫn mạch */
  dirty?: boolean
}
export function TemplateGallery({ open, onClose, labs, onModel, onLab, dirty }: GalleryProps) {
  const [q, setQ] = useState(''), [tag, setTag] = useState(''), [ask, setAsk] = useState<Card | null>(null), [missing, setMissing] = useState<string[]>([])
  const cards = galleryCards(labs), tags = useMemo(() => [...new Set(cards.map(c => c.tag).filter(Boolean))], [cards])
  const word = useDeferredValue(q), grid = useRef<HTMLDivElement>(null)
  const list = useMemo(() => { const w = fold(word.trim()).split(/\s+/).filter(Boolean); return cards.filter(c => (!tag || (tag === 'lab' ? !!c.circuit : c.tag === tag)) && w.every(k => c.key.includes(k))) }, [cards, word, tag])
  useEffect(() => { grid.current?.scrollTo({ top: 0 }) }, [word, tag])

  // Trang mẹ vẽ lại liên tục khi mạch đang chạy: giữ hàm cố định để các ô không phải vẽ theo.
  const act = useRef({ onModel, onLab, onClose, dirty }); act.current = { onModel, onLab, onClose, dirty }
  const openCard = useCallback((c: Card) => { const a = act.current; if (c.circuit) a.onLab(c.id); else a.onModel(c.model, c.name); a.onClose() }, [])
  const pick = useCallback((c: Card) => { if (c.circuit && act.current.dirty) setAsk(c); else openCard(c) }, [openCard])
  const miss = useCallback((id: string) => setMissing(m => m.includes(id) ? m : [...m, id]), [])
  const next = cards.find(c => missing.includes(c.id) && !shots[c.id])

  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const tiles = [...(grid.current?.querySelectorAll<HTMLElement>('[data-tile]') ?? [])], i = tiles.indexOf(document.activeElement as HTMLElement)
    if (i < 0) return
    const cols = tiles.filter(t => t.offsetTop === tiles[0].offsetTop).length, step = ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols } as Record<string, number>)[e.key]
    if (step && tiles[i + step]) { e.preventDefault(); tiles[i + step].focus() }
  }
  const chip = (v: string, n: string) => <button key={v} type="button" aria-pressed={tag === v} onClick={() => setTag(v)} className={cx('h-7 shrink-0 whitespace-nowrap rounded-md border px-2.5 text-[12px]', tag === v ? 'border-dntu-600 bg-dntu-600 text-white' : 'border-app text-2 hover:border-dntu-400 hover:text-1')}>{n}</button>
  return <Modal open={open} onClose={onClose} size="xl" title="Thư viện mẫu mô hình" description="Mở một mẫu rồi tháo, sửa, gắn linh kiện tuỳ ý. Mẫu “Có mạch và code” chạy được ngay.">
    <label className="relative block"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-3" />
      <input autoFocus className="input input-sm w-full pl-8 pr-8" placeholder="Tìm mẫu: hồ bơi, bãi xe, báo cháy…" aria-label="Tìm mẫu" value={q} onChange={e => setQ(e.target.value)}
        onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); grid.current?.querySelector<HTMLElement>('[data-tile]')?.focus() } else if (e.key === 'Escape' && q) { e.preventDefault(); setQ('') } }} />
      {q && <button type="button" aria-label="Xoá từ khoá" onClick={() => setQ('')} className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-3 hover:text-1"><X size={13} /></button>}</label>
    <div role="group" aria-label="Lọc mẫu" className="mb-3 mt-2 flex gap-1.5 overflow-x-auto sm:flex-wrap">{chip('', 'Tất cả')}{chip('lab', 'Có mạch và code')}{tags.map(t => chip(t, t))}</div>
    <div ref={grid} onKeyDown={move} className="-mx-1 grid h-[min(56vh,560px)] auto-rows-max grid-cols-1 gap-3 overflow-y-auto overscroll-contain px-1 pb-1 min-[460px]:grid-cols-2 md:grid-cols-3">
      {list.map(c => <Tile key={c.id} c={c} shot={shots[c.id]} onPick={pick} onMissing={miss} />)}
      {!list.length && <p className="col-span-full py-10 text-center text-[13px] text-3">Không có mẫu nào khớp{q ? ` “${q}”` : ''}. <button type="button" className="font-medium text-dntu-600 hover:underline" onClick={() => { setQ(''); setTag('') }}>Xem tất cả mẫu</button></p>}
    </div>
    {ask && <div role="alert" className="-mx-5 -mb-5 mt-4 flex flex-wrap items-center gap-2 border-t border-app px-5 py-3">
      <p className="min-w-[220px] flex-1 text-[13px] text-2">Bạn có thay đổi chưa lưu. <b className="font-semibold text-1">{ask.name}</b> sẽ thay cả code và mạch đang làm.</p>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setAsk(null)}>Giữ bài đang làm</button>
      <button type="button" autoFocus className="btn btn-primary btn-sm" onClick={() => openCard(ask)}>Mở bài lab</button>
    </div>}
    {open && next && <Suspense fallback={null}><ModelShot card={next} passes={4} done={src => { shots[next.id] = src; setMissing(m => m.filter(x => x !== next.id)) }} /></Suspense>}
  </Modal>
}
export default TemplateGallery
