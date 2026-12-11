import { useParams, useNavigate } from 'react-router-dom'
import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import { EmptyState, Spinner } from '../components/ui'
import { timeAgo } from '../lib/utils'
import type { WorkspaceActivityResponse } from '../api/generated'


function label(a: WorkspaceActivityResponse) {
  if (a.action === 'created') return 'đã tạo công việc'
  if (a.action === 'commented') return 'đã bình luận trong'
  if (a.action === 'archived') return 'đã lưu trữ'
  if (a.action === 'restored') return 'đã khôi phục'
  if (a.field === 'state') return 'đã đổi trạng thái của'
  if (a.field === 'assignees') return 'đã đổi người thực hiện'
  if (a.field === 'priority') return 'đã đổi độ ưu tiên của'
  if (a.field === 'dueDate') return 'đã đổi hạn của'
  if (a.field === 'sprint') return 'đã đổi sprint của'
  if (a.field === 'title') return 'đã đổi tiêu đề của'
  if (a.field === 'description') return 'đã sửa mô tả của'
  return 'đã cập nhật'
}

// Nhật ký hoạt động toàn workspace — audit trail
export function ActivityPage() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const { data, isLoading } = useQuery({
    queryKey: ['ws-activity', slug],
    queryFn: () => tw.getApiV1WorkspacesSlugActivity(slug),
  })

  if (isLoading) return <div className="flex h-full items-center justify-center"><Spinner size={26} /></div>

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="font-display mb-1 text-xl font-bold text-1">Hoạt động workspace</h1>
      <p className="mb-6 text-xs text-3">Mọi thay đổi trên công việc trong các project bạn có quyền xem.</p>
      <div className="space-y-1">
        {(data ?? []).map(a => (
          <button key={a.id} onClick={() => a.projectId && nav(`/${slug}/projects/${a.projectId}/items/${a.itemId}`)}
            className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-ink-100 dark:hover:bg-ink-800">
            <span className="h-1.5 w-1.5 shrink-0 translate-y-[-1px] rounded-full bg-dntu-400" />
            <span className="min-w-0 flex-1 text-2">
              <b className="font-semibold text-1">{a.actor}</b> {label(a)}{' '}
              <span className="font-mono text-[11px] font-semibold text-dntu-600">{a.itemKey}</span>
            </span>
            <span className="shrink-0 text-[11px] text-3">{timeAgo(a.createdAt)}</span>
          </button>
        ))}
        {!data?.length && <EmptyState title="Chưa có hoạt động" hint="Mọi thay đổi trong workspace sẽ hiện ở đây." />}
      </div>
    </div>
  )
}
