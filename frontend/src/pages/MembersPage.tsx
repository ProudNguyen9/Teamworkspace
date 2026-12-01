import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Copy, MailPlus, Trash2 } from 'lucide-react'
import { del, get, patch, post } from '../lib/api'
import { useWorkspace } from '../stores/workspace'
import { useAuth } from '../stores/auth'
import { Avatar, Confirm, Modal, toast } from '../components/ui'
import { timeAgo } from '../lib/utils'
import type { MemberInfo, InviteInfo } from '../lib/types'

export function MembersPage() {
  const { slug } = useParams()
  const { current } = useWorkspace()
  const { me } = useAuth()
  const { data: members, refetch } = useQuery({ queryKey: ['ws-members', slug], queryFn: () => get<MemberInfo[]>(`/api/v1/workspaces/${slug}/members`) })
  const { data: invites, refetch: refetchInvites } = useQuery({ queryKey: ['ws-invites', slug], queryFn: () => get<InviteInfo[]>(`/api/v1/workspaces/${slug}/invites`) })
  const [inviteOpen, setInviteOpen] = useState(false)
  const [kick, setKick] = useState<MemberInfo | null>(null)
  const isAdmin = current?.role === 'Owner' || current?.role === 'Admin'

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <div className="mb-6 flex items-center justify-between">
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
              <span className="chip bg-amber-100 text-amber-700" style={{ background: '#fdf3d8', color: '#92680a' }}>Chờ chấp nhận</span>
              <span className="flex-1 text-[13px] text-2">{i.email}</span>
              <span className="text-[11px] text-3">hết hạn {timeAgo(i.expiresAt).replace('trước', 'nữa')}</span>
              {isAdmin && <button className="text-3 hover:text-dntu-600" onClick={async () => { await del(`/api/v1/workspaces/${slug}/invites/${i.id}`); refetchInvites() }}><Trash2 size={13} /></button>}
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
                onChange={async e => { await patch(`/api/v1/workspaces/${slug}/members/${m.id}`, { role: e.target.value }); refetch() }}>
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
          await post(`/api/v1/workspaces/${slug}/leave`)
          location.href = '/'
        }}>Rời workspace</button>
      )}

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} slug={slug!} onDone={refetchInvites} />
      <Confirm open={!!kick} onClose={() => setKick(null)} title="Xóa thành viên?"
        message={`${kick?.displayName} sẽ mất quyền truy cập workspace và mọi project bên trong.`}
        onConfirm={async () => { await del(`/api/v1/workspaces/${slug}/members/${kick!.id}`); refetch(); toast.ok('Đã xóa thành viên.') }} />
    </div>
  )
}

function InviteModal({ open, onClose, slug, onDone }: { open: boolean; onClose: () => void; slug: string; onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('Member')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await post(`/api/v1/workspaces/${slug}/invites`, { email: email.trim(), role })
      toast.ok(`Đã gửi lời mời tới ${email.trim()}.`)
      setEmail('')
      onDone(); onClose()
    } catch (err: any) { toast.err(err.message ?? 'Không gửi được lời mời.') }
    finally { setBusy(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Mời thành viên mới">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Email</span>
          <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="ban.be@dntu.edu.vn" required autoFocus />
          <span className="mt-1 flex items-center gap-1 text-xs text-3"><Copy size={10} /> Nếu đã có tài khoản, họ nhận được thông báo trong app + email.</span>
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-2">Vai trò</span>
          <select className="input" value={role} onChange={e => setRole(e.target.value)}>
            <option value="Member">Thành viên — tạo và sửa công việc</option>
            <option value="Admin">Quản trị — toàn quyền workspace</option>
            <option value="Guest">Khách — chỉ xem</option>
          </select>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={busy || !email.includes('@')}>{busy ? 'Đang gửi…' : 'Gửi lời mời'}</button>
        </div>
      </form>
    </Modal>
  )
}
