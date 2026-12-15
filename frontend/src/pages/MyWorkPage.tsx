import { useMemo } from 'react'
import { tw } from '../api'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarClock, ChevronRight, FolderKanban } from 'lucide-react'
import { useAuth } from '../stores/auth'
import { Avatar, EmptyState, PriorityBadge, cx } from '../components/ui'
import { fmtDate, dueState } from '../lib/utils'
import type { ItemSummary } from '../lib/types'

// Việc của tôi — gom mọi công việc được giao qua các project trong workspace
export function MyWorkPage() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const { me } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = (['assigned', 'created', 'subscribed'].includes(params.get('tab') ?? '') ? params.get('tab') : 'assigned') as 'assigned' | 'created' | 'subscribed'
  const setTab = (t: string) => setParams({ tab: t }, { replace: true })
  const { data: projects } = useQuery({ queryKey: ['projects', slug], queryFn: () => tw.getApiV1WorkspacesSlugProjects(slug) })

  const queries = useQuery({
    queryKey: ['my-work', slug, tab, me?.id],
    enabled: !!projects?.length && !!me,
    queryFn: async () => {
      const all: (ItemSummary & { projectId: string; projectName: string })[] = []
      for (const p of projects!) {
        try {
          const filter = tab === 'assigned' ? { assigneeId: me!.id } : tab === 'created' ? { createdById: me!.id } : { subscriberId: me!.id }
          const r = await tw.getApiV1WorkspacesSlugProjectsPidItems(slug, p.id, { ...filter, pageSize: 100, sort: 'due' })
          for (const i of r.items) all.push({ ...i, projectId: p.id, projectName: p.name })
        } catch { /* project private không có quyền */ }
      }
      return all
    },
  })

  const groups = useMemo(() => {
    const items = queries.data ?? []
    const overdue = items.filter(i => dueState(i.dueDate, i.stateGroup === 'Completed') === 'over')
    const soon = items.filter(i => dueState(i.dueDate, i.stateGroup === 'Completed') === 'soon')
    const rest = items.filter(i => !overdue.includes(i) && !soon.includes(i) && i.stateGroup !== 'Completed')
    const done = items.filter(i => i.stateGroup === 'Completed')
    return [
      { label: 'Quá hạn', color: '#e5484d', items: overdue },
      { label: 'Sắp đến hạn', color: '#e8833a', items: soon },
      { label: 'Đang thực hiện', color: '#5d9cec', items: rest },
      { label: 'Hoàn thành', color: '#00a57d', items: done },
    ].filter(g => g.items.length)
  }, [queries.data])

  return (
    <div className="mx-auto w-full max-w-[760px] px-5 pb-20 pt-8 sm:px-8 sm:pt-12 xl:max-w-[880px] 2xl:max-w-[1040px]">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Avatar name={me?.displayName ?? ''} src={me?.avatarUrl} size={40} />
        <div className="min-w-[240px] flex-1">
          <h1 className="font-display text-xl font-bold text-1">Việc của tôi</h1>
          <p className="text-sm text-2">Công việc bạn phụ trách, tạo hoặc đang theo dõi trong workspace</p>
        </div>
        <div className="flex gap-1 rounded-lg border border-app p-0.5">
          {[['assigned', 'Được giao'], ['created', 'Tôi tạo'], ['subscribed', 'Theo dõi']].map(([v, l]) => (
            <button key={v} onClick={() => setTab(v as any)}
              className={cx('rounded-md px-3 py-1 text-xs font-medium', tab === v ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>{l}</button>
          ))}
        </div>
      </div>


      {!groups.length && !queries.isLoading && <EmptyState title="Không có công việc nào" hint="Bạn chưa được giao việc nào trong workspace này." />}
      {groups.map(g => (
        <div key={g.label} className="mb-6">
          <h2 className="mb-2 flex items-center gap-2 text-[13px] font-bold text-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />{g.label}
            <span className="text-xs font-medium text-3">({g.items.length})</span>
          </h2>
          <div className="card divide-y divide-(--tw-border)">
            {g.items.map(i => (
              <WorkItemRow key={i.id} item={i} onOpen={() => nav(`/${slug}/projects/${i.projectId}/items/${i.id}`)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// Một dòng công việc trong danh sách — cột thẳng hàng: key · tiêu đề · project · trạng thái · ưu tiên · hạn · người phụ trách
function WorkItemRow({ item: i, onOpen }: { item: ItemSummary & { projectName: string }; onOpen: () => void }) {
  const done = i.stateGroup === 'Completed'
  const due = dueState(i.dueDate, done)
  return (
    <button onClick={onOpen}
      className="group flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-app">
      <span className="chip w-14 shrink-0 justify-center bg-ink-100 font-mono text-[10px] font-semibold text-3 dark:bg-ink-800">{i.key}</span>
      <span className={cx('min-w-0 flex-1 truncate text-[13px] font-medium', done ? 'text-3 line-through' : 'text-1')}>{i.title}</span>
      <span className="hidden w-36 shrink-0 items-center gap-1.5 truncate text-[11.5px] text-3 lg:flex" title={i.projectName}>
        <FolderKanban size={12} className="shrink-0 opacity-70" />
        <span className="truncate">{i.projectName}</span>
      </span>
      <span className="hidden w-28 shrink-0 items-center gap-1.5 text-[11.5px] sm:flex" title={i.stateName}>
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: i.stateColor }} />
        <span className="truncate" style={{ color: i.stateColor }}>{i.stateName}</span>
      </span>
      <span className="hidden w-[104px] shrink-0 md:flex">
        <PriorityBadge value={i.priority} />
      </span>
      <span className={cx('flex w-[88px] shrink-0 items-center justify-end gap-1 text-right text-[11.5px] font-medium tabular-nums',
        due === 'over' ? 'text-dntu-600' : due === 'soon' ? 'text-amber-600 dark:text-amber-400' : 'text-3')}>
        {i.dueDate && <CalendarClock size={12} className="shrink-0 opacity-80" />}
        {i.dueDate ? fmtDate(i.dueDate) : ''}
      </span>
      <span className="hidden w-14 shrink-0 justify-end lg:flex">
        {!!i.assignees.length && (
          <span className="flex -space-x-1.5">
            {i.assignees.slice(0, 2).map(a => (
              <Avatar key={a.id} name={a.displayName} src={a.avatarUrl} size={20} />
            ))}
            {i.assignees.length > 2 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink-100 text-[9px] font-bold text-2 ring-1 ring-surface dark:bg-ink-800">+{i.assignees.length - 2}</span>
            )}
          </span>
        )}
      </span>
      <ChevronRight size={14} className="w-4 shrink-0 text-3 opacity-0 transition-opacity group-hover:opacity-100" />
    </button>
  )
}
