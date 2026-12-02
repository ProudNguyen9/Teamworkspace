import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Users, X } from 'lucide-react'
import { tw } from '../api'
import { Avatar, Modal, toast, cx } from '../components/ui'
import type { TeamDto, TeamDetailDto } from '../api/generated'

const TEAM_COLORS = ['#AB1F24', '#3366ff', '#0e9f6e', '#e8833a', '#8b5cf6', '#0ea5e9', '#e8c53a', '#24262B']

// Quản lý teams của workspace — tạo/sửa/xoá team và thành viên.
// Team dùng để gán công việc theo nhóm thay vì từng cá nhân.
export function TeamsSection({ slug, isAdmin }: { slug: string; isAdmin: boolean }) {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<TeamDto | null>(null)
  const [creating, setCreating] = useState(false)
  const [openTeamId, setOpenTeamId] = useState<string | null>(null)

  const { data: teams } = useQuery({
    queryKey: ['teams', slug],
    queryFn: () => tw.getApiV1WorkspacesSlugTeams(slug),
  })

  async function remove(id: string) {
    await tw.deleteApiV1WorkspacesSlugTeamsTid(slug, id)
    qc.invalidateQueries({ queryKey: ['teams', slug] })
    toast.ok('Đã xóa team.')
  }

  return (
    <section className="card mb-6 p-5">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-1"><Users size={15} /> Teams</h2>
        {isAdmin && (
          <button className="btn btn-outline btn-sm" onClick={() => setCreating(true)}><Plus size={13} /> Tạo team</button>
        )}
      </div>
      <p className="mb-4 text-xs text-3">Nhóm thành viên theo team — gán công việc cho cả team thay vì từng người.</p>

      {!teams?.length && <div className="py-3 text-center text-xs text-3">Chưa có team nào.{isAdmin ? ' Tạo team đầu tiên để nhóm thành viên.' : ''}</div>}
      <div className="space-y-1.5">
        {teams?.map(t => (
          <div key={t.id} className="group flex items-center gap-3 rounded-lg border border-app px-3 py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[13px] font-bold text-white" style={{ background: t.color }}>
              {t.icon || t.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-1">{t.name}</div>
              {t.description && <div className="line-clamp-1 text-[11px] text-3">{t.description}</div>}
            </div>
            <span className="text-[11px] text-3">{t.memberCount} thành viên</span>
            <button className="text-xs font-medium text-dntu-600 hover:underline" onClick={() => setOpenTeamId(t.id)}>Chi tiết</button>
            {isAdmin && (
              <>
                <button className="hidden text-xs text-3 hover:text-1 group-hover:block" onClick={() => setEditing(t)}>Sửa</button>
                <button className="hidden group-hover:block" onClick={() => remove(t.id)}><X size={13} className="text-3 hover:text-dntu-600" /></button>
              </>
            )}
          </div>
        ))}
      </div>

      {(creating || editing) && (
        <TeamForm slug={slug} team={editing} onClose={() => { setCreating(false); setEditing(null) }} />
      )}
      {openTeamId && <TeamDetailModal slug={slug} teamId={openTeamId} isAdmin={isAdmin} onClose={() => setOpenTeamId(null)} />}
    </section>
  )
}

function TeamForm({ slug, team, onClose }: { slug: string; team: TeamDto | null; onClose: () => void }) {
  const qc = useQueryClient()
  const [name, setName] = useState(team?.name ?? '')
  const [description, setDescription] = useState(team?.description ?? '')
  const [color, setColor] = useState(team?.color ?? TEAM_COLORS[0])
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      if (team) await tw.patchApiV1WorkspacesSlugTeamsTid(slug, team.id, { name: name.trim(), description, color })
      else await tw.postApiV1WorkspacesSlugTeams(slug, { name: name.trim(), description, color })
      qc.invalidateQueries({ queryKey: ['teams', slug] })
      toast.ok(team ? 'Đã cập nhật team.' : 'Đã tạo team.')
      onClose()
    } catch (err: any) { toast.err(err.message ?? 'Không lưu được team.') }
    finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} title={team ? 'Sửa team' : 'Tạo team mới'}>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <span className="mb-1 block text-[13px] font-medium text-2">Tên team</span>
          <input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="VD: Backend, Design, QA…" autoFocus required />
        </div>
        <div>
          <span className="mb-1 block text-[13px] font-medium text-2">Mô tả</span>
          <input className="input" value={description} onChange={e => setDescription(e.target.value)} placeholder="Tuỳ chọn" />
        </div>
        <div>
          <span className="mb-1 block text-[13px] font-medium text-2">Màu nhận diện</span>
          <div className="flex gap-1.5">
            {TEAM_COLORS.map(c => (
              <button type="button" key={c} onClick={() => setColor(c)}
                className={cx('h-6 w-6 rounded-md transition-transform', color === c && 'ring-2 ring-ink-900 ring-offset-1 scale-110 dark:ring-ink-100')}
                style={{ background: c }} />
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary btn-sm" disabled={busy || !name.trim()}>{busy ? 'Đang lưu…' : team ? 'Lưu' : 'Tạo team'}</button>
        </div>
      </form>
    </Modal>
  )
}

function TeamDetailModal({ slug, teamId, isAdmin, onClose }: { slug: string; teamId: string; isAdmin: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const { data: team, refetch } = useQuery<TeamDetailDto>({
    queryKey: ['team', teamId],
    queryFn: () => tw.getApiV1WorkspacesSlugTeamsTid(slug, teamId) as Promise<TeamDetailDto>,
  })
  const { data: wsMembers } = useQuery({
    queryKey: ['ws-members', slug],
    queryFn: () => tw.getApiV1WorkspacesSlugMembers(slug),
  })
  const [pickUser, setPickUser] = useState('')

  const nonMembers = (wsMembers ?? []).filter(m => !team?.members?.some(tm => tm.userId === m.userId))

  const addMut = useMutation({
    mutationFn: (userId: string) => tw.postApiV1WorkspacesSlugTeamsTidMembers(slug, teamId, { userId }),
    onSuccess: () => { refetch(); qc.invalidateQueries({ queryKey: ['teams', slug] }); setPickUser('') },
    onError: (e: any) => toast.err(e.message ?? 'Không thêm được thành viên.'),
  })

  async function removeMember(mid: string) {
    await tw.deleteApiV1WorkspacesSlugTeamsTidMembersMid(slug, teamId, mid)
    refetch()
    qc.invalidateQueries({ queryKey: ['teams', slug] })
  }

  return (
    <Modal open onClose={onClose} title={team ? `Team ${team.name}` : 'Team'}>
      {!team ? <div className="py-6 text-center text-xs text-3">Đang tải…</div> : (
        <div className="space-y-3">
          {team.description && <p className="text-xs text-2">{team.description}</p>}
          <div className="space-y-1">
            {team.members.map(m => (
              <div key={m.id} className="group flex items-center gap-2.5 rounded-lg px-1 py-1.5">
                <Avatar name={m.displayName} src={m.avatarUrl ?? undefined} size={24} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-1">{m.displayName}</div>
                  <div className="text-[11px] text-3">{m.email}</div>
                </div>
                {m.role === 'Lead' && <span className="chip bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300">Trưởng nhóm</span>}
                {isAdmin && (
                  <button className="hidden group-hover:block" onClick={() => removeMember(m.id)}><X size={13} className="text-3 hover:text-dntu-600" /></button>
                )}
              </div>
            ))}
            {!team.members.length && <div className="py-2 text-center text-xs text-3">Chưa có thành viên.</div>}
          </div>
          {isAdmin && nonMembers.length > 0 && (
            <div className="flex gap-2 border-t border-app pt-3">
              <select className="input flex-1" value={pickUser} onChange={e => setPickUser(e.target.value)}>
                <option value="">Chọn thành viên workspace…</option>
                {nonMembers.map(m => <option key={m.userId} value={m.userId}>{m.displayName} — {m.email}</option>)}
              </select>
              <button className="btn btn-primary btn-sm" disabled={!pickUser || addMut.isPending} onClick={() => addMut.mutate(pickUser)}>Thêm</button>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
