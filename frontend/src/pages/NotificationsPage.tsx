import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Archive, ArchiveRestore, Check } from 'lucide-react'
import { get, post } from '../lib/api'
import { EmptyState, cx } from '../components/ui'
import { timeAgo } from '../lib/utils'
import type { AppNotification } from '../lib/types'

export function NotificationsPage() {

  const nav = useNavigate()
  const [filter, setFilter] = useState('')
  const { data, refetch } = useQuery({
    queryKey: ['notifications', filter],
    queryFn: () => get<{ total: number; items: AppNotification[] }>(`/api/v1/notifications${filter ? `?filter=${filter}` : ''}`),
  })

  async function open(n: AppNotification) {
    if (!n.read) { await post(`/api/v1/notifications/${n.id}/read`); refetch() }
    if (n.url) nav(n.url)
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <div className="mb-5 flex items-center gap-3">
        <h1 className="font-display flex-1 text-xl font-bold text-1">Thông báo</h1>
        <div className="flex gap-1 rounded-lg border border-app p-0.5">
          {[['', 'Tất cả'], ['unread', 'Chưa đọc'], ['archived', 'Lưu trữ']].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)}
              className={cx('rounded-md px-2.5 py-1 text-xs font-medium', filter === v ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>{l}</button>
          ))}
        </div>
        <button className="btn btn-outline btn-sm" onClick={async () => { await post('/api/v1/notifications/mark-all-read'); refetch() }}><Check size={13} /> Đọc tất cả</button>
      </div>

      {!data?.items?.length && <EmptyState title="Không có thông báo" hint="Thông báo xuất hiện khi bạn được giao việc, có bình luận mới hoặc được mời vào workspace." />}
      <div className="space-y-2">
        {data?.items?.map(n => (
          <div key={n.id} className={cx('card flex items-center gap-3 p-4 transition-colors', !n.read && 'border-l-4 border-l-dntu-600')}>
            <button className="min-w-0 flex-1 text-left" onClick={() => open(n)}>
              <div className="text-[13.5px] font-semibold text-1">{n.title}</div>
              <div className="line-clamp-1 text-xs text-2">{n.body}</div>
              <div className="mt-0.5 text-[11px] text-3">{timeAgo(n.createdAt)}</div>
            </button>
            {n.read
              ? <button className="btn btn-ghost btn-sm px-1.5" title="Đánh dấu chưa đọc" onClick={async () => { await post(`/api/v1/notifications/${n.id}/read?unread=true`); refetch() }}><Check size={13} /></button>
              : <button className="btn btn-ghost btn-sm px-1.5" title="Đánh dấu đã đọc" onClick={async () => { await post(`/api/v1/notifications/${n.id}/read`); refetch() }}><Check size={13} className="text-mint-600" /></button>}
            {filter === 'archived'
              ? <button className="btn btn-ghost btn-sm px-1.5" onClick={async () => { await post(`/api/v1/notifications/${n.id}/archive?restore=true`); refetch() }}><ArchiveRestore size={13} /></button>
              : <button className="btn btn-ghost btn-sm px-1.5" onClick={async () => { await post(`/api/v1/notifications/${n.id}/archive`); refetch() }}><Archive size={13} /></button>}
          </div>
        ))}
      </div>
    </div>
  )
}
