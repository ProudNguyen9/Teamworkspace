import { useMemo, useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronDown, Crown, Eye, LogOut, MailPlus, Plus, Search, ShieldCheck, Trash2, User, UserMinus, X, type LucideIcon } from 'lucide-react'
import { useWorkspace } from '../stores/workspace'
import { useAuth } from '../stores/auth'
import { Avatar, Confirm, Dropdown, EmptyState, Modal, ModalFooter, Spinner, toast, cx } from '../components/ui'
import { fmtDate, timeAgo } from '../lib/utils'
import type { MemberInfo } from '../lib/types'

const ROLE_META: Record<string, { label: string; Icon: LucideIcon; color: string }> = {
  Owner: { label: 'Chủ sở hữu', Icon: Crown, color: '#ab1f24' },
  Admin: { label: 'Quản trị', Icon: ShieldCheck, color: '#0e7490' },
  Member: { label: 'Thành viên', Icon: User, color: '#5d9cec' },
  Guest: { label: 'Khách', Icon: Eye, color: '#f5a524' },
}
const roleOf = (r: string) => ROLE_META[r] ?? ROLE_META.Member

function RoleBadge({ role }: { role: string }) {
  const m = roleOf(role)
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium" style={{ color: m.color, background: `color-mix(in srgb, ${m.color} 11%, transparent)` }}>
      <m.Icon size={13} strokeWidth={2} />{m.label}
    </span>
  )
}

export function MembersPage() {
  const { slug = '' } = useParams()
  const { current } = useWorkspace()
  const { me } = useAuth()
  const { data: members, isLoading, refetch } = useQuery({ queryKey: ['ws-members', slug], queryFn: () => tw.getApiV1WorkspacesSlugMembers(slug) })
  const { data: invites, refetch: refetchInvites } = useQuery({ queryKey: ['ws-invites', slug], queryFn: () => tw.getApiV1WorkspacesSlugInvites(slug) })
  const [inviteOpen, setInviteOpen] = useState(false)
  const [kick, setKick] = useState<MemberInfo | null>(null)
  const [tab, setTab] = useState('all')
  const [text, setText] = useState('')
  const isAdmin = current?.role === 'Owner' || current?.role === 'Admin'

  const all = members ?? []
  const count = (r: string) => all.filter(m => m.role === r).length
  const needle = text.trim().toLowerCase()
  const rows = useMemo(() => all
    .filter(m => (tab === 'all' || m.role === tab) && (!needle || m.displayName.toLowerCase().includes(needle) || m.email.toLowerCase().includes(needle)))
    .sort((a, b) => ['Owner', 'Admin', 'Member', 'Guest'].indexOf(a.role) - ['Owner', 'Admin', 'Member', 'Guest'].indexOf(b.role) || a.displayName.localeCompare(b.displayName, 'vi')),
  [all, tab, needle])
  const pending = invites ?? []
  const TABS = [
    { value: 'all', label: 'Tất cả', n: all.length }, { value: 'Admin', label: 'Quản trị', n: count('Admin') + count('Owner') },
    { value: 'Member', label: 'Thành viên', n: count('Member') }, { value: 'Guest', label: 'Khách', n: count('Guest') },
    ...(isAdmin || pending.length ? [{ value: 'invites', label: 'Lời mời', n: pending.length }] : []),
  ]
  const shown = tab === 'Admin' ? all.filter(m => (m.role === 'Admin' || m.role === 'Owner') && (!needle || m.displayName.toLowerCase().includes(needle) || m.email.toLowerCase().includes(needle))) : rows

  async function changeRole(m: MemberInfo, role: string) {
    try { await tw.patchApiV1WorkspacesSlugMembersMemberId(slug, m.id, { role }); refetch(); toast.ok(`Đã đổi vai trò của ${m.displayName}.`) }
    catch (err: any) { toast.err(err.message ?? 'Không đổi được vai trò.') }
  }

  if (isLoading) return <div className="flex h-full items-center justify-center"><Spinner size={26} /></div>

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 pb-14 pt-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-1">Thành viên</h1>
          <p className="mt-0.5 text-[13px] text-3">{all.length} người trong <b className="font-semibold text-1">{current?.name}</b>. Quản lý vai trò và lời mời tham gia.</p>
        </div>
        {isAdmin && <button className="btn btn-primary btn-sm" onClick={() => setInviteOpen(true)}><MailPlus size={14} /> Mời thành viên</button>}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-app">
        <div role="tablist" className="flex min-w-0 items-center gap-5 overflow-x-auto">
          {TABS.map(t => (
            <button key={t.value} type="button" role="tab" aria-selected={tab === t.value} onClick={() => setTab(t.value)}
              className={cx('inline-flex shrink-0 items-center gap-1.5 border-b-2 pb-2 pt-1 text-[13px] font-medium transition-colors', tab === t.value ? 'border-dntu-600 text-1' : 'border-transparent text-2 hover:text-1')}>
              {t.label}<span className="text-[12px] tabular-nums text-2">{t.n}</span>
            </button>
          ))}
        </div>
        {tab !== 'invites' && (
          <label className="relative mb-1.5 ml-auto w-full sm:w-[260px]">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-2" />
            <input value={text} onChange={e => setText(e.target.value)} placeholder="Tìm theo tên hoặc email…" className="input h-8 py-0 pl-8 pr-7 text-[13px]" />
            {text && <button type="button" aria-label="Xóa tìm kiếm" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-2 hover:text-1" onClick={() => setText('')}><X size={12} /></button>}
          </label>
        )}
      </div>

      {tab !== 'invites' ? (
        <div className="card overflow-hidden" style={{ borderRadius: 6 }}>
          <div className="hidden grid-cols-[minmax(0,1fr)_170px_130px_36px] items-center gap-4 border-b border-dntu-700 bg-dntu-600 px-4 py-2 text-[11.5px] font-semibold uppercase tracking-wide text-white sm:grid">
            <span>Thành viên</span><span>Vai trò</span><span>Tham gia</span><span />
          </div>
          {shown.map(m => {
            const self = m.userId === me?.id
            const editable = isAdmin && m.role !== 'Owner'
            return (
              <div key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-app px-4 py-3 transition-colors last:border-0 hover:bg-dntu-50 sm:grid-cols-[minmax(0,1fr)_170px_130px_36px] dark:hover:bg-dntu-950">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={m.displayName} src={m.avatarUrl} size={36} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-1"><span className="truncate">{m.displayName}</span>{self && <span className="shrink-0 rounded bg-dntu-50 px-1.5 py-px text-[10.5px] font-semibold text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200">Bạn</span>}</div>
                    <div className="truncate text-[12.5px] text-2">{m.email}</div>
                  </div>
                </div>
                <div>
                  {editable ? (
                    <Dropdown width={250} trigger={
                      <button type="button" className="inline-flex h-7 items-center gap-1.5 rounded-md border border-app px-2 text-[12.5px] font-medium transition-colors hover:bg-app" style={{ color: roleOf(m.role).color }}>
                        {(() => { const R = roleOf(m.role).Icon; return <R size={13} strokeWidth={2} /> })()}{roleOf(m.role).label}<ChevronDown size={13} className="text-2" />
                      </button>}>
                      {close => ROLES.map(x => (
                        <button type="button" key={x.value} onClick={() => { close(); if (x.value !== m.role) void changeRole(m, x.value) }}
                          className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950">
                          <span className="mt-0.5 flex w-[14px] justify-center">{x.value === m.role && <Check size={14} className="text-dntu-600" />}</span>
                          <span><span className="block text-[13px] font-medium text-1">{x.label}</span><span className="block text-[12px] text-2">{x.hint}</span></span>
                        </button>
                      ))}
                    </Dropdown>
                  ) : <RoleBadge role={m.role} />}
                </div>
                <div className="hidden text-[12.5px] text-2 sm:block" title={fmtDate(m.joinedAt)}>{timeAgo(m.joinedAt)}</div>
                <div className="flex justify-end">
                  {editable && !self && <button className="rounded p-1.5 text-2 transition-colors hover:bg-dntu-50 hover:text-dntu-600 dark:hover:bg-dntu-950" title="Xóa khỏi workspace" onClick={() => setKick(m)}><Trash2 size={14} /></button>}
                </div>
              </div>
            )
          })}
          {!shown.length && <EmptyState title="Không tìm thấy thành viên" hint={needle ? 'Thử từ khóa khác hoặc bỏ bộ lọc vai trò.' : 'Chưa có thành viên nào ở nhóm này.'} />}
        </div>
      ) : (
        <div className="card overflow-hidden" style={{ borderRadius: 6 }}>
          {pending.map(i => (
            <div key={i.id} className="flex items-center gap-3 border-b border-app px-4 py-3 last:border-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-dntu-50 text-dntu-700 dark:bg-dntu-950"><MailPlus size={16} /></span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold text-1">{i.email}</div>
                <div className="text-[12.5px] text-2">Mời bởi {i.invitedByName} · hết hạn {timeAgo(i.expiresAt).replace('trước', 'nữa')}</div>
              </div>
              <RoleBadge role={i.role} />
              <span className="hidden shrink-0 rounded-md bg-[#fdf3d8] px-2 py-1 text-[11.5px] font-semibold text-[#92680a] sm:inline">Chờ chấp nhận</span>
              {isAdmin && <button className="rounded p-1.5 text-2 transition-colors hover:bg-dntu-50 hover:text-dntu-600 dark:hover:bg-dntu-950" title="Thu hồi lời mời" onClick={async () => { await tw.deleteApiV1WorkspacesSlugInvitesInviteId(slug, i.id); refetchInvites(); toast.ok('Đã thu hồi lời mời.') }}><Trash2 size={14} /></button>}
            </div>
          ))}
          {!pending.length && <EmptyState title="Không có lời mời nào đang chờ" hint="Bấm “Mời thành viên” để thêm bạn cùng nhóm hoặc giảng viên." />}
        </div>
      )}

      {current?.role !== 'Owner' && (
        <div className="mt-6 flex items-center justify-between rounded-md border border-app px-4 py-3" style={{ borderRadius: 6 }}>
          <div><div className="text-[13.5px] font-semibold text-1">Rời workspace</div><div className="text-[12.5px] text-2">Bạn sẽ mất quyền truy cập mọi project trong workspace này.</div></div>
          <button className="btn btn-outline btn-sm text-dntu-600" onClick={async () => {
            if (!confirm('Rời khỏi workspace này?')) return
            await tw.postApiV1WorkspacesSlugLeave(slug)
            location.href = '/'
          }}><LogOut size={13} /> Rời workspace</button>
        </div>
      )}

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} slug={slug!} onDone={refetchInvites} />
      <Confirm open={!!kick} onClose={() => setKick(null)} title="Xóa thành viên khỏi workspace?" confirmLabel="Xóa thành viên" icon={<UserMinus size={18} strokeWidth={1.9} />}
        message={`${kick?.displayName} sẽ mất quyền truy cập workspace và mọi project bên trong.`}
        onConfirm={async () => { await tw.deleteApiV1WorkspacesSlugMembersMemberId(slug, kick!.id); refetch(); toast.ok('Đã xóa thành viên.') }} />
    </div>
  )
}

const ROLES = [
  { value: 'Member', label: 'Thành viên', hint: 'Tạo và sửa công việc trong project được tham gia' },
  { value: 'Admin', label: 'Quản trị', hint: 'Toàn quyền workspace: thành viên, cài đặt, project' },
  { value: 'Guest', label: 'Khách', hint: 'Chỉ xem — phù hợp giảng viên phản biện, đối tác' },
]

function InviteModal({ open, onClose, slug, onDone }: { open: boolean; onClose: () => void; slug: string; onDone: () => void }) {
  const [rows, setRows] = useState([{ email: '', role: 'Member' }])
  const [busy, setBusy] = useState(false)
  const valid = rows.filter(r => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim()))
  const setRow = (i: number, patch: Partial<{ email: string; role: string }>) => setRows(rs => rs.map((r, j) => j === i ? { ...r, ...patch } : r))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid.length) return
    setBusy(true)
    const failed: { email: string; role: string }[] = []
    let sent = 0
    for (const r of valid) {
      try { await tw.postApiV1WorkspacesSlugInvites(slug, { email: r.email.trim(), role: r.role }); sent++ }
      catch (err: any) { failed.push(r); toast.err(`${r.email.trim()}: ${err.message ?? 'không gửi được lời mời.'}`) }
    }
    setBusy(false)
    if (sent) { toast.ok(sent === 1 ? `Đã gửi lời mời tới ${valid.find(r => !failed.includes(r))?.email.trim()}.` : `Đã gửi ${sent} lời mời.`); onDone() }
    if (failed.length) setRows(failed)
    else { setRows([{ email: '', role: 'Member' }]); onClose() }
  }

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Mời cộng tác"
      description="Mời bạn cùng nhóm, giảng viên hướng dẫn vào workspace. Người đã có tài khoản nhận thông báo trong app và email.">
      <form onSubmit={submit}>
        <div className="space-y-2">
          {rows.map((r, i) => {
            const role = ROLES.find(x => x.value === r.role)!
            return (
              <div key={i} className="group flex items-center gap-2">
                <input className="input h-9 min-w-0 flex-1" type="email" value={r.email} onChange={e => setRow(i, { email: e.target.value })} placeholder="ten.sinhvien@dntu.edu.vn" autoFocus={i === rows.length - 1} />
                <Dropdown align="right" width={280} trigger={
                  <button type="button" className="inline-flex h-9 w-[104px] items-center justify-between gap-1 rounded-md border border-app bg-surface px-2.5 text-[13px] text-1 transition-colors hover:bg-app sm:w-[132px]">
                    {role.label}<ChevronDown size={14} className="text-3" />
                  </button>}>
                  {close => ROLES.map(x => (
                    <button type="button" key={x.value} onClick={() => { close(); setRow(i, { role: x.value }) }}
                      className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950">
                      <span className="mt-0.5 flex w-[14px] justify-center">{x.value === r.role && <Check size={14} className="text-dntu-600" />}</span>
                      <span><span className="block text-[13px] font-medium text-1">{x.label}</span><span className="block text-[12px] text-3">{x.hint}</span></span>
                    </button>
                  ))}
                </Dropdown>
                <button type="button" title="Bỏ dòng này" disabled={rows.length === 1} onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}
                  className="inline-flex h-9 w-8 items-center justify-center rounded-md text-3 transition-colors hover:bg-app hover:text-dntu-600 disabled:invisible"><X size={15} /></button>
              </div>
            )
          })}
        </div>
        <ModalFooter left={
          <button type="button" className="inline-flex items-center gap-1 text-[13px] font-medium text-dntu-600 hover:underline disabled:opacity-40" disabled={rows.length >= 10}
            onClick={() => setRows(rs => [...rs, { email: '', role: rs[rs.length - 1]?.role ?? 'Member' }])}><Plus size={14} /> Thêm email</button>
        }>
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={busy || !valid.length}><MailPlus size={14} /> {busy ? 'Đang gửi…' : valid.length > 1 ? `Gửi ${valid.length} lời mời` : 'Gửi lời mời'}</button>
        </ModalFooter>
      </form>
    </Modal>
  )
}
