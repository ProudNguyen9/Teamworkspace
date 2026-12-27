import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Check, ChevronDown, FileText, FolderPlus, Shapes, Tag } from 'lucide-react'
import { tw } from '../api'
import { useWorkspace } from '../stores/workspace'
import { openProjectCreate } from '../stores/projectCreate'
import { useAbility } from '../lib/ability'
import { DateChip, Dropdown, KindIcon, MenuItem, Modal, ModalFooter, PriorityIcon, PropChip, StateIcon, Toggle, toast } from './ui'
import { cx, priorityMeta, PRIORITIES } from '../lib/utils'

/**
 * Form tạo công việc dùng chung.
 * - `projectId` cố định: dùng trong trang project (chip project chỉ hiển thị).
 * - không truyền `projectId`: chip project chọn được, mặc định `defaultProjectId` hoặc project đầu tiên user được ghi.
 */
export function ItemCreateModal({ open, onClose, slug, projectId, defaultProjectId, defaultDraft = false }: {
  open: boolean; onClose: () => void; slug: string; projectId?: string; defaultProjectId?: string; defaultDraft?: boolean
}) {
  const qclient = useQueryClient()
  const nav = useNavigate()
  const canCreateProject = useAbility().can('create', 'Project')
  const { projects, current } = useWorkspace()
  const wsAdmin = current?.role === 'Owner' || current?.role === 'Admin'
  const writable = projects.filter(p => !p.archivedAt && (wsAdmin || p.myRole === 'Lead' || p.myRole === 'Member'))
  const [pid, setPid] = useState(projectId ?? '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [stateId, setStateId] = useState('')
  const [kindId, setKindId] = useState('')
  const [priority, setPriority] = useState('None')
  const [dueDate, setDueDate] = useState('')
  const [labelIds, setLabelIds] = useState<string[]>([])
  const [isDraft, setIsDraft] = useState(defaultDraft)
  const [createMore, setCreateMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    reset()
    setCreateMore(false)
    setIsDraft(defaultDraft)
    if (projectId) setPid(projectId)
    else setPid(p => p && writable.some(x => x.id === p) ? p : (writable.find(x => x.id === defaultProjectId) ?? writable[0])?.id ?? '')
  }, [open]) // eslint-disable-line

  useEffect(() => { setStateId(''); setKindId(''); setLabelIds([]) }, [pid])

  const enabled = open && !!pid
  const { data: states } = useQuery({ queryKey: ['states', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid), enabled })
  const { data: labels } = useQuery({ queryKey: ['labels', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidLabels(slug, pid), enabled })
  const { data: kinds } = useQuery({ queryKey: ['kinds', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidKinds(slug, pid), enabled })
  const { data: templates } = useQuery({ queryKey: ['templates', slug, 'Item', pid], queryFn: () => tw.getApiV1WorkspacesSlugTemplates(slug, { scope: 'Item', projectId: pid }), enabled })

  const project = projects.find(p => p.id === pid)
  const state = states?.find(s => s.id === stateId) ?? states?.find(s => s.isDefault)
  const kind = kinds?.find(k => k.id === kindId)
  const pickedLabels = labels?.filter(l => labelIds.includes(l.id)) ?? []

  function reset() { setTitle(''); setDescription(''); setKindId(''); setStateId(''); setPriority('None'); setDueDate(''); setLabelIds([]) }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!pid || busy || !title.trim()) return
    setBusy(true)
    try {
      const created = await tw.postApiV1WorkspacesSlugProjectsPidItems(slug, pid, {
        title: title.trim(), stateId: stateId || undefined, kindId: kindId || undefined, priority,
        dueDate: dueDate || undefined, descriptionHtml: description ? `<p>${description.replace(/\n/g, '<br/>')}</p>` : undefined,
        labelIds, isDraft,
      })
      reset()
      qclient.invalidateQueries({ queryKey: ['items', pid] })
      qclient.invalidateQueries({ queryKey: ['drafts', slug] })
      qclient.invalidateQueries({ queryKey: ['home', slug] })
      if (createMore) { toast.ok(isDraft ? `Đã lưu nháp “${created.title}”.` : `Đã tạo ${created.key}.`); titleRef.current?.focus(); return }
      onClose()
      if (isDraft) toast.ok('Đã lưu vào Nháp.')
      else if (projectId) toast.ok('Đã tạo công việc.')
      else { toast.ok('Đã tạo công việc.'); nav(`/${slug}/projects/${pid}/items/${created.id}`) }
    } catch { toast.err('Không tạo được công việc.') }
    finally { setBusy(false) }
  }

  const projectBadge = project && (
    <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[4px] text-[8px] font-bold text-white" style={{ background: project.color }}>{project.key.slice(0, 2)}</span>
  )
  const projectChip = projectId || writable.length <= 1
    ? project && <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-app px-2 text-[12.5px] text-1">{projectBadge}{project.name}</span>
    : (
      <Dropdown width={260} trigger={<button type="button" className="inline-flex h-7 items-center gap-1.5 rounded-md border border-app px-2 text-[12.5px] text-1 transition-colors hover:bg-app">{projectBadge}<span className="max-w-[180px] truncate">{project?.name ?? 'Chọn project'}</span><ChevronDown size={13} className="text-3" /></button>}>
        {close => writable.map(p => (
          <MenuItem key={p.id} label={p.name} onClick={() => { close(); setPid(p.id) }}
            icon={<span className="flex h-[18px] w-[18px] items-center justify-center rounded-[4px] text-[8px] font-bold text-white" style={{ background: p.color }}>{p.key.slice(0, 2)}</span>} />
        ))}
      </Dropdown>
    )

  return (
    <Modal open={open} onClose={onClose} size="xl" lead={projectChip} title={isDraft ? 'Bản nháp mới' : 'Công việc mới'}>
      {!projectId && writable.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-dntu-50 text-dntu-600 dark:bg-dntu-950 dark:text-dntu-200"><FolderPlus size={19} /></span>
          <p className="mt-3 text-[14px] font-medium text-1">Bạn chưa có project nào để ghi công việc</p>
          <p className="mt-1 text-[13px] text-3">{canCreateProject ? 'Tạo project mới hoặc nhờ trưởng nhóm thêm bạn vào project.' : 'Nhờ trưởng nhóm thêm bạn vào project để bắt đầu ghi công việc.'}</p>
          {canCreateProject && <button className="btn btn-primary btn-sm mt-4" onClick={() => { onClose(); openProjectCreate() }}>Tạo project</button>}
        </div>
      ) : (
        <form onSubmit={submit}>
          <input ref={titleRef} className="input h-11 text-[15px] font-medium" placeholder="Tên công việc — ví dụ: Thiết kế trang đăng nhập"
            value={title} onChange={e => setTitle(e.target.value)} required autoFocus />
          <textarea className="input mt-3 min-h-[120px] resize-y text-[14px] leading-relaxed" placeholder="Mô tả, tiêu chí nghiệm thu, đường dẫn tài liệu… (không bắt buộc)"
            value={description} onChange={e => setDescription(e.target.value)} />

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {!!templates?.length && (
              <Dropdown width={240} trigger={<PropChip><FileText size={13} className="text-3" />Từ mẫu</PropChip>}>
                {close => templates.map(t => {
                  let payload: { title?: string; priority?: string } = {}
                  try { payload = JSON.parse(t.payloadJson || '{}') } catch { /* ignore */ }
                  return <MenuItem key={t.id} label={t.name} onClick={() => {
                    close()
                    if (payload.title) setTitle(payload.title)
                    if (payload.priority) setPriority(payload.priority.charAt(0).toUpperCase() + payload.priority.slice(1))
                  }} />
                })}
              </Dropdown>
            )}
            <Dropdown width={210} trigger={<PropChip active={!!stateId}>{state ? <StateIcon group={state.group} color={state.color} size={14} /> : <StateIcon group="Backlog" color="#8a93a5" size={14} />}{state?.name ?? 'Trạng thái'}</PropChip>}>
              {close => (states ?? []).map(s => <MenuItem key={s.id} label={s.isDefault ? `${s.name} (mặc định)` : s.name} icon={<StateIcon group={s.group} color={s.color} />} onClick={() => { close(); setStateId(s.id) }} />)}
            </Dropdown>
            <Dropdown width={190} trigger={<PropChip active={priority !== 'None'}><PriorityIcon value={priority} />{priority === 'None' ? 'Độ ưu tiên' : priorityMeta(priority).label}</PropChip>}>
              {close => PRIORITIES.map(p => <MenuItem key={p.value} label={p.label} icon={<PriorityIcon value={p.value} />} onClick={() => { close(); setPriority(p.value) }} />)}
            </Dropdown>
            {!!kinds?.length && (
              <Dropdown width={200} trigger={<PropChip active={!!kind}>{kind ? <KindIcon icon={kind.icon} color={kind.color} size={13} /> : <Shapes size={13} className="text-3" />}{kind?.name ?? 'Loại'}</PropChip>}>
                {close => [
                  <MenuItem key="none" label="Mặc định" icon={<Shapes size={14} className="text-3" />} onClick={() => { close(); setKindId('') }} />,
                  ...kinds.map(k => <MenuItem key={k.id} label={k.name} icon={<KindIcon icon={k.icon} color={k.color} />} onClick={() => { close(); setKindId(k.id) }} />),
                ]}
              </Dropdown>
            )}
            {!!labels?.length && (
              <Dropdown width={220} trigger={
                <PropChip active={!!pickedLabels.length}>
                  {pickedLabels.length
                    ? <><span className="flex -space-x-0.5">{pickedLabels.slice(0, 3).map(l => <span key={l.id} className="h-2 w-2 rounded-full ring-1 ring-(--tw-surface)" style={{ background: l.color }} />)}</span>{pickedLabels.length === 1 ? pickedLabels[0].name : `${pickedLabels.length} nhãn`}</>
                    : <><Tag size={13} className="text-3" />Nhãn</>}
                </PropChip>}>
                {() => labels.map(l => {
                  const on = labelIds.includes(l.id)
                  return <MenuItem key={l.id} label={l.name} onClick={() => setLabelIds(ids => on ? ids.filter(x => x !== l.id) : [...ids, l.id])}
                    icon={<span className="flex h-[14px] w-[14px] items-center justify-center rounded-full" style={{ background: on ? l.color : 'transparent', boxShadow: `inset 0 0 0 1.5px ${l.color}` }}>{on && <Check size={9} strokeWidth={3.5} className="text-white" />}</span>} />
                })}
              </Dropdown>
            )}
            <DateChip variant="outline" icon={<CalendarDays size={13} className="text-3" />} placeholder="Hạn hoàn thành" value={dueDate || null} onChange={v => setDueDate(v ?? '')} />
          </div>

          <ModalFooter left={<>
            <Toggle checked={createMore} onChange={setCreateMore} label="Tạo tiếp" />
            <Toggle checked={isDraft} onChange={setIsDraft} label={<span title="Chưa hiện trong backlog chính, xem lại ở mục Nháp">Lưu làm nháp</span>} />
          </>}>
            <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
            <button className={cx('btn btn-primary')} disabled={!title.trim() || !pid || busy}>{busy ? 'Đang lưu…' : isDraft ? 'Lưu nháp' : 'Tạo công việc'}</button>
          </ModalFooter>
        </form>
      )}
    </Modal>
  )
}
