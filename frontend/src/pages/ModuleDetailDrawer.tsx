import type { ModuleDto } from '../api/generated'
import { useMemo, useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link2, Plus, Trash2, X } from 'lucide-react'
import { Dropdown, MenuItem, PriorityBadge, Spinner, cx, toast } from '../components/ui'
import { fmtDate } from '../lib/utils'


const STATUS_LABEL: Record<string, string> = { Backlog: 'Tồn đọng', Planned: 'Đã lên kế hoạch', InProgress: 'Đang làm', Paused: 'Tạm dừng', Completed: 'Hoàn thành', Cancelled: 'Đã hủy' }

// Chi tiết module — metadata, công việc thuộc module và tài liệu liên kết.
export function ModuleDetailDrawer({ slug, pid, module, onClose }: { slug: string; pid: string; module: ModuleDto; onClose: () => void }) {
  const qclient = useQueryClient()
  const [addingLink, setAddingLink] = useState(false)
  const { data: items, refetch: refetchItems } = useQuery({
    queryKey: ['module-items', module.id],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidModulesMidItems(slug, pid, module.id),
  })
  const { data: allItems } = useQuery({
    queryKey: ['items-module-picker', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidItems(slug, pid, { pageSize: 200 }),
  })
  const { data: members } = useQuery({
    queryKey: ['project-members', pid],
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidMembers(slug, pid),
  })

  const assigned = new Set((items ?? []).map(i => i.id))
  const candidates = useMemo(() => (allItems?.items ?? []).filter(i => !assigned.has(i.id) && !i.archived), [allItems, items])
  const pct = module.totalItems ? Math.round(module.doneItems * 100 / module.totalItems) : 0

  async function update(body: Record<string, unknown>, ok = 'Đã lưu module.') {
    try {
      await tw.patchApiV1WorkspacesSlugProjectsPidModulesMid(slug, pid, module.id, body)
      qclient.invalidateQueries({ queryKey: ['modules', pid] })
      toast.ok(ok)
    } catch { toast.err('Không lưu được module.') }
  }

  async function addItem(itemId: string) {
    await tw.postApiV1WorkspacesSlugProjectsPidModulesMidItems(slug, pid, module.id, { add: [itemId], remove: [] })
    refetchItems(); qclient.invalidateQueries({ queryKey: ['modules', pid] })
  }
  async function removeItem(itemId: string) {
    await tw.postApiV1WorkspacesSlugProjectsPidModulesMidItems(slug, pid, module.id, { add: [], remove: [itemId] })
    refetchItems(); qclient.invalidateQueries({ queryKey: ['modules', pid] })
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="flex h-full w-[520px] flex-col bg-surface shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-app px-5 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-3">Module</div>
            <input className="w-full bg-transparent text-lg font-bold text-1 outline-none" defaultValue={module.name} key={module.id + module.name}
              onBlur={e => { if (e.target.value.trim() && e.target.value !== module.name) update({ name: e.target.value.trim() }) }} />
          </div>
          <button className="rounded-lg p-1.5 text-3 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800" onClick={onClose}><X size={17} /></button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="mb-5 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-2">Trạng thái</span>
              <select className="input py-1.5 text-[13px]" value={module.status} onChange={e => update({ status: e.target.value })}>
                {Object.keys(STATUS_LABEL).map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-2">Người phụ trách</span>
              <select className="input py-1.5 text-[13px]" value={module.leadId ?? ''} onChange={e => update({ leadId: e.target.value || '00000000-0000-0000-0000-000000000000' })}>
                <option value="">Chưa gán</option>
                {(members ?? []).map(m => <option key={m.userId} value={m.userId}>{m.displayName}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-2">Bắt đầu</span>
              <input type="date" className="input py-1.5 text-[13px]" defaultValue={module.startDate ?? ''} onBlur={e => e.target.value && update({ startDate: e.target.value })} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-2">Mục tiêu</span>
              <input type="date" className="input py-1.5 text-[13px]" defaultValue={module.targetDate ?? ''} onBlur={e => e.target.value && update({ targetDate: e.target.value })} />
            </label>
          </div>

          <label className="mb-5 block">
            <span className="mb-1 block text-xs font-medium text-2">Mô tả</span>
            <textarea className="input min-h-20 text-[13px]" defaultValue={module.description} placeholder="Phạm vi và mục tiêu của module…"
              onBlur={e => { if (e.target.value !== module.description) update({ description: e.target.value }) }} />
          </label>

          <div className="card mb-5 p-4">
            <div className="mb-2 flex justify-between text-xs"><span className="font-semibold text-2">Tiến độ</span><span className="text-3">{module.doneItems}/{module.totalItems} việc · {pct}%</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full rounded-full bg-mint-500 transition-all" style={{ width: pct + '%' }} /></div>
          </div>

          <section className="mb-6">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[13px] font-bold text-1">Công việc trong module</h3>
              <Dropdown trigger={<button className="btn btn-outline btn-sm"><Plus size={13} /> Thêm việc</button>} width={300}>
                {close => candidates.length ? candidates.slice(0, 30).map(i => (
                  <MenuItem key={i.id} label={`${i.key} — ${i.title}`} onClick={() => { close(); addItem(i.id) }} />
                )) : <div className="p-2 text-xs text-3">Không còn công việc nào để thêm.</div>}
              </Dropdown>
            </div>
            {items === undefined ? <div className="flex justify-center py-5"><Spinner size={18} /></div> : (
              <div className="card divide-y divide-(--tw-border)">
                {items.map(i => (
                  <div key={i.id} className="group flex items-center gap-2 px-3 py-2">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: i.stateColor }} />
                    <span className="chip shrink-0 bg-ink-100 font-mono text-[10px] text-3 dark:bg-ink-800">{i.key}</span>
                    <span className={cx('min-w-0 flex-1 truncate text-[13px] text-2', i.stateGroup === 'Completed' && 'line-through opacity-60')}>{i.title}</span>
                    <PriorityBadge value={i.priority} />
                    {i.dueDate && <span className="text-[11px] text-3">{fmtDate(i.dueDate)}</span>}
                    <button className="rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 group-hover:opacity-100" title="Gỡ khỏi module" onClick={() => removeItem(i.id)}><X size={13} /></button>
                  </div>
                ))}
                {!items.length && <div className="py-5 text-center text-xs text-3">Chưa có công việc nào trong module.</div>}
              </div>
            )}
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[13px] font-bold text-1">Liên kết tài liệu</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setAddingLink(v => !v)}><Plus size={13} /> Liên kết</button>
            </div>
            {addingLink && <AddLinkForm slug={slug} pid={pid} mid={module.id} onDone={() => { setAddingLink(false); qclient.invalidateQueries({ queryKey: ['modules', pid] }) }} />}
            <div className="space-y-1.5">
              {(module.links ?? []).map(l => (
                <div key={l.id} className="group flex items-center gap-2 rounded-lg border border-app px-2.5 py-2">
                  <Link2 size={13} className="shrink-0 text-3" />
                  <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-[13px] font-medium text-dntu-600 hover:underline">{l.title}</a>
                  <button className="rounded p-1 text-3 opacity-0 hover:text-dntu-600 group-hover:opacity-100" onClick={async () => {
                    await tw.deleteApiV1WorkspacesSlugProjectsPidModulesMidLinksLid(slug, pid, module.id, l.id)
                    qclient.invalidateQueries({ queryKey: ['modules', pid] })
                  }}><Trash2 size={13} /></button>
                </div>
              ))}
              {!module.links?.length && !addingLink && <div className="py-2 text-xs text-3">Chưa có liên kết — thêm tài liệu môn học, thiết kế hoặc hệ thống liên quan.</div>}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function AddLinkForm({ slug, pid, mid, onDone }: { slug: string; pid: string; mid: string; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidModulesMidLinks(slug, pid, mid, { title: title.trim(), url: url.trim() })
      toast.ok('Đã thêm liên kết.')
      onDone()
    } catch { toast.err('Liên kết không hợp lệ.') }
  }
  return (
    <form onSubmit={submit} className="mb-2 space-y-2 rounded-lg border border-app p-2.5">
      <input className="input py-1.5 text-xs" placeholder="Tên tài liệu — ví dụ: SRS, Figma, API spec" value={title} onChange={e => setTitle(e.target.value)} required />
      <input className="input py-1.5 text-xs" placeholder="https://…" value={url} onChange={e => setUrl(e.target.value)} required />
      <div className="flex justify-end"><button className="btn btn-primary btn-sm" disabled={!title.trim() || !url.trim()}>Thêm</button></div>
    </form>
  )
}
