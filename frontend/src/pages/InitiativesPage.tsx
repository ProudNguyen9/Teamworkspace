import { useEffect, useState } from 'react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams, Link } from 'react-router-dom'
import { Archive, CalendarDays, Check, CircleCheck, CircleDashed, Clock, Plus, Trash2, UserRound, X } from 'lucide-react'
import { Avatar, DateChip, Dropdown, EmptyState, Modal, MenuItem, SelectChip, toast, cx } from '../components/ui'
import { fmtDate } from '../lib/utils'
import type { Initiative } from '../lib/types'

const INITIATIVE_STATUS = {
  Planned: { label: 'Kế hoạch', color: '#8a93a5', Icon: CircleDashed },
  Active: { label: 'Đang thực hiện', color: '#f5a524', Icon: Clock },
  Completed: { label: 'Hoàn thành', color: '#00a57d', Icon: CircleCheck },
  Archived: { label: 'Đã lưu trữ', color: '#5d6779', Icon: Archive },
} as const
const statusOf = (s: string) => INITIATIVE_STATUS[s as keyof typeof INITIATIVE_STATUS] ?? INITIATIVE_STATUS.Planned
const FILTERS = ['', 'Planned', 'Active', 'Completed', 'Archived'] as const
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })

/** Mục tiêu liên dự án (F50) — grid card + peek overview, học cách tổ chức của Plane Modules. */
export function InitiativesPage() {
  const { slug = '' } = useParams()
  const qc = useQueryClient()
  const { data: items, isLoading } = useQuery({ queryKey: ['initiatives', slug], queryFn: () => tw.getApiV1WorkspacesSlugInitiatives(slug) })
  const { data: projects } = useQuery({ queryKey: ['projects', slug], queryFn: () => tw.getApiV1WorkspacesSlugProjects(slug) })
  const { data: members } = useQuery({ queryKey: ['ws-members', slug], queryFn: () => tw.getApiV1WorkspacesSlugMembers(slug) })
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<string>('')
  const [peekId, setPeekId] = useState<string | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['initiatives', slug] })

  const all = items ?? []
  const list = filter ? all.filter(i => i.status === filter) : all
  const sel = all.find(i => i.id === peekId) ?? null
  const countBy = (s: string) => all.filter(i => i.status === s).length

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* header trang kiểu Plane: tiêu đề + bộ lọc + hành động */}
      <div className="flex shrink-0 items-center gap-3 border-b border-app bg-surface px-4 pt-2 sm:px-6">
        <div role="tablist" className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto overflow-y-hidden sm:gap-5">
          {FILTERS.map(s => (
            <button key={s || 'all'} type="button" role="tab" aria-selected={filter === s} onClick={() => setFilter(s)}
              className={cx('shrink-0 border-b-2 pb-2 pt-1 text-[13px] font-medium transition-colors',
                filter === s ? 'border-dntu-600 text-1' : 'border-transparent text-3 hover:text-1')}>
              {s ? INITIATIVE_STATUS[s as keyof typeof INITIATIVE_STATUS].label : 'Tất cả'}
              <span className="ml-1.5 tabular-nums text-[11px] text-3">{s ? countBy(s) : all.length}</span>
            </button>
          ))}
        </div>
        <button className="btn btn-primary btn-sm mb-1.5 shrink-0" onClick={() => setOpen(true)}><Plus size={14} /> Mục tiêu mới</button>
      </div>

      {/* grid card kiểu Plane Modules */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        {isLoading && <InitiativeSkeleton />}
        {!isLoading && !list.length && (
          <div className="card max-w-xl">
            <EmptyState artwork="empty" title={filter ? 'Chưa có mục tiêu ở trạng thái này' : 'Chưa có mục tiêu nào'}
              hint={'Mục tiêu gom tiến độ của nhiều project cùng hướng tới một kết quả — ví dụ "Nâng chất lượng đồ án HK2".'}
              action={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Tạo mục tiêu</button>} />
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {list.map(i => <InitiativeCard key={i.id} i={i} members={members ?? []} onPeek={() => setPeekId(i.id)} slug={slug} onDone={refresh} />)}
        </div>
      </div>

      <InitiativeModal slug={slug} initiative={sel} open={open || !!sel} onClose={() => { setOpen(false); setPeekId(null) }}
        members={members ?? []} projects={projects ?? []} onDone={refresh} />
    </div>
  )
}

function InitiativeCard({ slug, i, members, onPeek, onDone }: {
  slug: string; i: Initiative; members: { userId: string; displayName: string }[]; onPeek: () => void; onDone: () => void
}) {
  const st = statusOf(i.status)
  const pct = i.totalItems ? Math.round((i.doneItems / i.totalItems) * 100) : 0
  const owner = members.find(m => m.userId === i.ownerId)
  const R = 9, C = 2 * Math.PI * R
  return (
    <div className="card group flex cursor-pointer flex-col gap-2.5 p-4 transition-colors hover:border-ink-300 dark:hover:border-ink-600" onClick={onPeek}>
      {/* hàng 1: vòng tiến độ + tên + thao tác nhanh — anatomy của Plane module card */}
      <div className="flex items-center gap-3">
        <span className="relative grid size-10 shrink-0 place-items-center" title={`Tiến độ ${pct}%`}>
          <svg viewBox="0 0 24 24" className="size-10 -rotate-90">
            <circle cx="12" cy="12" r={R} fill="none" strokeWidth="2.5" className="stroke-ink-200 dark:stroke-ink-700" />
            <circle cx="12" cy="12" r={R} fill="none" strokeWidth="2.5" strokeLinecap="round"
              stroke={st.color} strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
          </svg>
          <span className="absolute text-[9.5px] font-bold tabular-nums text-1">{pct}%</span>
        </span>
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-1">{i.name}</span>
        <button className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-3 opacity-0 transition-opacity hover:bg-app hover:text-dntu-600 group-hover:opacity-100" title="Xóa mục tiêu"
          onClick={async e => {
            e.stopPropagation()
            try { await tw.deleteApiV1WorkspacesSlugInitiativesIid(slug, i.id); onDone(); toast.ok('Đã xóa mục tiêu.') }
            catch { toast.err('Không xóa được mục tiêu.') }
          }}><Trash2 size={13} /></button>
      </div>
      {/* hàng 2: pill hạn + pill trạng thái + chip lead */}
      <div className="flex flex-wrap items-center gap-2">
        {i.targetDate && (
          <span className="inline-flex h-[22px] items-center gap-1 rounded border border-app bg-surface px-1.5 text-[11px] text-2" title={`Hạn: ${fmtDate(i.targetDate)}`}>
            <CalendarDays size={11} className="text-3" />{shortDate(i.targetDate)}
          </span>
        )}
        <span className="inline-flex h-[22px] items-center gap-1 rounded-md px-2 text-[11px] font-medium" style={{ color: st.color, background: st.color + '1a' }}>
          <st.Icon size={12} />{st.label}
        </span>
        <span className="ml-auto inline-flex h-[22px] w-[22px] items-center justify-center rounded border border-app bg-surface" title={owner ? `Chủ sở hữu: ${owner.displayName}` : 'Chưa có chủ sở hữu'}>
          {owner ? <Avatar name={owner.displayName} size={14} /> : <UserRound size={12} className="text-3" />}
        </span>
      </div>
    </div>
  )
}

function InitiativeSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, k) => (
        <div key={k} className="card space-y-3 p-4">
          <span className="block h-3.5 animate-pulse rounded bg-ink-100 dark:bg-ink-800" style={{ width: `${55 + k * 7}%` }} />
          <span className="block h-2 animate-pulse rounded-full bg-ink-100 dark:bg-ink-800" />
          <span className="flex gap-2"><span className="h-[22px] w-20 animate-pulse rounded bg-ink-100 dark:bg-ink-800" /><span className="h-[22px] w-14 animate-pulse rounded bg-ink-100 dark:bg-ink-800" /></span>
        </div>
      ))}
    </div>
  )
}

const escHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const htmlToText = (h?: string | null) => (h ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim()
const textToHtml = (t: string) => t.trim() ? `<p>${escHtml(t.trim()).replace(/\n/g, '<br/>')}</p>` : ''
const NO_OWNER = '00000000-0000-0000-0000-000000000000'

/** Modal tạo / sửa mục tiêu — tiêu đề + mô tả không viền, hàng chip thuộc tính, (khi sửa) danh sách project. */
function InitiativeModal({ slug, initiative, open, onClose, members, projects, onDone }: {
  slug: string; initiative: Initiative | null; open: boolean; onClose: () => void
  members: { userId: string; displayName: string }[]
  projects: { id: string; name: string; key: string; color: string }[]; onDone: () => void
}) {
  const edit = !!initiative
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [descDirty, setDescDirty] = useState(false)
  const [ownerId, setOwnerId] = useState('')
  const [status, setStatus] = useState('Planned')
  const [targetDate, setTargetDate] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(initiative?.name ?? ''); setDesc(htmlToText(initiative?.descriptionHtml)); setDescDirty(false)
    setOwnerId(initiative?.ownerId ?? ''); setStatus(initiative?.status ?? 'Planned')
    setTargetDate(initiative?.targetDate ? initiative.targetDate.slice(0, 10) : null)
  }, [open, initiative?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const linked = new Set(initiative?.projectIds ?? [])

  async function submit() {
    if (name.trim().length < 2 || busy) return
    setBusy(true)
    try {
      if (initiative) {
        await tw.patchApiV1WorkspacesSlugInitiativesIid(slug, initiative.id, {
          name: name.trim(), status, targetDate: targetDate || undefined, ownerId: ownerId || NO_OWNER,
          ...(descDirty ? { descriptionHtml: textToHtml(desc) } : {}),
        })
        toast.ok('Đã lưu mục tiêu.')
      } else {
        await tw.postApiV1WorkspacesSlugInitiatives(slug, {
          name: name.trim(), descriptionHtml: textToHtml(desc) || undefined,
          ownerId: ownerId || undefined, targetDate: targetDate || undefined,
        })
        toast.ok('Đã tạo mục tiêu.')
      }
      onDone(); onClose()
    } catch { toast.err(edit ? 'Không lưu được mục tiêu.' : 'Không tạo được mục tiêu.') }
    finally { setBusy(false) }
  }

  async function remove() {
    if (!initiative) return
    try { await tw.deleteApiV1WorkspacesSlugInitiativesIid(slug, initiative.id); onDone(); onClose(); toast.ok('Đã xóa mục tiêu.') }
    catch { toast.err('Không xóa được mục tiêu.') }
  }

  async function setLinks(ids: string[]) {
    if (!initiative) return
    try { await tw.putApiV1WorkspacesSlugInitiativesIidProjects(slug, initiative.id, { projectIds: ids }); onDone() }
    catch { toast.err('Không cập nhật được project.') }
  }

  const st = statusOf(status)
  return (
    <Modal open={open} onClose={onClose} size="md" title={null}>
      <div className="-mt-2.5">
        <input className="no-focus-ring block w-full bg-transparent p-0 font-display text-[18px] font-semibold leading-tight text-1 outline-none placeholder:text-ink-300 dark:placeholder:text-ink-600"
          value={name} onChange={e => setName(e.target.value)} placeholder="Tên mục tiêu" autoFocus maxLength={200}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void submit() } }} />
        <textarea className="no-focus-ring mt-0.5 block w-full resize-none bg-transparent text-[13px] leading-snug text-2 outline-none placeholder:text-3" rows={!desc ? 1 : desc.includes('\n') || desc.length > 80 ? 3 : 2}
          value={desc} onChange={e => { setDesc(e.target.value); setDescDirty(true) }} placeholder="Mô tả ngắn — kết quả kỳ vọng, phạm vi…" />
        <div className="mt-3 grid grid-cols-3 gap-2 [&>span]:flex [&>span]:w-full [&_button]:w-full [&_button>svg:last-child]:ml-auto [&_span.group>button]:justify-center [&_span.group>button>svg:last-child]:ml-0">
          <SelectChip compact outline icon={<st.Icon size={14} style={{ color: st.color }} />} label="Trạng thái" value={status} onChange={setStatus} width={190}
            options={Object.entries(INITIATIVE_STATUS).map(([v, x]) => ({ value: v, label: x.label, icon: <x.Icon size={14} style={{ color: x.color }} /> }))} />
          <SelectChip compact outline icon={<UserRound size={14} />} label="Người phụ trách" value={ownerId} onChange={setOwnerId} width={230}
            options={[{ value: '', label: 'Chưa gán', icon: <UserRound size={14} /> },
              ...members.map(m => ({ value: m.userId, label: m.displayName, icon: <Avatar name={m.displayName} size={14} /> }))]} />
          <DateChip variant="outline" icon={<CalendarDays size={13} />} placeholder="Hạn" value={targetDate} onChange={setTargetDate} />
        </div>
        {initiative && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-app pt-3">
            {initiative.projectIds.map(id => {
              const p = projects.find(x => x.id === id)
              if (!p) return null
              return (
                <span key={id} className="inline-flex h-7 items-center gap-1.5 rounded-md bg-app pl-2 pr-1 text-[12.5px] text-1">
                  <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: p.color }} />
                  <Link to={`/${slug}/projects/${id}`} onClick={onClose} className="max-w-[160px] truncate hover:underline">{p.name}</Link>
                  <button type="button" title="Gỡ khỏi mục tiêu" className="rounded p-0.5 text-3 hover:text-dntu-600" onClick={() => setLinks(initiative.projectIds.filter(x => x !== id))}><X size={12} /></button>
                </span>
              )
            })}
            <Dropdown width={230} trigger={<button type="button" className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[12.5px] text-3 transition-colors hover:bg-dntu-50 hover:text-dntu-700 dark:hover:bg-dntu-950"><Plus size={13} /> Project</button>}>
              {close => {
                const rest = projects.filter(p => !linked.has(p.id))
                return rest.length
                  ? rest.map(p => <MenuItem key={p.id} label={p.name} icon={<span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} />} onClick={() => { close(); void setLinks([...initiative.projectIds, p.id]) }} />)
                  : <div className="px-2 py-1.5 text-[12.5px] text-3">Tất cả project đã được gắn.</div>
              }}
            </Dropdown>
          </div>
        )}
      </div>

      <div className="-mx-5 -mb-5 mt-4 flex items-center gap-2 border-t border-app px-5 py-2">
        {edit ? <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12.5px] text-3 transition-colors hover:bg-dntu-50 hover:text-dntu-700 dark:hover:bg-dntu-950" onClick={remove}><Trash2 size={13} /> Xóa</button> : null}
        <span className="flex-1" />
        <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Hủy</button>
        <button type="button" className="btn btn-primary btn-sm" disabled={busy || name.trim().length < 2} onClick={submit}><Check size={14} /> {edit ? 'Lưu' : 'Tạo mục tiêu'}</button>
      </div>
    </Modal>
  )
}
