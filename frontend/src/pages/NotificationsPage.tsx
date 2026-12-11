import { useState } from 'react'
import type { NotificationItemResponse } from '../api/generated'
import { tw } from '../api'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Archive, ArchiveRestore, Check } from 'lucide-react'
import { EmptyState, cx } from '../components/ui'
import { timeAgo } from '../lib/utils'

export function NotificationsPage() {

  const nav = useNavigate()
  const [filter, setFilter] = useState('')
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['notifications', filter],
    queryFn: () => tw.getApiV1Notifications({ filter }),
  })

  async function open(n: NotificationItemResponse) {
    if (!n.read) { await tw.postApiV1NotificationsNidRead(n.id); refetch() }
    if (n.url) nav(n.url)
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="font-display min-w-[240px] flex-1 text-xl font-bold text-1">Thông báo</h1>
        <div className="flex gap-1 rounded-lg border border-app p-0.5">
          {[['', 'Tất cả'], ['unread', 'Chưa đọc'], ['archived', 'Lưu trữ']].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)}
              className={cx('rounded-md px-2.5 py-1 text-xs font-medium', filter === v ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>{l}</button>
          ))}
        </div>
        <button className="btn btn-outline btn-sm" onClick={async () => { await tw.postApiV1NotificationsMarkAllRead(); refetch() }}><Check size={13} /> Đọc tất cả</button>
      </div>

      {isPending && (
        <div className="space-y-2" role="status" aria-label="Đang tải thông báo">
          {[1, 2, 3].map(row => <div key={row} className="h-16 animate-pulse rounded-lg bg-ink-100 dark:bg-ink-800" />)}
        </div>
      )}
      {isError && (
        <EmptyState artwork="error" title="Không tải được thông báo" hint="Kiểm tra kết nối rồi thử tải lại."
          action={<button type="button" className="btn btn-outline btn-sm" onClick={() => refetch()}>Thử lại</button>} />
      )}
      {data?.items?.length === 0 && !isError && <EmptyState artwork="notifications" title="Không có thông báo" hint="Thông báo xuất hiện khi bạn được giao việc, có bình luận mới hoặc được mời vào workspace." />}
      <div className="space-y-2">
        {data?.items?.map(n => (
          <div key={n.id} className={cx('card flex items-center gap-3 p-4 transition-colors', !n.read && 'border-l-4 border-l-dntu-600')}>
            <button className="min-w-0 flex-1 text-left" onClick={() => open(n)}>
              <div className="text-[13.5px] font-semibold text-1">{n.title}</div>
              <div className="line-clamp-1 text-xs text-2">{n.body}</div>
              <div className="mt-0.5 text-[11px] text-3">{timeAgo(n.createdAt)}</div>
            </button>
            {n.read
              ? <button className="btn btn-ghost btn-sm px-1.5" title="Đánh dấu chưa đọc" onClick={async () => { await tw.postApiV1NotificationsNidRead(n.id, { unread: true }); refetch() }}><Check size={13} /></button>
              : <button className="btn btn-ghost btn-sm px-1.5" title="Đánh dấu đã đọc" onClick={async () => { await tw.postApiV1NotificationsNidRead(n.id); refetch() }}><Check size={13} className="text-mint-600" /></button>}
            {filter === 'archived'
              ? <button className="btn btn-ghost btn-sm px-1.5" onClick={async () => { await tw.postApiV1NotificationsNidArchive(n.id, { restore: true }); refetch() }}><ArchiveRestore size={13} /></button>
              : <button className="btn btn-ghost btn-sm px-1.5" onClick={async () => { await tw.postApiV1NotificationsNidArchive(n.id); refetch() }}><Archive size={13} /></button>}
          </div>
        ))}
      </div>
    </div>
  )
}
