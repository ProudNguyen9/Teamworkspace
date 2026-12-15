import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowUpDown, ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronUp, CircleCheck, CircleDashed, CircleX, Flag, FolderKanban, Inbox, ListFilter, Mail, Plus, Search, Send, TriangleAlert, UserRound, X } from 'lucide-react'
import { Avatar, Dropdown, EmptyState, Field, MenuItem, Modal, ModalFooter, PriorityIcon, toast, cx } from '../components/ui'
import { priorityMeta, timeAgo } from '../lib/utils'
import type { IntakeInboxItemResponse, IntakeItemResponse } from '../api/generated'

/** Một dòng intake kiểu danh sách project: ô màu ở trái, tiêu đề + meta, trạng thái/thao tác luôn hiện bên phải. */
function IntakeRow({ item: i, project, openHref, onAct }: { item: IntakeItemResponse; project?: IntakeInboxItemResponse; openHref?: string; onAct: (action: 'accept' | 'decline') => void }) {
  const pending = i.status === 'Pending'
  const sender = i.createdByEmail ?? 'Biểu mẫu công khai'
  const pr = priorityMeta(i.priority)
  return (
    <li className="group flex items-center gap-3 rounded-md border border-app bg-surface px-3.5 py-2.5 transition-colors hover:border-ink-300 dark:hover:border-ink-600">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] text-[9.5px] font-bold text-white"
        style={{ background: project?.projectColor ?? 'var(--color-ink-400)' }} title={project?.projectName}>{(project?.projectKey ?? 'IN').slice(0, 3)}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[13.5px] font-semibold text-1">{i.title}</span>
          <span className="shrink-0 font-mono text-[11px] text-3">IN-{i.sequence}</span>
          {i.priority !== 'None' && <span className="shrink-0" title={`Ưu tiên: ${pr.label}`}><PriorityIcon value={i.priority} /></span>}
        </div>
        
        <div className="flex min-w-0 items-center gap-1.5 text-[11.5px] text-3">
          {project && <><span className="truncate">{project.projectName}</span><span aria-hidden>·</span></>}
          <span className="truncate max-sm:hidden">{sender}</span><span aria-hidden className="max-sm:hidden">·</span>
          <span className="shrink-0" title={new Date(i.createdAt).toLocaleString('vi-VN')}>{timeAgo(i.createdAt)}</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {pending ? (
          <>
            <button type="button" title="Từ chối" aria-label="Từ chối" onClick={() => onAct('decline')}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[12.5px] font-medium text-3 transition-colors hover:bg-dntu-50 hover:text-dntu-600 dark:hover:bg-dntu-950"><X size={14} /><span className="max-sm:hidden">Từ chối</span></button>
            <button type="button" title="Duyệt thành công việc" aria-label="Duyệt" onClick={() => onAct('accept')}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-app px-2.5 text-[12.5px] font-semibold text-1 transition-colors hover:border-mint-600 hover:bg-mint-50 hover:text-mint-700 dark:hover:bg-mint-500/10"><Check size={14} className="text-mint-600" /><span className="max-sm:hidden">Duyệt</span></button>
          </>
        ) : i.status === 'Accepted' ? (
          <>
            <span className="rounded-[3px] bg-mint-50 px-1.5 py-px text-[10.5px] font-semibold text-mint-700 dark:bg-mint-500/15 dark:text-mint-100">Đã duyệt</span>
            {openHref && <Link to={openHref} className="inline-flex h-7 items-center gap-1 rounded-md border border-app px-2.5 text-[12.5px] font-medium text-2 transition-colors hover:text-1">Mở <ArrowUpRight size={13} /></Link>}
          </>
        ) : (
          <span className="rounded-[3px] bg-ink-100 px-1.5 py-px text-[10.5px] font-semibold text-3 dark:bg-ink-800">Đã từ chối</span>
        )}
      </div>
    </li>
  )
}

const STATUS_FILTERS = [['Pending', 'Chờ duyệt'], ['Accepted', 'Đã duyệt'], ['Declined', 'Từ chối'], ['', 'Tất cả']]
/** Bộ lọc trạng thái dạng nhóm nút viền mảnh — cùng kiểu với trang Projects. */
function StatusTabs({ value, onChange, withAll }: { value: string; onChange: (v: string) => void; withAll?: boolean }) {
  return (
    <div role="tablist" className="inline-flex items-center gap-0.5 rounded-lg bg-app p-0.5">
      {STATUS_FILTERS.filter(([v]) => withAll || v).map(([v, l]) => (
        <button key={v || 'all'} type="button" role="tab" aria-selected={value === v} onClick={() => onChange(v)}
          className={cx('rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors', value === v ? 'bg-surface text-1 shadow-[0_1px_2px_rgb(14_16_19/0.08)]' : 'text-3 hover:text-1')}>{l}</button>
      ))}
    </div>
  )
}

function IntakeSkeleton() {
  return <div className="space-y-1.5">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-[52px] animate-pulse rounded-md bg-ink-100 dark:bg-ink-800" />)}</div>
}

// Intake — tiếp nhận yêu cầu/ý kiến rồi duyệt thành công việc chính thức
export function IntakeTab({ slug, pid }: { slug: string; pid: string }) {
  const [filter, setFilter] = useState('Pending')
  const { data: items, refetch, isLoading } = useQuery({
    queryKey: ['intake', pid, filter],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidIntake(slug, pid, { status: filter }),
  })
  const [open, setOpen] = useState(false)

  async function act(id: string, action: 'accept' | 'decline') {
    try {
      if (action === 'accept') {
        await tw.postApiV1WorkspacesSlugProjectsPidIntakeIidAccept(slug, pid, id)
        toast.ok('Đã duyệt thành công việc.')
      } else {
        await tw.patchApiV1WorkspacesSlugProjectsPidIntakeIid(slug, pid, id, { status: 'Declined' })
        toast.ok('Đã từ chối yêu cầu.')
      }
      refetch()
    } catch { toast.err('Thao tác thất bại.') }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-[1040px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center gap-3">
          <h2 className="flex-1 font-display text-[16px] font-bold text-1">Intake — yêu cầu chờ duyệt</h2>
          <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Gửi yêu cầu</button>
        </div>
        <StatusTabs value={filter} onChange={setFilter} />
        <div className="mt-4">
          {isLoading && <IntakeSkeleton />}
          {!isLoading && !items?.length && <EmptyState artwork="notifications" title="Không có yêu cầu nào" hint="Intake là nơi tiếp nhận ý kiến/đề xuất trước khi đưa vào backlog chính thức." />}
          {!!items?.length && (
            <ul className="space-y-2">
              {items.map(i => <IntakeRow key={i.id} item={i} onAct={a => act(i.id, a)}
                openHref={i.acceptedItemId ? `/${slug}/projects/${pid}/items/${i.acceptedItemId}` : undefined} />)}
            </ul>
          )}
        </div>
      </div>

      <NewIntakeModal open={open} onClose={() => setOpen(false)} slug={slug} pid={pid} onDone={refetch} />
    </div>
  )
}

function NewIntakeModal({ open, onClose, slug, pid, onDone }: { open: boolean; onClose: () => void; slug: string; pid: string; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    await tw.postApiV1WorkspacesSlugProjectsPidIntake(slug, pid, { title: title.trim(), descriptionHtml: desc ? `<p>${desc.replace(/\n/g, '<br/>')}</p>` : undefined })
    toast.ok('Đã gửi yêu cầu vào intake.')
    setTitle(''); setDesc('')
    onDone(); onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title="Gửi yêu cầu"
      description="Góp ý, báo lỗi hay đề xuất tính năng sẽ vào hộp Intake. Trưởng nhóm duyệt rồi mới thành công việc chính thức.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Tóm tắt">
          <input className="input h-10 text-[14px]" placeholder="Ví dụ: Nút nộp báo cáo không phản hồi trên điện thoại" value={title} onChange={e => setTitle(e.target.value)} required autoFocus />
        </Field>
        <Field label="Chi tiết" optional hint="Mô tả các bước tái hiện, kết quả mong đợi hoặc lý do đề xuất.">
          <textarea className="input min-h-[110px] resize-y text-[14px] leading-relaxed" value={desc} onChange={e => setDesc(e.target.value)} />
        </Field>
        <ModalFooter left={<span className="inline-flex items-center gap-1.5 text-[12px] text-3"><Inbox size={13} /> Theo dõi trạng thái ở tab Intake</span>}>
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={!title.trim()}><Send size={13} /> Gửi yêu cầu</button>
        </ModalFooter>
      </form>
    </Modal>
  )
}

// Hộp thư intake cấp workspace — bố cục 2 khung: danh sách (Mở/Đóng + lọc) | nội dung, thuộc tính, hoạt động.
const INTAKE_STATUS = {
  Pending: { label: 'Chờ duyệt', color: '#b7791f', bg: '#f5a5242b', Icon: TriangleAlert },
  Accepted: { label: 'Đã duyệt', color: '#00835f', bg: '#00a57d24', Icon: CircleCheck },
  Declined: { label: 'Đã từ chối', color: '#c93a3f', bg: '#e5484d1f', Icon: CircleX },
} as const
const statusOf = (s: string) => INTAKE_STATUS[s as keyof typeof INTAKE_STATUS] ?? INTAKE_STATUS.Pending
const fmtLong = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
const senderName = (email?: string | null) => email ? email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Biểu mẫu công khai'

function StatusBadge({ status }: { status: string }) {
  const s = statusOf(status)
  return <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded px-1.5 text-[11.5px] font-medium" style={{ color: s.color, background: s.bg }}><s.Icon size={12} />{s.label}</span>
}

const matchQ = (i: IntakeInboxItemResponse, q: string) => {
  const t = q.trim().toLowerCase()
  return !t || i.title.toLowerCase().includes(t) || `${i.projectKey}-in${i.sequence}`.toLowerCase().includes(t) || (i.createdByEmail ?? '').toLowerCase().includes(t)
}

export function WorkspaceIntakePage() {
  const { slug = '' } = useParams()
  const [tab, setTab] = useState<'open' | 'closed'>('open')
  const [projectId, setProjectId] = useState('')
  const [sort, setSort] = useState<'new' | 'old'>('new')
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const { data: items, refetch, isLoading, isError } = useQuery({
    queryKey: ['workspace-intake', slug],
    queryFn: () => tw.getApiV1WorkspacesSlugIntakeInbox(slug, { status: '' }),
    enabled: !!slug,
  })
  const all = items ?? []
  const counts = { open: all.filter(i => i.status === 'Pending').length, closed: all.filter(i => i.status !== 'Pending').length }
  const projects = [...new Map(all.map(i => [i.projectId, i])).values()]
  const list = all
    .filter(i => (tab === 'open') === (i.status === 'Pending') && (!projectId || i.projectId === projectId) && matchQ(i, q))
    .sort((a, b) => (sort === 'new' ? -1 : 1) * a.createdAt.localeCompare(b.createdAt))
  const opened = list.find(i => i.id === openId)
  const sel = opened ?? list[0]
  const idx = sel ? list.indexOf(sel) : -1
  const curProject = projects.find(p => p.projectId === projectId)

  async function act(item: IntakeInboxItemResponse, action: 'accept' | 'decline') {
    try {
      if (action === 'accept') {
        await tw.postApiV1WorkspacesSlugProjectsPidIntakeIidAccept(slug, item.projectId, item.id)
        toast.ok('Đã duyệt thành công việc.')
      } else {
        await tw.patchApiV1WorkspacesSlugProjectsPidIntakeIid(slug, item.projectId, item.id, { status: 'Declined' })
        toast.ok('Đã từ chối yêu cầu.')
      }
      setOpenId(list[idx + 1]?.id ?? list[idx - 1]?.id ?? null)
      refetch()
    } catch { toast.err('Thao tác thất bại.') }
  }

  const sq = 'flex h-8 w-8 items-center justify-center rounded-md border border-app bg-surface text-2 transition-colors hover:bg-app hover:text-1 disabled:opacity-40 disabled:hover:bg-surface'
  const outBtn = 'inline-flex h-8 items-center gap-2 rounded-md border border-app bg-surface px-3 text-[13px] font-medium text-1 transition-colors hover:bg-app'
  const iconBtn = 'relative inline-flex h-7 w-7 items-center justify-center rounded-md text-3 transition-colors hover:bg-app hover:text-1'
  const tabCls = (on: boolean) => cx('relative flex h-8 shrink-0 items-center gap-1 whitespace-nowrap px-0.5 text-[12.5px] transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5',
    on ? 'font-semibold text-1 after:bg-ink-800 dark:after:bg-ink-100' : 'text-2 after:bg-transparent hover:text-1')
  const countCls = 'rounded bg-app px-1.5 text-[11px] font-medium tabular-nums text-2'

  return (
    <div className="flex h-full min-h-0 bg-surface">
      {/* danh sách */}
      <section className={cx('flex min-h-0 w-full flex-col border-app lg:w-[310px] lg:shrink-0 lg:border-r', opened && 'max-lg:hidden')}>
        <div className="flex shrink-0 items-center gap-3.5 pl-4 pr-2.5 pt-2" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'open'} className={tabCls(tab === 'open')} onClick={() => { setTab('open'); setOpenId(null) }}>Đang mở <span className={countCls}>{counts.open}</span></button>
          <button type="button" role="tab" aria-selected={tab === 'closed'} className={tabCls(tab === 'closed')} onClick={() => { setTab('closed'); setOpenId(null) }}>Đã đóng <span className={countCls}>{counts.closed}</span></button>
          <span className="ml-auto flex items-center gap-0.5">
            <Dropdown width={240} trigger={
              <button type="button" title={curProject ? `Dự án: ${curProject.projectName}` : 'Lọc theo dự án'} className={cx(iconBtn, projectId && 'bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200')}>
                <ListFilter size={14} />{projectId && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-dntu-600" />}
              </button>}>
              {close => [
                <MenuItem key="all" label="Mọi dự án" onClick={() => { close(); setProjectId(''); setOpenId(null) }} />,
                ...projects.map(p => <MenuItem key={p.projectId} label={p.projectName} icon={<span className="h-2 w-2 rounded-[2px]" style={{ background: p.projectColor }} />} onClick={() => { close(); setProjectId(p.projectId); setOpenId(null) }} />),
              ]}
            </Dropdown>
            <Dropdown width={180} trigger={<button type="button" title={sort === 'new' ? 'Mới nhất trước' : 'Cũ nhất trước'} className={iconBtn}><ArrowUpDown size={14} /></button>}>
              {close => [
                <MenuItem key="n" label="Mới nhất trước" onClick={() => { close(); setSort('new') }} />,
                <MenuItem key="o" label="Cũ nhất trước" onClick={() => { close(); setSort('old') }} />,
              ]}
            </Dropdown>
          </span>
        </div>
        <div className="shrink-0 border-b border-app px-3 py-2">
          <label className="relative block">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-3" />
            <input className="input w-full py-1 pl-8 pr-7 text-[12.5px]" placeholder="Tìm yêu cầu, mã, người gửi…" value={q} onChange={e => setQ(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') setQ('') }} />
            {q && <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-3 hover:text-1" title="Xóa tìm kiếm" onClick={() => setQ('')}><X size={13} /></button>}
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
          {isLoading && Array.from({ length: 5 }).map((_, k) => (
            <div key={k} className="mb-2 space-y-2.5 rounded-lg border border-app bg-surface px-3.5 py-3">
              <span className="block h-2.5 w-16 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />
              <span className="block h-3 animate-pulse rounded bg-ink-100 dark:bg-ink-800" style={{ width: `${55 + k * 6}%` }} />
              <span className="block h-2.5 w-28 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />
            </div>
          ))}
          {isError && <EmptyState artwork="error" title="Không tải được hộp thư" hint="Kiểm tra kết nối rồi thử lại." action={<button type="button" className="btn btn-outline btn-sm" onClick={() => refetch()}>Thử lại</button>} />}
          {!isLoading && !isError && !list.length && (
            <EmptyState artwork="notifications" title={q ? 'Không tìm thấy' : tab === 'open' ? 'Đã xử lý hết yêu cầu' : 'Chưa có yêu cầu nào đã đóng'}
              hint={q ? `Không có yêu cầu nào khớp “${q}”.` : tab === 'open' ? 'Không còn yêu cầu nào chờ duyệt.' : 'Yêu cầu đã duyệt hoặc từ chối sẽ nằm ở đây.'} />
          )}
          {list.map(i => {
            const on = sel?.id === i.id
            const pr = priorityMeta(i.priority)
            return (
              <button key={i.id} type="button" onClick={() => setOpenId(i.id)}
                className={cx('mb-2 block w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors',
                  on ? (opened ? 'border-dntu-300 bg-dntu-50/60 dark:border-dntu-800 dark:bg-dntu-950/40' : 'lg:border-dntu-300 lg:bg-dntu-50/60 dark:lg:border-dntu-800 dark:lg:bg-dntu-950/40')
                    : 'border-app bg-surface hover:border-dntu-200 hover:bg-dntu-50/60 dark:hover:border-dntu-800 dark:hover:bg-dntu-950/40')}>
                <span className="flex items-baseline justify-between gap-2 text-[10.5px] text-3">
                  <span className="font-mono font-medium tracking-wide">{i.projectKey}-IN{i.sequence}</span>
                  <span className="shrink-0 tabular-nums">{new Date(i.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 text-[12.5px] font-medium leading-snug text-1">{i.title}</span>
                <span className="mt-1.5 flex items-center gap-2">
                  <StatusBadge status={i.status} />
                  {i.priority !== 'None' && <span className="inline-flex shrink-0 items-center" title={`Ưu tiên: ${pr.label}`}><PriorityIcon value={i.priority} /></span>}
                  <span className="ml-auto shrink-0" title={senderName(i.createdByEmail)}><Avatar name={senderName(i.createdByEmail)} size={18} /></span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* nội dung */}
      <section className={cx('flex min-h-0 min-w-0 flex-1 flex-col', !opened && 'max-lg:hidden')}>
        {sel ? (
          <>
            <div className="flex min-h-[53px] shrink-0 flex-wrap items-center gap-2 border-b border-app px-4 py-2 sm:px-6">
              <button type="button" className={cx(sq, 'lg:hidden')} aria-label="Danh sách" onClick={() => setOpenId(null)}><ArrowLeft size={15} /></button>
              <span className="text-[14px] text-2">{sel.projectKey}-IN{sel.sequence}</span>
              <StatusBadge status={sel.status} />
              <div className="flex-1" />
              <button type="button" className={sq} aria-label="Trước" disabled={idx <= 0} onClick={() => setOpenId(list[idx - 1].id)}><ChevronUp size={15} /></button>
              <button type="button" className={sq} aria-label="Sau" disabled={idx >= list.length - 1} onClick={() => setOpenId(list[idx + 1].id)}><ChevronDown size={15} /></button>
              {sel.status === 'Pending' && (
                <>
                  <button type="button" className={outBtn} onClick={() => act(sel, 'accept')}><CircleCheck size={16} className="text-mint-600" /> Duyệt</button>
                  <button type="button" className={outBtn} onClick={() => act(sel, 'decline')}><CircleX size={16} className="text-[#e5484d]" /> Từ chối</button>
                </>
              )}
              {sel.status === 'Accepted' && sel.acceptedItemId && (
                <Link className={outBtn} to={`/${slug}/projects/${sel.projectId}/items/${sel.acceptedItemId}`}>Mở công việc <ArrowUpRight size={14} /></Link>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              <article className="mx-auto max-w-[860px] px-5 py-7 sm:px-8">
                <h2 className="text-[26px] font-normal leading-tight text-1">{sel.title}</h2>
                <div className="mt-4 min-h-[48px] text-[14.5px] leading-[1.7] text-2">
                  {sel.descriptionText ? <p className="whitespace-pre-line">{sel.descriptionText}</p> : <p className="text-3">Người gửi không ghi chi tiết.</p>}
                </div>

                <h3 className="mb-3 mt-8 text-[14px] font-medium text-1">Thuộc tính</h3>
                <dl className="text-[13.5px]">
                  {([
                    [CircleDashed, 'Trạng thái', <span key="s" className="inline-flex h-9 items-center px-2"><StatusBadge status={sel.status} /></span>],
                    [UserRound, 'Người gửi', <span key="u" className="inline-flex h-9 min-w-0 items-center gap-2 px-2"><Avatar name={senderName(sel.createdByEmail)} size={20} /><span className="truncate">{sel.createdByEmail ?? 'Biểu mẫu công khai'}</span></span>],
                    [Flag, 'Ưu tiên', <span key="p" className="inline-flex h-9 items-center gap-2 px-2">{sel.priority === 'None' ? <span className="text-3">Chưa đặt</span> : <><PriorityIcon value={sel.priority} />{priorityMeta(sel.priority).label}</>}</span>],
                    [FolderKanban, 'Dự án', <Link key="j" to={`/${slug}/projects/${sel.projectId}`} className="inline-flex h-9 min-w-0 items-center gap-2 px-2 hover:text-dntu-600"><span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: sel.projectColor }} /><span className="truncate">{sel.projectName}</span></Link>],
                    [CalendarDays, 'Ngày gửi', <span key="d" className="inline-flex h-9 items-center px-2" title={new Date(sel.createdAt).toLocaleString('vi-VN')}>{fmtLong(sel.createdAt)}</span>],
                  ] as const).map(([Icon, label, value]) => (
                    <div key={label} className="flex items-center">
                      <dt className="flex w-[150px] shrink-0 items-center gap-2.5 text-2"><Icon size={15} className="text-3" />{label}</dt>
                      <dd className="min-w-0 flex-1 text-1">{value}</dd>
                    </div>
                  ))}
                </dl>

                <h3 className="mb-3 mt-9 border-t border-app pt-6 text-[14px] font-medium text-1">Hoạt động</h3>
                <div className="flex items-start gap-3 text-[13px]">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-app bg-surface text-3"><Mail size={14} /></span>
                  <p className="pt-1 text-2"><span className="font-medium text-1">{senderName(sel.createdByEmail)}</span> đã gửi yêu cầu vào {sel.projectName} <span className="text-3">· {timeAgo(sel.createdAt)}</span></p>
                </div>
              </article>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-[13px] text-3">{!isLoading && 'Chọn một yêu cầu để xem nội dung'}</div>
        )}
      </section>
    </div>
  )
}
