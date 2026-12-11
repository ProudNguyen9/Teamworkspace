import { useState } from 'react'
import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import { Avatar, toast } from '../components/ui'
import { timeAgo } from '../lib/utils'


export function AdminPage() {
  const [page, setPage] = useState(1)
  const { data: ov, error } = useQuery({ queryKey: ['admin-overview'], queryFn: () => tw.getApiV1AdminOverview(), retry: false })
  const { data: users, refetch: refetchUsers } = useQuery({ queryKey: ['admin-users', page], queryFn: () => tw.getApiV1AdminUsers({ page }), enabled: !!ov })

  if (error) return (
    <div className="flex h-screen flex-col items-center justify-center gap-2">
      <div className="text-lg font-bold text-1">Không có quyền truy cập</div>
      <p className="text-sm text-2">Trang này chỉ dành cho quản trị viên hệ thống.</p>
    </div>
  )
  if (!ov) return null

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="font-display mb-6 text-xl font-bold text-1">Quản trị hệ thống</h1>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ['Người dùng', ov.totalUsers], ['Đang hoạt động', ov.activeUsers], ['Workspace', ov.totalWorkspaces],
          ['Project', ov.totalProjects], ['Công việc', ov.totalItems], ['SMTP', ov.smtpConfigured ? 'Sẵn sàng' : 'Dev'],
        ].map(([l, v]) => (
          <div key={l} className="card p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-3">{l}</div>
            <div className="mt-1 text-2xl font-bold text-1">{v}</div>
          </div>
        ))}
      </div>

      <div className="card mb-6 flex items-center gap-3 p-4">
        <div className="flex-1">
          <div className="text-[13px] font-semibold text-1">SMTP email</div>
          <div className="text-xs text-3">{ov.smtpConfigured ? 'Đã cấu hình SMTP thật.' : 'Chưa cấu hình — email đang lưu ở DevMailbox (xem /dev/mailbox/{email}).'}</div>
        </div>
        <button className="btn btn-outline btn-sm" onClick={async () => {
          try { await tw.postApiV1AdminTestEmail(); toast.ok('Đã gửi email test — kiểm tra DevMailbox.') } catch (e: any) { toast.err(e.message) }
        }}>Gửi email test</button>
      </div>

      <div className="card p-5">
        <h2 className="mb-3 text-[14px] font-bold text-1">Người dùng</h2>
        {(users ?? []).map(u => (
          <div key={u.id} className="flex items-center gap-3 border-b border-app py-2 last:border-0">
            <Avatar name={u.displayName} size={30} />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium text-1">{u.displayName} {u.isSystemAdmin && <span className="chip bg-dntu-100 text-dntu-700" style={{ background: '#fbe4e5', color: '#8e191e' }}>Admin</span>}</div>
              <div className="text-[11px] text-3">{u.email}</div>
            </div>
            <div className="text-right text-[11px] text-3">
              <div>{u.isActive ? 'Hoạt động' : 'Ngừng'}</div>
              <div>{u.lastLoginAt ? `login ${timeAgo(u.lastLoginAt)}` : `tạo ${timeAgo(u.createdAt)}`}</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={async () => {
              try {
                await tw.postApiV1AdminUsersIdToggleActive(u.id)
                toast.ok(u.isActive ? 'Đã khóa tài khoản và thu hồi phiên đăng nhập.' : 'Đã mở khóa tài khoản.')
                refetchUsers()
              } catch (e: any) { toast.err(e.message) }
            }}>{u.isActive ? 'Khóa' : 'Mở'}</button>
          </div>
        ))}
        {(users?.length ?? 0) >= 50 && (
          <div className="mt-3 flex justify-center gap-2">
            <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trước</button>
            <button className="btn btn-outline btn-sm" onClick={() => setPage(p => p + 1)}>Sau</button>
          </div>
        )}
      </div>
    </div>
  )
}
