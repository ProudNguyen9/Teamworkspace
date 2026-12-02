import { authApi } from '../api/auth'
import type { NotificationItemResponse } from '../api/generated'
import { tw } from '../api'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Activity, BarChart3, Bell, Calendar, ChevronDown, ChevronRight, FileText, FolderKanban, GanttChart, Home, Inbox, Keyboard, Layers, List, LogOut, Menu, Moon, Plus, Search, Settings, Star, Sun, Table, User, Users,
} from 'lucide-react'
import { useAuth, applyTheme } from '../stores/auth'
import { useWorkspace } from '../stores/workspace'
import { Avatar, Dropdown, MenuItem, Modal, Spinner } from '../components/ui'
import { OwlMark } from '../pages/auth/AuthLayout'
import { cx } from '../lib/utils'
import { CommandPalette } from './CommandPalette'
import { useRealtime } from '../lib/realtime'
import { CreateWorkspaceModal } from './CreateWorkspace'
import { useAbility } from '../lib/ability'

export function AppShell() {
  const ability = useAbility()
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const loc = useLocation()
  const { me, logout, setMe } = useAuth()
  const { workspaces, current, select, loadWorkspaces, projects } = useWorkspace()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [createWsOpen, setCreateWsOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [pendingGoKey, setPendingGoKey] = useState(false)
  const [projectsOpen, setProjectsOpen] = useState(true)
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({})

  useEffect(() => { loadWorkspaces() }, []) // eslint-disable-line
  useRealtime(!!me)
  useEffect(() => { if (slug) select(slug) }, [slug, workspaces.length]) // eslint-disable-line
  useEffect(() => { setMobileNavOpen(false) }, [slug])
  useEffect(() => { if (me) applyTheme(me.theme) }, [me?.theme]) // eslint-disable-line

  // tự expand project đang mở trong sidebar
  useEffect(() => {
    const m = loc.pathname.match(/^\/[^/]+\/projects\/([0-9a-f-]{36})/)
    if (m) setExpandedProjects(x => x[m[1]] ? x : { ...x, [m[1]]: true })
  }, [loc.pathname])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(o => !o) }
      const t = e.target as HTMLElement | null
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if (!typing && e.key === '?') { e.preventDefault(); setShortcutsOpen(true) }
      if (!typing && current) {
        if (e.key.toLowerCase() === 'g') { setPendingGoKey(true); window.setTimeout(() => setPendingGoKey(false), 900); return }
        if (pendingGoKey) {
          const dest = { h: '', m: '/my-work', i: '/intake', a: '/analytics' }[e.key.toLowerCase() as 'h' | 'm' | 'i' | 'a']
          if (dest !== undefined) { e.preventDefault(); setPendingGoKey(false); nav(`/${current.slug}${dest}`) }
        }
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [pendingGoKey, current, nav])

  const { data: favorites } = useQuery({
    queryKey: ['favorites', current?.slug],
    queryFn: () => tw.getApiV1WorkspacesSlugFavorites(current!.slug),
    enabled: !!current?.slug,
  })

  const { data: unread } = useQuery({
    queryKey: ['unread-count'],
    queryFn: () => tw.getApiV1NotificationsUnreadCount(),
    refetchInterval: 30000,
  })

  async function toggleTheme() {
    if (!me) return
    const next = me.theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setMe({ ...me, theme: next })
    try { await authApi.updatePreferences({ theme: next }) } catch { /* ignore */ }
  }

  // breadcrumb suy ra từ route — giống header ngữ cảnh của các công cụ quản lý công việc
  const crumbs = buildCrumbs(loc.pathname, current?.name ?? '', projects)

  if (!current && slug) {
    return (
      <div className="flex h-screen items-center justify-center bg-app">
        <div className="flex flex-col items-center gap-3"><Spinner size={26} /><span className="text-sm text-3">Đang tải workspace…</span></div>
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden bg-app">
      {/* ===== sidebar ===== */}
      {mobileNavOpen && <button aria-label="Đóng menu" className="fixed inset-0 z-40 bg-black/45 md:hidden" onClick={() => setMobileNavOpen(false)} />}
      <aside onClickCapture={e => { if ((e.target as HTMLElement).closest('a')) setMobileNavOpen(false) }}
        className={cx('fixed inset-y-0 left-0 z-50 flex w-[252px] shrink-0 flex-col border-r border-app bg-surface transition-transform duration-200 md:static md:z-auto md:translate-x-0', mobileNavOpen ? 'translate-x-0' : '-translate-x-full')}>
        {/* workspace switcher — compact một dòng */}
        <div className="px-2.5 pb-1.5 pt-2.5">
          <Dropdown width={248} trigger={
            <button className="flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-ink-100 dark:hover:bg-ink-800">
              {current ? (
                <>
                  <span className="flex h-6 w-6 items-center justify-center rounded text-[11px] font-bold text-white" style={{ background: '#ab1f24' }}>
                    {current.name.trim()[0]?.toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-1">{current.name}</span>
                  <ChevronDown size={14} className="shrink-0 text-3" />
                </>
              ) : (
                <>
                  <OwlMark size={24} />
                  <span className="flex-1 text-[13px] font-semibold text-1">Chọn workspace</span>
                  <ChevronDown size={14} className="text-3" />
                </>
              )}
            </button>
          }>
            {close => (
              <>
                <div className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-3">Workspace của bạn</div>
                {workspaces.map(w => (
                  <MenuItem key={w.id} label={w.name} onClick={() => { close(); nav(`/${w.slug}`) }}
                    icon={<span className="flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold text-white" style={{ background: '#ab1f24' }}>{w.name[0]?.toUpperCase()}</span>} />
                ))}
                <div className="my-1 border-t border-app" />
                <MenuItem label="Tạo workspace mới" icon={<Plus size={15} />} onClick={() => { close(); setCreateWsOpen(true) }} />
              </>
            )}
          </Dropdown>
        </div>

        {/* ô tìm kiếm — nằm trong sidebar như Plane/Linear */}
        <div className="px-2.5 pb-2">
          <button onClick={() => setPaletteOpen(true)}
            className="flex w-full items-center gap-2 rounded-md border border-app bg-app px-2.5 py-1.5 text-[12.5px] text-3 transition-colors hover:border-ink-400">
            <Search size={13} /> <span className="flex-1 text-left">Tìm kiếm hoặc ra lệnh…</span>
            <kbd className="rounded border border-app bg-surface px-1 text-[10px] font-semibold text-3">Ctrl K</kbd>
          </button>
        </div>

        {/* nav */}
        {current && (
          <nav className="flex-1 overflow-y-auto px-2.5 pb-2">
            <NavLink to={`/${current.slug}`} end className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <Home size={15} /> Trang chủ
            </NavLink>
            <NavLink to={`/${current.slug}/my-work`} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <Layers size={15} /> Việc của tôi
            </NavLink>
            <NavLink to={`/${current.slug}/intake`} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <Inbox size={15} /> Hộp thư đến
            </NavLink>
            <NavLink to={`/${current.slug}/analytics`} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <BarChart3 size={15} /> Phân tích
            </NavLink>
            <NavLink to={`/${current.slug}/activity`} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <Activity size={15} /> Hoạt động
            </NavLink>

            {!!favorites?.length && (
              <>
                <div className="mb-0.5 mt-4 flex items-center gap-1.5 px-1.5">
                  <Star size={10} className="text-amber-500" fill="currentColor" />
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-3">Yêu thích</span>
                </div>
                {favorites.slice(0, 5).map(f => f.targetType === 'project' ? (
                  <NavLink key={f.id} to={`/${current.slug}/projects/${f.targetId}`} className="nav-item">
                    <FolderKanban size={14} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{f.detail?.name ?? 'Project'}</span>
                  </NavLink>
                ) : f.targetType === 'page' && f.detail?.projectId ? (
                  <NavLink key={f.id} to={`/${current.slug}/projects/${f.detail.projectId}?tab=pages&page=${f.targetId}`} className="nav-item">
                    <FileText size={14} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{f.detail?.name ?? 'Trang wiki'}</span>
                  </NavLink>
                ) : null)}
              </>
            )}

            {/* projects — collapsible, expand từng project ra sub-nav */}
            <div className="mb-0.5 mt-4 flex items-center justify-between px-1.5">
              <button className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-3 hover:text-2" onClick={() => setProjectsOpen(o => !o)}>
                <ChevronDown size={11} className={cx('transition-transform', !projectsOpen && '-rotate-90')} />
                Projects
              </button>
              {ability.can('create', 'Project') && <button className="rounded p-0.5 text-3 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800" title="Tạo project" onClick={() => nav(`/${current.slug}/projects/new`)}>
                <Plus size={13} />
              </button>}
            </div>
            {projectsOpen && (
              <>
                {projects.length === 0 && <div className="px-2 py-2 text-xs text-3">Chưa có project nào.</div>}
                {projects.map(p => {
                  const expanded = !!expandedProjects[p.id]
                  const base = `/${current.slug}/projects/${p.id}`
                  return (
                    <div key={p.id}>
                      <div className="group flex items-center">
                        <button className="rounded p-1 text-3 hover:text-1" title={expanded ? 'Thu gọn' : 'Mở rộng'}
                          onClick={() => setExpandedProjects(x => ({ ...x, [p.id]: !x[p.id] }))}>
                          <ChevronRight size={12} className={cx('transition-transform', expanded && 'rotate-90')} />
                        </button>
                        <NavLink to={base} end className={({ isActive }) => cx('nav-item min-w-0 flex-1', isActive && 'active')}>
                          <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded text-[8.5px] font-bold text-white" style={{ background: p.color }}>{p.key.slice(0, 2)}</span>
                          <span className="min-w-0 flex-1 truncate">{p.name}</span>
                        </NavLink>
                      </div>
                      {expanded && (
                        <div className="ml-7 border-l border-app pl-1.5">
                          <NavLink to={base} end className="nav-item !py-[5px] text-[12.5px]"><List size={13} /> Công việc</NavLink>
                          <NavLink to={`${base}?tab=list`} className="nav-item !py-[5px] text-[12.5px]"><Table size={13} /> Danh sách</NavLink>
                          <NavLink to={`${base}?tab=calendar`} className="nav-item !py-[5px] text-[12.5px]"><Calendar size={13} /> Lịch</NavLink>
                          <NavLink to={`${base}?tab=gantt`} className="nav-item !py-[5px] text-[12.5px]"><GanttChart size={13} /> Timeline</NavLink>
                          {p.cyclesEnabled && <NavLink to={`${base}?tab=cycles`} className="nav-item !py-[5px] text-[12.5px]"><Layers size={13} /> Sprint</NavLink>}
                          {p.modulesEnabled && <NavLink to={`${base}?tab=modules`} className="nav-item !py-[5px] text-[12.5px]"><FolderKanban size={13} /> Modules</NavLink>}
                          {p.pagesEnabled && <NavLink to={`${base}?tab=pages`} className="nav-item !py-[5px] text-[12.5px]"><FileText size={13} /> Trang wiki</NavLink>}
                        </div>
                      )}
                    </div>
                  )
                })}
              </>
            )}
          </nav>
        )}

        {/* bottom — chỉ còn theme toggle + branding nhỏ */}
        <div className="flex items-center justify-between border-t border-app px-3 py-2">
          <span className="flex items-center gap-1.5 text-[11px] text-3"><OwlMark size={14} /> DNTU TeamWorkspace</span>
          <button className="btn btn-ghost btn-sm px-1.5" onClick={toggleTheme} title="Đổi giao diện sáng/tối">
            {me?.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </aside>

      {/* ===== main ===== */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center gap-2 border-b border-app bg-surface px-3 sm:gap-3 sm:px-4">
          <button className="btn btn-ghost btn-sm px-1.5 md:hidden" title="Mở menu" onClick={() => setMobileNavOpen(true)}><Menu size={17} /></button>
          {/* breadcrumb ngữ cảnh */}
          <nav className="flex min-w-0 items-center gap-1.5 text-[13px]">
            {crumbs.map((c, i) => (
              <span key={i} className="flex min-w-0 items-center gap-1.5">
                {i > 0 && <span className="text-3">/</span>}
                {c.to
                  ? <NavLink to={c.to} className="truncate font-medium text-2 hover:text-1">{c.label}</NavLink>
                  : <span className="truncate font-semibold text-1">{c.label}</span>}
                {c.badge != null && <span className="rounded bg-dntu-600 px-1.5 py-px text-[10px] font-bold text-white">{c.badge}</span>}
              </span>
            ))}
          </nav>
          <div className="flex-1" />
          {current && (
            <NavLink to={`/${current.slug}/members`} className="btn btn-outline btn-sm hidden sm:inline-flex"><Users size={13} /> Thành viên</NavLink>
          )}
          <button className="btn btn-ghost btn-sm px-1.5" title="Phím tắt (?)" onClick={() => setShortcutsOpen(true)}><Keyboard size={15} /></button>
          <Dropdown align="right" width={340} trigger={
            <button className="btn btn-ghost btn-sm relative px-1.5">
              <Bell size={16} />
              {!!unread?.count && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-dntu-600 px-1 text-[9px] font-bold text-white">{unread.count > 99 ? '99+' : unread.count}</span>}
            </button>
          }>
            {close => <NotificationPanel close={close} slug={current?.slug} />}
          </Dropdown>
          {/* user avatar top-right như Plane/Linear */}
          <Dropdown align="right" width={230} trigger={
            <button className="rounded-full transition-transform hover:scale-105" title={me?.displayName}>
              <Avatar name={me?.displayName ?? '?'} src={me?.avatarUrl} size={28} />
            </button>
          }>
            {close => (
              <>
                <div className="border-b border-app px-3 py-2">
                  <div className="truncate text-[13px] font-semibold text-1">{me?.displayName}</div>
                  <div className="truncate text-[11px] text-3">{me?.email}</div>
                </div>
                <MenuItem icon={<User size={15} />} label="Hồ sơ & cài đặt" onClick={() => { close(); nav('/profile') }} />
                {me?.isSystemAdmin && <MenuItem icon={<Settings size={15} />} label="Quản trị hệ thống" onClick={() => { close(); nav('/admin') }} />}
                <div className="my-1 border-t border-app" />
                <MenuItem icon={<LogOut size={15} />} label="Đăng xuất" danger onClick={async () => { close(); await logout(); nav('/login') }} />
              </>
            )}
          </Dropdown>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      <Modal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Phím tắt">
        <div className="space-y-2 text-[13px]">
          {[
            ['Ctrl / Cmd + K', 'Mở command palette, tìm và điều hướng'],
            ['C', 'Tạo công việc mới khi đang ở project'],
            ['G rồi H / M / I / A', 'Đi tới Home / My work / Intake / Analytics'],
            ['Ctrl / Cmd + Enter', 'Gửi bình luận'],
            ['Esc', 'Đóng modal, panel hoặc hủy nhập'],
            ['?', 'Mở bảng phím tắt này'],
          ].map(([key, desc]) => (
            <div key={key} className="flex items-center gap-3 border-b border-app pb-2 last:border-0">
              <kbd className="min-w-32 rounded-lg border border-app bg-app px-2 py-1 text-center text-[11px] font-bold text-2">{key}</kbd>
              <span className="text-2">{desc}</span>
            </div>
          ))}
        </div>
      </Modal>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <CreateWorkspaceModal open={createWsOpen} onClose={() => setCreateWsOpen(false)} />
    </div>
  )
}

interface Crumb { label: string; to?: string; badge?: number | null }

function buildCrumbs(pathname: string, wsName: string, projects: { id: string; name: string; itemCount?: number }[]): Crumb[] {
  if (!wsName) return []
  const parts = pathname.split('/').filter(Boolean)
  const crumbs: Crumb[] = [{ label: wsName }]
  if (parts[1] === 'projects' && parts[2]) {
    const p = projects.find(x => x.id === parts[2])
    if (p) {
      crumbs.push({ label: 'Projects', to: `/${parts[0]}` })
      crumbs.push({ label: p.name, badge: p.itemCount ?? null })
      return crumbs
    }
  }
  const names: Record<string, string> = {
    'my-work': 'Việc của tôi', intake: 'Hộp thư đến', analytics: 'Phân tích',
    activity: 'Hoạt động', members: 'Thành viên', notifications: 'Thông báo', settings: 'Cài đặt workspace',
  }
  if (parts[1] && names[parts[1]]) crumbs.push({ label: names[parts[1]] })
  else if (!parts[1]) crumbs.push({ label: 'Trang chủ' })
  return crumbs
}

function NotificationPanel({ close, slug }: { close: () => void; slug?: string }) {
  const nav = useNavigate()
  const { data, refetch } = useQuery({
    queryKey: ['notifications-mini'],
    queryFn: () => tw.getApiV1Notifications({ filter: 'unread' }),
  })

  async function open(n: NotificationItemResponse) {
    close()
    if (!n.read) { try { await tw.postApiV1NotificationsNidRead(n.id) } catch { /* ignore */ } refetch() }
    if (n.url) nav(n.url.startsWith('/') ? n.url : `/${slug}${n.url}`)
  }

  return (
    <div>
      <div className="flex items-center justify-between px-2.5 py-1.5">
        <span className="text-[13px] font-semibold text-1">Thông báo</span>
        <button className="text-xs font-medium text-dntu-600 hover:underline" onClick={async () => { await tw.postApiV1NotificationsMarkAllRead(); refetch() }}>Đọc tất cả</button>
      </div>
      <div className="max-h-80 overflow-y-auto">
        {!data?.items?.length && <div className="px-3 py-6 text-center text-xs text-3">Không có thông báo mới.</div>}
        {data?.items?.map(n => (
          <button key={n.id} onClick={() => open(n)} className="flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2.5 text-left hover:bg-ink-100 dark:hover:bg-ink-800">
            <span className="text-[13px] font-medium text-1">{n.title}</span>
            <span className="line-clamp-2 text-xs text-3">{n.body}</span>
          </button>
        ))}
      </div>
      <div className="border-t border-app p-1.5">
        <button className="btn btn-ghost btn-sm w-full" onClick={() => { close(); nav(`/${slug}/notifications`) }}>Xem tất cả thông báo</button>
      </div>
    </div>
  )
}
