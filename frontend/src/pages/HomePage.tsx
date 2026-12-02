import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Clock, ExternalLink, Plus, StickyNote, Trash2 } from 'lucide-react'
import { useWorkspace } from '../stores/workspace'
import { useAuth } from '../stores/auth'
import { Avatar, EmptyState, Modal, toast } from '../components/ui'
import { fmtDate, priorityMeta, cx } from '../lib/utils'

export function WorkspaceHome() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const { me } = useAuth()
  const { projects } = useWorkspace()
  const qclient = useQueryClient()
  const [stickyOpen, setStickyOpen] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)

  const { data: home } = useQuery({ queryKey: ['home', slug], queryFn: () => tw.getApiV1WorkspacesSlugHome(slug), enabled: !!slug })
  const { data: recents } = useQuery({ queryKey: ['recents', slug], queryFn: () => tw.getApiV1WorkspacesSlugRecents(slug), enabled: !!slug })
  const { data: stickies, refetch: refetchStickies } = useQuery({ queryKey: ['stickies', slug], queryFn: () => tw.getApiV1WorkspacesSlugStickies(slug), enabled: !!slug })
  const { data: links, refetch: refetchLinks } = useQuery({ queryKey: ['quicklinks', slug], queryFn: () => tw.getApiV1WorkspacesSlugQuickLinks(slug), enabled: !!slug })

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'
  const firstName = me?.displayName.trim().split(/\s+/).pop() ?? ''

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      {/* hero */}
      <div className="relative overflow-hidden rounded-2xl p-7 text-white" style={{ background: 'linear-gradient(120deg, #8e191e, #ab1f24 60%, #711419)' }}>
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 80% 20%, #fff 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
        <div className="relative">
          <div className="text-[13px] font-medium uppercase tracking-widest text-white/70">{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <h1 className="font-display mt-1 text-2xl font-bold">{greet}, {firstName}!</h1>
          <p className="mt-1 text-sm text-white/75">
            {home?.stats.assigned ? `Bạn đang phụ trách ${home.stats.assigned} công việc — ${home.stats.completed} đã hoàn thành.` : 'Hôm nay là một ngày tốt để bắt đầu.'}
          </p>
        </div>
      </div>

      {/* stats */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Được giao', value: home?.stats.assigned ?? '—' },
          { label: 'Đã tạo', value: home?.stats.created ?? '—' },
          { label: 'Hoàn thành', value: home?.stats.completed ?? '—' },
          { label: 'Projects', value: projects.length },
        ].map(s => (
          <div key={s.label} className="card p-4">
            <div className="text-2xl font-bold text-1">{s.value}</div>
            <div className="mt-0.5 text-xs font-medium text-3">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* my items */}
        <div className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-1">Việc của tôi — sắp đến hạn</h2>
            <Link to={`/${slug}/my-work`} className="text-xs font-semibold text-dntu-600 hover:underline">Xem tất cả</Link>
          </div>
          {!home?.myItems?.length && <EmptyState title="Chưa có việc nào được giao" hint="Khi ai đó giao công việc cho bạn, nó sẽ xuất hiện ở đây." />}
          <div className="divide-y divide-(--tw-border)">
            {home?.myItems?.slice(0, 7).map(i => (
              <button key={i.id} onClick={() => nav(`/${slug}/projects/${i.projectId}/items/${i.id}`)}
                className="flex w-full items-center gap-3 py-2.5 text-left transition-colors hover:bg-ink-50 dark:hover:bg-ink-800/50 rounded-lg px-2 -mx-2">
                <span className="chip shrink-0 bg-ink-100 font-mono text-3 dark:bg-ink-800">{i.key}</span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-1">{i.title}</span>
                {i.priority !== 'None' && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: priorityMeta(i.priority).color }} title={priorityMeta(i.priority).label} />}
                {i.dueDate && <span className={cx('shrink-0 text-xs font-medium', new Date(i.dueDate) < new Date() ? 'text-dntu-600' : 'text-3')}>{fmtDate(i.dueDate)}</span>}
              </button>
            ))}
          </div>
        </div>

        {/* right column */}
        <div className="space-y-6">
          {/* recents */}
          <div className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-1"><Clock size={15} className="text-3" /> Gần đây</h2>
            {!recents?.length && <div className="text-xs text-3">Chưa có mục nào — hãy mở một project hoặc công việc.</div>}
            {recents?.slice(0, 5).map((r, i) => (
              <div key={i} className="flex items-center gap-2.5 py-1.5 text-[13px]">
                <span className="h-1.5 w-1.5 rounded-full bg-dntu-500" />
                <span className="min-w-0 flex-1 truncate text-2">{r.detail?.name}</span>
              </div>
            ))}
          </div>

          {/* quick links */}
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-1"><ExternalLink size={15} className="text-3" /> Liên kết nhanh</h2>
              <button className="btn btn-ghost btn-sm px-1.5" onClick={() => setLinkOpen(true)} title="Thêm liên kết"><Plus size={15} /></button>
            </div>
            {!links?.length && <div className="text-xs text-3">Lưu tài liệu môn học, template báo cáo hoặc hệ thống nội bộ để mở nhanh.</div>}
            {links?.map(l => (
              <div key={l.id} className="group flex items-center gap-2 py-1.5">
                <a href={l.url} target="_blank" rel="noreferrer" className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-dntu-600 hover:underline">
                  <ExternalLink size={12} className="shrink-0" /> <span className="truncate">{l.title}</span>
                </a>
                <button className="hidden rounded p-0.5 text-3 hover:text-dntu-600 group-hover:block" title="Xóa liên kết"
                  onClick={async () => { try { await tw.deleteApiV1WorkspacesSlugQuickLinksLid(slug, l.id); refetchLinks() } catch { toast.err('Bạn cần quyền quản trị workspace để xóa liên kết.') } }}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          {/* stickies */}
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-1"><StickyNote size={15} className="text-3" /> Ghi chú nhanh</h2>
              <button className="btn btn-ghost btn-sm px-1.5" onClick={() => setStickyOpen(true)}><Plus size={15} /></button>
            </div>
            <div className="space-y-2">
              {stickies?.map(s => (
                <div key={s.id} className="group relative rounded-lg p-3 text-[13px]" style={{ background: s.color + '55' }}>
                  <button className="absolute right-1.5 top-1.5 hidden rounded p-0.5 text-3 hover:text-dntu-600 group-hover:block"
                    onClick={async () => { await tw.deleteApiV1WorkspacesSlugStickiesSid(slug, s.id); refetchStickies() }}>
                    <Trash2 size={13} />
                  </button>
                  <div className="font-semibold text-1">{s.title}</div>
                  {s.contentHtml && <div className="rich-text mt-1 text-2" dangerouslySetInnerHTML={{ __html: s.contentHtml }} />}
                </div>
              ))}
              {!stickies?.length && <div className="text-xs text-3">Dán một ghi chú cho riêng bạn — deadline, ý tưởng, nhắc nhở.</div>}
            </div>
          </div>
        </div>
      </div>

      {/* projects */}
      <h2 className="mb-3 mt-8 text-[15px] font-bold text-1">Projects trong workspace</h2>
      {projects.length === 0 ? (
        <EmptyState title="Chưa có project nào" hint="Tạo project đầu tiên — cho đồ án, môn học hoặc team của bạn."
          action={<Link to={`/${slug}/projects/new`} className="btn btn-primary btn-sm"><Plus size={14} /> Tạo project</Link>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map(p => (
            <Link key={p.id} to={`/${slug}/projects/${p.id}`} className="card group p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold text-white" style={{ background: p.color }}>{p.key}</span>
                <div className="min-w-0">
                  <div className="truncate text-[14.5px] font-bold text-1 group-hover:text-dntu-600">{p.name}</div>
                  <div className="text-xs text-3">{p.itemCount} công việc · {p.memberCount} thành viên</div>
                </div>
              </div>
              {p.description && <p className="mt-3 line-clamp-2 text-[13px] text-2">{p.description}</p>}
            </Link>
          ))}
        </div>
      )}

      <NewStickyModal open={stickyOpen} onClose={() => setStickyOpen(false)} slug={slug!} onSaved={() => { refetchStickies(); qclient.invalidateQueries({ queryKey: ['stickies'] }) }} />
      <NewQuickLinkModal open={linkOpen} onClose={() => setLinkOpen(false)} slug={slug!} onSaved={refetchLinks} />
    </div>
  )
}

function NewQuickLinkModal({ open, onClose, slug, onSaved }: { open: boolean; onClose: () => void; slug: string; onSaved: () => void }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await tw.postApiV1WorkspacesSlugQuickLinks(slug, { title: title.trim(), url: url.trim() })
      toast.ok('Đã thêm liên kết nhanh.')
      setTitle(''); setUrl('')
      onSaved(); onClose()
    } catch { toast.err('Không thêm được liên kết — kiểm tra URL và quyền thành viên.') }
  }
  return (
    <Modal open={open} onClose={onClose} title="Liên kết nhanh mới">
      <form onSubmit={submit} className="space-y-3">
        <input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Tên hiển thị — ví dụ: Template báo cáo" required autoFocus />
        <input className="input" type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://…" required />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary btn-sm" disabled={!title.trim() || !url.trim()}>Thêm</button>
        </div>
      </form>
    </Modal>
  )
}

function NewStickyModal({ open, onClose, slug, onSaved }: { open: boolean; onClose: () => void; slug: string; onSaved: () => void }) {
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [color, setColor] = useState('#fff3cd')
  async function submit(e: FormEvent) {
    e.preventDefault()
    await tw.postApiV1WorkspacesSlugStickies(slug, { title: title.trim(), contentHtml: content ? `<p>${content.replace(/\n/g, '<br/>')}</p>` : '', color })
    toast.ok('Đã lưu ghi chú.')
    setTitle(''); setContent('')
    onSaved(); onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title="Ghi chú mới">
      <form onSubmit={submit} className="space-y-3">
        <input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Tiêu đề" required autoFocus />
        <textarea className="input" rows={4} value={content} onChange={e => setContent(e.target.value)} placeholder="Nội dung ghi chú…" />
        <div className="flex items-center gap-2">
          {['#fff3cd', '#d1fae9', '#fbe5e6', '#e0eaff', '#f3e8ff'].map(c => (
            <button type="button" key={c} onClick={() => setColor(c)} className={cx('h-6 w-6 rounded-full border-2', color === c ? 'border-dntu-600' : 'border-transparent')} style={{ background: c }} />
          ))}
          <div className="flex-1" />
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary btn-sm" disabled={!title.trim()}>Lưu</button>
        </div>
      </form>
    </Modal>
  )
}

export function RecordVisit({ type, id }: { type: string; id: string }): null {
  const { slug = '' } = useParams()
  const { current } = useWorkspace()
  if (current && slug) tw.postApiV1WorkspacesSlugRecents(slug, { targetType: type, targetId: id }).catch(() => {})
  return null
}

export { Avatar }
