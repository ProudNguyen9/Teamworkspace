import { Link, useParams } from 'react-router-dom'
import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import { EmptyState, Spinner } from '../components/ui'
import { ItemEditor } from './ItemEditor'
import { useEffect } from 'react'

export function ItemDetailPage() {
  const { slug = '', pid = '', iid = '' } = useParams()
  const { data: item, isError, refetch } = useQuery({
    queryKey: ['item', iid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, iid),
    enabled: !!iid,
  })

  useEffect(() => {
    if (iid) tw.postApiV1WorkspacesSlugRecents(slug, { targetType: 'item', targetId: iid }).catch(() => {})
  }, [iid]) // eslint-disable-line

  if (isError) return (
    <EmptyState artwork="error" title="Không tải được công việc"
      hint="Công việc có thể đã bị xóa, bạn không có quyền xem, hoặc kết nối gặp sự cố."
      action={<div className="flex items-center gap-2">
        <button className="btn btn-outline btn-sm" onClick={() => refetch()}>Thử lại</button>
        <Link className="btn btn-primary btn-sm" to={`/${slug}/projects/${pid}`}>Về project</Link>
      </div>} />
  )
  if (!item) return <div className="flex h-full items-center justify-center"><Spinner size={26} /></div>

  return (
    <div className="h-full">
      <ItemEditor slug={slug!} pid={pid!} item={item} onChanged={async () => { await refetch() }} />
    </div>
  )
}
