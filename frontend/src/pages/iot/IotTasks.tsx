import { useMemo, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Plus, Trash2 } from 'lucide-react'
import { tw } from '../../api'
import { Avatar, Dropdown, EmptyState, MenuItem, Spinner, cx, toast } from '../../components/ui'
import { dueState } from '../../lib/utils'
import type { ItemSummary } from '../../lib/types'

/** Checklist phân công cho đồ án IoT: ai làm việc gì, xong chưa — dựa trên work item của project, không cần sprint/kanban. */
export function IotTasks({ slug, pid }: { slug: string; pid: string }) {
  const qc = useQueryClient()
  const [title, setTitle] = useState('')
  const [assignee, setAssignee] = useState<string | null>(null)
  const [due, setDue] = useState('')
  const [busy, setBusy] = useState(false)

  const { data: states } = useQuery({ queryKey: ['iot-states', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid) })
  const { data: members } = useQuery({ queryKey: ['iot-members', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidMembers(slug, pid) })
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['iot-tasks', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { pageSize: 200 }),
  })

  const todoState = useMemo(() => states?.find(s => s.isDefault) ?? states?.find(s => s.group === 'Unstarted') ?? states?.[0], [states])
  const doneState = useMemo(() => states?.find(s => s.group === 'Completed'), [states])
  const items = useMemo(() => (data?.items ?? []).filter(i => !i.archived && i.stateGroup !== 'Cancelled'), [data])
  const open = items.filter(i => i.stateGroup !== 'Completed')
  const done = items.filter(i => i.stateGroup === 'Completed')
  const pct = items.length ? Math.round((done.length / items.length) * 100) : 0

  const perMember = useMemo(() => (members ?? []).map(m => {
    const mine = items.filter(i => i.assignees.some(a => a.id === m.userId))
    return { m, total: mine.length, done: mine.filter(i => i.stateGroup === 'Completed').length }
  }), [members, items])

  const reload = () => { void refetch(); void qc.invalidateQueries({ queryKey: ['items', pid] }) }

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidItems(slug, pid, {
        title: title.trim(), stateId: todoState?.id,
        assigneeIds: assignee ? [assignee] : undefined,
        dueDate: due || undefined,
      })
      setTitle(''); setDue('')
      reload()
    } catch (err) { toast.err(err instanceof Error ? err.message : 'Không thêm được việc.') }
    finally { setBusy(false) }
  }

  async function toggle(i: ItemSummary) {
    const target = i.stateGroup === 'Completed' ? todoState : doneState
    if (!target) return toast.err('Project chưa có trạng thái phù hợp.')
    try { await tw.postApiV1WorkspacesSlugProjectsPidItemsIidMove(slug, pid, i.id, { stateId: target.id }); reload() }
    catch (err) { toast.err(err instanceof Error ? err.message : 'Không đổi được trạng thái.') }
  }

  async function assign(i: ItemSummary, userId: string | null) {
    try { await tw.patchApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, i.id, { assigneeIds: userId ? [userId] : [] }); reload() }
    catch (err) { toast.err(err instanceof Error ? err.message : 'Không đổi được người phụ trách.') }
  }

  async function remove(i: ItemSummary) {
    try { await tw.deleteApiV1WorkspacesSlugProjectsPidItemsIid(slug, pid, i.id); reload() }
    catch (err) { toast.err(err instanceof Error ? err.message : 'Không xóa được.') }
  }

  const row = (i: ItemSummary) => {
    const isDone = i.stateGroup === 'Completed'
    const over = dueState(i.dueDate, isDone) === 'over'
    const who = i.assignees[0]
    return (
      <li key={i.id} className="group flex items-center gap-3 border-b border-app px-1 py-2.5 last:border-b-0">
        <button type="button" onClick={() => toggle(i)} aria-label={isDone ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
          className={cx('flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border transition-colors',
            isDone ? 'border-[#14a37f] bg-[#14a37f] text-white' : 'border-(--tw-border) hover:border-dntu-600')}>
          {isDone && <Check size={12} strokeWidth={3} />}
        </button>
        <span className={cx('min-w-0 flex-1 truncate text-[14px]', isDone ? 'text-3 line-through decoration-[0.5px]' : 'text-1')}>{i.title}</span>
        {i.dueDate && (
          <span className={cx('shrink-0 rounded-[3px] px-1.5 py-px text-[11.5px] font-medium tabular-nums', over ? 'bg-[#ffebe6] text-[#bf2600]' : 'bg-black/[.05] text-2 dark:bg-white/10')}>
            {i.dueDate.slice(8, 10)}/{i.dueDate.slice(5, 7)}
          </span>
        )}
        <Dropdown align="right" width={220}
          trigger={
            <button type="button" className="flex shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-[12.5px] text-2 hover:bg-app" title="Đổi người phụ trách">
              {who ? <><Avatar name={who.displayName} src={who.avatarUrl} size={20} /><span className="hidden max-w-[110px] truncate sm:inline">{who.displayName}</span></> : <span className="text-3">Chưa giao</span>}
            </button>
          }>
          {close => (<>
            <MenuItem label="Bỏ giao" onClick={() => { close(); void assign(i, null) }} />
            {(members ?? []).map(m => <MenuItem key={m.userId} label={m.displayName} onClick={() => { close(); void assign(i, m.userId) }} />)}
          </>)}
        </Dropdown>
        <button type="button" onClick={() => remove(i)} title="Xóa việc" className="shrink-0 rounded p-1 text-3 opacity-0 hover:text-dntu-600 focus-visible:opacity-100 group-hover:opacity-100"><Trash2 size={14} /></button>
      </li>
    )
  }

  if (isLoading) return <div className="flex h-full items-center justify-center"><Spinner size={22} /></div>
  if (isError) return <EmptyState artwork="error" title="Không tải được danh sách việc" hint="Kiểm tra kết nối rồi thử lại." action={<button className="btn btn-outline btn-sm" onClick={() => refetch()}>Thử lại</button>} />

  return (
    <div className="mx-auto h-full w-full max-w-[860px] overflow-y-auto px-5 py-6">
      <header className="mb-5">
        <h2 className="font-display text-[22px] font-bold text-1">Phân công đồ án</h2>
        <p className="mt-0.5 text-[13px] text-3">Chia việc cho từng thành viên và theo dõi tiến độ chung của nhóm.</p>
        <div className="mt-4 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[.07] dark:bg-white/10"><div className="h-full rounded-full bg-[#14a37f] transition-all" style={{ width: `${pct}%` }} /></div>
          <span className="text-[12.5px] font-medium tabular-nums text-2">{done.length}/{items.length} xong · {pct}%</span>
        </div>
        {!!perMember.filter(p => p.total).length && (
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
            {perMember.filter(p => p.total).map(({ m, total, done: d }) => (
              <li key={m.userId} className="flex items-center gap-1.5 text-[12.5px] text-2">
                <Avatar name={m.displayName} src={m.avatarUrl} size={20} />
                <span className="font-medium text-1">{m.displayName}</span>
                <span className="tabular-nums text-3">{d}/{total}</span>
              </li>
            ))}
          </ul>
        )}
      </header>

      <form onSubmit={add} className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-app bg-surface p-2">
        <input className="input input-sm min-w-[200px] flex-1 border-0 bg-transparent" placeholder="Thêm việc, ví dụ: Nối cảm biến DHT22 và đọc nhiệt độ…" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} />
        <select className="input input-sm w-auto text-[12.5px]" value={assignee ?? ''} onChange={e => setAssignee(e.target.value || null)} aria-label="Người phụ trách">
          <option value="">Chưa giao</option>
          {(members ?? []).map(m => <option key={m.userId} value={m.userId}>{m.displayName}</option>)}
        </select>
        <input type="date" className="input input-sm w-auto text-[12.5px]" value={due} onChange={e => setDue(e.target.value)} aria-label="Hạn" />
        <button className="btn btn-primary btn-sm" disabled={busy || !title.trim()}><Plus size={14} /> Thêm</button>
      </form>

      {!items.length ? (
        <EmptyState title="Chưa có việc nào" hint="Thêm các đầu việc của đồ án và giao cho từng bạn trong nhóm." />
      ) : (
        <>
          <ul className="rounded-lg border border-app bg-surface px-3">{open.map(row)}</ul>
          {!!done.length && (
            <>
              <h3 className="mb-1.5 mt-6 text-[11px] font-semibold uppercase tracking-wide text-3">Đã hoàn thành · {done.length}</h3>
              <ul className="rounded-lg border border-app bg-surface px-3">{done.map(row)}</ul>
            </>
          )}
        </>
      )}
    </div>
  )
}
