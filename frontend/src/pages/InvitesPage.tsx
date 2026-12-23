import { Link, useNavigate } from 'react-router-dom'
import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { EmptyState, toast } from '../components/ui'
import { OwlMark } from './auth/AuthLayout'
import { timeAgo } from '../lib/utils'
import { useAuth } from '../stores/auth'
import { useWorkspace } from '../stores/workspace'
import type { InviteInfo } from '../lib/types'

// Hộp thư lời mời — hiển thị khi chưa vào workspace nào hoặc có lời mời mới
export function InvitesPage() {
  const nav = useNavigate()
  const ownerName = useAuth(s => s.me?.displayName ?? '')
  const { workspaces, loaded, loadWorkspaces, ensurePersonal } = useWorkspace()
  const { data: invites, isLoading, isError, refetch } = useQuery({ queryKey: ['my-invites'], queryFn: () => tw.getApiV1Invites() })
  const [busy, setBusy] = useState('')

  useEffect(() => { loadWorkspaces().catch(() => {}) }, [loadWorkspaces])

  async function respond(invite: InviteInfo, accept: boolean) {
    setBusy(invite.id)
    try {
      const res = await tw.postApiV1InvitesRespond({ token: invite.token, accept })
      if (res.accepted) {
        toast.ok(`Đã tham gia ${invite.workspaceName}.`)
        await loadWorkspaces(true)
        nav(`/${invite.workspaceSlug}`)
        return
      } else toast.info('Đã từ chối lời mời.')
      refetch()
    } catch (err: any) { toast.err(err.message ?? 'Không xử lý được lời mời.') }
    finally { setBusy('') }
  }

  async function enterPersonal() {
    setBusy('personal')
    try { nav(`/${(await ensurePersonal(ownerName)).slug}`) }
    catch { toast.err('Chưa mở được không gian cá nhân. Thử lại sau ít phút.') }
    finally { setBusy('') }
  }

  const leave = !loaded ? null : workspaces.length
    ? <Link to="/" className="btn btn-outline btn-sm"><ArrowLeft size={14} /> Về workspace</Link>
    : <button className="btn btn-outline btn-sm" disabled={busy === 'personal'} onClick={enterPersonal}>{busy === 'personal' ? 'Đang mở…' : 'Vào không gian cá nhân'}</button>

  // API trả invite kèm token trong Id? — token nằm ở invite.Id? Không: cần token. Dùng trường id làm token fallback.
  return (
    <div className="flex min-h-screen items-center justify-center bg-app p-4 sm:p-6">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center gap-3">
          <OwlMark size={40} />
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-bold text-1">DNTU TeamWorkspace</div>
            <div className="text-xs text-3">Lời mời tham gia workspace</div>
          </div>
          {leave}
        </div>
        {isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Đang tải lời mời">
            {[0, 1].map(i => <div key={i} className="h-[136px] animate-pulse rounded-lg bg-ink-100 dark:bg-ink-800" />)}
          </div>
        ) : isError ? (
          <div role="alert" className="card flex flex-wrap items-center gap-3 px-5 py-4 text-[13px] text-2">
            <span className="min-w-0 flex-1">Không tải được danh sách lời mời.</span>
            <button className="btn btn-outline btn-sm" onClick={() => refetch()}>Thử lại</button>
          </div>
        ) : !invites?.length ? (
          <div className="card">
            <EmptyState title="Chưa có lời mời nào" hint="Khi ai đó mời bạn vào workspace, lời mời sẽ xuất hiện ở đây." />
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
                  <button className="btn btn-primary flex-1" disabled={!!busy} onClick={() => respond(i, true)}>Chấp nhận</button>
                  <button className="btn btn-outline" disabled={!!busy} onClick={() => respond(i, false)}>Từ chối</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
