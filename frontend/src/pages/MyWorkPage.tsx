import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { get, qs } from '../lib/api'
import { useAuth } from '../stores/auth'
import { Avatar, EmptyState, PriorityBadge, cx } from '../components/ui'
import { fmtDate, dueState } from '../lib/utils'
import type { ItemSummary, PagedResult, Project } from '../lib/types'

// Việc của tôi — gom mọi công việc được giao qua các project trong workspace
export function MyWorkPage() {
  const { slug } = useParams()
  const nav = useNavigate()
  const { me } = useAuth()
  const [tab, setTab] = useState<'assigned' | 'created'>('assigned')
  const { data: projects } = useQuery({ queryKey: ['projects', slug], queryFn: () => get<Project[]>(`/api/v1/workspaces/${slug}/projects`) })

  const queries = useQuery({
    queryKey: ['my-work', slug, tab, me?.id],
    enabled: !!projects?.length && !!me,
    queryFn: async () => {
      const all: (ItemSummary & { projectId: string; projectName: string })[] = []
      for (const p of projects!) {
        try {
          const r = await get<PagedResult<ItemSummary>>(`/api/v1/workspaces/${slug}/projects/${p.id}/items${qs({ assigneeId: tab === 'assigned' ? me!.id : '', pageSize: 100, sort: 'due' })}`)
          let rows = r.items
          if (tab === 'created') rows = [] // backend chưa lọc theo creator — xem note bên dưới
          for (const i of rows) all.push({ ...i, projectId: p.id, projectName: p.name })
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
    <div className="mx-auto max-w-4xl px-6 py-8">
      <div className="mb-6 flex items-center gap-3">
        <Avatar name={me?.displayName ?? ''} src={me?.avatarUrl} size={40} />
        <div className="flex-1">
          <h1 className="font-display text-xl font-bold text-1">Việc của tôi</h1>
          <p className="text-sm text-2">Tất cả công việc bạn phụ trách trong workspace</p>
        </div>
        <div className="flex gap-1 rounded-lg border border-app p-0.5">
          {[['assigned', 'Được giao'], ['created', 'Tôi tạo']].map(([v, l]) => (
            <button key={v} onClick={() => setTab(v as any)}
              className={cx('rounded-md px-3 py-1 text-xs font-medium', tab === v ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>{l}</button>
          ))}
        </div>
      </div>

      {tab === 'created' && (
        <div className="card mb-4 border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          Hiện tab này hiển thị theo người được giao — bộ lọc theo người tạo sẽ được bổ sung ở backend phiên bản sau.
        </div>
      )}

      {!groups.length && !queries.isLoading && <EmptyState title="Không có công việc nào" hint="Bạn chưa được giao việc nào trong workspace này." />}
      {groups.map(g => (
        <div key={g.label} className="mb-6">
          <h2 className="mb-2 flex items-center gap-2 text-[13px] font-bold text-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />{g.label}
            <span className="text-xs font-medium text-3">({g.items.length})</span>
          </h2>
          <div className="card divide-y divide-(--tw-border)">
            {g.items.map(i => (
              <button key={i.id} onClick={() => nav(`/${slug}/projects/${i.projectId}/items/${i.id}`)}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-ink-50 dark:hover:bg-ink-800/40">
                <span className="chip shrink-0 bg-ink-100 font-mono text-[10px] text-3 dark:bg-ink-800">{i.key}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-1">{i.title}</span>
                <span className="hidden text-[11px] text-3 sm:block">{i.projectName}</span>
                <span className="chip shrink-0" style={{ background: i.stateColor + '1c', color: i.stateColor }}>{i.stateName}</span>
                <PriorityBadge value={i.priority} />
                {i.dueDate && <span className={cx('w-16 shrink-0 text-right text-[11px] font-medium', dueState(i.dueDate, i.stateGroup === 'Completed') === 'over' ? 'text-dntu-600' : 'text-3')}>{fmtDate(i.dueDate)}</span>}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
