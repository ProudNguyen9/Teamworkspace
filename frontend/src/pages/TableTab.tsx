import { useState } from 'react'
import { CalendarDays, Check, ChevronDown } from 'lucide-react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Avatar, cx, DateChip, Dropdown, PriorityIcon } from '../components/ui'
import { dueState } from '../lib/utils'
import { ItemPeek } from './ItemPeek'

const PAGE_SIZE = 50

// Bảng spreadsheet — hàng là công việc, sửa nhanh trạng thái/ưu tiên/ngày ngay trong bảng.
// Phân trang + sắp xếp server-side để chịu được project hàng nghìn việc —
// sort 'state' là ngoại lệ client-side trong trang vì backend chưa có khóa sắp xếp đó.
function CellSelect({ value, options, onChange, width = 180 }: {
  value: string; onChange: (v: string) => void; width?: number
  options: { value: string; label: string; color?: string; icon?: React.ReactNode }[]
}) {
  const cur = options.find(o => o.value === value)
  return (
    <Dropdown align="left" width={width} trigger={
      <button type="button" className="flex h-7 w-full items-center gap-1.5 rounded-md px-1.5 text-left text-xs font-medium transition-colors hover:bg-app">
        {cur?.icon}
        <span className="min-w-0 flex-1 truncate" style={cur?.color ? { color: cur.color } : undefined}>{cur?.label ?? '—'}</span>
        <ChevronDown size={12} className="shrink-0 opacity-40" />
      </button>}>
      {close => (
        <div role="listbox">
          {options.map(o => (
            <button key={o.value} type="button" role="option" aria-selected={o.value === value}
              onClick={() => { close(); if (o.value !== value) onChange(o.value) }}
              className="flex w-full items-center gap-2.5 rounded-[5px] px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-dntu-50 hover:text-1 dark:hover:bg-dntu-950">
              <span className="flex w-4 shrink-0 justify-center">{o.icon}</span>
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {o.value === value && <Check size={14} className="shrink-0 text-dntu-600" />}
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  )
}

export function TableTab({ slug, pid }: { slug: string; pid: string }) {
  const qclient = useQueryClient()
  const [peekId, setPeekId] = useState<string | null>(null)
  const [sortKey, setSortKey] = useState<'key' | 'title' | 'priority' | 'dueDate' | 'state'>('key')
  const [sortAsc, setSortAsc] = useState(true)
  const [page, setPage] = useState(1)

  const serverSort = sortKey === 'key' ? 'sequence' : sortKey === 'title' ? 'title' : sortKey === 'priority' ? 'priority' : sortKey === 'dueDate' ? 'due' : ''
  const { data } = useQuery({
    queryKey: ['items-table', pid, page, sortKey, sortAsc],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, {
      pageSize: PAGE_SIZE, page,
      sort: serverSort || undefined,
      sortDesc: serverSort ? !sortAsc : undefined,
    }),
    placeholderData: prev => prev,
  })
  const { data: states } = useQuery({ queryKey: ['states', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid) })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const rows = [...(data?.items ?? [])]
  if (sortKey === 'state') {
    rows.sort((a, b) => {
      const cmp = (states?.findIndex(s => s.id === a.stateId) ?? 0) - (states?.findIndex(s => s.id === b.stateId) ?? 0)
      return sortAsc ? cmp : -cmp
    })
  }

  async function quickPatch(id: string, body: Record<string, unknown>) {
    await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, id, body)
    qclient.invalidateQueries({ queryKey: ['items-table', pid] })
  }

  function header(key: typeof sortKey, label: string, cls = '') {
    return (
      <th className={cx('cursor-pointer select-none px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-3 hover:text-1', cls)}
        onClick={() => { if (sortKey === key) setSortAsc(!sortAsc); else { setSortKey(key); setSortAsc(true) }; setPage(1) }}>
        {label} {sortKey === key && <span>{sortAsc ? '↑' : '↓'}</span>}
      </th>
    )
  }

  return (
    <div className="flex h-full flex-col overflow-auto p-4">
      <table className="w-full min-w-[900px] border-separate border-spacing-0">
        <thead className="sticky top-0 z-10 bg-surface">
          <tr className="border-b border-app">
            {header('key', 'Mã', 'w-20')}
            {header('title', 'Tiêu đề')}
            {header('state', 'Trạng thái', 'w-40')}
            {header('priority', 'Ưu tiên', 'w-32')}
            <th className="w-40 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-3">Người làm</th>
            <th className="w-36 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-3">Nhãn</th>
            {header('dueDate', 'Hạn', 'w-28')}
          </tr>
        </thead>
        <tbody>
          {rows.map(i => (
            <tr key={i.id} className="group border-b border-app transition-colors hover:bg-ink-50 dark:hover:bg-ink-800/40">
              <td className="border-b border-app px-3 py-1.5">
                <button className="chip bg-ink-100 font-mono text-[10px] text-3 dark:bg-ink-800" onClick={() => setPeekId(i.id)}>{i.key}</button>
              </td>
              <td className="max-w-0 border-b border-app px-3 py-1.5">
                <button className="block w-full truncate text-left text-[13px] font-medium text-1 hover:text-dntu-600" onClick={() => setPeekId(i.id)}>{i.title}</button>
              </td>
              <td className="border-b border-app px-3 py-1.5">
                <CellSelect width={190} value={i.stateId} onChange={v => quickPatch(i.id, { stateId: v })}
                  options={(states ?? []).map(st => ({ value: st.id, label: st.name, color: st.color, icon: <span className="h-2 w-2 rounded-full" style={{ background: st.color }} /> }))} />
              </td>
              <td className="border-b border-app px-3 py-1.5">
                <CellSelect width={170} value={i.priority} onChange={v => quickPatch(i.id, { priority: v })}
                  options={['None', 'Low', 'Medium', 'High', 'Urgent'].map(p => ({ value: p, label: { None: 'Không', Low: 'Thấp', Medium: 'Trung bình', High: 'Cao', Urgent: 'Khẩn cấp' }[p] ?? p, icon: <PriorityIcon value={p} /> }))} />
              </td>
              <td className="border-b border-app px-3 py-1.5">
                <div className="flex -space-x-1.5">
                  {(i.assignees ?? []).slice(0, 3).map(a => <Avatar key={a.id} name={a.displayName} size={20} />)}
                  {!i.assignees?.length && <span className="text-[11px] text-3">—</span>}
                </div>
              </td>
              <td className="border-b border-app px-3 py-1.5">
                <div className="flex flex-wrap gap-1">
                  {(i.labels ?? []).slice(0, 2).map(l => (
                    <span key={l.id} className="chip text-[10px]" style={{ background: l.color + '1c', color: l.color }}>{l.name}</span>
                  ))}
                </div>
              </td>
              <td className="border-b border-app px-3 py-1.5">
                <DateChip icon={<CalendarDays size={13} className="text-3" />} placeholder="—"
                  overdue={dueState(i.dueDate, i.stateGroup === 'Completed') === 'over'}
                  value={i.dueDate} onChange={v => quickPatch(i.id, { dueDate: v })} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <div className="py-10 text-center text-sm text-3">Chưa có công việc nào.</div>}

      {total > 0 && (
        <div className="sticky bottom-0 mt-auto flex items-center justify-between border-t border-app bg-surface px-1 pt-3 text-xs text-3">
          <span>{total} công việc · trang {page}/{totalPages}</span>
          <div className="flex gap-1.5">
            <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>← Trước</button>
            <button className="btn btn-outline btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>Sau →</button>
          </div>
        </div>
      )}

      {peekId && <ItemPeek slug={slug} pid={pid} itemId={peekId} onClose={() => setPeekId(null)}
        onChanged={() => qclient.invalidateQueries({ queryKey: ['items-table', pid] })} onOpenFull={() => {}} />}
    </div>
  )
}
