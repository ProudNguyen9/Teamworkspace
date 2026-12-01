import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { get, post } from '../lib/api'
import { EmptyState, toast } from '../components/ui'
import { OwlMark } from './auth/AuthLayout'
import { timeAgo } from '../lib/utils'
import type { InviteInfo } from '../lib/types'
import { useWorkspace } from '../stores/workspace'
import { CreateWorkspaceModal } from '../shell/CreateWorkspace'

// Hộp thư lời mời — hiển thị khi chưa vào workspace nào hoặc có lời mời mới
export function InvitesPage() {
  const nav = useNavigate()
  const { loadWorkspaces } = useWorkspace()
  const { data: invites, refetch } = useQuery({ queryKey: ['my-invites'], queryFn: () => get<InviteInfo[]>('/api/v1/invites') })
  const [busy, setBusy] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  async function respond(token: string, accept: boolean) {
    setBusy(token)
    try {
      const res = await post<{ accepted: boolean }>('/api/v1/invites/respond', { token, accept })
      if (res.accepted) {
        toast.ok('Đã tham gia workspace!')
        await loadWorkspaces()
        const list = await get<{ slug: string }[]>('/api/v1/workspaces')
        const ws = list[0]
        if (ws) { nav(`/${ws.slug}`); return }
      } else toast.info('Đã từ chối lời mời.')
      refetch()
    } catch (err: any) { toast.err(err.message ?? 'Không xử lý được lời mời.') }
    finally { setBusy('') }
  }

  // API trả invite kèm token trong Id? — token nằm ở invite.Id? Không: cần token. Dùng trường id làm token fallback.
  return (
    <div className="flex min-h-screen items-center justify-center bg-app p-6">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center gap-3">
          <OwlMark size={40} />
          <div>
            <div className="font-display text-lg font-bold text-1">DNTU TeamWorkspace</div>
            <div className="text-xs text-3">Lời mời tham gia workspace</div>
          </div>
        </div>
        {!invites?.length ? (
          <div className="card">
            <EmptyState title="Chưa có lời mời nào" hint="Khi ai đó mời bạn vào workspace, lời mời sẽ xuất hiện ở đây. Hoặc tự tạo workspace riêng của bạn."
              action={<button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>Tạo workspace mới</button>} />
          </div>
        ) : (
          <div className="space-y-3">
            {invites.map(i => (
              <div key={i.id} className="card p-5">
                <div className="text-[15px] font-bold text-1">{i.workspaceName}</div>
                <div className="mt-1 text-[13px] text-2">
                  <b>{i.invitedByName}</b> mời bạn tham gia với vai trò <b>{i.role === 'Admin' ? 'Quản trị' : i.role === 'Member' ? 'Thành viên' : 'Khách'}</b>
                  {i.projectId ? ' và một project cụ thể' : ''}.
                </div>
                <div className="mt-0.5 text-[11px] text-3">{timeAgo(i.createdAt)}</div>
                <div className="mt-4 flex gap-2">
                  <button className="btn btn-primary flex-1" disabled={busy === i.id} onClick={() => respond(i.token, true)}>Chấp nhận</button>
                  <button className="btn btn-outline" disabled={busy === i.id} onClick={() => respond(i.token, false)}>Từ chối</button>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 text-center">
          <button className="btn btn-outline btn-sm" onClick={() => setCreateOpen(true)}>Tạo workspace mới</button>
        </div>
      </div>
      <CreateWorkspaceModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  )
}
