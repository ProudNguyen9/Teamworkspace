import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ArchiveRestore, ArrowUpRight, Briefcase, Lock, LogIn, LogOut, MoreHorizontal, Plus, Search, Settings, SquareCheckBig, Star, Trash2, Users, X } from 'lucide-react'
import { tw } from '../api'
import { Confirm, Dropdown, EmptyState, MenuItem, toast } from '../components/ui'
import { ProjectCreateModal } from './ProjectCreateModal'
import { ProjectIcon } from '../lib/projectIcons'
import { ProjectEditModal } from './ProjectEditModal'
import { useWorkspace } from '../stores/workspace'
import { useAbility } from '../lib/ability'
import { cx } from '../lib/utils'
import type { Project } from '../lib/types'
type Filter = 'all' | 'joined' | 'open' | 'archived'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'joined', label: 'Đã tham gia' },
  { key: 'open', label: 'Chưa tham gia' },
  { key: 'archived', label: 'Lưu trữ' },
]
const ROLE_LABEL: Record<string, string> = { Lead: 'Trưởng nhóm', Member: 'Thành viên', Viewer: 'Người xem' }
// danh sách mọi project user nhìn thấy trong workspace — tham gia / rời / yêu thích tại chỗ
export function ProjectsPage() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const ability = useAbility()
  const { current, projects, reloadProjects } = useWorkspace()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [leaving, setLeaving] = useState<Project | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [delProject, setDelProject] = useState<Project | null>(null)
  const [editProject, setEditProject] = useState<Project | null>(null)
  const [loaded, setLoaded] = useState(false)
  const wsAdmin = current?.role === 'Owner' || current?.role === 'Admin'
  const { isLoading, isError, refetch } = useQuery({
    queryKey: ['projects-page', slug], enabled: !!slug,
    queryFn: async () => { await reloadProjects(); setLoaded(true); return true },
  })
  const { data: favorites } = useQuery({ queryKey: ['favorites', slug], queryFn: () => tw.getApiV1WorkspacesSlugFavorites(slug), enabled: !!slug })
  // tiến độ thật từng project (total/done/rate) từ analytics workspace
  const { data: analytics } = useQuery({ queryKey: ['projects-analytics', slug], queryFn: () => tw.getApiV1WorkspacesSlugAnalytics(slug), enabled: !!slug })
  const { data: archived } = useQuery({
    queryKey: ['archived-projects', slug], enabled: !!slug,
    queryFn: async () => (await tw.getApiV1WorkspacesSlugProjects(slug, { includeArchived: true })).filter(p => !!p.archivedAt),
  })
  const favIds = useMemo(() => new Set((favorites ?? []).filter(f => f.targetType === 'project').map(f => f.targetId)), [favorites])
  const prog = useMemo(() => new Map((analytics?.perProject ?? []).map(x => [x.id, x])), [analytics])
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (filter === 'archived' ? (archived ?? []) : projects.filter(p => !p.archivedAt))
      .filter(p => filter === 'archived' || filter === 'all' || (filter === 'joined' ? p.myRole !== 'None' : p.myRole === 'None'))
      .filter(p => !t || p.name.toLowerCase().includes(t) || p.key.toLowerCase().includes(t) || p.description?.toLowerCase().includes(t))
      .sort((a, b) => Number(b.myRole !== 'None') - Number(a.myRole !== 'None') || a.name.localeCompare(b.name, 'vi'))
  }, [projects, archived, q, filter])
  const counts = useMemo(() => {
    const live = projects.filter(p => !p.archivedAt)
    return { all: live.length, joined: live.filter(p => p.myRole !== 'None').length, open: live.filter(p => p.myRole === 'None').length, archived: archived?.length ?? 0 }
  }, [projects, archived])
  async function archiveProject(p: Project, restore: boolean) {
    setBusy(p.id + 'arch')
    try {
      await tw.postApiV1WorkspacesSlugProjectsPidArchive(slug, p.id, restore ? { restore: true } : {})
      await reloadProjects()
      await qc.invalidateQueries({ queryKey: ['archived-projects', slug] })
      toast.ok(restore ? 'Đã khôi phục project.' : 'Đã lưu trữ project.')
    } catch (e) { toast.err((e as Error).message || 'Thao tác không thành công.') }
    finally { setBusy(null) }
  }

  async function removeProject(p: Project) {
    setBusy(p.id + 'del')
    try {
      await tw.deleteApiV1WorkspacesSlugProjectsPid(slug, p.id)
      await reloadProjects()
      toast.ok('Đã xóa project.')
    } catch (e) { toast.err((e as Error).message || 'Không xóa được project.') }
    finally { setBusy(null) }
  }

  async function act(p: Project, kind: 'join' | 'leave' | 'fav') {
    setBusy(p.id + kind)
    try {
      if (kind === 'join') { await tw.postApiV1WorkspacesSlugProjectsPidJoin(slug, p.id); toast.ok(`Đã tham gia ${p.name}.`) }
      if (kind === 'leave') { await tw.postApiV1WorkspacesSlugProjectsPidLeave(slug, p.id); toast.ok(`Bạn đã rời ${p.name}.`) }
      if (kind === 'fav') {
        if (favIds.has(p.id)) await tw.deleteApiV1WorkspacesSlugFavorites(slug, { targetType: 'project', targetId: p.id })
        else await tw.postApiV1WorkspacesSlugFavorites(slug, { targetType: 'project', targetId: p.id })
        qc.invalidateQueries({ queryKey: ['favorites', slug] })
      }
      if (kind !== 'fav') await reloadProjects()
    } catch (e) { toast.err((e as Error).message || 'Thao tác không thành công.') }
    finally { setBusy(null) }
  }
  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 pb-14 pt-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end gap-3 border-b border-app pb-4">
        <div className="min-w-[240px] flex-1">
          <h1 className="font-display text-[26px] font-semibold leading-tight text-1">Projects</h1>
          <p className="mt-1 text-[13px] text-2">Mọi đồ án, môn học và nhóm nghiên cứu trong {current?.name ?? 'workspace'}. Tham gia project công khai để thấy nó trong sidebar.</p>
        </div>
        {ability.can('create', 'Project') && <button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}><Plus size={14} /> Project mới</button>}
      </header>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-md border border-app p-0.5">
          {FILTERS.map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className={cx('rounded px-2.5 py-1 text-[12.5px] font-medium transition-colors', filter === f.key ? 'bg-dntu-600 text-white' : 'text-2 hover:text-1')}>
              {f.label} <span className={cx('tabular-nums', filter === f.key ? 'text-white/75' : 'text-3')}>{counts[f.key]}</span>
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <label className="relative max-sm:w-full">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-3" />
          <input className="input w-full py-1.5 pl-8 pr-7 text-[13px] sm:w-60" placeholder="Tìm theo tên, mã project…" value={q} onChange={e => setQ(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape') setQ('') }} />
          {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 text-3 hover:text-1" title="Xóa tìm kiếm" onClick={() => setQ('')}><X size={13} /></button>}
        </label>
      </div>
      {isLoading && !loaded && (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-[150px] animate-pulse rounded-md bg-ink-100 dark:bg-ink-800" />)}</div>
      )}
      {isError && (
        <div className="mt-6 rounded-md border border-dntu-200 bg-dntu-50 px-4 py-3 text-[13px] text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200">
          Không tải được danh sách project. <button className="font-semibold underline" onClick={() => refetch()}>Thử lại</button>
        </div>
      )}
      {(loaded || !isLoading) && !isError && rows.length === 0 && (
        <div className="mt-10">
          {q || filter !== 'all'
            ? filter === 'archived' && !q
              ? <EmptyState icon={<Archive size={22} />} title="Kho lưu trữ đang trống" hint="Khi một project kết thúc, lưu trữ nó từ menu “⋯” trên thẻ để gọn danh sách." />
              : <EmptyState icon={<Search size={22} />} title="Không có project phù hợp" hint="Thử từ khóa khác hoặc chuyển sang “Tất cả”." />
            : <EmptyState icon={<Briefcase size={22} />} title="Workspace chưa có project" hint="Mỗi đồ án, môn học hay nhóm nghiên cứu nên có một project riêng."
                action={ability.can('create', 'Project') && <button className="btn btn-outline btn-sm" onClick={() => setCreateOpen(true)}><Plus size={13} /> Tạo project đầu tiên</button>} />}
        </div>
      )}
      {rows.length > 0 && (
        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(p => {
            const member = p.myRole !== 'None'
            const archivedP = !!p.archivedAt
            const canJoin = !archivedP && !member && (!p.isPrivate || wsAdmin)
            return (
              <li key={p.id} onClick={() => nav(`/${slug}/projects/${p.id}`)}
                className="group relative flex cursor-pointer flex-col rounded-md border border-[color-mix(in_srgb,var(--pc)_55%,transparent)] bg-surface px-4 py-3.5 shadow-[0_1px_2px_rgb(14_16_19/0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--pc)] hover:shadow-[0_14px_32px_-18px_color-mix(in_srgb,var(--pc)_55%,transparent)]" style={{ '--pc': p.color } as React.CSSProperties}>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)]"
                    style={{ background: p.color }}>
                    <ProjectIcon name={p.icon} size={20} stroke={1.25} />
                  </span>
                  {p.isPrivate && <span title="Riêng tư — chỉ thành viên được mời"><Lock size={12} className="shrink-0 text-3" /></span>}
                  {(wsAdmin || p.myRole === 'Lead') && (
                    <span className="ml-auto" onClick={e => e.stopPropagation()}>
                    <Dropdown align="right" width={190} trigger={
                      <button className="rounded p-1 text-2 transition-colors hover:bg-app hover:text-1" title="Thao tác project" onClick={() => {}}>
                        <MoreHorizontal size={15} />
                      </button>}>
                      {close => (
                        <div role="menu">
                          <MenuItem label="Cài đặt project" icon={<Settings size={14} />} onClick={() => { close(); setEditProject(p) }} />
                          <MenuItem label={p.archivedAt ? 'Khôi phục project' : 'Lưu trữ project'} icon={<Archive size={14} />}
                            disabled={busy === p.id + 'arch'} onClick={() => { close(); void archiveProject(p, !!p.archivedAt) }} />
                          <MenuItem label="Xóa project" danger icon={<Trash2 size={14} />}
                            disabled={busy === p.id + 'del'} onClick={() => { close(); setDelProject(p) }} />
                        </div>
                      )}
                    </Dropdown>
                    </span>
                  )}
                  <button className={cx((wsAdmin || p.myRole === 'Lead') ? '' : 'ml-auto', 'rounded p-1 transition-colors', favIds.has(p.id) ? 'text-amber-500' : 'text-3 hover:text-1')}
                    title={favIds.has(p.id) ? 'Bỏ yêu thích' : 'Thêm vào Yêu thích'} disabled={busy === p.id + 'fav'} onClick={e => { e.stopPropagation(); act(p, 'fav') }}>
                    <Star size={14} fill={favIds.has(p.id) ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <h3 className="truncate font-display text-[17px] font-semibold leading-snug text-1 group-hover:text-[var(--pc)]">{p.name}</h3>
                  <span className="shrink-0 font-mono text-[11px] text-3">{p.key}</span>
                </div>
                {p.description && <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-2">{p.description}</p>}
                {(() => { const pr = prog.get(p.id); if (!pr || !pr.total) return null
                  return (
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pr.rate}%`, background: p.color }} />
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold tabular-nums text-1">{pr.rate}%</span>
                    </div>
                  )
                })()}
                <div className="mt-auto flex items-center gap-2.5 pt-2 [margin-top:0.9rem] [margin-top:auto]">
                  <div className="flex items-center gap-3.5 text-[12px] text-3">
                    <span className="flex items-center gap-1.5 whitespace-nowrap" title="Thành viên"><Users size={13} strokeWidth={1.5} /><b className="font-semibold tabular-nums text-1">{p.memberCount}</b></span>
                    <span className="flex items-center gap-1.5 whitespace-nowrap" title="Công việc"><SquareCheckBig size={13} strokeWidth={1.5} /><b className="font-semibold tabular-nums text-1">{p.itemCount}</b></span>
                  </div>
                  {member && <span className={cx('truncate text-[11.5px] font-medium', p.myRole === 'Lead' ? 'text-[var(--pc)]' : 'text-2')}>{ROLE_LABEL[p.myRole] ?? p.myRole}</span>}
                  <div className="ml-auto flex items-center gap-1">
                    {canJoin && <button className="btn btn-outline btn-sm h-7 px-2" disabled={busy === p.id + 'join'} onClick={e => { e.stopPropagation(); act(p, 'join') }}><LogIn size={12} /> Tham gia</button>}
                    {archivedP && (wsAdmin || p.myRole === 'Lead') && (
                      <button className="btn btn-outline btn-sm h-7 px-2" disabled={busy === p.id + 'arch'} onClick={e => { e.stopPropagation(); void archiveProject(p, true) }}><ArchiveRestore size={12} /> Khôi phục</button>
                    )}
                    {!archivedP && member && p.myRole !== 'Lead' && (
                      <button className="rounded p-1.5 text-3 opacity-0 transition-opacity hover:bg-app hover:text-[var(--pc)] focus:opacity-100 group-hover:opacity-100" title="Rời project" onClick={e => { e.stopPropagation(); setLeaving(p) }}><LogOut size={13} /></button>
                    )}
                    {!archivedP && member && <ArrowUpRight size={15} className="text-[var(--pc)] opacity-0 transition-opacity group-hover:opacity-100" aria-label="Mở" />}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <ProjectCreateModal slug={slug} open={createOpen} onClose={() => setCreateOpen(false)} />
      <ProjectEditModal slug={slug} project={editProject} onClose={() => setEditProject(null)} />
      <Confirm open={!!delProject} onClose={() => setDelProject(null)} onConfirm={() => delProject && removeProject(delProject)}
        title="Xóa project?" typeToConfirm={delProject?.key} confirmLabel="Xóa project" icon={<Trash2 size={18} strokeWidth={1.9} />}
        message={`“${delProject?.name ?? ''}” và toàn bộ công việc trong đó sẽ bị xóa hẳn. Nhập mã ${delProject?.key ?? ''} để xác nhận.`} />
      <Confirm open={!!leaving} onClose={() => setLeaving(null)} onConfirm={() => leaving && act(leaving, 'leave')} confirmLabel="Rời project"
        title="Rời project?" message={`Bạn sẽ không còn nhận thông báo và không sửa được công việc trong “${leaving?.name ?? ''}”.`} />
    </div>
  )
}
