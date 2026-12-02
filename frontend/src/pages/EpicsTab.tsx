import { useMemo, useState } from 'react'
import { tw } from '../api'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Layers } from 'lucide-react'
import { Avatar, EmptyState, PriorityBadge, cx, toast } from '../components/ui'
import { fmtDate } from '../lib/utils'
import { ItemPeek } from './ItemPeek'

// Epics — công việc loại Epic với tiến độ tổng hợp từ sub-items thật
export function EpicsTab({ slug, pid }: { slug: string; pid: string }) {
  const qclient = useQueryClient()
  const nav = useNavigate()
  const [peekId, setPeekId] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const { data } = useQuery({
    queryKey: ['items-epics', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { pageSize: 500, includeSubtasks: true }),
  })
  const { data: kinds, refetch: refetchKinds } = useQuery({
    queryKey: ['kinds', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidKinds(slug, pid),
  })

  const epics = useMemo(() => {
    const items = data?.items ?? []
    return items
      .filter(i => i.kindName === 'Epic' && !i.parentId)
      .map(epic => {
        const children = items.filter(c => c.parentId === epic.id)
        const done = children.filter(c => c.stateGroup === 'Completed' || c.stateGroup === 'Cancelled').length
        return { epic, children, done, total: children.length }
      })
      .sort((a, b) => (b.total - b.done) - (a.total - a.done))
  }, [data])

  return (
    <div className="h-full overflow-y-auto p-5">
      <div className="mb-4">
        <h2 className="text-[15px] font-bold text-1">Epics — mục tiêu lớn của project</h2>
        <p className="mt-0.5 text-xs text-3">Tạo công việc với loại <b>Epic</b>, rồi gán các công việc con vào — tiến độ tự tổng hợp ở đây.</p>
      </div>
      {!epics.length && (
        <div>
          <EmptyState icon={<Layers size={26} />} title="Chưa có epic nào"
            hint={'Tạo công việc mới, chọn loại "Epic" — ví dụ: Epic Xác thực, Epic Báo cáo cuối kỳ.'} />
          {!kinds?.some(k => k.name === 'Epic') && (
            <div className="mt-3 text-center">
              <button className="btn btn-outline btn-sm" onClick={async () => {
                try { await tw.postApiV1WorkspacesSlugProjectsPidKinds(slug, pid, { name: 'Epic', color: '#7c5cbf', icon: 'layers' }); refetchKinds(); toast.ok('Đã thêm loại Epic.') }
                catch { toast.err('Không thêm được loại Epic — cần quyền quản trị project.') }
              }}>Thêm loại Epic cho project</button>
            </div>
          )}
        </div>
      )}
      <div className="space-y-3">
        {epics.map(({ epic, children, done, total }) => {
          const pct = total ? Math.round(done * 100 / total) : 0
          const open = expanded.has(epic.id)
          return (
            <div key={epic.id} className="card p-4">
              <div className="flex items-center gap-3">
                <button onClick={() => setExpanded(s => { const n = new Set(s); open ? n.delete(epic.id) : n.add(epic.id); return n })}>
                  <ChevronRight size={15} className={cx('text-3 transition-transform', open && 'rotate-90')} />
                </button>
                <div className="min-w-0 flex-1 cursor-pointer" onClick={() => setPeekId(epic.id)}>
                  <div className="flex items-center gap-2">
                    <span className="chip bg-ink-100 font-mono text-[10px] text-3 dark:bg-ink-800">{epic.key}</span>
                    <span className="truncate text-[14px] font-bold text-1 hover:text-dntu-600">{epic.title}</span>
                    <PriorityBadge value={epic.priority} />
                  </div>
                  <div className="mt-0.5 text-xs text-3">
                    {epic.stateName}{epic.dueDate ? ` · hạn ${fmtDate(epic.dueDate)}` : ''} · {done}/{total} việc con hoàn thành
                  </div>
                </div>
                <div className="flex -space-x-1.5">
                  {epic.assignees.slice(0, 3).map(a => <Avatar key={a.id} name={a.displayName} src={a.avatarUrl} size={22} />)}
                </div>
                <div className="w-36">
                  <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                    <div className="h-full rounded-full transition-all" style={{ width: pct + '%', background: '#7c5cbf' }} />
                  </div>
                  <div className="mt-1 text-right text-[11px] font-medium text-3">{pct}%</div>
                </div>
              </div>
              {open && (
                <div className="mt-3 space-y-1 border-t border-app pt-3">
                  {children.map(c => (
                    <button key={c.id} onClick={() => setPeekId(c.id)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-ink-100 dark:hover:bg-ink-800">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.stateColor }} />
                      <span className="chip bg-ink-100 font-mono text-[10px] text-3 dark:bg-ink-800">{c.key}</span>
                      <span className={cx('min-w-0 flex-1 truncate text-2', c.stateGroup === 'Completed' && 'line-through opacity-60')}>{c.title}</span>
                      <span className="text-[11px] text-3">{c.stateName}</span>
                    </button>
                  ))}
                  {!children.length && <div className="py-2 text-center text-xs text-3">Chưa có việc con — mở epic và thêm sub-items.</div>}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {peekId && <ItemPeek slug={slug} pid={pid} itemId={peekId} onClose={() => setPeekId(null)}
        onChanged={() => qclient.invalidateQueries({ queryKey: ['items-epics', pid] })}
        onOpenFull={id => nav(`/${slug}/projects/${pid}/items/${id}`)} />}
    </div>
  )
}
