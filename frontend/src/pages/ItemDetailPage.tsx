import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { get, post } from '../lib/api'
import { Spinner } from '../components/ui'
import { ItemEditor } from './ItemEditor'
import { useEffect } from 'react'
import type { ItemDetail } from '../lib/types'

export function ItemDetailPage() {
  const { slug, pid, iid } = useParams()
  const nav = useNavigate()
  const { data: item, refetch } = useQuery({
    queryKey: ['item', iid],
    queryFn: () => get<ItemDetail>(`/api/v1/workspaces/${slug}/projects/${pid}/items/${iid}`),
    enabled: !!iid,
  })

  useEffect(() => {
    if (iid) post(`/api/v1/workspaces/${slug}/recents`, { targetType: 'item', targetId: iid }).catch(() => {})
  }, [iid]) // eslint-disable-line

  if (!item) return <div className="flex h-full items-center justify-center"><Spinner size={26} /></div>

  return (
    <div className="mx-auto max-w-5xl px-4 py-5">
      <button className="btn btn-ghost btn-sm mb-3" onClick={() => nav(-1)}><ArrowLeft size={14} /> Quay lại</button>
      <div className="card overflow-hidden">
        <div className="border-b border-app bg-surface px-5 py-3">
          <span className="chip bg-ink-100 font-mono text-3 dark:bg-ink-800">{item.key}</span>
          <span className="ml-2 text-xs text-3">{item.projectName}</span>
        </div>
        <ItemEditor slug={slug!} pid={pid!} item={item} onChanged={async () => { await refetch() }} />
      </div>
    </div>
  )
}
