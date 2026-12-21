import { tw } from '../api'
import { useQuery } from '@tanstack/react-query'
import { Maximize2, X } from 'lucide-react'
import { Spinner } from '../components/ui'
import { ItemEditor } from './ItemEditor'

// Panel peek bên phải — xem/sửa nhanh công việc không rời board
export function ItemPeek({ slug, pid, itemId, onClose, onChanged, onOpenFull }: {
  slug: string; pid: string; itemId: string; onClose: () => void; onChanged: () => void; onOpenFull: (id: string) => void
}) {
  const { data: item, refetch } = useQuery({
    queryKey: ['item', itemId],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, itemId),
  })

  async function changed() { await refetch(); onChanged() }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onMouseDown={onClose}>
      <div className="anim-slide-r flex h-full w-full max-w-[520px] flex-col border-l border-app bg-surface shadow-2xl" onMouseDown={e => e.stopPropagation()}>
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-app px-4">
          <span className="font-mono text-[12.5px] font-medium text-2">{item?.key ?? '…'}</span>
          <div className="flex-1" />
          <button className="inline-flex h-8 w-8 items-center justify-center rounded-md text-2 hover:bg-app hover:text-1" title="Mở trang đầy đủ" onClick={() => onOpenFull(itemId)}><Maximize2 size={15} /></button>
          <button className="inline-flex h-8 w-8 items-center justify-center rounded-md text-2 hover:bg-app hover:text-1" title="Đóng" onClick={onClose}><X size={16} /></button>
        </div>
        {!item ? <div className="flex flex-1 items-center justify-center"><Spinner /></div> : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ItemEditor slug={slug} pid={pid} item={item} onChanged={changed} compact />
          </div>
        )}
      </div>
    </div>
  )
}
