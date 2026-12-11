import { useState } from 'react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams, Link } from 'react-router-dom'
import { Archive, CalendarDays, Check, ChevronDown, CircleCheck, CircleDashed, Clock, Compass, FolderKanban, Plus, Trash2, UserRound, X } from 'lucide-react'
import { Avatar, Dropdown, EmptyState, Field, MenuItem, Modal, ModalFooter, toast, cx } from '../components/ui'
import { fmtDate } from '../lib/utils'
import type { Initiative, ProjectProgress } from '../lib/types'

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
      <div className="shrink-0 border-b border-app bg-surface px-4 pb-3 pt-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="flex items-center gap-2 font-display text-[17px] font-bold text-1"><Compass size={18} className="text-dntu-600" /> Mục tiêu</h1>
          {!isLoading && !!all.length && <span className="text-[12px] tabular-nums text-3">{all.length} mục tiêu</span>}
          <div className="flex-1" />
          <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Mục tiêu mới</button>
        </div>
        <div role="tablist" className="mt-2.5 flex items-center gap-4 overflow-x-auto sm:gap-5">
          {FILTERS.map(s => (
            <button key={s || 'all'} type="button" role="tab" aria-selected={filter === s} onClick={() => setFilter(s)}
              className={cx('-mb-px shrink-0 border-b-2 pb-2 text-[13px] font-medium transition-colors',
                filter === s ? 'border-dntu-600 text-1' : 'border-transparent text-3 hover:text-1')}>
              {s ? INITIATIVE_STATUS[s as keyof typeof INITIATIVE_STATUS].label : 'Tất cả'}
              <span className="ml-1.5 tabular-nums text-[11px] text-3">{s ? countBy(s) : all.length}</span>
            </button>
          ))}
        </div>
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

      {/* peek overview — panel trượt từ phải, kiểu Plane */}
      {sel && (
        <InitiativePeek slug={slug} i={sel} projects={projects ?? []} members={members ?? []}
          onClose={() => setPeekId(null)} onDone={refresh} />
      )}

      <InitiativeModal slug={slug} open={open} onClose={() => setOpen(false)} members={members ?? []} onDone={refresh} />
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

function InitiativePeek({ slug, i, projects, members, onClose, onDone }: {
  slug: string; i: Initiative
  projects: { id: string; name: string; key: string; color: string }[]
  members: { userId: string; displayName: string }[]
  onClose: () => void; onDone: () => void
}) {
  const [picking, setPicking] = useState(false)
  const { data: detail, refetch: refetchDetail } = useQuery({
    queryKey: ['initiative', i.id],
    queryFn: () => tw.getApiV1WorkspacesSlugInitiativesIid(slug, i.id),
  })
  const linked = new Set(i.projectIds)
  const st = statusOf(i.status)
  const pct = i.totalItems ? Math.round((i.doneItems / i.totalItems) * 100) : 0

  return (
    <>
      <div className="fixed inset-0 z-40 bg-ink-950/25" onClick={onClose} />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[480px] flex-col border-l border-app bg-surface shadow-2xl">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-app px-4">
          <span className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[12.5px] font-medium" style={{ color: st.color, background: st.color + '1a' }}>
            <st.Icon size={14} />{st.label}
          </span>
          <div className="flex-1" />
          <StatusDropdown slug={slug} i={i} onDone={onDone} />
          <button className="flex h-7 w-7 items-center justify-center rounded-md text-3 hover:bg-app hover:text-1" aria-label="Đóng" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <h2 className="font-display text-[20px] font-semibold leading-snug text-1">{i.name}</h2>

          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-3">Tiến độ gộp</span>
              <span className="text-[12px] font-semibold tabular-nums text-1">{pct}%<span className="ml-1.5 font-medium text-3">{i.doneItems}/{i.totalItems} việc</span></span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-200 dark:bg-ink-700">
              <div className="h-full rounded-full bg-dntu-600 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {/* thuộc tính */}
          <dl className="mt-5 space-y-3 border-y border-app py-4 text-[13px]">
            <div className="flex min-h-7 items-center gap-2">
              <dt className="flex w-[96px] shrink-0 items-center gap-2 text-2"><UserRound size={14} className="text-3" />Chủ sở hữu</dt>
              <dd className="min-w-0 flex-1"><OwnerDropdown slug={slug} i={i} members={members} onDone={onDone} /></dd>
            </div>
            <div className="flex min-h-7 items-center gap-2">
              <dt className="flex w-[96px] shrink-0 items-center gap-2 text-2"><CalendarDays size={14} className="text-3" />Hạn</dt>
              <dd className="min-w-0 flex-1 text-1">
                {i.targetDate ? fmtDate(i.targetDate) : <span className="inline-flex h-7 items-center rounded-md bg-app px-2 text-3">Chưa đặt</span>}
              </dd>
            </div>
            <div className="flex min-h-7 items-center gap-2">
              <dt className="flex w-[96px] shrink-0 items-center gap-2 text-2"><FolderKanban size={14} className="text-3" />Project</dt>
              <dd className="min-w-0 flex-1 font-medium tabular-nums text-1">{i.projectIds.length}</dd>
            </div>
          </dl>

          {i.descriptionHtml && <div className="rich-text mt-4 text-[13.5px] leading-[1.7] text-2" dangerouslySetInnerHTML={{ __html: i.descriptionHtml }} />}

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-3">Project trong mục tiêu</span>
              {!picking && <button className="text-[12px] font-medium text-dntu-600 hover:underline" onClick={() => setPicking(true)}><Plus size={12} className="inline" /> Gắn project</button>}
            </div>
            {picking && (
              <ProjectPicker className="mb-2" projects={projects.filter(p => !linked.has(p.id))}
                onPick={async pid2 => { await tw.putApiV1WorkspacesSlugInitiativesIidProjects(slug, i.id, { projectIds: [...i.projectIds, pid2] }); setPicking(false); onDone(); refetchDetail() }}
                onClose={() => setPicking(false)} />
            )}
            {!detail && <div className="h-16 animate-pulse rounded-md bg-ink-100 dark:bg-ink-800" />}
            {detail?.projects?.length ? (
              <ul className="space-y-1.5">
                {detail.projects.map((p: ProjectProgress) => {
                  const pp = p.total ? Math.round((p.done / p.total) * 100) : 0
                  return (
                    <li key={p.projectId}>
                      <Link to={`/${slug}/projects/${p.projectId}`} onClick={onClose} className="flex items-center gap-3 rounded-md border border-app bg-surface px-3 py-2 transition-colors hover:border-ink-300 dark:hover:border-ink-600">
                        <span className="flex h-6 w-8 shrink-0 items-center justify-center rounded-[5px] font-mono text-[9px] font-bold text-white" style={{ background: p.color }}>{p.key.slice(0, 3)}</span>
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-1">{p.name}</span>
                        <span className="hidden w-24 sm:block">
                          <span className="block h-1.5 overflow-hidden rounded-full bg-ink-200 dark:bg-ink-700"><span className="block h-full rounded-full" style={{ width: `${pp}%`, background: p.color }} /></span>
                        </span>
                        <span className="shrink-0 text-[11.5px] tabular-nums text-3">{pp}%</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ) : detail && <p className="text-[12.5px] text-3">Chưa gắn project nào.</p>}
          </div>
        </div>
      </aside>
    </>
  )
}

/** Dropdown trạng thái kiểu menu — icon màu + nhãn + tick. */
function StatusDropdown({ slug, i, onDone }: { slug: string; i: Initiative; onDone: () => void }) {
  const st = statusOf(i.status)
  const change = async (v: string) => {
    if (v === i.status) return
    try { await tw.patchApiV1WorkspacesSlugInitiativesIid(slug, i.id, { status: v }); onDone() }
    catch { toast.err('Không đổi được trạng thái.') }
  }
  return (
    <Dropdown align="right" width={200} trigger={
      <button className="inline-flex h-7 items-center gap-1.5 rounded-md border border-app bg-surface px-2 text-[12.5px] font-medium text-1 transition-colors hover:bg-app">
        <st.Icon size={14} style={{ color: st.color }} /> {st.label} <ChevronDown size={12} className="opacity-60" />
      </button>
    }>
      {close => (
        <div className="p-1">
          {Object.entries(INITIATIVE_STATUS).map(([v, s]) => (
            <MenuItem key={v} label={s.label}
              icon={<s.Icon size={14} style={{ color: s.color }} />}
              onClick={() => { close(); change(v) }} />
          ))}
        </div>
      )}
    </Dropdown>
  )
}

function OwnerDropdown({ slug, i, members, onDone }: { slug: string; i: Initiative; members: { userId: string; displayName: string }[]; onDone: () => void }) {
  const change = async (ownerId: string) => {
    try { await tw.patchApiV1WorkspacesSlugInitiativesIid(slug, i.id, { ownerId: ownerId || '00000000-0000-0000-0000-000000000000' }); onDone() }
    catch { toast.err('Không đổi được chủ sở hữu.') }
  }
  return (
    <Dropdown align="right" width={210} trigger={
      <button className="inline-flex min-w-0 items-center gap-1.5 text-[13px] text-1 transition-colors hover:text-dntu-600">
        {i.ownerName ? <><Avatar name={i.ownerName} size={16} /><span className="truncate">{i.ownerName}</span></> : <span className="inline-flex h-7 items-center rounded-md bg-app px-2 text-3">Chưa gán</span>}
        <ChevronDown size={11} className="shrink-0 opacity-60" />
      </button>
    }>
      {close => (
        <div className="p-1">
          <MenuItem label="— Chưa gán —" onClick={() => { close(); change('') }} />
          {members.map(m => (
            <MenuItem key={m.userId} label={m.displayName}
              icon={<Avatar name={m.displayName} size={14} />}
              onClick={() => { close(); change(m.userId) }} />
          ))}
        </div>
      )}
    </Dropdown>
  )
}

function ProjectPicker({ className, projects, onPick, onClose }: { className?: string; projects: { id: string; name: string; key: string; color: string }[]; onPick: (id: string) => void; onClose: () => void }) {
  if (!projects.length) return <div className={cx('flex items-center gap-2 text-[12.5px] text-3', className)}>Tất cả project đã được gắn. <button className="text-1 underline" onClick={onClose}>Đóng</button></div>
  return (
    <div className={cx('flex flex-wrap items-center gap-2', className)}>
      {projects.map(p => (
        <button key={p.id} className="chip border border-app text-[12px] text-2 hover:bg-app hover:text-1" onClick={() => onPick(p.id)}>
          <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}
        </button>
      ))}
      <button className="text-3 hover:text-1" onClick={onClose}><X size={14} /></button>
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

function InitiativeModal({ slug, open, onClose, members, onDone }: {
  slug: string; open: boolean; onClose: () => void
  members: { userId: string; displayName: string }[]; onDone: () => void
}) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugInitiatives(slug, {
        name: name.trim(), descriptionHtml: desc.trim() ? `<p>${desc.trim()}</p>` : undefined,
        ownerId: ownerId || undefined, targetDate: targetDate || undefined,
      })
      setName(''); setDesc(''); setOwnerId(''); setTargetDate('')
      onDone(); onClose(); toast.ok('Đã tạo mục tiêu.')
    } catch { toast.err('Không tạo được mục tiêu.') }
    finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Mục tiêu mới" description="Mục tiêu gom tiến độ của nhiều project cùng hướng tới một kết quả lớn.">
      <div className="space-y-4">
        <Field label="Tên mục tiêu"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Ví dụ: Tăng chất lượng đồ án tốt nghiệp" autoFocus /></Field>
        <Field label="Mô tả" optional><textarea className="input" rows={2} value={desc} onChange={e => setDesc(e.target.value)} placeholder="Kết quả kỳ vọng, phạm vi…" /></Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Người phụ trách" optional>
            <select className="input" value={ownerId} onChange={e => setOwnerId(e.target.value)}>
              <option value="">— Chưa gán —</option>
              {members.map(m => <option key={m.userId} value={m.userId}>{m.displayName}</option>)}
            </select>
          </Field>
          <Field label="Hạn mục tiêu" optional><input type="date" className="input" value={targetDate} onChange={e => setTargetDate(e.target.value)} /></Field>
        </div>
      </div>
      <ModalFooter>
        <button className="btn btn-outline" onClick={onClose}>Hủy</button>
        <button className="btn btn-primary" disabled={busy || name.trim().length < 2} onClick={submit}><Check size={14} /> Tạo mục tiêu</button>
      </ModalFooter>
    </Modal>
  )
}
