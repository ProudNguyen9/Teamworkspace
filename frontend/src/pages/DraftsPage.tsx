import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, PencilLine, Plus, Send, Trash2 } from 'lucide-react'
import { tw } from '../api'
import type { DraftItemResponse } from '../api/generated'
import { Confirm, EmptyState, toast } from '../components/ui'
import { ItemCreateModal } from '../components/ItemCreateModal'
import { cx, fmtDate, priorityMeta, timeAgo } from '../lib/utils'

export function DraftsPage() {
  const { slug = '' } = useParams()
  const qclient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [toDelete, setToDelete] = useState<DraftItemResponse | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const drafts = useQuery({ queryKey: ['drafts', slug], queryFn: () => tw.getApiV1WorkspacesSlugDrafts(slug), enabled: !!slug })

  const groups = useMemo(() => {
    const map = new Map<string, { name: string; color: string; rows: DraftItemResponse[] }>()
    for (const d of drafts.data ?? []) {
      const g = map.get(d.projectId) ?? { name: d.projectName, color: d.projectColor, rows: [] }
      g.rows.push(d)
      map.set(d.projectId, g)
    }
    return [...map.entries()]
  }, [drafts.data])

  function refresh(pid: string) {
    qclient.invalidateQueries({ queryKey: ['drafts', slug] })
    qclient.invalidateQueries({ queryKey: ['items', pid] })
  }

  async function publish(d: DraftItemResponse) {
    setBusyId(d.id)
    try {
      await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, d.projectId, d.id, { isDraft: false })
      toast.ok(`Đã đưa ${d.key} vào backlog của ${d.projectName}.`)
      refresh(d.projectId)
    } catch { toast.err('Không xuất bản được bản nháp.') }
    finally { setBusyId(null) }
  }

  async function remove(d: DraftItemResponse) {
    try {
      await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIid(slug, d.projectId, d.id)
      toast.ok('Đã xóa bản nháp.')
      refresh(d.projectId)
    } catch { toast.err('Không xóa được bản nháp.') }
  }

  return (
    <div className="mx-auto w-full max-w-[760px] px-5 pb-20 pt-8 sm:px-8 sm:pt-12 xl:max-w-[880px] 2xl:max-w-[1040px]">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-dntu-50 text-dntu-600 dark:bg-dntu-950"><PencilLine size={18} /></span>
        <div className="min-w-[240px] flex-1">
          <h1 className="font-display text-xl font-bold text-1">Nháp</h1>
          <p className="text-sm text-2">Ý tưởng, việc soạn dở — chưa ai trong nhóm thấy cho tới khi bạn xuất bản vào backlog</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}><Plus size={14} /> Bản nháp mới</button>
      </div>

      {drafts.isLoading && (
        <div className="mt-5 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-11 animate-pulse rounded-md bg-ink-100 dark:bg-ink-800" />)}
        </div>
      )}

      {drafts.isError && (
        <div className="mt-6 rounded-md border border-dntu-200 bg-dntu-50 px-4 py-3 text-[13px] text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200">
          Không tải được danh sách nháp. <button className="font-semibold underline" onClick={() => drafts.refetch()}>Thử lại</button>
        </div>
      )}

      {drafts.isSuccess && groups.length === 0 && (
        <div className="mt-10">
          <EmptyState icon={<PencilLine size={22} />} title="Chưa có bản nháp nào"
            hint="Đang họp nhóm mà nảy ra ý? Ghi nhanh thành bản nháp, chỉnh cho kỹ rồi mới đưa vào sprint."
            action={<button className="btn btn-outline btn-sm" onClick={() => setCreateOpen(true)}><Plus size={13} /> Viết bản nháp đầu tiên</button>} />
        </div>
      )}

      {groups.map(([pid, g]) => (
        <section key={pid} className="mb-6">
          <h2 className="mb-2 flex items-center gap-2 text-[13px] font-bold text-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />
            <Link to={`/${slug}/projects/${pid}`} className="hover:text-dntu-600">{g.name}</Link>
            <span className="text-xs font-medium text-3">({g.rows.length})</span>
          </h2>
          <div className="card divide-y divide-(--tw-border)">
            {g.rows.map(d => {
              const pr = priorityMeta(d.priority)
              return (
                <div key={d.id} className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-app">
                  <span className="chip w-[76px] shrink-0 justify-center whitespace-nowrap bg-ink-100 font-mono text-[10px] font-semibold text-3 dark:bg-ink-800">{d.key}</span>
                  <Link to={`/${slug}/projects/${pid}/items/${d.id}`} className="min-w-0 flex-1 truncate text-[13px] font-medium text-1 hover:text-dntu-600">{d.title}</Link>
                  <span className="hidden w-28 shrink-0 items-center gap-1.5 text-[11.5px] sm:flex" title={d.stateName}>
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: d.stateColor }} />
                    <span className="truncate" style={{ color: d.stateColor }}>{d.stateName}</span>
                  </span>
                  <span className="hidden w-[88px] shrink-0 md:flex">
                    {d.priority !== 'None' && <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium" style={{ color: pr.color }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: pr.color }} />{pr.label}</span>}
                  </span>
                  <span className="hidden w-[88px] shrink-0 items-center justify-end gap-1 text-right text-[11.5px] font-medium tabular-nums text-3 md:flex">
                    {d.dueDate && <><CalendarClock size={12} className="opacity-80" />{fmtDate(d.dueDate)}</>}
                  </span>
                  <span className="hidden w-20 shrink-0 text-right text-[11.5px] text-3 lg:block">{timeAgo(d.updatedAt)}</span>
                  <div className="flex shrink-0 items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
                    <button className={cx('btn btn-ghost btn-sm h-6 px-2 text-dntu-600', busyId === d.id && 'pointer-events-none opacity-50')} title="Xuất bản vào backlog" onClick={() => publish(d)}>
                      <Send size={13} /> <span className="hidden sm:inline">Xuất bản</span>
                    </button>
                    <button className="btn btn-ghost btn-sm h-6 px-1.5" title="Xóa bản nháp" onClick={() => setToDelete(d)}><Trash2 size={13} /></button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ))}

      <ItemCreateModal open={createOpen} onClose={() => setCreateOpen(false)} slug={slug} defaultDraft />
      <Confirm open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={() => toDelete && remove(toDelete)}
        title="Xóa bản nháp?" icon={<Trash2 size={18} strokeWidth={1.9} />} message={`“${toDelete?.title ?? ''}” sẽ bị xóa hẳn và không khôi phục được.`} confirmLabel="Xóa" />
    </div>
  )
}
