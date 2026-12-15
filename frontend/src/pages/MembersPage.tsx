import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronDown, MailPlus, Plus, Trash2, UserMinus, X } from 'lucide-react'
import { useWorkspace } from '../stores/workspace'
import { useAuth } from '../stores/auth'
import { Avatar, Confirm, Dropdown, Modal, ModalFooter, toast } from '../components/ui'
import { timeAgo } from '../lib/utils'
import type { MemberInfo } from '../lib/types'

export function MembersPage() {
  const { slug = '' } = useParams()
  const { current } = useWorkspace()
  const { me } = useAuth()
  const { data: members, refetch } = useQuery({ queryKey: ['ws-members', slug], queryFn: () => tw.getApiV1WorkspacesSlugMembers(slug) })
  const { data: invites, refetch: refetchInvites } = useQuery({ queryKey: ['ws-invites', slug], queryFn: () => tw.getApiV1WorkspacesSlugInvites(slug) })
  const [inviteOpen, setInviteOpen] = useState(false)
  const [kick, setKick] = useState<MemberInfo | null>(null)
  const isAdmin = current?.role === 'Owner' || current?.role === 'Admin'

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-1">Thành viên workspace</h1>
          <p className="text-sm text-2">{members?.length ?? 0} thành viên · {current?.name}</p>
        </div>
        {isAdmin && <button className="btn btn-primary btn-sm" onClick={() => setInviteOpen(true)}><MailPlus size={14} /> Mời thành viên</button>}
      </div>

      {!!invites?.length && (
        <div className="card mb-6 p-5">
          <h2 className="mb-3 text-[14px] font-bold text-1">Lời mời đang chờ ({invites.length})</h2>
          {invites.map(i => (
            <div key={i.id} className="flex items-center gap-3 border-b border-app py-2 last:border-0">
              <span className="chip shrink-0 whitespace-nowrap bg-amber-100 text-amber-700" style={{ background: '#fdf3d8', color: '#92680a' }}>Chờ chấp nhận</span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-2">{i.email}</span>
              <span className="shrink-0 whitespace-nowrap text-[11px] text-3">hết hạn {timeAgo(i.expiresAt).replace('trước', 'nữa')}</span>
              {isAdmin && <button className="text-3 hover:text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugInvitesInviteId(slug, i.id); refetchInvites() }}><Trash2 size={13} /></button>}
            </div>
          ))}
        </div>
      )}

      <div className="card p-5">
        {members?.map(m => (
          <div key={m.id} className="flex items-center gap-3 border-b border-app py-2.5 last:border-0">
            <Avatar name={m.displayName} src={m.avatarUrl} size={34} />
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-1">{m.displayName} {m.userId === me?.id && <span className="text-xs font-normal text-3">(bạn)</span>}</div>
              <div className="text-xs text-3">{m.email}</div>
            </div>
            {isAdmin && m.role !== 'Owner' ? (
              <select className="input w-auto py-1 text-xs" value={m.role}
                onChange={async e => { try { await tw.patchApiV1WorkspacesSlugMembersMemberId(slug, m.id, { role: e.target.value }); refetch() } catch (err: any) { toast.err(err.message ?? 'Không đổi được vai trò.') } }}>
                <option value="Admin">Quản trị</option><option value="Member">Thành viên</option><option value="Guest">Khách</option>
              </select>
            ) : (
              <span className="chip bg-ink-100 text-2 dark:bg-ink-800">{m.role === 'Owner' ? 'Chủ sở hữu' : m.role === 'Admin' ? 'Quản trị' : m.role === 'Member' ? 'Thành viên' : 'Khách'}</span>
            )}
            {isAdmin && m.role !== 'Owner' && m.userId !== me?.id && (
              <button className="text-3 hover:text-dntu-600" onClick={() => setKick(m)}><Trash2 size={14} /></button>
            )}
          </div>
        ))}
      </div>

      {current?.role !== 'Owner' && (
        <button className="btn btn-outline btn-sm mt-6 text-dntu-600" onClick={async () => {
          if (!confirm('Rời khỏi workspace này?')) return
          await tw.postApiV1WorkspacesSlugLeave(slug)
          location.href = '/'
        }}>Rời workspace</button>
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
