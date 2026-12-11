import type { ModuleDto } from '../api/generated'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { tw } from '../api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Boxes, CalendarDays, Link2, Plus, Trash2, X } from 'lucide-react'
import { Avatar, DateChip, Drawer, Dropdown, MenuItem, PriorityIcon, Spinner, StateIcon, cx, toast } from '../components/ui'
import { fmtDate } from '../lib/utils'


const STATUS_LABEL: Record<string, string> = { Backlog: 'Tồn đọng', Planned: 'Đã lên kế hoạch', InProgress: 'Đang làm', Paused: 'Tạm dừng', Completed: 'Hoàn thành', Cancelled: 'Đã hủy' }
const STATUS_COLOR: Record<string, string> = { Backlog: '#8a93a5', Planned: '#5d9cec', InProgress: '#f5a524', Paused: '#e8833a', Completed: '#00a57d', Cancelled: '#e5484d' }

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
  const lead = members?.find(m => m.userId === module.leadId)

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
    <Drawer onClose={onClose} width={560}
      eyebrow={<><Boxes size={13} /> Module · {module.doneItems}/{module.totalItems} việc xong</>}
      title={<input className="-mx-1 w-full rounded bg-transparent px-1 outline-none no-focus-ring transition-colors hover:bg-app focus:bg-app" defaultValue={module.name} key={module.id + module.name}
        onBlur={e => { if (e.target.value.trim() && e.target.value !== module.name) update({ name: e.target.value.trim() }) }}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />}>
      <div className="px-5 py-5">
        <div className="space-y-0.5">
          <DrawerRow label="Trạng thái">
            <Dropdown width={200} trigger={<button type="button" className="inline-flex h-8 items-center gap-2 rounded-md px-2 text-[13px] text-1 transition-colors hover:bg-app"><span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLOR[module.status] }} />{STATUS_LABEL[module.status] ?? module.status}</button>}>
              {close => Object.keys(STATUS_LABEL).map(s => <MenuItem key={s} label={STATUS_LABEL[s]} icon={<span className="mx-[3px] h-2 w-2 rounded-full" style={{ background: STATUS_COLOR[s] }} />} onClick={() => { close(); if (s !== module.status) update({ status: s }) }} />)}
            </Dropdown>
          </DrawerRow>
          <DrawerRow label="Phụ trách">
            <Dropdown width={240} trigger={<button type="button" className="inline-flex h-8 items-center gap-2 rounded-md px-2 text-[13px] transition-colors hover:bg-app">{lead ? <><Avatar name={lead.displayName} src={lead.avatarUrl} size={18} /><span className="text-1">{lead.displayName}</span></> : <span className="text-3">Chưa gán</span>}</button>}>
              {close => [
                <MenuItem key="none" label="Chưa gán" onClick={() => { close(); update({ leadId: '00000000-0000-0000-0000-000000000000' }) }} />,
                ...(members ?? []).map(m => <MenuItem key={m.userId} label={m.displayName} icon={<Avatar name={m.displayName} src={m.avatarUrl} size={18} />} onClick={() => { close(); update({ leadId: m.userId }) }} />),
              ]}
            </Dropdown>
          </DrawerRow>
          <DrawerRow label="Thời gian">
            <span className="flex items-center gap-1">
              <DateChip icon={<CalendarDays size={14} className="text-3" />} placeholder="Bắt đầu" value={module.startDate} onChange={v => { if (v) update({ startDate: v }) }} />
              <ArrowRight size={13} className="text-3" />
              <DateChip icon={<CalendarDays size={14} className="text-3" />} placeholder="Mốc hoàn thành" min={module.startDate ?? undefined} value={module.targetDate} onChange={v => { if (v) update({ targetDate: v }) }} />
            </span>
          </DrawerRow>
          <DrawerRow label="Tiến độ">
            <span className="flex flex-1 items-center gap-3 px-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><span className="block h-full rounded-full bg-mint-600 transition-all" style={{ width: pct + '%' }} /></span>
              <span className="text-[12.5px] tabular-nums text-2">{pct}%</span>
            </span>
          </DrawerRow>
        </div>

        <textarea className="-mx-2 mt-4 block min-h-[72px] w-[calc(100%+1rem)] resize-y rounded-md bg-transparent px-2 py-1.5 text-[14px] leading-relaxed text-1 outline-none no-focus-ring transition-colors placeholder:text-3 hover:bg-app focus:bg-app"
          defaultValue={module.description} placeholder="Thêm mô tả phạm vi và tiêu chí hoàn thành của module…"
          onBlur={e => { if (e.target.value !== module.description) update({ description: e.target.value }) }} />

        <section className="mt-6">
          <div className="mb-2 flex items-center gap-2">
            <h3 className="text-[13.5px] font-semibold text-1">Công việc</h3>
            {!!items?.length && <span className="text-[12px] text-3">{items.length}</span>}
            <div className="flex-1" />
            <Dropdown align="right" width={320} trigger={<button className="inline-flex h-7 items-center gap-1 rounded-md border border-app px-2 text-[12.5px] text-1 transition-colors hover:bg-app"><Plus size={13} /> Thêm việc</button>}>
              {close => candidates.length ? candidates.slice(0, 30).map(i => (
                <MenuItem key={i.id} label={`${i.key} — ${i.title}`} onClick={() => { close(); addItem(i.id) }} />
              )) : <div className="p-2 text-xs text-3">Không còn công việc nào để thêm.</div>}
            </Dropdown>
          </div>
          {items === undefined ? <div className="flex justify-center py-5"><Spinner size={18} /></div> : (
            <div className="overflow-hidden rounded-md border border-app">
              {items.map(i => (
                <div key={i.id} className="group flex h-10 items-center gap-2.5 border-b border-app px-3 last:border-b-0 hover:bg-app">
                  <StateIcon group={i.stateGroup} color={i.stateColor} />
                  <span className="w-14 shrink-0 font-mono text-[12px] text-3">{i.key}</span>
                  <span className={cx('min-w-0 flex-1 truncate text-[13.5px]', i.stateGroup === 'Completed' || i.stateGroup === 'Cancelled' ? 'text-3 line-through' : 'text-1')}>{i.title}</span>
                  <PriorityIcon value={i.priority} />
                  {i.dueDate && <span className="text-[12px] tabular-nums text-3">{fmtDate(i.dueDate)}</span>}
                  <button className="rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 group-hover:opacity-100" title="Gỡ khỏi module" onClick={() => removeItem(i.id)}><X size={13} /></button>
                </div>
              ))}
              {!items.length && <div className="px-4 py-6 text-center text-[13px] text-3">Chưa có công việc nào — bấm “Thêm việc” để gom việc vào module.</div>}
            </div>
          )}
        </section>

        <section className="mt-6">
          <div className="mb-2 flex items-center gap-2">
            <h3 className="text-[13.5px] font-semibold text-1">Tài liệu liên kết</h3>
            {!!module.links?.length && <span className="text-[12px] text-3">{module.links.length}</span>}
            <div className="flex-1" />
            <button className="inline-flex h-7 items-center gap-1 rounded-md border border-app px-2 text-[12.5px] text-1 transition-colors hover:bg-app" onClick={() => setAddingLink(v => !v)}><Plus size={13} /> Liên kết</button>
          </div>
          {addingLink && <AddLinkForm slug={slug} pid={pid} mid={module.id} onDone={() => { setAddingLink(false); qclient.invalidateQueries({ queryKey: ['modules', pid] }) }} onCancel={() => setAddingLink(false)} />}
          <div className="space-y-1.5">
            {(module.links ?? []).map(l => (
              <div key={l.id} className="group flex h-10 items-center gap-2.5 rounded-md border border-app px-3">
                <Link2 size={14} className="shrink-0 text-3" />
                <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-[13.5px] text-1 hover:text-dntu-600">{l.title}</a>
                <button className="rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 group-hover:opacity-100" title="Xóa liên kết" onClick={async () => {
                  await tw.deleteApiV1WorkspacesSlugProjectsPidModulesMidLinksLid(slug, pid, module.id, l.id)
                  qclient.invalidateQueries({ queryKey: ['modules', pid] })
                }}><Trash2 size={13} /></button>
              </div>
            ))}
            {!module.links?.length && !addingLink && <p className="text-[13px] text-3">Chưa có liên kết — thêm SRS, bản thiết kế Figma hoặc tài liệu môn học.</p>}
          </div>
        </section>
      </div>
    </Drawer>
  )
}

function DrawerRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-h-9 grid-cols-[104px_minmax(0,1fr)] items-center gap-2">
      <span className="text-[13px] text-3">{label}</span>
      <div className="flex min-w-0 items-center">{children}</div>
    </div>
  )
}

function AddLinkForm({ slug, pid, mid, onDone, onCancel }: { slug: string; pid: string; mid: string; onDone: () => void; onCancel: () => void }) {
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
    <form onSubmit={submit} className="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-app p-2">
      <input className="input h-8 min-w-[140px] flex-1 py-0" placeholder="Tên tài liệu — SRS, Figma…" value={title} onChange={e => setTitle(e.target.value)} required autoFocus />
      <input className="input h-8 min-w-[180px] flex-[2] py-0" type="url" placeholder="https://…" value={url} onChange={e => setUrl(e.target.value)} required />
      <button className="btn btn-primary btn-sm" disabled={!title.trim() || !url.trim()}>Thêm</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Hủy</button>
    </form>
  )
}
