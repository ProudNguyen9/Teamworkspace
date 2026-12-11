import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Repeat, Trash2, Zap } from 'lucide-react'
import { EmptyState, StateIcon, Toggle, toast } from '../components/ui'
import { timeAgo } from '../lib/utils'
import type { AutomationRule, RecurringItem, State } from '../lib/types'

const TRIGGER_LABELS: Record<string, string> = {
  ItemCreated: 'Khi công việc được tạo', StateChanged: 'Khi chuyển sang trạng thái',
  DueSoon: 'Sắp đến hạn (ngày)', Overdue: 'Khi quá hạn',
}
const ACTION_LABELS: Record<string, string> = {
  SetState: 'Chuyển sang trạng thái', SetPriority: 'Đặt độ ưu tiên', Assign: 'Giao cho',
  AddLabel: 'Gắn nhãn', Archive: 'Lưu trữ', NotifyLead: 'Báo trưởng nhóm',
}
const FREQ_LABELS: Record<string, string> = { Daily: 'ngày', Weekly: 'tuần', Monthly: 'tháng' }
const PRIORITY_LABELS: Record<string, string> = { none: 'Không', low: 'Thấp', medium: 'Trung bình', high: 'Cao', urgent: 'Khẩn cấp' }

function describe(rule: AutomationRule, states: State[], labelNames: Map<string, string>, memberNames: Map<string, string>): string {
  const trig = rule.trigger === 'StateChanged'
    ? `${TRIGGER_LABELS.StateChanged} "${rule.triggerStateName ?? '?'}"`
    : rule.trigger === 'DueSoon' ? `Sắp đến hạn trong ${rule.triggerDays ?? 1} ngày` : TRIGGER_LABELS[rule.trigger] ?? rule.trigger
  const target = rule.actionTargetId
    ? rule.action === 'SetState' ? ` "${states.find(s => s.id === rule.actionTargetId)?.name ?? '?'}"`
    : rule.action === 'AddLabel' ? ` "${labelNames.get(rule.actionTargetId) ?? '?'}"`
    : rule.action === 'Assign' ? ` "${memberNames.get(rule.actionTargetId) ?? '?'}"` : ''
    : ''
  const value = rule.action === 'SetPriority' && rule.actionValue ? ` "${PRIORITY_LABELS[rule.actionValue] ?? rule.actionValue}"` : ''
  return `${trig} → ${ACTION_LABELS[rule.action] ?? rule.action}${target}${value}`
}

/** Tab Tự động hóa: quy tắc automation (F43) + công việc định kỳ (F44). */
export function AutomationTab({ slug, pid }: { slug: string; pid: string }) {
  const qc = useQueryClient()
  const { data: rules } = useQuery({ queryKey: ['automation-rules', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidAutomationRules(slug, pid) })
  const { data: recurring } = useQuery({ queryKey: ['recurring', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidRecurring(slug, pid) })
  const { data: states } = useQuery({ queryKey: ['states', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid) })
  const { data: labels } = useQuery({ queryKey: ['labels', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidLabels(slug, pid) })
  const { data: members } = useQuery({ queryKey: ['project-members', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidMembers(slug, pid) })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['automation-rules', pid] }); qc.invalidateQueries({ queryKey: ['recurring', pid] }) }

  const labelNames = new Map((labels ?? []).map(l => [l.id, l.name]))
  const memberNames = new Map((members ?? []).map(m => [m.userId, m.displayName]))

  return (
    <div className="mx-auto max-w-3xl space-y-8 overflow-y-auto p-4 sm:p-6">
      <section className="card p-5">
        <div className="mb-1 flex items-center gap-2">
          <Zap size={16} className="text-dntu-600" />
          <h3 className="text-[14px] font-bold text-1">Quy tắc tự động</h3>
        </div>
        <p className="mb-4 text-xs text-3">Tự động thay đổi công việc khi có sự kiện — ví dụ: chuyển sang "Đang làm" thì đặt ưu tiên Khẩn cấp.</p>
        {!rules?.length && <EmptyState artwork="empty" title="Chưa có quy tắc nào" hint="Tạo quy tắc để hệ thống tự cập nhật công việc thay bạn." />}
        {rules?.map(r => (
          <div key={r.id} className="flex items-center gap-3 border-b border-app py-2.5 last:border-0">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-medium text-1">{r.name}</div>
              <div className="truncate text-[12px] text-3">{describe(r, states ?? [], labelNames, memberNames)}</div>
            </div>
            <Toggle checked={r.enabled} label={r.enabled ? 'Đang bật' : 'Đang tắt'} onChange={async v => {
              await tw.patchApiV1WorkspacesSlugProjectsPidAutomationRulesRid(slug, pid, r.id, { name: r.name, trigger: r.trigger, enabled: v })
              refresh()
            }} />
            <button className="text-3 hover:text-dntu-600" title="Xóa quy tắc" onClick={async () => {
              try { await tw.deleteApiV1WorkspacesSlugProjectsPidAutomationRulesRid(slug, pid, r.id); refresh(); toast.ok('Đã xóa quy tắc.') }
              catch { toast.err('Không xóa được quy tắc.') }
            }}><Trash2 size={13} /></button>
          </div>
        ))}
        <RuleForm slug={slug} pid={pid} states={states ?? []} labels={labels ?? []} members={members ?? []} onDone={refresh} />
      </section>

      <section className="card p-5">
        <div className="mb-1 flex items-center gap-2">
          <Repeat size={16} className="text-dntu-600" />
          <h3 className="text-[14px] font-bold text-1">Công việc định kỳ</h3>
        </div>
        <p className="mb-4 text-xs text-3">Hệ thống tự tạo công việc theo lịch — họp nhóm hàng tuần, nộp báo cáo hàng tháng…</p>
        {!recurring?.length && <EmptyState artwork="empty" title="Chưa có lịch định kỳ" hint="Đặt lịch để công việc tự xuất hiện trong backlog." />}
        {recurring?.map(r => (
          <RecurringRow key={r.id} slug={slug} pid={pid} r={r} onDone={refresh} />
        ))}
        <RecurringForm slug={slug} pid={pid} onDone={refresh} />
      </section>
    </div>
  )
}

function RuleForm({ slug, pid, states, labels, members, onDone }: {
  slug: string; pid: string; states: State[]
  labels: { id: string; name: string }[]; members: { userId: string; displayName: string }[]; onDone: () => void
}) {
  const [name, setName] = useState('')
  const [trigger, setTrigger] = useState('StateChanged')
  const [triggerStateId, setTriggerStateId] = useState('')
  const [triggerDays, setTriggerDays] = useState(1)
  const [action, setAction] = useState('SetState')
  const [actionTargetId, setActionTargetId] = useState('')
  const [actionValue, setActionValue] = useState('urgent')
  const [busy, setBusy] = useState(false)

  const needState = trigger === 'StateChanged'
  const targetKind = action === 'SetState' ? 'state' : action === 'AddLabel' ? 'label' : action === 'Assign' ? 'member' : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidAutomationRules(slug, pid, {
        name: name.trim(), trigger,
        triggerStateId: needState && triggerStateId ? triggerStateId : undefined,
        triggerDays: trigger === 'DueSoon' ? triggerDays : undefined,
        action, actionTargetId: targetKind && actionTargetId ? actionTargetId : undefined,
        actionValue: action === 'SetPriority' ? actionValue : undefined,
      })
      setName(''); onDone(); toast.ok('Đã tạo quy tắc.')
    } catch { toast.err('Không tạo được quy tắc — kiểm tra lại điều kiện.') }
    finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-2 border-t border-app pt-4">
      <input className="input py-1.5 text-xs" placeholder="Tên quy tắc — ví dụ: Việc vào In-progress thì urgent" value={name} onChange={e => setName(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-2">
        <span>Khi</span>
        <select className="input w-auto py-1 text-xs" value={trigger} onChange={e => setTrigger(e.target.value)}>
          <option value="ItemCreated">công việc được tạo</option>
          <option value="StateChanged">chuyển sang trạng thái</option>
          <option value="DueSoon">sắp đến hạn</option>
          <option value="Overdue">quá hạn</option>
        </select>
        {needState && (
          <select className="input w-auto py-1 text-xs" value={triggerStateId} onChange={e => setTriggerStateId(e.target.value)}>
            <option value="">— chọn trạng thái —</option>
            {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        {trigger === 'DueSoon' && (
          <span className="flex items-center gap-1">trong <input type="number" min={1} max={30} className="input w-14 py-1 text-xs" value={triggerDays} onChange={e => setTriggerDays(+e.target.value)} /> ngày</span>
        )}
        <span>thì</span>
        <select className="input w-auto py-1 text-xs" value={action} onChange={e => setAction(e.target.value)}>
          <option value="SetState">chuyển trạng thái</option>
          <option value="SetPriority">đặt ưu tiên</option>
          <option value="Assign">giao cho</option>
          <option value="AddLabel">gắn nhãn</option>
          <option value="Archive">lưu trữ</option>
          <option value="NotifyLead">báo trưởng nhóm</option>
        </select>
        {targetKind === 'state' && (
          <select className="input w-auto py-1 text-xs" value={actionTargetId} onChange={e => setActionTargetId(e.target.value)}>
            <option value="">— trạng thái —</option>
            {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        {targetKind === 'label' && (
          <select className="input w-auto py-1 text-xs" value={actionTargetId} onChange={e => setActionTargetId(e.target.value)}>
            <option value="">— nhãn —</option>
            {labels.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        {targetKind === 'member' && (
          <select className="input w-auto py-1 text-xs" value={actionTargetId} onChange={e => setActionTargetId(e.target.value)}>
            <option value="">— thành viên —</option>
            {members.map(m => <option key={m.userId} value={m.userId}>{m.displayName}</option>)}
          </select>
        )}
        {action === 'SetPriority' && (
          <select className="input w-auto py-1 text-xs" value={actionValue} onChange={e => setActionValue(e.target.value)}>
            {Object.entries(PRIORITY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        )}
        <button className="btn btn-outline btn-sm" disabled={!name.trim() || busy || (needState && !triggerStateId) || (!!targetKind && !actionTargetId)}>
          <Plus size={12} /> Thêm
        </button>
      </div>
    </form>
  )
}

function RecurringRow({ slug, pid, r, onDone }: { slug: string; pid: string; r: RecurringItem; onDone: () => void }) {
  return (
    <div className="flex items-center gap-3 border-b border-app py-2.5 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-medium text-1">{r.title}</div>
        <div className="text-[12px] text-3">
          Mỗi {r.interval > 1 ? `${r.interval} ` : ''}{FREQ_LABELS[r.freq] ?? r.freq} · chạy tiếp {timeAgo(r.nextRunAt)}
          {r.until && ` · đến ${r.until}`}
        </div>
      </div>
      {!r.active && <span className="chip bg-ink-100 text-2 dark:bg-ink-800">Đã dừng</span>}
      <button className="text-xs text-3 hover:text-1" onClick={async () => {
        await tw.patchApiV1WorkspacesSlugProjectsPidRecurringRid(slug, pid, r.id, { title: r.title, active: !r.active }); onDone()
      }}>{r.active ? 'Tạm dừng' : 'Chạy lại'}</button>
      <button className="text-3 hover:text-dntu-600" title="Xóa lịch" onClick={async () => {
        try { await tw.deleteApiV1WorkspacesSlugProjectsPidRecurringRid(slug, pid, r.id); onDone(); toast.ok('Đã xóa lịch định kỳ.') }
        catch { toast.err('Không xóa được.') }
      }}><Trash2 size={13} /></button>
    </div>
  )
}

function RecurringForm({ slug, pid, onDone }: { slug: string; pid: string; onDone: () => void }) {
  const { data: states } = useQuery({ queryKey: ['states', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid) })
  const [title, setTitle] = useState('')
  const [freq, setFreq] = useState('Weekly')
  const [interval, setInterval] = useState(1)
  const [stateId, setStateId] = useState('')
  const [priority, setPriority] = useState('none')
  const [dueOffset, setDueOffset] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidRecurring(slug, pid, {
        title: title.trim(), freq, interval,
        nextRunAt: new Date(Date.now() + 60_000).toISOString(),
        payloadJson: JSON.stringify({
          ...(stateId ? { stateId } : {}),
          ...(priority !== 'none' ? { priority } : {}),
          ...(dueOffset ? { dueOffsetDays: +dueOffset } : {}),
        }),
      })
      setTitle(''); onDone(); toast.ok('Đã đặt lịch — hệ thống sẽ tự tạo công việc theo chu kỳ.')
    } catch { toast.err('Không đặt được lịch.') }
    finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-2 border-t border-app pt-4">
      <input className="input py-1.5 text-xs" placeholder="Tên công việc lặp — ví dụ: Họp nhóm cập nhật tiến độ" value={title} onChange={e => setTitle(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-2">
        <span>Lặp mỗi</span>
        <input type="number" min={1} max={30} className="input w-14 py-1 text-xs" value={interval} onChange={e => setInterval(+e.target.value)} />
        <select className="input w-auto py-1 text-xs" value={freq} onChange={e => setFreq(e.target.value)}>
          <option value="Daily">ngày</option><option value="Weekly">tuần</option><option value="Monthly">tháng</option>
        </select>
        <select className="input w-auto py-1 text-xs" value={stateId} onChange={e => setStateId(e.target.value)} title="Trạng thái ban đầu">
          <option value="">— trạng thái mặc định —</option>
          {states?.map(s => <option key={s.id} value={s.id}><StateIcon group={s.group} color={s.color} size={12} /> {s.name}</option>)}
        </select>
        <select className="input w-auto py-1 text-xs" value={priority} onChange={e => setPriority(e.target.value)}>
          {Object.entries(PRIORITY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="flex items-center gap-1">hạn sau <input className="input w-14 py-1 text-xs" placeholder="—" value={dueOffset} onChange={e => setDueOffset(e.target.value.replace(/\D/g, ''))} /> ngày</span>
        <button className="btn btn-outline btn-sm" disabled={!title.trim() || busy}><Plus size={12} /> Đặt lịch</button>
      </div>
    </form>
  )
}
