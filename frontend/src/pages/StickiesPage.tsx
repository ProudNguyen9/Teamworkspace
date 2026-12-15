import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, StickyNote, Trash2, X } from 'lucide-react'
import { tw } from '../api'
import type { StickyResponse } from '../api/generated'
import { Confirm, EmptyState, Modal, ModalFooter, toast } from '../components/ui'
import { cx, timeAgo } from '../lib/utils'

// bảng màu giấy nhớ — tông giấy ấm, có một tông đỏ nhạt DNTU
const COLORS = [
  { value: '#fff3cd', name: 'Vàng giấy' },
  { value: '#fbe5e6', name: 'Đỏ DNTU nhạt' },
  { value: '#d1fae9', name: 'Bạc hà' },
  { value: '#e0eaff', name: 'Xanh mực' },
  { value: '#f3e8ff', name: 'Tím nhạt' },
  { value: '#eef0f4', name: 'Xám giấy' },
]

// màu hiển thị đậm như giấy note thật (giá trị lưu trong DB vẫn là màu pastel cũ)
const PAPER: Record<string, string> = {
  "#fff3cd": "#FFF0A8", "#fbe5e6": "#FFD0D4", "#d1fae9": "#C3F3DE",
  "#e0eaff": "#C6DAFF", "#f3e8ff": "#E4D3FF", "#eef0f4": "#E4E8EF",
}
const paper = (c: string) => PAPER[c.toLowerCase()] ?? c
const toText = (html?: string | null) =>
  (html ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim()
const tilt = (id: string) => {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return (((h % 5) + 5) % 5 - 2) * 0.45
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const toHtml = (text: string) => text.trim() ? `<p>${esc(text.trim()).replace(/\n/g, '<br/>')}</p>` : ''

/** Tờ giấy note kẻ dòng — dùng chung cho trang Ghi chú và mục "Ghi chú của tôi" ở Trang chủ. */
export function StickyCard({ s, onOpen, onDelete }: { s: StickyResponse; onOpen?: () => void; onDelete: () => void }) {
  return (
        <article role="button" tabIndex={0} onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter') onOpen?.() }}
      className="no-focus-ring group relative flex min-h-32 cursor-pointer transition-transform duration-200 hover:-translate-y-1 hover:!rotate-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-dntu-600"
      style={{ transform: `rotate(${tilt(s.id)}deg)` }}>
      <span className="pointer-events-none absolute bottom-1.5 left-1 h-8 w-[45%] -rotate-[2.5deg] shadow-[0_12px_9px_rgb(36_38_43/0.30)]" aria-hidden />
      <span className="pointer-events-none absolute bottom-1.5 right-1 h-8 w-[45%] rotate-[2.5deg] shadow-[0_12px_9px_rgb(36_38_43/0.30)]" aria-hidden />
      <div className="relative z-10 flex w-full flex-col px-3.5 pb-2.5 pt-3 text-ink-900"
        style={{
          clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%)',
          backgroundColor: paper(s.color),
          backgroundImage: 'linear-gradient(180deg, rgb(36 38 43 / 0.10) 0, rgb(36 38 43 / 0.03) 10px, rgb(36 38 43 / 0) 14px), repeating-linear-gradient(180deg, transparent 0 21px, rgb(36 38 43 / 0.16) 21px 22px)',
          backgroundPosition: '0 0, 0 12px',
        }}>
        <button className="absolute right-1.5 top-2 rounded p-1 text-ink-600 opacity-0 transition-opacity hover:text-dntu-700 focus:opacity-100 group-hover:opacity-100" title="Xóa ghi chú"
          onClick={e => { e.stopPropagation(); onDelete() }}>
          <Trash2 size={13} />
        </button>
        <h2 className="font-hand line-clamp-1 pr-6 text-[18px] leading-[22px]">{s.title}</h2>
        {s.contentHtml && <p className="font-hand line-clamp-6 whitespace-pre-line text-[16px] leading-[22px] text-ink-800">{toText(s.contentHtml)}</p>}
        <span className="font-hand mt-auto text-[13px] leading-[22px] text-ink-600">{timeAgo(s.updatedAt)}</span>
      </div>
      <span className="pointer-events-none absolute bottom-0 right-0 z-10 h-4 w-4 drop-shadow-[-1px_1px_1.5px_rgb(36_38_43/0.3)]" aria-hidden
        style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)', background: `linear-gradient(135deg, color-mix(in srgb, ${paper(s.color)} 60%, #fff), color-mix(in srgb, ${paper(s.color)} 85%, #000))` }} />
    </article>
  )
}

export function StickiesPage() {
  const { slug = '' } = useParams()
  const qclient = useQueryClient()
  const [q, setQ] = useState('')
  const [colorFilter, setColorFilter] = useState<string | null>(null)
  const [editing, setEditing] = useState<StickyResponse | 'new' | null>(null)
  const [toDelete, setToDelete] = useState<StickyResponse | null>(null)
  const stickies = useQuery({ queryKey: ['stickies', slug], queryFn: () => tw.getApiV1WorkspacesSlugStickies(slug), enabled: !!slug })

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (stickies.data ?? []).filter(s => (!colorFilter || s.color === colorFilter) &&
      (!t || s.title.toLowerCase().includes(t) || toText(s.contentHtml).toLowerCase().includes(t)))
  }, [stickies.data, q, colorFilter])

  const usedColors = useMemo(() => COLORS
    .map(c => ({ ...c, count: (stickies.data ?? []).filter(s => s.color === c.value).length }))
    .filter(c => c.count > 0), [stickies.data])

  const refresh = () => qclient.invalidateQueries({ queryKey: ['stickies', slug] })

  async function remove(s: StickyResponse) {
    try { await tw.deleteApiV1WorkspacesSlugStickiesSid(slug, s.id); toast.ok('Đã xóa ghi chú.'); refresh() }
    catch { toast.err('Không xóa được ghi chú.') }
  }

  return (
    <div className="mx-auto w-full max-w-[760px] px-5 pb-20 pt-8 sm:px-8 sm:pt-12 xl:max-w-[880px] 2xl:max-w-[1040px]">
      <header className="flex flex-wrap items-end gap-3 border-b border-app pb-4">
        <div className="min-w-[240px] flex-1">
          <h1 className="font-display text-[26px] font-semibold leading-tight text-1">
            Ghi chú
            {!!stickies.data?.length && <span className="ml-2 align-middle text-[13px] font-medium tabular-nums text-3">{stickies.data.length} tờ</span>}
          </h1>
          <p className="mt-1 text-[13px] text-2">Giấy nhớ riêng của bạn trong workspace này — deadline, góp ý của giảng viên, ý tưởng họp nhóm.</p>
        </div>
        {!!stickies.data?.length && (
          <label className="relative max-sm:w-full">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-3" />
            <input className="input w-full py-1.5 pl-8 pr-7 text-[13px] sm:w-52" placeholder="Tìm ghi chú…" value={q} onChange={e => setQ(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') setQ('') }} />
            {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 text-3 hover:text-1" title="Xóa tìm kiếm" onClick={() => setQ('')}><X size={13} /></button>}
          </label>
        )}
        <button className="btn btn-primary btn-sm" onClick={() => setEditing('new')}><Plus size={14} /> Ghi chú mới</button>
      </header>

      {stickies.isLoading && (
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-md bg-ink-100 dark:bg-ink-800" />)}
        </div>
      )}

      {stickies.isError && (
        <div className="mt-6 rounded-md border border-dntu-200 bg-dntu-50 px-4 py-3 text-[13px] text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200">
          Không tải được ghi chú. <button className="font-semibold underline" onClick={() => stickies.refetch()}>Thử lại</button>
        </div>
      )}

      {stickies.isSuccess && rows.length === 0 && (
        <div className="mt-10">
          {q
            ? <EmptyState icon={<Search size={22} />} title="Không tìm thấy" hint={`Không có ghi chú nào khớp “${q}”.`} />
            : <EmptyState icon={<StickyNote size={22} />} title="Chưa có ghi chú"
                hint="Dán một tờ giấy nhớ đầu tiên — chỉ mình bạn thấy, không làm phiền cả nhóm."
                action={<button className="btn btn-outline btn-sm" onClick={() => setEditing('new')}><Plus size={13} /> Thêm ghi chú</button>} />}
        </div>
      )}

      {usedColors.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Lọc theo màu">
          <button role="radio" aria-checked={!colorFilter} onClick={() => setColorFilter(null)}
            className={cx('rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition-colors',
              !colorFilter ? 'border-ink-700 bg-ink-800 text-white dark:border-ink-200 dark:bg-ink-100 dark:text-ink-900' : 'border-app text-2 hover:text-1')}>
            Tất cả · {stickies.data?.length}
          </button>
          {usedColors.map(c => (
            <button key={c.value} role="radio" aria-checked={colorFilter === c.value} title={c.name}
              onClick={() => setColorFilter(colorFilter === c.value ? null : c.value)}
              className={cx('flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] text-2 transition-colors hover:text-1',
                colorFilter === c.value ? 'border-ink-500 text-1' : 'border-app')}>
              <span className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ background: paper(c.value) }} />
              {c.name} · {c.count}
            </button>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map(s => (
            <StickyCard key={s.id} s={s} onOpen={() => setEditing(s)} onDelete={() => setToDelete(s)} />
          ))}
        </div>
      )}

      <StickyEditor slug={slug} sticky={editing} onClose={() => setEditing(null)} onSaved={refresh} />
      <Confirm open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={() => toDelete && remove(toDelete)}
        title="Xóa ghi chú?" icon={<Trash2 size={18} strokeWidth={1.9} />} message={`“${toDelete?.title ?? ''}” sẽ bị xóa hẳn.`} confirmLabel="Xóa" />
    </div>
  )
}

export function StickyEditor({ slug, sticky, onClose, onSaved }: { slug: string; sticky: StickyResponse | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [color, setColor] = useState(COLORS[0].value)
  const [busy, setBusy] = useState(false)
  const isNew = sticky === 'new'

  useEffect(() => {
    if (!sticky) return
    setTitle(sticky === 'new' ? '' : sticky.title)
    setContent(sticky === 'new' ? '' : toText(sticky.contentHtml))
    setColor(sticky === 'new' ? COLORS[0].value : sticky.color)
  }, [sticky])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!sticky || busy) return
    setBusy(true)
    const body = { title: title.trim(), contentHtml: toHtml(content), color }
    try {
      if (sticky === 'new') await tw.postApiV1WorkspacesSlugStickies(slug, body)
      else await tw.patchApiV1WorkspacesSlugStickiesSid(slug, sticky.id, body)
      toast.ok(isNew ? 'Đã dán ghi chú.' : 'Đã lưu ghi chú.')
      onSaved(); onClose()
    } catch { toast.err('Không lưu được ghi chú.') }
    finally { setBusy(false) }
  }

  return (
    <Modal open={!!sticky} onClose={onClose} title={isNew ? 'Ghi chú mới' : 'Sửa ghi chú'} description={isNew ? 'Chỉ mình bạn nhìn thấy ghi chú này.' : undefined}>
      <form onSubmit={submit}>
        <div className="relative rounded-lg px-4 pb-3 pt-4 shadow-[0_1px_0_rgb(0_0_0/0.04),0_8px_20px_-12px_rgb(0_0_0/0.25)] transition-colors" style={{ background: paper(color) }}>
          <span className="absolute left-1/2 top-0 h-3 w-14 -translate-x-1/2 -translate-y-1/2 rounded-[2px] bg-white/60 shadow-sm" aria-hidden />
          <input className="w-full bg-transparent text-[16px] font-semibold text-ink-800 outline-none placeholder:text-ink-500 no-focus-ring" value={title}
            onChange={e => setTitle(e.target.value)} placeholder="Tiêu đề ghi chú" required autoFocus maxLength={200} />
          <textarea className="mt-1.5 w-full resize-none bg-transparent text-[14px] leading-relaxed text-ink-700 outline-none placeholder:text-ink-500 no-focus-ring" rows={7}
            value={content} onChange={e => setContent(e.target.value)} placeholder="Deadline, ý tưởng, góp ý của giảng viên…" />
          <div className="text-right text-[11px] tabular-nums text-ink-500">{title.length}/200</div>
        </div>
        <ModalFooter left={
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Màu giấy">
            {COLORS.map(c => (
              <button type="button" key={c.value} title={c.name} aria-label={c.name} role="radio" aria-checked={color === c.value} onClick={() => setColor(c.value)}
                className={cx('h-6 w-6 rounded-full border transition-transform', color === c.value ? 'scale-110 border-ink-500 ring-2 ring-ink-400/30' : 'border-black/10 hover:scale-105')}
                style={{ background: paper(c.value) }} />
            ))}
          </div>
        }>
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={!title.trim() || busy}>{busy ? 'Đang lưu…' : isNew ? 'Dán ghi chú' : 'Lưu'}</button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
