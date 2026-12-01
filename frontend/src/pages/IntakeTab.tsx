import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Inbox, Plus, X } from 'lucide-react'
import { get, patch, post } from '../lib/api'
import { EmptyState, Modal, PriorityBadge, toast, cx } from '../components/ui'
import { timeAgo } from '../lib/utils'
import type { IntakeItem } from '../lib/types'

// Intake — tiếp nhận yêu cầu/ý kiến rồi duyệt thành công việc chính thức
export function IntakeTab({ slug, pid }: { slug: string; pid: string }) {
  const [filter, setFilter] = useState('Pending')
  const { data: items, refetch } = useQuery({
    queryKey: ['intake', pid, filter],
    queryFn: () => get<IntakeItem[]>(`/api/v1/workspaces/${slug}/projects/${pid}/intake${filter ? `?status=${filter}` : ''}`),
  })
  const [open, setOpen] = useState(false)

  async function act(id: string, action: 'accept' | 'decline') {
    try {
      if (action === 'accept') {
        await post(`/api/v1/workspaces/${slug}/projects/${pid}/intake/${id}/accept`)
        toast.ok('Đã duyệt thành công việc.')
      } else {
        await patch(`/api/v1/workspaces/${slug}/projects/${pid}/intake/${id}`, { status: 'Declined' })
        toast.ok('Đã từ chối yêu cầu.')
      }
      refetch()
    } catch { toast.err('Thao tác thất bại.') }
  }

  return (
    <div className="h-full overflow-y-auto p-5">
      <div className="mb-4 flex items-center gap-3">
        <h2 className="flex-1 text-[15px] font-bold text-1">Intake — yêu cầu chờ duyệt</h2>
        <div className="flex gap-1 rounded-lg border border-app p-0.5">
          {[['Pending', 'Chờ duyệt'], ['Accepted', 'Đã duyệt'], ['Declined', 'Từ chối']].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)}
              className={cx('rounded-md px-2.5 py-1 text-xs font-medium', filter === v ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>{l}</button>
          ))}
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Gửi yêu cầu</button>
      </div>

      {!items?.length && <EmptyState title="Không có yêu cầu nào" hint="Intake là nơi tiếp nhận ý kiến/đề xuất trước khi đưa vào backlog chính thức." icon={<Inbox />} />}
      <div className="space-y-2.5">
        {items?.map(i => (
          <div key={i.id} className="card flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[13.5px] font-semibold text-1">{i.title}</span>
                <PriorityBadge value={i.priority} />
              </div>
              {i.descriptionText && <p className="mt-0.5 line-clamp-1 text-xs text-3">{i.descriptionText}</p>}
              <div className="mt-0.5 text-[11px] text-3">{timeAgo(i.createdAt)}</div>
            </div>
            {i.status === 'Pending' ? (
              <div className="flex gap-1.5">
                <button className="btn btn-primary btn-sm" onClick={() => act(i.id, 'accept')}><Check size={13} /> Duyệt</button>
                <button className="btn btn-outline btn-sm" onClick={() => act(i.id, 'decline')}><X size={13} /></button>
              </div>
            ) : (
              <span className={cx('chip', i.status === 'Accepted' ? 'bg-mint-100 text-mint-700 dark:bg-mint-500/15' : 'bg-ink-100 text-3 dark:bg-ink-800')}>
                {i.status === 'Accepted' ? 'Đã duyệt' : 'Đã từ chối'}
              </span>
            )}
          </div>
        ))}
      </div>

      <NewIntakeModal open={open} onClose={() => setOpen(false)} slug={slug} pid={pid} onDone={refetch} />
    </div>
  )
}

function NewIntakeModal({ open, onClose, slug, pid, onDone }: { open: boolean; onClose: () => void; slug: string; pid: string; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    await post(`/api/v1/workspaces/${slug}/projects/${pid}/intake`, { title: title.trim(), descriptionHtml: desc ? `<p>${desc.replace(/\n/g, '<br/>')}</p>` : undefined })
    toast.ok('Đã gửi yêu cầu vào intake.')
    setTitle(''); setDesc('')
    onDone(); onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title="Gửi yêu cầu mới">
      <form onSubmit={submit} className="space-y-4">
        <input className="input" placeholder="Tóm tắt yêu cầu/ý kiến…" value={title} onChange={e => setTitle(e.target.value)} required autoFocus />
        <textarea className="input" rows={4} placeholder="Chi tiết thêm (không bắt buộc)…" value={desc} onChange={e => setDesc(e.target.value)} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={!title.trim()}>Gửi</button>
        </div>
      </form>
    </Modal>
  )
}
