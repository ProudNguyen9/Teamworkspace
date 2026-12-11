import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { tw } from '../api'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Check, ChevronDown, FileText, FolderKanban, Link2, Moon, Plus, Search, SquareCheckBig, StickyNote, Sun, Sunrise, Trash2, X } from 'lucide-react'
import { useWorkspace } from '../stores/workspace'
import { useAuth } from '../stores/auth'
import { Avatar, Dropdown, Field, MenuItem, Modal, ModalFooter, PriorityIcon, toast } from '../components/ui'
import { FeedbackArt } from '../components/FeedbackArt'
import { StickyEditor } from './StickiesPage'
import { fmtDate, timeAgo, cx } from '../lib/utils'

const QUICKSTART_KEY = (slug: string) => `home.quickstart.${slug}`
const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase('vi-VN') + s.slice(1)

export function WorkspaceHome() {
  const { slug = '' } = useParams()
  const { me } = useAuth()
  const { projects, current } = useWorkspace()
  const qclient = useQueryClient()
  const [stickyOpen, setStickyOpen] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)

  const home = useQuery({ queryKey: ['home', slug], queryFn: () => tw.getApiV1WorkspacesSlugHome(slug), enabled: !!slug })
  const recents = useQuery({ queryKey: ['recents', slug], queryFn: () => tw.getApiV1WorkspacesSlugRecents(slug), enabled: !!slug })
  const stickies = useQuery({ queryKey: ['stickies', slug], queryFn: () => tw.getApiV1WorkspacesSlugStickies(slug), enabled: !!slug })
  const links = useQuery({ queryKey: ['quicklinks', slug], queryFn: () => tw.getApiV1WorkspacesSlugQuickLinks(slug), enabled: !!slug })
  const guidePref = useQuery({
    queryKey: ['pref', QUICKSTART_KEY(slug)], enabled: !!slug,
    queryFn: async () => {
      const r = await tw.getApiV1WorkspacesSlugPreferencesKey(slug, QUICKSTART_KEY(slug))
      try { return JSON.parse(r.valueJson) as { dismissed?: boolean } } catch { return {} }
    },
  })

  const [now] = useState(() => new Date())
  const hour = now.getHours()
  const [greet, TimeIcon, timeTone] = hour < 11 ? ['Chào buổi sáng', Sunrise, 'text-amber-500'] as const
    : hour < 18 ? ['Chào buổi chiều', Sun, 'text-amber-500'] as const : ['Chào buổi tối', Moon, 'text-indigo-400'] as const
  const firstName = capitalize(me?.displayName.trim().split(/\s+/).pop() ?? '')

  const steps: { done: boolean; glyph: StepKind; title: string; hint: string; cta: string; to: string }[] = [
    { done: projects.length > 0, glyph: 'project',
      title: 'Tạo project đầu tiên', hint: 'Mỗi đồ án, môn học hay CLB nên có một project riêng.', cta: 'Tạo project', to: `/${slug}/projects/new` },
    { done: (current?.memberCount ?? 0) > 1, glyph: 'team',
      title: 'Mời nhóm của bạn', hint: 'Thêm bạn cùng nhóm và giảng viên hướng dẫn.', cta: 'Mời thành viên', to: `/${slug}/members` },
    { done: !!current?.description?.trim(), glyph: 'campus',
      title: 'Thiết lập workspace', hint: 'Mô tả, logo và múi giờ cho không gian làm việc.', cta: 'Mở cài đặt', to: `/${slug}/settings` },
    { done: !!me?.avatarUrl, glyph: 'card',
      title: 'Hoàn thiện hồ sơ', hint: 'Ảnh đại diện giúp cả nhóm nhận ra bạn.', cta: 'Cập nhật hồ sơ', to: '/profile' },
  ]
  const doneCount = steps.filter(s => s.done).length
  const showGuide = guidePref.isSuccess && !guidePref.data.dismissed && doneCount < steps.length

  async function dismissGuide() {
    qclient.setQueryData(['pref', QUICKSTART_KEY(slug)], { dismissed: true })
    try { await tw.putApiV1WorkspacesSlugPreferencesKey(slug, QUICKSTART_KEY(slug), { valueJson: JSON.stringify({ dismissed: true }) }) }
    catch { toast.err('Chưa lưu được lựa chọn — hướng dẫn có thể hiện lại lần sau.') }
  }

  const myItems = home.data?.myItems ?? []

  return (
    <div className="mx-auto w-full max-w-[760px] px-5 pb-20 pt-8 sm:px-8 sm:pt-12 xl:max-w-[880px] 2xl:max-w-[1040px]">
      <header className="text-center">
        <h1 className="font-display text-[28px] font-semibold leading-tight text-1 sm:text-[34px]">
          {greet}, <span className="text-dntu-600 dark:text-dntu-300">{firstName}</span>
        </h1>
        <p className="mt-1.5 inline-flex items-center gap-1.5 text-[14px] text-2">
          <TimeIcon size={15} strokeWidth={1.75} className={timeTone} />
          {capitalize(now.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' }))}
          <span className="tabular-nums text-3">{now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
        </p>
      </header>

      {showGuide && (
        <Section title="Bắt đầu với TeamWorkspace" meta={`${doneCount}/${steps.length}`}
          action={<button className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13.5px] text-2 transition-colors hover:bg-app hover:text-1" onClick={dismissGuide}><X size={15} /> Để sau</button>}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {steps.map(s => (
              <div key={s.title} className="rounded-lg border border-app bg-surface p-5">
                <span className="flex h-9 w-9 items-center justify-center text-ink-800 dark:text-ink-100">
                  <StepGlyph kind={s.glyph} />
                </span>
                <div className="mt-3.5 text-[15px] font-medium text-1">{s.title}</div>
                <p className="mt-1 text-[13.5px] text-ink-700 dark:text-ink-200">{s.hint}</p>
                <div className="mt-3 h-5">
                  {s.done
                    ? <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-mint-600 text-white" title="Đã xong"><Check size={12} strokeWidth={3} /></span>
                    : <Link to={s.to} className="text-[13.5px] font-medium text-dntu-600 hover:underline dark:text-dntu-300">{s.cta}</Link>}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Việc của tôi" meta={home.data ? `${home.data.stats.assigned} được giao · ${home.data.stats.completed} hoàn thành` : undefined}
        action={<OutlineBtn to={`/${slug}/my-work`}>Xem tất cả</OutlineBtn>}>
        <Box loading={home.isLoading} error={home.isError} onRetry={() => home.refetch()}
          empty={!myItems.length && <Empty art={<SquareCheckBig size={18} strokeWidth={1.75} />} text="Chưa có việc nào được giao cho bạn. Khi nhóm phân công, việc sẽ hiện ở đây theo hạn chót." />}>
          <ul className="divide-y divide-(--tw-border)">
            {myItems.slice(0, 6).map(i => {
              const project = projects.find(p => p.id === i.projectId)
              const overdue = !!i.dueDate && new Date(i.dueDate) < now
              return (
                <li key={i.id}>
                  <Link to={`/${slug}/projects/${i.projectId}/items/${i.id}`} className="group flex h-12 items-center gap-3 px-4 transition-colors hover:bg-app">
                    <PriorityIcon value={i.priority} />
                    <span className="min-w-[52px] shrink-0 font-mono text-[12px] text-3">{i.key}</span>
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-1 group-hover:text-dntu-600">{i.title}</span>
                    {project && (
                      <span className="hidden max-w-[180px] shrink-0 items-center gap-1.5 rounded-md border border-app px-2 py-[3px] text-[12px] text-2 sm:inline-flex">
                        <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: project.color }} />
                        <span className="truncate">{project.name}</span>
                      </span>
                    )}
                    <span className={cx('inline-flex min-w-[84px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-[3px] text-[12px] tabular-nums',
                      overdue ? 'border-dntu-200 bg-dntu-50 font-medium text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200' : 'border-app text-2')}>
                      <CalendarDays size={13} strokeWidth={1.75} className={overdue ? '' : 'text-3'} />
                      {i.dueDate ? fmtDate(i.dueDate) : <span className="text-3">Chưa hạn</span>}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Box>
      </Section>

      <RecentsSection data={recents.data} loading={recents.isLoading} error={recents.isError} onRetry={() => recents.refetch()} />

      <Section title="Liên kết nhanh" action={<OutlineBtn onClick={() => setLinkOpen(true)}><Plus size={14} /> Thêm</OutlineBtn>}>
        <Box loading={links.isLoading} error={links.isError} onRetry={() => links.refetch()}
          empty={!links.data?.length && <Empty art={<Link2 size={18} strokeWidth={1.75} />} text="Ghim đề cương môn học, template báo cáo hay Drive của nhóm để mở trong một chạm." />}>
          <ul className="divide-y divide-(--tw-border)">
            {links.data?.map(l => (
              <li key={l.id} className="group flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-app">
                <Link2 size={15} strokeWidth={1.75} className="shrink-0 text-dntu-600 dark:text-dntu-300" />
                <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium text-1">{l.title}</div>
                  <div className="truncate text-[12px] text-3">{hostOf(l.url)}</div>
                </a>
                <button className="rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 focus:opacity-100 group-hover:opacity-100" title="Xóa liên kết"
                  onClick={async () => { try { await tw.deleteApiV1WorkspacesSlugQuickLinksLid(slug, l.id); links.refetch() } catch { toast.err('Bạn cần quyền quản trị workspace để xóa liên kết.') } }}>
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        </Box>
      </Section>

      <StickiesSection slug={slug} data={stickies.data} loading={stickies.isLoading} error={stickies.isError}
        onRetry={() => stickies.refetch()} onAdd={() => setStickyOpen(true)} onChanged={() => stickies.refetch()} />

      <StickyEditor slug={slug} sticky={stickyOpen ? 'new' : null} onClose={() => setStickyOpen(false)} onSaved={() => qclient.invalidateQueries({ queryKey: ['stickies'] })} />
      <NewQuickLinkModal open={linkOpen} onClose={() => setLinkOpen(false)} slug={slug} onSaved={() => links.refetch()} />
    </div>
  )
}

type RecentRow = Awaited<ReturnType<typeof tw.getApiV1WorkspacesSlugRecents>>[number]
const RECENT_FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'project', label: 'Project' },
  { key: 'item', label: 'Công việc' },
  { key: 'page', label: 'Wiki' },
] as const

function RecentsSection({ data, loading, error, onRetry }: { data?: RecentRow[]; loading: boolean; error: boolean; onRetry: () => void }) {
  const [filter, setFilter] = useState<(typeof RECENT_FILTERS)[number]['key']>('all')
  const rows = (data ?? []).filter(r => r.detail && (filter === 'all' || r.targetType === filter)).slice(0, 7)
  const label = RECENT_FILTERS.find(f => f.key === filter)!.label
  return (
    <Section title="Mở gần đây" action={
      <Dropdown align="right" width={150} trigger={<OutlineBtn>{label} <ChevronDown size={14} /></OutlineBtn>}>
        {close => RECENT_FILTERS.map(f => (
          <MenuItem key={f.key} label={f.label} icon={filter === f.key ? <Check size={14} /> : <span className="w-[14px]" />} onClick={() => { setFilter(f.key); close() }} />
        ))}
      </Dropdown>}>
      <Box loading={loading} error={error} onRetry={onRetry}
        empty={!rows.length && <Empty art={<FolderKanban size={18} strokeWidth={1.75} />}
          text={filter === 'all' ? 'Bạn chưa mở mục nào. Project, công việc và trang wiki vừa xem sẽ nằm ở đây.' : `Chưa có mục “${label}” nào được mở gần đây.`} />}>
        <ul className="divide-y divide-(--tw-border)">
          {rows.map(r => {
            const d = r.detail!
            const icon = r.targetType === 'project'
              ? <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[9px] font-bold text-white" style={{ background: d.color }}>{d.key.slice(0, 2)}</span>
              : <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-app text-2">{r.targetType === 'page' ? <FileText size={13} strokeWidth={1.75} /> : <SquareCheckBig size={13} strokeWidth={1.75} />}</span>
            const body = (
              <>
                {icon}
                <span className="min-w-0 flex-1 truncate text-[14px] text-1">{d.name}</span>
                {r.targetType === 'item' && d.key && <span className="shrink-0 font-mono text-[12px] text-3">{d.key}</span>}
                <span className="shrink-0 text-[12.5px] text-3">{timeAgo(r.visitedAt)}</span>
              </>
            )
            return (
              <li key={r.targetType + r.targetId}>
                {d.url
                  ? <Link to={d.url} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-app">{body}</Link>
                  : <div className="flex items-center gap-3 px-4 py-2.5">{body}</div>}
              </li>
            )
          })}
        </ul>
      </Box>
    </Section>
  )
}

type StickyRow = Awaited<ReturnType<typeof tw.getApiV1WorkspacesSlugStickies>>[number]
function StickiesSection({ slug, data, loading, error, onRetry, onAdd, onChanged }: {
  slug: string; data?: StickyRow[]; loading: boolean; error: boolean; onRetry: () => void; onAdd: () => void; onChanged: () => void
}) {
  const [searching, setSearching] = useState(false)
  const [q, setQ] = useState('')
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (data ?? []).filter(s => !term || s.title.toLowerCase().includes(term) || (s.contentHtml ?? '').toLowerCase().includes(term))
  }, [data, q])
  return (
    <Section title="Ghi chú của tôi" action={
      <div className="flex items-center gap-2">
        {searching
          ? <input autoFocus className="input h-[30px] w-44 py-0 text-[13px]" placeholder="Tìm ghi chú…" value={q} onChange={e => setQ(e.target.value)}
              onBlur={() => !q && setSearching(false)} onKeyDown={e => { if (e.key === 'Escape') { setQ(''); setSearching(false) } }} />
          : !!data?.length && <button className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-md text-2 transition-colors hover:bg-app hover:text-1" title="Tìm ghi chú" aria-label="Tìm ghi chú" onClick={() => setSearching(true)}><Search size={15} /></button>}
        <OutlineBtn onClick={onAdd}><Plus size={14} /> Thêm ghi chú</OutlineBtn>
      </div>}>
      {!loading && !error && rows.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {rows.map(s => (
            <div key={s.id} className="group relative flex min-h-[120px] flex-col rounded-lg p-4" style={{ background: s.color }}>
              <button className="absolute right-2 top-2 rounded p-1 text-ink-500 opacity-0 transition-opacity hover:text-dntu-600 focus:opacity-100 group-hover:opacity-100" title="Xóa ghi chú"
                onClick={async () => { try { await tw.deleteApiV1WorkspacesSlugStickiesSid(slug, s.id); onChanged() } catch { toast.err('Không xóa được ghi chú.') } }}>
                <Trash2 size={13} />
              </button>
              <div className="pr-6 text-[14px] font-semibold text-ink-800">{s.title}</div>
              {s.contentHtml && <div className="rich-text mt-1 line-clamp-4 !text-[13px] !leading-snug text-ink-600" dangerouslySetInnerHTML={{ __html: s.contentHtml }} />}
              <div className="mt-auto pt-3 text-[11.5px] text-ink-500">{timeAgo(s.updatedAt)}</div>
            </div>
          ))}
        </div>
      ) : (
        <Box loading={loading} error={error} onRetry={onRetry}
          empty={<Empty art={<StickyNote size={18} strokeWidth={1.75} />}
            text={q ? `Không có ghi chú nào khớp “${q}”.` : 'Ghi lại deadline, ý tưởng cho buổi họp nhóm hay góp ý của giảng viên — chỉ mình bạn thấy.'} />} />
      )}
    </Section>
  )
}

/* icon tự vẽ cho các bước bắt đầu: nét mực mảnh, một mảng đỏ DNTU làm điểm nhấn (class .ink-accent) */
type StepKind = 'project' | 'team' | 'campus' | 'card'
function StepGlyph({ kind }: { kind: StepKind }) {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {kind === 'project' && (<>
        <path d="M4.5 10.2a2 2 0 0 1 2-2h5.3l2.6 2.6h11.1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2z" />
        <path d="M10.5 16v6.2" />
        <path d="M15 16v4.4" />
        <rect x="19.2" y="15.4" width="3" height="7" rx="1.3" className="ink-accent" fill="currentColor" stroke="none" />
      </>)}
      {kind === 'team' && (<>
        <circle cx="11.5" cy="10.5" r="3.6" />
        <path d="M4.5 25.2c.5-4 3.4-6.7 7-6.7 2.1 0 4 .9 5.3 2.4" />
        <circle cx="21.5" cy="12.3" r="2.9" className="ink-accent" />
        <path d="M20.6 18c3.5.3 6.3 2.8 6.6 6.2" className="ink-accent" />
        <path d="M25.2 5.4h4.6M27.5 3.1v4.6" className="ink-accent" />
      </>)}
      {kind === 'campus' && (<>
        <path d="M5.5 26.5V13.6L16 6.8l10.5 6.8v12.9" />
        <path d="M3.5 26.5h25" />
        <path d="M13.2 26.5v-5.3a2.8 2.8 0 0 1 5.6 0v5.3" />
        <rect x="9" y="14.6" width="2.8" height="2.8" />
        <rect x="20.2" y="14.6" width="2.8" height="2.8" />
        <path d="M16 6.8V3.4" />
        <path d="M16 3.4l4.6 1.5-4.6 1.5z" className="ink-accent" fill="currentColor" stroke="none" />
      </>)}
      {kind === 'card' && (<>
        <rect x="4" y="7.5" width="24" height="17" rx="2.2" />
        <circle cx="11.3" cy="14.2" r="2.7" />
        <path d="M6.8 21.3c.7-2.3 2.4-3.5 4.5-3.5s3.8 1.2 4.5 3.5" />
        <path d="M19.6 12.4h4.9" className="ink-accent" />
        <path d="M19.6 16h3.4" className="ink-accent" />
        <path d="M24.9 21.4h1.9" className="ink-accent" />
      </>)}
    </svg>
  )
}

/* ---------- khối dựng ---------- */
function Section({ title, meta, action, children }: { title: string; meta?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-2.5 flex min-h-[28px] items-baseline gap-3">
        <h2 className="text-[15px] font-semibold leading-none text-1">{title}</h2>
        {meta && <span className="text-[12.5px] tabular-nums text-3">{meta}</span>}
        <div className="flex-1" />
        {action}
      </div>
      {children}
    </section>
  )
}

function OutlineBtn({ to, onClick, children }: { to?: string; onClick?: () => void; children: ReactNode }) {
  const cls = 'inline-flex items-center gap-1 text-[13px] font-medium text-dntu-600 underline-offset-4 transition-colors hover:text-dntu-800 hover:underline dark:text-dntu-300 dark:hover:text-dntu-100'
  return to ? <Link to={to} className={cls}>{children}</Link> : <button type="button" className={cls} onClick={onClick}>{children}</button>
}

function Box({ loading, error, onRetry, empty, children }: { loading: boolean; error: boolean; onRetry: () => void; empty?: ReactNode; children?: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[6px] border border-app bg-surface">
      {loading ? (
        <div className="space-y-4 px-4 py-5" aria-busy>
          {[74, 58, 66].map(w => <div key={w} className="h-3.5 animate-pulse rounded bg-ink-100 dark:bg-ink-800" style={{ width: `${w}%` }} />)}
        </div>
      ) : error ? (
        <Empty art={<FeedbackArt kind="error" size={64} />} text="Cú DNTU chưa lấy được dữ liệu phần này. Kiểm tra kết nối rồi thử lại nhé."
          action={<button className="mt-3 text-[13px] font-medium text-dntu-600 hover:underline" onClick={onRetry}>Thử lại</button>} />
      ) : empty || children}
    </div>
  )
}

/* trạng thái rỗng: chồng giấy hồ sơ có ruy băng đỏ DNTU, icon nằm trên tờ trước */
function Empty({ art, text, action }: { art: ReactNode; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-9 text-center">
      <span className="text-dntu-600 dark:text-dntu-300 [&>svg]:h-[22px] [&>svg]:w-[22px]" aria-hidden>{art}</span>
      <p className="mt-3 max-w-[340px] text-[13.5px] leading-relaxed text-ink-700 dark:text-ink-200">{text}</p>
      {action}
    </div>
  )
}

function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}

function NewQuickLinkModal({ open, onClose, slug, onSaved }: { open: boolean; onClose: () => void; slug: string; onSaved: () => void }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const normalized = url.trim() && !/^https?:\/\//i.test(url.trim()) ? `https://${url.trim()}` : url.trim()
  const host = normalized ? hostOf(normalized) : ''
  const validUrl = (() => { try { return !!new URL(normalized).hostname.includes('.') } catch { return false } })()
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!validUrl || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugQuickLinks(slug, { title: title.trim() || host, url: normalized })
      toast.ok('Đã thêm liên kết nhanh.')
      setTitle(''); setUrl('')
      onSaved(); onClose()
    } catch { toast.err('Không thêm được liên kết — kiểm tra URL và quyền thành viên.') }
    finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title="Thêm liên kết nhanh" description="Liên kết hiện trên trang chủ cho mọi thành viên workspace.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Đường dẫn">
          <div className="relative">
            <Link2 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-3" />
            <input className="input h-9 !pl-9" value={url} onChange={e => setUrl(e.target.value)} placeholder="Dán hoặc gõ URL — ví dụ drive.google.com/…" required autoFocus />
          </div>
        </Field>
        <Field label="Tên hiển thị" optional hint={host && !title.trim() ? <>Để trống sẽ hiển thị là <b className="font-medium text-2">{host}</b></> : undefined}>
          <input className="input h-9" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ví dụ: Template báo cáo đồ án" maxLength={120} />
        </Field>
        <ModalFooter>
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={!validUrl || busy}>{busy ? 'Đang thêm…' : 'Thêm liên kết'}</button>
        </ModalFooter>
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
