import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Briefcase, Lock, LogIn, Plus, Search, Star, Users, X } from 'lucide-react'
import { tw } from '../api'
import { Confirm, EmptyState, toast } from '../components/ui'
import { useWorkspace } from '../stores/workspace'
import { useAbility } from '../lib/ability'
import { cx } from '../lib/utils'
import type { Project } from '../lib/types'

type Filter = 'all' | 'joined' | 'open'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'joined', label: 'Đã tham gia' },
  { key: 'open', label: 'Chưa tham gia' },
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
  const [loaded, setLoaded] = useState(false)
  const wsAdmin = current?.role === 'Owner' || current?.role === 'Admin'

  const { isLoading, isError, refetch } = useQuery({
    queryKey: ['projects-page', slug], enabled: !!slug,
    queryFn: async () => { await reloadProjects(); setLoaded(true); return true },
  })
  const { data: favorites } = useQuery({ queryKey: ['favorites', slug], queryFn: () => tw.getApiV1WorkspacesSlugFavorites(slug), enabled: !!slug })
  const favIds = useMemo(() => new Set((favorites ?? []).filter(f => f.targetType === 'project').map(f => f.targetId)), [favorites])

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return projects
      .filter(p => !p.archivedAt)
      .filter(p => filter === 'all' || (filter === 'joined' ? p.myRole !== 'None' : p.myRole === 'None'))
      .filter(p => !t || p.name.toLowerCase().includes(t) || p.key.toLowerCase().includes(t) || p.description?.toLowerCase().includes(t))
      .sort((a, b) => Number(b.myRole !== 'None') - Number(a.myRole !== 'None') || a.name.localeCompare(b.name, 'vi'))
  }, [projects, q, filter])
  const counts = useMemo(() => {
    const live = projects.filter(p => !p.archivedAt)
    return { all: live.length, joined: live.filter(p => p.myRole !== 'None').length, open: live.filter(p => p.myRole === 'None').length }
  }, [projects])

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
        <Link to={`/${slug}/archives`} className="btn btn-ghost btn-sm"><Archive size={13} /> Lưu trữ</Link>
        {ability.can('create', 'Project') && <button className="btn btn-primary btn-sm" onClick={() => nav(`/${slug}/projects/new`)}><Plus size={14} /> Project mới</button>}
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
        <div className="mt-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-md bg-ink-100 dark:bg-ink-800" />)}</div>
      )}
      {isError && (
        <div className="mt-6 rounded-md border border-dntu-200 bg-dntu-50 px-4 py-3 text-[13px] text-dntu-700 dark:border-dntu-900 dark:bg-dntu-950 dark:text-dntu-200">
          Không tải được danh sách project. <button className="font-semibold underline" onClick={() => refetch()}>Thử lại</button>
        </div>
      )}
      {(loaded || !isLoading) && !isError && rows.length === 0 && (
        <div className="mt-10">
          {q || filter !== 'all'
            ? <EmptyState icon={<Search size={22} />} title="Không có project phù hợp" hint="Thử từ khóa khác hoặc chuyển sang “Tất cả”." />
            : <EmptyState icon={<Briefcase size={22} />} title="Workspace chưa có project" hint="Mỗi đồ án, môn học hay nhóm nghiên cứu nên có một project riêng."
                action={ability.can('create', 'Project') && <button className="btn btn-outline btn-sm" onClick={() => nav(`/${slug}/projects/new`)}><Plus size={13} /> Tạo project đầu tiên</button>} />}
        </div>
      )}

      {rows.length > 0 && (
        <ul className="mt-4 divide-y divide-(--tw-border) rounded-md border border-app bg-surface">
          {rows.map(p => {
            const member = p.myRole !== 'None'
            const canJoin = !member && (!p.isPrivate || wsAdmin)
            return (
              <li key={p.id} className="group flex items-center gap-3 px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded text-[10.5px] font-bold text-white" style={{ background: p.color }}>{p.key.slice(0, 3)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link to={`/${slug}/projects/${p.id}`} className="truncate text-[13.5px] font-semibold text-1 hover:text-dntu-600">{p.name}</Link>
                    <span className="shrink-0 font-mono text-[11px] text-3">{p.key}</span>
                    {p.isPrivate && <span title="Riêng tư — chỉ thành viên được mời"><Lock size={12} className="shrink-0 text-3" /></span>}
                    {member && <span className="shrink-0 rounded-[3px] bg-mint-50 px-1.5 py-px text-[10.5px] font-semibold text-mint-700 dark:bg-mint-500/15 dark:text-mint-100">{ROLE_LABEL[p.myRole] ?? p.myRole}</span>}
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 text-[11.5px] text-3">
                    {p.description && <span className="min-w-0 truncate">{p.description}</span>}
                    <span className="flex shrink-0 items-center gap-1"><Users size={11} /> {p.memberCount}</span>
                    <span className="shrink-0">{p.itemCount} công việc</span>
                  </div>
                </div>
                <button className={cx('rounded p-1.5 transition-colors', favIds.has(p.id) ? 'text-amber-500' : 'text-3 opacity-0 hover:text-1 group-hover:opacity-100')}
                  title={favIds.has(p.id) ? 'Bỏ yêu thích' : 'Thêm vào Yêu thích'} disabled={busy === p.id + 'fav'} onClick={() => act(p, 'fav')}>
                  <Star size={14} fill={favIds.has(p.id) ? 'currentColor' : 'none'} />
                </button>
                {canJoin && <button className="btn btn-outline btn-sm" disabled={busy === p.id + 'join'} onClick={() => act(p, 'join')}><LogIn size={13} /> Tham gia</button>}
                {member && p.myRole !== 'Lead' && (
                  <button className="btn btn-ghost btn-sm text-3 opacity-0 transition-opacity hover:text-dntu-600 focus:opacity-100 group-hover:opacity-100" onClick={() => setLeaving(p)}>Rời</button>
                )}
                {member && <Link to={`/${slug}/projects/${p.id}`} className="btn btn-outline btn-sm">Mở</Link>}
              </li>
            )
          })}
        </ul>
      )}

      <Confirm open={!!leaving} onClose={() => setLeaving(null)} onConfirm={() => leaving && act(leaving, 'leave')} confirmLabel="Rời project"
        title="Rời project?" message={`Bạn sẽ không còn nhận thông báo và không sửa được công việc trong “${leaving?.name ?? ''}”.`} />
    </div>
  )
}
