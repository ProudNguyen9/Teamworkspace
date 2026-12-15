import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, ChevronDown, Plus, UserPlus, Users, UsersRound, X } from 'lucide-react'
import { tw } from '../api'
import { Avatar, Dropdown, Field, Modal, ModalFooter, toast, cx } from '../components/ui'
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
    <Modal open onClose={onClose} title={team ? 'Sửa team' : 'Tạo team mới'}
      description={team ? undefined : 'Team gom các thành viên theo vai trò — Backend, Thiết kế, Kiểm thử — để giao việc và theo dõi tải.'}>
      <form onSubmit={submit}>
        <div className="flex items-center gap-3 rounded-lg border border-app bg-app/60 px-3.5 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[15px] font-bold text-white transition-colors" style={{ background: color }}>
            {(name.trim()[0] ?? 'T').toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[14px] font-semibold text-1">{name.trim() || 'Tên team'}</div>
            <div className="truncate text-[12.5px] text-3">{description.trim() || 'Mô tả ngắn về team'}</div>
          </div>
        </div>
        <div className="mt-4 space-y-4">
          <Field label="Tên team">
            <input className="input h-9" value={name} onChange={e => setName(e.target.value)} placeholder="VD: Backend, Thiết kế, Kiểm thử…" autoFocus required maxLength={80} />
          </Field>
          <Field label="Mô tả" optional>
            <input className="input h-9" value={description} onChange={e => setDescription(e.target.value)} placeholder="Team phụ trách phần nào của đồ án?" />
          </Field>
          <div>
            <span className="mb-2 block text-[13px] font-medium text-1">Màu nhận diện</span>
            <div className="flex flex-wrap gap-2">
              {TEAM_COLORS.map(c => (
                <button type="button" key={c} onClick={() => setColor(c)} aria-label={`Màu ${c}`}
                  className={cx('flex h-7 w-7 items-center justify-center rounded-full transition-transform hover:scale-105', color === c && 'ring-2 ring-offset-2 ring-offset-(--tw-surface)')}
                  style={{ background: c, ['--tw-ring-color' as string]: c }}>
                  {color === c && <Check size={14} strokeWidth={3} className="text-white" />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <ModalFooter>
          <button type="button" className="btn btn-outline" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={busy || !name.trim()}>{busy ? 'Đang lưu…' : team ? 'Lưu thay đổi' : 'Tạo team'}</button>
        </ModalFooter>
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
    <Modal open onClose={onClose} size="lg" title={team?.name ?? 'Team'}
      lead={team && <span className="flex h-8 w-8 items-center justify-center rounded-lg text-[13px] font-bold text-white" style={{ background: team.color }}>{team.name[0]?.toUpperCase()}</span>}
      description={team ? <>{team.members.length} thành viên{team.description ? ` · ${team.description}` : ''}</> : undefined}>
      {!team ? (
        <div className="space-y-3 py-2" aria-busy>{[70, 55, 62].map(w => <div key={w} className="h-3.5 animate-pulse rounded bg-ink-100 dark:bg-ink-800" style={{ width: `${w}%` }} />)}</div>
      ) : (
        <>
          {isAdmin && (
            <div className="mb-3 flex items-center gap-2">
              <Dropdown width={320} trigger={
                <button type="button" disabled={!nonMembers.length} className="inline-flex h-9 w-full min-w-[260px] items-center gap-2 rounded-md border border-app bg-surface px-3 text-left text-[13px] transition-colors hover:bg-app disabled:opacity-50">
                  {pickUser ? (() => { const m = nonMembers.find(x => x.userId === pickUser); return m ? <><Avatar name={m.displayName} src={m.avatarUrl} size={18} /><span className="truncate text-1">{m.displayName}</span></> : null })()
                    : <><UserPlus size={14} className="text-3" /><span className="text-3">{nonMembers.length ? 'Chọn thành viên workspace để thêm…' : 'Mọi thành viên đã ở trong team'}</span></>}
                  <ChevronDown size={14} className="ml-auto text-3" />
                </button>}>
                {close => nonMembers.map(m => (
                  <button type="button" key={m.userId} onClick={() => { close(); setPickUser(m.userId) }} className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left hover:bg-dntu-50 dark:hover:bg-dntu-950">
                    <Avatar name={m.displayName} src={m.avatarUrl} size={22} />
                    <span className="min-w-0"><span className="block truncate text-[13px] font-medium text-1">{m.displayName}</span><span className="block truncate text-[11.5px] text-3">{m.email}</span></span>
                  </button>
                ))}
              </Dropdown>
              <button className="btn btn-primary h-9" disabled={!pickUser || addMut.isPending} onClick={() => addMut.mutate(pickUser)}>Thêm</button>
            </div>
          )}
          <div className="overflow-hidden rounded-lg border border-app">
            {team.members.map(m => (
              <div key={m.id} className="group flex items-center gap-3 border-b border-app px-3.5 py-2.5 last:border-b-0">
                <Avatar name={m.displayName} src={m.avatarUrl ?? undefined} size={28} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-medium text-1">{m.displayName}</div>
                  <div className="truncate text-[12px] text-3">{m.email}</div>
                </div>
                {m.role === 'Lead' && <span className="rounded border border-dntu-200 bg-dntu-50 px-1.5 py-px text-[11.5px] font-medium text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200">Trưởng nhóm</span>}
                {isAdmin && (
                  <button className="rounded p-1 text-3 opacity-0 transition-opacity hover:text-dntu-600 group-hover:opacity-100" title="Gỡ khỏi team" onClick={() => removeMember(m.id)}><X size={14} /></button>
                )}
              </div>
            ))}
            {!team.members.length && (
              <div className="flex flex-col items-center px-6 py-8 text-center">
                <UsersRound size={20} className="text-ink-300" />
                <p className="mt-2 text-[13px] text-2">Team chưa có thành viên{isAdmin ? ' — chọn người ở ô phía trên để thêm.' : '.'}</p>
              </div>
            )}
          </div>
        </>
      )}
    </Modal>
  )
}
