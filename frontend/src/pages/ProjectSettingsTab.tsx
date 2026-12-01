import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { del, patch, post } from '../lib/api'
import { useWorkspace } from '../stores/workspace'
import { Avatar, Confirm, Dropdown, MenuItem, toast } from '../components/ui'
import type { Project, State, Label, MemberInfo } from '../lib/types'

export function ProjectSettingsTab({ slug, pid, project }: { slug: string; pid: string; project: Project }) {
  const nav = useNavigate()
  const qclient = useQueryClient()
  const { reloadProjects } = useWorkspace()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description)

  const { data: states, refetch: refetchStates } = useQuery({ queryKey: ['states', pid], queryFn: () => get2<State[]>(`/api/v1/workspaces/${slug}/projects/${pid}/states`) })
  const { data: labels, refetch: refetchLabels } = useQuery({ queryKey: ['labels', pid], queryFn: () => get2<Label[]>(`/api/v1/workspaces/${slug}/projects/${pid}/labels`) })
  const { data: members, refetch: refetchMembers } = useQuery({ queryKey: ['project-members', pid], queryFn: () => get2<MemberInfo[]>(`/api/v1/workspaces/${slug}/projects/${pid}/members`) })
  const { data: wsMembers } = useQuery({ queryKey: ['ws-members', slug], queryFn: () => get2<MemberInfo[]>(`/api/v1/workspaces/${slug}/members`) })

  async function saveGeneral() {
    await patch(`/api/v1/workspaces/${slug}/projects/${pid}`, { name: name.trim(), description })
    await reloadProjects()
    qclient.invalidateQueries({ queryKey: ['project'] })
    toast.ok('Đã lưu.')
  }

  async function archive(restore: boolean) {
    await post(`/api/v1/workspaces/${slug}/projects/${pid}/archive${restore ? '?restore=true' : ''}`)
    await reloadProjects()
    qclient.invalidateQueries({ queryKey: ['project'] })
    toast.ok(restore ? 'Đã khôi phục project.' : 'Đã lưu trữ project.')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 overflow-y-auto p-6">
      {/* general */}
      <section className="card p-5">
        <h3 className="mb-4 text-[14px] font-bold text-1">Thông tin chung</h3>
        <div className="space-y-3">
          <input className="input" value={name} onChange={e => setName(e.target.value)} />
          <textarea className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Mô tả project…" />
          <div className="flex flex-wrap gap-4">
            {[['cyclesEnabled', 'Sprints'], ['modulesEnabled', 'Modules'], ['pagesEnabled', 'Wiki'], ['intakeEnabled', 'Intake'], ['viewsEnabled', 'Views']].map(([k, l]) => (
              <label key={k} className="flex cursor-pointer items-center gap-2 text-[13px] text-2">
                <input type="checkbox" className="h-4 w-4 accent-dntu-600" defaultChecked={(project as any)[k]}
                  onChange={async e => { await patch(`/api/v1/workspaces/${slug}/projects/${pid}`, { [k]: e.target.checked }); qclient.invalidateQueries({ queryKey: ['project'] }) }} />
                {l}
              </label>
            ))}
          </div>
          <button className="btn btn-primary btn-sm" onClick={saveGeneral}>Lưu thay đổi</button>
        </div>
      </section>

      {/* states */}
      <section className="card p-5">
        <h3 className="mb-1 text-[14px] font-bold text-1">Trạng thái công việc</h3>
        <p className="mb-3 text-xs text-3">Thứ tự hiển thị trên board Kanban và nhóm trạng thái.</p>
        {states?.map(s => (
          <div key={s.id} className="flex items-center gap-2 border-b border-app py-2 last:border-0">
            <input type="color" className="h-6 w-8 cursor-pointer rounded border border-app" value={s.color}
              onChange={async e => { await patch(`/api/v1/workspaces/${slug}/projects/${pid}/states/${s.id}`, { color: e.target.value }); refetchStates() }} />
            <input className="input flex-1 border-0 bg-transparent py-1 text-[13px]" defaultValue={s.name} key={s.id + s.name}
              onBlur={async e => { if (e.target.value.trim() && e.target.value !== s.name) { await patch(`/api/v1/workspaces/${slug}/projects/${pid}/states/${s.id}`, { name: e.target.value.trim() }); refetchStates() } }} />
            <select className="input w-auto py-1 text-xs" value={s.group}
              onChange={async e => { await patch(`/api/v1/workspaces/${slug}/projects/${pid}/states/${s.id}`, { group: e.target.value }); refetchStates() }}>
              {[['Backlog', 'Tồn đọng'], ['Unstarted', 'Chưa làm'], ['Started', 'Đang làm'], ['Completed', 'Hoàn thành'], ['Cancelled', 'Đã hủy']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {s.isDefault && <span className="chip bg-mint-100 text-mint-700 dark:bg-mint-500/15">Mặc định</span>}
            {!s.isDefault && (
              <button className="text-xs text-3 hover:text-1" onClick={async () => { await post(`/api/v1/workspaces/${slug}/projects/${pid}/states/${s.id}/default`); refetchStates() }}>Đặt mặc định</button>
            )}
            <button className="text-3 hover:text-dntu-600" onClick={async () => {
              try { await del(`/api/v1/workspaces/${slug}/projects/${pid}/states/${s.id}`); refetchStates() }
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
              <button className="opacity-50 hover:opacity-100" onClick={async () => { await del(`/api/v1/workspaces/${slug}/projects/${pid}/labels/${l.id}`); refetchLabels(); qclient.invalidateQueries({ queryKey: ['items'] }) }}><Trash2 size={10} /></button>
            </span>
          ))}
          {!labels?.length && <span className="text-xs text-3">Chưa có nhãn nào.</span>}
        </div>
        <AddLabel slug={slug} pid={pid} onDone={refetchLabels} />
      </section>

      {/* members */}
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
              onChange={async e => { await patch(`/api/v1/workspaces/${slug}/projects/${pid}/members/${m.userId}`, { role: e.target.value }); refetchMembers() }}>
              <option value="Lead">Trưởng nhóm</option><option value="Member">Thành viên</option><option value="Viewer">Chỉ xem</option>
            </select>
            <button className="text-3 hover:text-dntu-600" onClick={async () => { await del(`/api/v1/workspaces/${slug}/projects/${pid}/members/${m.userId}`); refetchMembers() }}><Trash2 size={13} /></button>
          </div>
        ))}
        <Dropdown trigger={<button className="btn btn-outline btn-sm mt-3"><Plus size={13} /> Thêm thành viên</button>} width={260}>
          {close => {
            const existing = new Set(members?.map(m => m.userId))
            const candidates = wsMembers?.filter(m => !existing.has(m.userId)) ?? []
            if (!candidates.length) return <div className="p-2 text-xs text-3">Tất cả thành viên workspace đã ở trong project.</div>
            return candidates.map(m => (
              <MenuItem key={m.userId} label={m.displayName} icon={<Avatar name={m.displayName} size={18} />}
                onClick={async () => { close(); await post(`/api/v1/workspaces/${slug}/projects/${pid}/members`, { userId: m.userId, role: 'Member' }); refetchMembers(); toast.ok('Đã thêm thành viên.') }} />
            ))
          }}
        </Dropdown>
      </section>

      {/* danger zone */}
      <section className="card border-dntu-300 p-5 dark:border-dntu-800">
        <h3 className="mb-2 text-[14px] font-bold text-dntu-600">Vùng nguy hiểm</h3>
        <div className="flex flex-wrap gap-2">
          {project.archivedAt
            ? <button className="btn btn-outline btn-sm" onClick={() => archive(true)}>Khôi phục project</button>
            : <button className="btn btn-outline btn-sm" onClick={() => archive(false)}>Lưu trữ project</button>}
          <button className="btn btn-outline btn-sm" onClick={async () => {
            const copy = await post<{ id: string }>(`/api/v1/workspaces/${slug}/projects/${pid}/duplicate`)
            await reloadProjects()
            toast.ok('Đã nhân bản project.')
            nav(`/${slug}/projects/${copy.id}`)
          }}>Nhân bản project</button>
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>Xóa project</button>
        </div>
        <button className="btn btn-outline btn-sm mt-2" onClick={async () => {
            try {
              const { loadTokens } = await import('../lib/api')
              const res = await fetch(`/api/v1/workspaces/${slug}/projects/${pid}/export`, { headers: { Authorization: `Bearer ${loadTokens()?.accessToken}` } })
              if (!res.ok) throw new Error()
              const blob = await res.blob()
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url; a.download = `${project.key}-export.csv`; a.click()
              URL.revokeObjectURL(url)
              toast.ok('Đã tải file CSV.')
            } catch { toast.err('Xuất CSV thất bại.') }
          }}>Xuất CSV công việc</button>
      </section>

      <Confirm open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Xóa project?"
        message="Project sẽ bị xóa mềm cùng toàn bộ công việc bên trong. Thao tác này không thể hoàn tác từ giao diện."
        onConfirm={async () => { await del(`/api/v1/workspaces/${slug}/projects/${pid}`); await reloadProjects(); nav(`/${slug}`) }} />
    </div>
  )
}

async function get2<T>(url: string): Promise<T> {
  const { get } = await import('../lib/api')
  return get<T>(url)
}

function AddState({ slug, pid, onDone }: { slug: string; pid: string; onDone: () => void }) {
  const [name, setName] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await post(`/api/v1/workspaces/${slug}/projects/${pid}/states`, { name: name.trim() })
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
    await post(`/api/v1/workspaces/${slug}/projects/${pid}/labels`, { name: name.trim(), color })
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


