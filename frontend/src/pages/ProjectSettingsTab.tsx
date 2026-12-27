import { useState, type FormEvent } from 'react'
import { tw } from '../api'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Copy, Download, ExternalLink, GitBranch, Globe, ListChecks, Plug, Plus, RefreshCw, ShieldCheck, SlidersHorizontal, Trash2, Users, Workflow } from 'lucide-react'
import { useWorkspace } from '../stores/workspace'
import { Avatar, Confirm, cx, Dropdown, MenuItem, Toggle, toast } from '../components/ui'
import { timeAgo } from '../lib/utils'
import type { Kind, Project, State } from '../lib/types'
import { downloadFile } from '../lib/api'

const SETTINGS_SECTIONS = [
  { key: 'general', label: 'Thông tin chung', icon: SlidersHorizontal },
  { key: 'taxonomy', label: 'Trạng thái & phân loại', icon: ListChecks },
  { key: 'members', label: 'Thành viên', icon: Users },
  { key: 'workflow', label: 'Quy trình', icon: Workflow },
  { key: 'integrations', label: 'Tích hợp', icon: Plug },
  { key: 'danger', label: 'Vùng nguy hiểm', icon: AlertTriangle },
] as const

type SettingsSectionKey = (typeof SETTINGS_SECTIONS)[number]['key']

export function ProjectSettingsTab({ slug, pid, project }: { slug: string; pid: string; project: Project }) {
  const nav = useNavigate()
  const qclient = useQueryClient()
  const { reloadProjects } = useWorkspace()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const rawSection = searchParams.get('section')
  const section: SettingsSectionKey = SETTINGS_SECTIONS.some(s => s.key === rawSection) ? (rawSection as SettingsSectionKey) : 'general'
  const setSection = (key: SettingsSectionKey) => {
    const next = new URLSearchParams(searchParams)
    if (key === 'general') next.delete('section'); else next.set('section', key)
    setSearchParams(next, { replace: true })
  }
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description)

  const { data: states, refetch: refetchStates } = useQuery({ queryKey: ['states', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidStates(slug, pid) })
  const { data: labels, refetch: refetchLabels } = useQuery({ queryKey: ['labels', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidLabels(slug, pid) })
  const { data: kinds, refetch: refetchKinds } = useQuery({ queryKey: ['kinds', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidKinds(slug, pid) })
  const { data: members, refetch: refetchMembers } = useQuery({ queryKey: ['project-members', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidMembers(slug, pid) })
  const { data: wsMembers } = useQuery({ queryKey: ['ws-members', slug], queryFn: () => tw.getApiV1WorkspacesSlugMembers(slug) })

  async function saveGeneral() {
    await tw.patchApiV1WorkspacesSlugProjectsPid(slug, pid, { name: name.trim(), description })
    await reloadProjects()
    qclient.invalidateQueries({ queryKey: ['project'] })
    toast.ok('Đã lưu.')
  }

  async function archive(restore: boolean) {
    await tw.postApiV1WorkspacesSlugProjectsPidArchive(slug, pid, (restore ? { restore: true } : {}))
    await reloadProjects()
    qclient.invalidateQueries({ queryKey: ['project'] })
    toast.ok(restore ? 'Đã khôi phục project.' : 'Đã lưu trữ project.')
  }

  return (
    <div className="flex h-full flex-col md:flex-row">
      {/* sidebar điều hướng settings — cùng kiểu panel trái của Wiki */}
      <nav className="flex w-full shrink-0 gap-1 overflow-x-auto border-b border-app bg-surface p-3 md:w-56 md:flex-col md:gap-0.5 md:overflow-y-auto md:border-b-0 md:border-r">
        {SETTINGS_SECTIONS.map(s => (
          <button
            key={s.key}
            onClick={() => setSection(s.key)}
            className={cx(
              'flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] transition-colors md:whitespace-normal',
              section === s.key
                ? s.key === 'danger'
                  ? 'bg-dntu-50 font-semibold text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200'
                  : 'bg-dntu-50 font-semibold text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200'
                : s.key === 'danger'
                  ? 'text-dntu-600 hover:bg-dntu-50 dark:hover:bg-dntu-950'
                  : 'text-2 hover:bg-dntu-50 hover:text-dntu-700 dark:hover:bg-dntu-950'
            )}
          >
            <s.icon size={14} className={section === s.key ? '' : 'text-3'} />
            {s.label}
          </button>
        ))}
      </nav>

      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-8 p-4 sm:p-6">
      {/* general */}
      {section === 'general' && (
      <section className="card p-5">
        <h3 className="mb-4 text-[14px] font-bold text-1">Thông tin chung</h3>
        <div className="space-y-3">
          <input className="input" value={name} onChange={e => setName(e.target.value)} />
          <textarea className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Mô tả project…" />
          <div className="flex flex-wrap gap-4">
            {[['cyclesEnabled', 'Sprints'], ['modulesEnabled', 'Modules'], ['pagesEnabled', 'Wiki'], ['intakeEnabled', 'Intake'], ['viewsEnabled', 'Views']].map(([k, l]) => (
              <label key={k} className="flex cursor-pointer items-center gap-2 text-[13px] text-2">
                <input type="checkbox" className="h-4 w-4 accent-dntu-600" defaultChecked={(project as any)[k]}
                  onChange={async e => { await tw.patchApiV1WorkspacesSlugProjectsPid(slug, pid, { [k]: e.target.checked }); qclient.invalidateQueries({ queryKey: ['project'] }) }} />
                {l}
              </label>
            ))}
          </div>
          <div>
            <span className="mb-1 block text-[13px] font-medium text-2">Thang ước lượng</span>
            <select className="input max-w-xs py-1.5 text-[13px]" value={project.estimateScale}
              onChange={async e => { await tw.patchApiV1WorkspacesSlugProjectsPid(slug, pid, { estimateScale: e.target.value }); qclient.invalidateQueries({ queryKey: ['project'] }); qclient.invalidateQueries({ queryKey: ['projects'] }); toast.ok('Đã đổi thang ước lượng.') }}>
              <option value="Points">Điểm tự do (0–100)</option>
              <option value="Fibonacci">Fibonacci (1,2,3,5,8,13,21)</option>
              <option value="Linear">Tuyến tính (1–10)</option>
              <option value="Time">Thời gian (giờ)</option>
              <option value="None">Không dùng ước lượng</option>
            </select>
          </div>
          <button className="btn btn-primary btn-sm" onClick={saveGeneral}>Lưu thay đổi</button>
        </div>
      </section>
      )}

      {/* taxonomy — states + labels + kinds */}
      {section === 'taxonomy' && (<>
      <section className="card p-5">
        <h3 className="mb-1 text-[14px] font-bold text-1">Trạng thái công việc</h3>
        <p className="mb-3 text-xs text-3">Thứ tự hiển thị trên board Kanban và nhóm trạng thái.</p>
        {states?.map(s => (
          <div key={s.id} className="flex items-center gap-2 border-b border-app py-2 last:border-0">
            <input type="color" className="h-6 w-8 cursor-pointer rounded border border-app" value={s.color}
              onChange={async e => { await tw.patchApiV1WorkspacesSlugProjectsPidStatesSid(slug, pid, s.id, { color: e.target.value }); refetchStates() }} />
            <input className="input flex-1 border-0 bg-transparent py-1 text-[13px]" defaultValue={s.name} key={s.id + s.name}
              onBlur={async e => { if (e.target.value.trim() && e.target.value !== s.name) { await tw.patchApiV1WorkspacesSlugProjectsPidStatesSid(slug, pid, s.id, { name: e.target.value.trim() }); refetchStates() } }} />
            <select className="input w-auto py-1 text-xs" value={s.group}
              onChange={async e => { await tw.patchApiV1WorkspacesSlugProjectsPidStatesSid(slug, pid, s.id, { group: e.target.value }); refetchStates() }}>
              {[['Backlog', 'Tồn đọng'], ['Unstarted', 'Chưa làm'], ['Started', 'Đang làm'], ['Completed', 'Hoàn thành'], ['Cancelled', 'Đã hủy']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {s.isDefault && <span className="chip bg-mint-100 text-mint-700 dark:bg-mint-500/15">Mặc định</span>}
            {!s.isDefault && (
              <button className="text-xs text-3 hover:text-1" onClick={async () => { await tw.postApiV1WorkspacesSlugProjectsPidStatesSidDefault(slug, pid, s.id); refetchStates() }}>Đặt mặc định</button>
            )}
            <button className="text-3 hover:text-dntu-600" onClick={async () => {
              try { await tw.deleteApiV1WorkspacesSlugProjectsPidStatesSid(slug, pid, s.id); refetchStates() }
              catch { toast.err('Không xóa được — còn công việc đang ở trạng thái này.') }
            }}><Trash2 size={13} /></button>
          </div>
        ))}
        <AddState slug={slug} pid={pid} onDone={refetchStates} />
      </section>

      {/* labels */}
      <section className="card p-5">
        <h3 className="mb-3 text-[14px] font-bold text-1">Nhãn</h3>
        <div className="flex flex-wrap gap-2">
          {labels?.map(l => (
            <span key={l.id} className="chip group border border-transparent py-1" style={{ background: l.color + '1c', color: l.color }}>
              {l.name}
              <button className="opacity-50 hover:opacity-100" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidLabelsLid(slug, pid, l.id); refetchLabels(); qclient.invalidateQueries({ queryKey: ['items'] }) }}><Trash2 size={10} /></button>
            </span>
          ))}
          {!labels?.length && <span className="text-xs text-3">Chưa có nhãn nào.</span>}
        </div>
        <AddLabel slug={slug} pid={pid} onDone={refetchLabels} />
      </section>

      {/* kinds */}
      <section className="card p-5">
        <h3 className="mb-1 text-[14px] font-bold text-1">Loại công việc</h3>
        <p className="mb-3 text-xs text-3">Ví dụ: công việc, lỗi, tính năng, nghiên cứu — giúp phân loại backlog rõ hơn.</p>
        {kinds?.map(k => (
          <div key={k.id} className="flex items-center gap-2 border-b border-app py-2 last:border-0">
            <input type="color" className="h-6 w-8 cursor-pointer rounded border border-app" value={k.color}
              onChange={async e => { await tw.patchApiV1WorkspacesSlugProjectsPidKindsKid(slug, pid, k.id, { color: e.target.value }); refetchKinds() }} />
            <input className="input flex-1 border-0 bg-transparent py-1 text-[13px]" defaultValue={k.name} key={k.id + k.name}
              onBlur={async e => { if (e.target.value.trim() && e.target.value !== k.name) { await tw.patchApiV1WorkspacesSlugProjectsPidKindsKid(slug, pid, k.id, { name: e.target.value.trim() }); refetchKinds() } }} />
            {k.isDefault ? <span className="chip bg-mint-100 text-mint-700 dark:bg-mint-500/15">Mặc định</span> : (
              <button className="text-xs text-3 hover:text-1" onClick={async () => { await tw.patchApiV1WorkspacesSlugProjectsPidKindsKid(slug, pid, k.id, { isDefault: true }); refetchKinds() }}>Đặt mặc định</button>
            )}
            <button className="text-3 hover:text-dntu-600" onClick={async () => {
              try { await tw.deleteApiV1WorkspacesSlugProjectsPidKindsKid(slug, pid, k.id); refetchKinds() }
              catch { toast.err('Không xóa được — loại này đang được công việc sử dụng.') }
            }}><Trash2 size={13} /></button>
          </div>
        ))}
        <AddKind slug={slug} pid={pid} onDone={refetchKinds} />
      </section>
      </>)}

      {/* members */}
      {section === 'members' && (
      <section className="card p-5">
        <h3 className="mb-3 text-[14px] font-bold text-1">Thành viên project</h3>
        {members?.map(m => (
          <div key={m.id} className="flex items-center gap-3 border-b border-app py-2 last:border-0">
            <Avatar name={m.displayName} src={m.avatarUrl} size={28} />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium text-1">{m.displayName}</div>
              <div className="text-[11px] text-3">{m.email}</div>
            </div>
            <select className="input w-auto py-1 text-xs" value={m.role}
              onChange={async e => { await tw.patchApiV1WorkspacesSlugProjectsPidMembersUserId(slug, pid, m.userId, { role: e.target.value }); refetchMembers() }}>
              <option value="Lead">Trưởng nhóm</option><option value="Member">Thành viên</option><option value="Viewer">Chỉ xem</option>
            </select>
            <button className="text-3 hover:text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidMembersUserId(slug, pid, m.userId); refetchMembers() }}><Trash2 size={13} /></button>
          </div>
        ))}
        <Dropdown trigger={<button className="btn btn-outline btn-sm mt-3"><Plus size={13} /> Thêm thành viên</button>} width={260}>
          {close => {
            const existing = new Set(members?.map(m => m.userId))
            const candidates = wsMembers?.filter(m => !existing.has(m.userId)) ?? []
            if (!candidates.length) return <div className="p-2 text-xs text-3">Tất cả thành viên workspace đã ở trong project.</div>
            return candidates.map(m => (
              <MenuItem key={m.userId} label={m.displayName} icon={<Avatar name={m.displayName} size={18} />}
                onClick={async () => { close(); await tw.postApiV1WorkspacesSlugProjectsPidMembers(slug, pid, { userId: m.userId, role: 'Member' }); refetchMembers(); toast.ok('Đã thêm thành viên.') }} />
            ))
          }}
        </Dropdown>
      </section>
      )}

      {/* workflow — phê duyệt, quy tắc chuyển trạng thái, trường tùy chỉnh, mẫu */}
      {section === 'workflow' && (<>
      {/* F42 — phê duyệt trước khi hoàn thành */}
      <section className="card p-5">
        <div className="mb-1 flex items-center gap-2">
          <ShieldCheck size={16} className="text-dntu-600" />
          <h3 className="text-[14px] font-bold text-1">Phê duyệt khi hoàn thành</h3>
        </div>
        <p className="mb-3 text-xs text-3">Bắt buộc công việc phải có ít nhất một lượt phê duyệt trước khi chuyển sang trạng thái hoàn thành — hữu ích khi trưởng nhóm hoặc giảng viên cần kiểm tra trước khi chốt.</p>
        <Toggle checked={!!project.requireApprovalToComplete} label="Yêu cầu phê duyệt trước khi chuyển sang Hoàn thành"
          onChange={async v => { await tw.patchApiV1WorkspacesSlugProjectsPid(slug, pid, { requireApprovalToComplete: v }); qclient.invalidateQueries({ queryKey: ['project'] }); toast.ok('Đã lưu.') }} />
      </section>

      {/* F41 — quy tắc chuyển trạng thái */}
      <TransitionRulesSection slug={slug} pid={pid} states={states ?? []} />

      {/* F45 — trường tùy chỉnh */}
      <CustomFieldsSection slug={slug} pid={pid} kinds={kinds ?? []} />

      {/* F46 — mẫu công việc */}
      <TemplatesSection slug={slug} pid={pid} />
      </>)}

      {/* integrations — kết nối repo + intake công khai */}
      {section === 'integrations' && (<>
      {/* F51 — kết nối repo */}
      <ReposSection slug={slug} pid={pid} />

      {/* F53 — intake công khai */}
      <IntakeShareSection slug={slug} pid={pid} />
      </>)}

      {/* danger zone */}
      {section === 'danger' && (
      <section className="card border-dntu-300 p-5 dark:border-dntu-800">
        <h3 className="mb-2 text-[14px] font-bold text-dntu-600">Vùng nguy hiểm</h3>
        <div className="flex flex-wrap gap-2">
          {project.archivedAt
            ? <button className="btn btn-outline btn-sm" onClick={() => archive(true)}>Khôi phục project</button>
            : <button className="btn btn-outline btn-sm" onClick={() => archive(false)}>Lưu trữ project</button>}
          <button className="btn btn-outline btn-sm" onClick={async () => {
            const copy = await tw.postApiV1WorkspacesSlugProjectsPidDuplicate(slug, pid)
            await reloadProjects()
            toast.ok('Đã nhân bản project.')
            nav(`/${slug}/projects/${copy.id}`)
          }}>Nhân bản project</button>
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>Xóa project</button>
        </div>
        <button className="btn btn-outline btn-sm mt-2" onClick={async () => {
            try { await downloadFile(`/api/v1/workspaces/${slug}/projects/${pid}/export`, `${project.key}-export.csv`); toast.ok('Đã tải file CSV.') } catch { toast.err('Xuất CSV thất bại.') }
          }}>Xuất CSV công việc</button>
      </section>
      )}
        </div>
      </div>

      <Confirm open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Xóa project?" typeToConfirm={project.key} confirmLabel="Xóa project" icon={<Trash2 size={18} strokeWidth={1.9} />}
        message="Project sẽ bị xóa mềm cùng toàn bộ công việc bên trong. Thao tác này không thể hoàn tác từ giao diện."
        onConfirm={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPid(slug, pid); await reloadProjects(); nav(`/${slug}`) }} />
    </div>
  )
}


function AddState({ slug, pid, onDone }: { slug: string; pid: string; onDone: () => void }) {
  const [name, setName] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await tw.postApiV1WorkspacesSlugProjectsPidStates(slug, pid, { name: name.trim() })
    setName(''); onDone()
  }
  return (
    <form onSubmit={submit} className="mt-3 flex gap-2">
      <input className="input py-1.5 text-xs" placeholder="Trạng thái mới — ví dụ: Chờ review" value={name} onChange={e => setName(e.target.value)} />
      <button className="btn btn-outline btn-sm" disabled={!name.trim()}><Plus size={12} /></button>
    </form>
  )
}

function AddLabel({ slug, pid, onDone }: { slug: string; pid: string; onDone: () => void }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState('#ab1f24')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await tw.postApiV1WorkspacesSlugProjectsPidLabels(slug, pid, { name: name.trim(), color })
    setName(''); onDone()
  }
  return (
    <form onSubmit={submit} className="mt-3 flex items-center gap-2">
      <input type="color" className="h-7 w-9 cursor-pointer rounded border border-app" value={color} onChange={e => setColor(e.target.value)} />
      <input className="input py-1.5 text-xs" placeholder="Nhãn mới — ví dụ: urgent, backend" value={name} onChange={e => setName(e.target.value)} />
      <button className="btn btn-outline btn-sm" disabled={!name.trim()}><Plus size={12} /></button>
    </form>
  )
}

function AddKind({ slug, pid, onDone }: { slug: string; pid: string; onDone: () => void }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState('#46505c')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidKinds(slug, pid, { name: name.trim(), color, icon: 'task' })
      setName(''); onDone()
    } catch { toast.err('Không tạo được loại công việc.') }
  }
  return (
    <form onSubmit={submit} className="mt-3 flex items-center gap-2">
      <input type="color" className="h-7 w-9 cursor-pointer rounded border border-app" value={color} onChange={e => setColor(e.target.value)} />
      <input className="input py-1.5 text-xs" placeholder="Loại mới — ví dụ: Nghiên cứu, Review" value={name} onChange={e => setName(e.target.value)} />
      <button className="btn btn-outline btn-sm" disabled={!name.trim()}><Plus size={12} /></button>
    </form>
  )
}



const ROLE_LABELS: Record<string, string> = { Member: 'Thành viên trở lên', Lead: 'Chỉ trưởng nhóm' }

// F41 — quy tắc chuyển trạng thái: giới hạn ai được chuyển công việc sang trạng thái nhất định.
function TransitionRulesSection({ slug, pid, states }: { slug: string; pid: string; states: State[] }) {
  const { data: rules, refetch } = useQuery({ queryKey: ['transition-rules', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidTransitionRules(slug, pid) })
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [minRole, setMinRole] = useState('Member')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!toId || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidTransitionRules(slug, pid, { fromStateId: fromId || null, toStateId: toId, minRole })
      setToId(''); refetch(); toast.ok('Đã thêm quy tắc.')
    } catch { toast.err('Không thêm được quy tắc.') }
    finally { setBusy(false) }
  }

  return (
    <section className="card p-5">
      <div className="mb-1 flex items-center gap-2">
        <ListChecks size={16} className="text-dntu-600" />
        <h3 className="text-[14px] font-bold text-1">Quy tắc chuyển trạng thái</h3>
      </div>
      <p className="mb-3 text-xs text-3">Giới hạn ai được kéo công việc sang trạng thái nhất định — ví dụ chỉ trưởng nhóm được chuyển sang "Đã duyệt".</p>
      {!rules?.length && <p className="mb-2 text-[12.5px] text-3">Chưa có quy tắc — mọi thành viên được chuyển sang mọi trạng thái.</p>}
      {rules?.map(r => (
        <div key={r.id} className="flex items-center gap-2 border-b border-app py-2 last:border-0 text-[13px]">
          <span className="text-2">{r.fromStateName ?? 'Mọi trạng thái'}</span>
          <span className="text-3">→</span>
          <span className="font-medium" style={{ color: r.toStateColor }}>{r.toStateName}</span>
          <span className="chip bg-ink-100 text-[11px] text-2 dark:bg-ink-800">{ROLE_LABELS[r.minRole] ?? r.minRole}</span>
          <div className="flex-1" />
          <button className="text-3 hover:text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidTransitionRulesRid(slug, pid, r.id); refetch() }}><Trash2 size={13} /></button>
        </div>
      ))}
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-2">
        <select className="input w-auto py-1 text-xs" value={fromId} onChange={e => setFromId(e.target.value)}>
          <option value="">Từ mọi trạng thái</option>
          {states.map(s => <option key={s.id} value={s.id}>Từ "{s.name}"</option>)}
        </select>
        <select className="input w-auto py-1 text-xs" value={toId} onChange={e => setToId(e.target.value)}>
          <option value="">— sang trạng thái —</option>
          {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="input w-auto py-1 text-xs" value={minRole} onChange={e => setMinRole(e.target.value)}>
          <option value="Member">Thành viên trở lên</option>
          <option value="Lead">Chỉ trưởng nhóm</option>
        </select>
        <button className="btn btn-outline btn-sm" disabled={!toId || busy}><Plus size={12} /> Thêm</button>
      </form>
    </section>
  )
}

// F45 — trường tùy chỉnh theo loại công việc (điểm số, link nộp, trạng thái review…)
const FIELD_TYPES: [string, string][] = [['Text', 'Văn bản'], ['Number', 'Số'], ['Date', 'Ngày'], ['Select', 'Chọn một'], ['MultiSelect', 'Chọn nhiều'], ['Checkbox', 'Đúng/sai'], ['Url', 'Liên kết']]

function CustomFieldsSection({ slug, pid, kinds }: { slug: string; pid: string; kinds: Kind[] }) {
  const { data: fields, refetch } = useQuery({ queryKey: ['custom-fields', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidCustomFields(slug, pid) })
  const [name, setName] = useState('')
  const [type, setType] = useState('Text')
  const [kindId, setKindId] = useState('')
  const [options, setOptions] = useState('')
  const [required, setRequired] = useState(false)
  const [busy, setBusy] = useState(false)
  const needsOptions = type === 'Select' || type === 'MultiSelect'

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidCustomFields(slug, pid, {
        name: name.trim(), type, kindId: kindId || undefined, required,
        optionsJson: needsOptions ? JSON.stringify(options.split(',').map(s => s.trim()).filter(Boolean)) : undefined,
      })
      setName(''); setOptions(''); setRequired(false); refetch(); toast.ok('Đã thêm trường tùy chỉnh.')
    } catch { toast.err('Không thêm được trường — kiểm tra lại tùy chọn.') }
    finally { setBusy(false) }
  }

  return (
    <section className="card p-5">
      <h3 className="mb-1 text-[14px] font-bold text-1">Trường tùy chỉnh</h3>
      <p className="mb-3 text-xs text-3">Thêm thuộc tính riêng cho công việc — điểm số, link nộp bài, môn học… Gắn với một loại công việc cụ thể hoặc áp cho tất cả.</p>
      {fields?.map(f => (
        <div key={f.id} className="flex items-center gap-2 border-b border-app py-2 last:border-0 text-[13px]">
          <span className="font-medium text-1">{f.name}</span>
          <span className="chip bg-ink-100 text-[11px] text-2 dark:bg-ink-800">{FIELD_TYPES.find(t => t[0] === f.type)?.[1] ?? f.type}</span>
          {f.kindName && <span className="chip bg-dntu-50 text-[11px] text-dntu-700 dark:bg-dntu-950 dark:text-dntu-200">{f.kindName}</span>}
          {f.required && <span className="chip bg-amber-100 text-[11px] text-amber-700 dark:bg-amber-500/15 dark:text-amber-200">Bắt buộc</span>}
          <div className="flex-1" />
          <button className="text-3 hover:text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidCustomFieldsFid(slug, pid, f.id); refetch() }}><Trash2 size={13} /></button>
        </div>
      ))}
      {!fields?.length && <p className="mb-2 text-[12.5px] text-3">Chưa có trường nào.</p>}
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2">
        <input className="input w-44 py-1 text-xs" placeholder="Tên trường — ví dụ: Điểm đồ án" value={name} onChange={e => setName(e.target.value)} />
        <select className="input w-auto py-1 text-xs" value={type} onChange={e => setType(e.target.value)}>
          {FIELD_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select className="input w-auto py-1 text-xs" value={kindId} onChange={e => setKindId(e.target.value)}>
          <option value="">Mọi loại công việc</option>
          {kinds.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
        {needsOptions && <input className="input w-44 py-1 text-xs" placeholder="Tùy chọn, phân cách bởi dấu phẩy" value={options} onChange={e => setOptions(e.target.value)} />}
        <label className="flex items-center gap-1.5 text-[12px] text-2"><input type="checkbox" className="h-3.5 w-3.5 accent-dntu-600" checked={required} onChange={e => setRequired(e.target.checked)} /> Bắt buộc</label>
        <button className="btn btn-outline btn-sm" disabled={!name.trim() || busy}><Plus size={12} /> Thêm</button>
      </form>
    </section>
  )
}

// F46 — mẫu công việc của project (payload JSON áp khi tạo mới từ mẫu)
function TemplatesSection({ slug, pid }: { slug: string; pid: string }) {
  const { data: templates, refetch } = useQuery({ queryKey: ['templates', slug, 'Item', pid], queryFn: () => tw.getApiV1WorkspacesSlugTemplates(slug, { scope: 'Item', projectId: pid }) })
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('none')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugTemplates(slug, {
        name: name.trim(), scope: 'Item', projectId: pid,
        payloadJson: JSON.stringify({ title, ...(priority !== 'none' ? { priority } : {}) }),
      })
      setName(''); setTitle(''); setPriority('none'); refetch(); toast.ok('Đã lưu mẫu công việc.')
    } catch { toast.err('Không lưu được mẫu.') }
    finally { setBusy(false) }
  }

  return (
    <section className="card p-5">
      <h3 className="mb-1 text-[14px] font-bold text-1">Mẫu công việc</h3>
      <p className="mb-3 text-xs text-3">Mẫu điền sẵn nội dung khi tạo công việc — ví dụ checklist báo cáo tuần, biên bản họp.</p>
      {templates?.map(t => {
        let payload: { title?: string; priority?: string } = {}
        try { payload = JSON.parse(t.payloadJson || '{}') } catch { /* ignore */ }
        return (
          <div key={t.id} className="flex items-center gap-2 border-b border-app py-2 last:border-0 text-[13px]">
            <span className="font-medium text-1">{t.name}</span>
            <span className="text-3">{payload.title ? `tiêu đề "${payload.title}"` : 'không điền sẵn tiêu đề'}{payload.priority ? ` · ưu tiên ${payload.priority}` : ''}</span>
            <div className="flex-1" />
            <button className="text-3 hover:text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugTemplatesTid(slug, t.id); refetch() }}><Trash2 size={13} /></button>
          </div>
        )
      })}
      {!templates?.length && <p className="mb-2 text-[12.5px] text-3">Chưa có mẫu nào.</p>}
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2">
        <input className="input w-36 py-1 text-xs" placeholder="Tên mẫu" value={name} onChange={e => setName(e.target.value)} />
        <input className="input w-48 py-1 text-xs" placeholder="Tiêu đề điền sẵn" value={title} onChange={e => setTitle(e.target.value)} />
        <select className="input w-auto py-1 text-xs" value={priority} onChange={e => setPriority(e.target.value)}>
          <option value="none">Không ưu tiên</option><option value="low">Thấp</option><option value="medium">Trung bình</option><option value="high">Cao</option><option value="urgent">Khẩn cấp</option>
        </select>
        <button className="btn btn-outline btn-sm" disabled={!name.trim() || busy}><Plus size={12} /> Lưu mẫu</button>
      </form>
    </section>
  )
}

// F51 — kết nối GitHub/GitLab + import issue thành công việc
function ReposSection({ slug, pid }: { slug: string; pid: string }) {
  const { data: repos, refetch } = useQuery({ queryKey: ['repos', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidRepos(slug, pid) })
  const [provider, setProvider] = useState('GitHub')
  const [repoUrl, setRepoUrl] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [importing, setImporting] = useState<string | null>(null)
  const [hookFor, setHookFor] = useState<string | null>(null)
  const { data: hook, refetch: refetchHook } = useQuery({
    queryKey: ['repo-webhook', hookFor], enabled: !!hookFor,
    queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidReposRidWebhook(slug, pid, hookFor!),
  })
  const copy = async (v: string) => { try { await navigator.clipboard.writeText(v); toast.ok('Đã copy.') } catch { toast.info(`Trình duyệt chặn sao chép tự động — hãy chép thủ công: ${v}`) } }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!repoUrl.trim() || busy) return
    setBusy(true)
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidRepos(slug, pid, { provider, repoUrl: repoUrl.trim(), accessToken: token.trim() || undefined })
      setRepoUrl(''); setToken(''); refetch(); toast.ok('Đã kết nối repo.')
    } catch { toast.err('Không kết nối được repo — kiểm tra lại URL.') }
    finally { setBusy(false) }
  }

  return (
    <section className="card p-5">
      <div className="mb-1 flex items-center gap-2">
        <GitBranch size={16} className="text-dntu-600" />
        <h3 className="text-[14px] font-bold text-1">Kết nối repo Git</h3>
      </div>
      <p className="mb-3 text-xs text-3">Liên kết GitHub/GitLab để kéo issue về làm công việc. Với repo private, dán personal access token chỉ-đọc. Bật webhook để PR/MR và commit có mã công việc (vd. WEB-12) tự gắn vào công việc; PR/MR merge sẽ tự chuyển công việc sang Hoàn thành.</p>
      {repos?.map(r => (
      <div key={r.id} className="border-b border-app last:border-0">
        <div className="flex items-center gap-2 py-2 text-[13px]">
          <span className="chip bg-ink-100 text-[11px] text-2 dark:bg-ink-800">{r.provider}</span>
          <a className="min-w-0 flex-1 truncate text-1 hover:text-dntu-600" href={r.repoUrl} target="_blank" rel="noreferrer">{r.repoUrl.replace(/^https?:\/\//, '')} <ExternalLink size={10} className="inline" /></a>
          {r.hasToken && <span className="text-[11px] text-3">có token</span>}
          <span className="text-[12px] text-3">{r.linkedItems} issue liên kết{r.lastSyncAt ? ` · đồng bộ ${timeAgo(r.lastSyncAt)}` : ''}</span>
          <button className="btn btn-outline btn-sm" disabled={importing === r.id} onClick={async () => {
            setImporting(r.id)
            try {
              const res = await tw.postApiV1WorkspacesSlugProjectsPidReposRidImport(slug, pid, r.id)
              toast.ok(`Đã nhập ${res.imported} issue${res.skipped ? `, bỏ qua ${res.skipped} đã có` : ''}.`); refetch()
            } catch { toast.err('Import thất bại — kiểm tra repo và token.') }
            finally { setImporting(null) }
          }}>{importing === r.id ? <RefreshCw size={12} className="animate-spin" /> : <Download size={12} />} Import issue</button>
          <button className="btn btn-outline btn-sm" onClick={() => setHookFor(hookFor === r.id ? null : r.id)}><Plug size={12} /> Webhook</button>
          <button className="text-3 hover:text-dntu-600" onClick={async () => { await tw.deleteApiV1WorkspacesSlugProjectsPidReposRid(slug, pid, r.id); refetch() }}><Trash2 size={13} /></button>
        </div>
        {hookFor === r.id && (
          <div className="mb-3 space-y-2 rounded-md border border-app bg-ink-50 p-3 text-[12.5px] dark:bg-ink-900">
            {!hook ? <p className="text-3">Đang tải…</p> : <>
              <div className="flex items-center gap-2"><span className="w-24 shrink-0 text-3">Payload URL</span><code className="min-w-0 flex-1 truncate">{hook.url}</code><button className="btn btn-ghost btn-sm px-1.5" onClick={() => copy(hook.url)}><Copy size={12} /></button></div>
              <div className="flex items-center gap-2"><span className="w-24 shrink-0 text-3">Secret</span><code className="min-w-0 flex-1 truncate">{hook.secret}</code><button className="btn btn-ghost btn-sm px-1.5" onClick={() => copy(hook.secret)}><Copy size={12} /></button>
                <button className="btn btn-ghost btn-sm px-1.5" title="Tạo secret mới" onClick={async () => { await tw.postApiV1WorkspacesSlugProjectsPidReposRidWebhookRegenerate(slug, pid, r.id); refetchHook(); toast.ok('Đã tạo secret mới — nhớ cập nhật bên ' + r.provider + '.') }}><RefreshCw size={12} /></button></div>
              <p className="text-3">{r.provider === 'GitHub'
                ? 'GitHub: Settings → Webhooks → Add webhook. Content type: application/json; chọn sự kiện Pull requests và Pushes.'
                : 'GitLab: Settings → Webhooks. Dán URL, điền Secret token; tick Merge request events và Push events.'}</p>
            </>}
          </div>
        )}
      </div>
      ))}
      {!repos?.length && <p className="mb-2 text-[12.5px] text-3">Chưa kết nối repo nào.</p>}
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2">
        <select className="input w-auto py-1 text-xs" value={provider} onChange={e => setProvider(e.target.value)}>
          <option value="GitHub">GitHub</option><option value="GitLab">GitLab</option>
        </select>
        <input className="input w-64 py-1 text-xs" placeholder="https://github.com/nhom/do-an" value={repoUrl} onChange={e => setRepoUrl(e.target.value)} />
        <input type="password" className="input w-44 py-1 text-xs" placeholder="Access token (tùy chọn)" value={token} onChange={e => setToken(e.target.value)} autoComplete="off" />
        <button className="btn btn-outline btn-sm" disabled={!repoUrl.trim() || busy}><Plus size={12} /> Kết nối</button>
      </form>
    </section>
  )
}

// F53 — biểu mẫu nạp yêu cầu công khai qua liên kết (không cần tài khoản)
function IntakeShareSection({ slug, pid }: { slug: string; pid: string }) {
  const { data: share, refetch, isLoading } = useQuery({ queryKey: ['intake-share', pid], queryFn: () => tw.getApiV1WorkspacesSlugProjectsPidIntakeShare(slug, pid) })
  const [busy, setBusy] = useState(false)
  const publicUrl = share ? `${location.origin}/intake/${share.token}` : ''

  async function create() {
    setBusy(true)
    try { await tw.postApiV1WorkspacesSlugProjectsPidIntakeShare(slug, pid, { enabled: true }); refetch(); toast.ok('Đã bật form nạp công khai.') }
    catch { toast.err('Không bật được form.') }
    finally { setBusy(false) }
  }
  async function update(patch: { enabled?: boolean; requireEmail?: boolean; allowPriority?: boolean }) {
    try { await tw.postApiV1WorkspacesSlugProjectsPidIntakeShare(slug, pid, patch); refetch() }
    catch { toast.err('Không cập nhật được.') }
  }

  if (isLoading) return null
  return (
    <section className="card p-5">
      <div className="mb-1 flex items-center gap-2">
        <Globe size={16} className="text-dntu-600" />
        <h3 className="text-[14px] font-bold text-1">Form nạp yêu cầu công khai</h3>
      </div>
      <p className="mb-3 text-xs text-3">Chia sẻ liên kết để người ngoài (giảng viên, đối tác) gửi yêu cầu vào hộp nạp mà không cần tài khoản.</p>
      {!share ? (
        <button className="btn btn-outline btn-sm" disabled={busy} onClick={create}><Plus size={12} /> Bật form công khai</button>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-lg bg-app p-2.5">
            <input readOnly className="input flex-1 border-0 bg-transparent py-1 font-mono text-[11.5px]" value={publicUrl} onFocus={e => e.target.select()} />
            <button className="btn btn-outline btn-sm" onClick={async () => { await navigator.clipboard.writeText(publicUrl); toast.ok('Đã chép liên kết.') }}><Copy size={12} /> Chép</button>
            <a className="btn btn-ghost btn-sm" href={publicUrl} target="_blank" rel="noreferrer" title="Mở form"><ExternalLink size={13} /></a>
          </div>
          <div className="flex flex-wrap gap-5">
            <Toggle checked={share.enabled} label="Đang mở form" onChange={v => update({ enabled: v })} />
            <Toggle checked={share.requireEmail} label="Bắt buộc email" onChange={v => update({ requireEmail: v })} />
            <Toggle checked={share.allowPriority} label="Cho chọn mức ưu tiên" onChange={v => update({ allowPriority: v })} />
          </div>
          <button className="btn btn-outline btn-sm" onClick={async () => {
            if (!confirm('Tạo lại liên kết sẽ vô hiệu liên kết cũ ngay lập tức. Tiếp tục?')) return
            try { await tw.postApiV1WorkspacesSlugProjectsPidIntakeShareRegenerate(slug, pid); refetch(); toast.ok('Đã tạo liên kết mới — liên kết cũ không còn dùng được.') }
            catch { toast.err('Không tạo lại được liên kết.') }
          }}><RefreshCw size={12} /> Tạo lại liên kết</button>
        </div>
      )}
    </section>
  )
}
