import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Maximize2, X } from 'lucide-react'
import { get, post, qs } from '../lib/api'
import { Spinner } from '../components/ui'
import type { ItemDetail, PagedResult, ItemSummary } from '../lib/types'
import { ItemEditor } from './ItemEditor'

// Panel peek bên phải — xem/sửa nhanh công việc không rời board
export function ItemPeek({ slug, pid, itemId, onClose, onChanged, onOpenFull }: {
  slug: string; pid: string; itemId: string; onClose: () => void; onChanged: () => void; onOpenFull: (id: string) => void
}) {
  const { data: item, refetch } = useQuery({
    queryKey: ['item', itemId],
    queryFn: () => get<ItemDetail>(`/api/v1/workspaces/${slug}/projects/${pid}/items/${itemId}`),
  })
  const { data: subtasks } = useQuery({
    queryKey: ['subtasks', itemId],
    queryFn: () => get<PagedResult<ItemSummary>>(`/api/v1/workspaces/${slug}/projects/${pid}/items${qs({ parentId: itemId, includeSubtasks: true })}`),
  })

  async function changed() { await refetch(); onChanged() }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onMouseDown={onClose}>
      <div className="anim-slide-r flex h-full w-full max-w-xl flex-col border-l border-app bg-app shadow-2xl" onMouseDown={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-app bg-surface px-4 py-2.5">
          <span className="chip bg-ink-100 font-mono text-3 dark:bg-ink-800">{item?.key ?? '…'}</span>
          <div className="flex-1" />
          <button className="btn btn-ghost btn-sm px-2" title="Mở trang đầy đủ" onClick={() => onOpenFull(itemId)}><Maximize2 size={15} /></button>
          <button className="btn btn-ghost btn-sm px-2" onClick={onClose}><X size={16} /></button>
        </div>
        {!item ? <div className="flex flex-1 items-center justify-center"><Spinner /></div> : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ItemEditor slug={slug} pid={pid} item={item} onChanged={changed} compact />
            {/* subtasks */}
            <div className="border-t border-app px-5 py-4">
              <h3 className="mb-2 text-[13px] font-bold text-1">Việc con {subtasks?.items.length ? `(${subtasks.items.length})` : ''}</h3>
              {subtasks?.items.map(s => (
                <div key={s.id} className="flex items-center gap-2 py-1 text-[13px]">
                  <span className="h-2 w-2 rounded-full" style={{ background: s.stateColor }} />
                  <span className="min-w-0 flex-1 truncate text-2">{s.title}</span>
                </div>
              ))}
              <SubtaskAdd slug={slug} pid={pid} parentId={itemId} onDone={async () => { await changed() }} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function SubtaskAdd({ slug, pid, parentId, onDone }: { slug: string; pid: string; parentId: string; onDone: () => void }) {
  const qclient = useQueryClient()
  const [title, setTitle] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    await post(`/api/v1/workspaces/${slug}/projects/${pid}/items`, { title: title.trim(), parentId })
    setTitle('')
    qclient.invalidateQueries({ queryKey: ['subtasks', parentId] })
    onDone()
  }
  return (
    <form onSubmit={submit} className="mt-2 flex gap-2">
      <input className="input py-1.5 text-xs" placeholder="Thêm việc con…" value={title} onChange={e => setTitle(e.target.value)} />
      <button className="btn btn-outline btn-sm" disabled={!title.trim()}><ExternalLink size={0} />Thêm</button>
    </form>
  )
}
