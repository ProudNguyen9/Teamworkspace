import type { NotificationItemResponse } from '../api/generated'
import { tw } from '../api'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Moon, PanelLeftOpen, Bell, Check, ChevronDown, ChevronRight, Layers, LogOut, Mail, Plus, Search, Settings, Sun, User, Users, ArrowLeft,
} from 'lucide-react'
import { useAuth, applyTheme } from '../stores/auth'
import { authApi } from '../api/auth'
import { useWorkspace } from '../stores/workspace'
import { Avatar, Dropdown, MenuItem, Spinner } from '../components/ui'
import { FeedbackArt } from '../components/FeedbackArt'
import { OwlMark } from '../pages/auth/AuthLayout'
import { cx } from '../lib/utils'
import { CommandPalette } from './CommandPalette'
import { ItemCreateModal } from '../components/ItemCreateModal'
import { ProjectCreateModal } from '../pages/ProjectCreateModal'
import { openProjectCreate } from '../stores/projectCreate'
import { useRealtime } from '../lib/realtime'
import { CreateWorkspaceModal } from './CreateWorkspace'
import { ShortcutsModal } from './ShortcutsModal'
import { useAbility } from '../lib/ability'
import { isSkillBridgeMode } from '../api/sb-mode'
import { getSkillBridgePortalUrl } from '../lib/nav'
import { useSkillBridgeCard } from '../features/skillbridge/SkillBridgeProjectCard'
import { WorkspaceSidebar, useSidebar } from './Sidebar'

export function AppShell() {
  const ability = useAbility()
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const loc = useLocation()
  const { me, logout } = useAuth()
  const { workspaces, current, select, loadWorkspaces, projects } = useWorkspace()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [createWsOpen, setCreateWsOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const pendingPrefix = useRef<{ key: 'g' | 'n' | 'o'; at: number } | null>(null)
  const [createItemOpen, setCreateItemOpen] = useState(false)
  const { collapsed: sidebarCollapsed, toggle: toggleSidebar } = useSidebar()

  useEffect(() => { loadWorkspaces() }, []) // eslint-disable-line
  useRealtime(!!me)
  useEffect(() => { if (slug) select(slug) }, [slug, workspaces.length]) // eslint-disable-line
  useEffect(() => { if (me) applyTheme(me.theme) }, [me?.theme]) // eslint-disable-line

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(o => !o) }
      const t = e.target as HTMLElement | null
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if (!typing && e.key === '?') { e.preventDefault(); setShortcutsOpen(true) }
      if (!typing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); toggleSidebar() }
      if (typing || !current || e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toLowerCase()
      const prefix = pendingPrefix.current && Date.now() - pendingPrefix.current.at < 1000 ? pendingPrefix.current.key : null
      pendingPrefix.current = null
      if (prefix) {
        const base = `/${current.slug}`
        const actions: Record<string, Record<string, () => void>> = {
          g: { h: () => nav(base), m: () => nav(`${base}/my-work`), i: () => nav(`${base}/intake`), a: () => nav(`${base}/analytics`), t: () => nav(`${base}/notifications`) },
          n: {
            i: () => { if (ability.can('create', 'Item')) setCreateItemOpen(true) },
            p: () => { if (ability.can('create', 'Project')) openProjectCreate() },
            w: () => setCreateWsOpen(true),
          },
          o: { p: () => setPaletteOpen(true), s: () => nav(`${base}/settings`), w: () => setPaletteOpen(true) },
        }
        const run = actions[prefix][k]
        if (run) { e.preventDefault(); run() }
        return
      }
      if (k === 'g' || k === 'n' || k === 'o') pendingPrefix.current = { key: k, at: Date.now() }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [current, nav, loc.pathname, ability, toggleSidebar])

  const { data: unread } = useQuery({
    queryKey: ['unread-count'],
    queryFn: () => tw.getApiV1NotificationsUnreadCount(),
    refetchInterval: 30000,
  })

  // breadcrumb suy ra từ route — giống header ngữ cảnh của các công cụ quản lý công việc
  const crumbs = buildCrumbs(loc.pathname, current?.name ?? '', projects)
  const isIotLab = /^\/[^/]+\/projects\/[^/]+\/iot\/?$/.test(loc.pathname)
  const isItemDetail = /^\/[^/]+\/projects\/[^/]+\/items\/[^/]+/.test(loc.pathname)
  const activeProjectId = loc.pathname.match(/^\/[^/]+\/projects\/([0-9a-f-]{36})/)?.[1]
  const sbMode = isSkillBridgeMode()
  const { data: sbCard } = useSkillBridgeCard(slug, activeProjectId, sbMode && !!activeProjectId)
  const sbReturnUrl = sbMode
    ? getSkillBridgePortalUrl(me?.kind, {
        sbProjectId: sbCard?.linked ? sbCard.sbProjectId : null,
        isSystemAdmin: me?.isSystemAdmin,
      })
    : null

  const wsLoaded = useWorkspace(s => s.loaded)
  const guessed = wsLoaded && !current && slug ? workspaces.find(w => w.slug === decodeURIComponent(slug).trim().toLowerCase().replace(/\s+/g, '-')) : undefined
  useEffect(() => {
    if (guessed) nav(loc.pathname.replace(/^\/[^/]+/, `/${guessed.slug}`) + loc.search, { replace: true })
  }, [guessed]) // eslint-disable-line

  if (wsLoaded && !current && slug && !guessed && !workspaces.some(w => w.slug === slug)) {
    return (
      <div className="flex h-screen items-center justify-center bg-app">
        <div className="flex flex-col items-center gap-3 text-center">
          <FeedbackArt kind="empty" size={96} />
          <span className="text-sm text-2">Không tìm thấy workspace “{decodeURIComponent(slug)}” hoặc bạn chưa là thành viên.</span>
          <Link to="/" className="btn btn-primary btn-sm">Về trang chính</Link>
        </div>
      </div>
    )
  }

  if (!current && slug) {
    return (
      <div className="flex h-screen items-center justify-center bg-app">
        <div className="flex flex-col items-center gap-3"><Spinner size={26} /><span className="text-sm text-3">Đang tải workspace…</span></div>
      </div>
    )
  }

  const wsBadge = (name: string, size: number, onRed = false) => (
    <span className={cx('flex shrink-0 items-center justify-center rounded-[4px] font-bold ring-1 ring-inset', onRed ? 'bg-white text-dntu-700 ring-white' : 'text-white ring-black/10')}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.46), background: onRed ? undefined : 'linear-gradient(160deg, #ab1f24, #8e191e)' }}>
      {name.trim()[0]?.toUpperCase()}
    </span>
  )

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-app">
      {/* ===== thanh điều hướng trên cùng: workspace · tìm kiếm · tác vụ cá nhân ===== */}
      <header className="relative z-30 flex h-9 shrink-0 items-center gap-3 border-b border-dntu-800 bg-dntu-600 px-3 text-white dark:bg-dntu-800 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {current && (
            <>
              <Link to={`/${current.slug}`} className="flex shrink-0 items-center rounded-full transition-opacity hover:opacity-90" title="Về trang chủ" aria-label="DNTU TeamWorkspace">
                <img src="/dntu-logo.svg" alt="" width={24} height={24} className="rounded-full shadow-[0_0_0_1.5px_rgb(255_255_255/0.4)]" />
              </Link>
              <span aria-hidden className="mx-0.5 h-3.5 w-px rotate-[20deg] bg-white/35" />
              <Link to={`/${current.slug}`} className="flex h-6 min-w-0 max-w-[140px] items-center rounded-[5px] px-1.5 text-left transition-colors hover:bg-white/10 sm:max-w-[220px]" title="Về trang chủ">
                <span className="min-w-0 truncate text-[13px] font-medium tracking-[0.01em] text-white/95">{current.name}</span>
              </Link>
            </>
          )}
          <Dropdown width={280} maxHeight={520} trigger={
            <button className={cx('flex h-6 items-center gap-2 rounded-[5px] text-left transition-colors hover:bg-white/10', current ? 'w-6 justify-center' : 'px-1.5')} title="Chuyển workspace" aria-label="Chuyển workspace">
              {!current && <><OwlMark size={22} /><span className="text-[13px] font-semibold text-white">Chọn workspace</span></>}
              <ChevronDown size={12} strokeWidth={2} className="shrink-0 text-white/60" />
            </button>
          }>
            {close => (
              <WorkspaceMenu email={me?.email} workspaces={workspaces} current={current} badge={wsBadge}
                onGo={path => { close(); nav(path) }} onCreate={() => { close(); setCreateWsOpen(true) }} />
            )}
          </Dropdown>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1">
          {/* tìm kiếm / ra lệnh — mở command palette */}
          <button onClick={() => { setPaletteOpen(true) }} title="Tìm kiếm"
            className="mr-1 flex h-6 items-center gap-2 rounded-[5px] bg-white/15 px-2.5 text-[12.5px] text-white/85 transition-colors hover:bg-white/25 hover:text-white sm:w-[190px] lg:w-[230px]">
            <Search size={14} className="shrink-0" />
            <span className="hidden flex-1 truncate text-left sm:block">Tìm kiếm…</span>
            <kbd className="hidden shrink-0 rounded-[3px] bg-black/20 px-1.5 font-sans text-[10.5px] font-medium leading-[18px] text-white/80 lg:block">Ctrl K</kbd>
          </button>
          {current && (
            <NavLink to={`/${current.slug}/members`} title="Thành viên workspace"
              className={({ isActive }) => cx('mr-1 hidden h-6 items-center gap-1.5 rounded-[5px] px-2.5 text-[13px] font-medium transition-colors lg:inline-flex', isActive ? 'bg-white/20 text-white' : 'text-white/85 hover:bg-white/10 hover:text-white')}>
              <Users size={13} /> Thành viên
            </NavLink>
          )}
          <Dropdown align="right" width={340} trigger={
            <button className={cx('relative flex h-6 w-6 items-center justify-center rounded-[5px] text-white/85 transition-colors hover:bg-white/10 hover:text-white', loc.pathname.endsWith('/notifications') && 'bg-white/20 text-white')} title="Thông báo">
              <Bell size={16} />
              {!!unread?.count && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-bold text-dntu-700 ring-2 ring-dntu-600 dark:ring-dntu-800">{unread.count > 99 ? '99+' : unread.count}</span>}
            </button>
          }>
            {close => <NotificationPanel close={close} slug={current?.slug} />}
          </Dropdown>
          <Dropdown align="right" width={240} trigger={
            <button className="ml-1 rounded-full ring-1 ring-white/60 transition hover:ring-2 hover:ring-white" title={me?.displayName} aria-label={`Tài khoản ${me?.displayName ?? ""}`}>
              <Avatar name={me?.displayName ?? '?'} src={me?.avatarUrl} size={22} />
            </button>
          }>
            {close => (
              <>
                <div className="mb-1 flex items-center gap-2.5 border-b border-app px-2.5 pb-2 pt-1">
                  <Avatar name={me?.displayName ?? '?'} src={me?.avatarUrl} size={30} />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-1">{me?.displayName}</div>
                    <div className="truncate text-[11px] text-3">{me?.email}</div>
                  </div>
                </div>
                <MenuItem icon={<User size={15} />} label="Hồ sơ & cài đặt" onClick={() => { close(); nav(current ? `/${current.slug}/profile` : '/profile') }} />
                {sbReturnUrl && (
                  <MenuItem
                    icon={<ArrowLeft size={15} />}
                    label="Về SkillBridge"
                    onClick={() => { close(); window.location.assign(sbReturnUrl) }}
                  />
                )}
                {current && <MenuItem icon={<Layers size={15} />} label="Việc của tôi" onClick={() => { close(); nav(`/${current.slug}/my-work`) }} />}
                <MenuItem icon={document.documentElement.classList.contains('dark') ? <Sun size={15} /> : <Moon size={15} />} label="Đổi giao diện sáng/tối"
                  onClick={() => {
                    const dark = !document.documentElement.classList.contains('dark')
                    const theme = dark ? 'dark' : 'light'
                    applyTheme(theme)
                    authApi.updatePreferences({ theme }).catch(() => {})
                    if (me) useAuth.setState({ me: { ...me, theme } })
                  }} />
                {me?.isSystemAdmin && <MenuItem icon={<Settings size={15} />} label="Quản trị hệ thống" onClick={() => { close(); nav('/admin') }} />}
                <div className="my-1 border-t border-app" />
                <MenuItem icon={<LogOut size={15} />} label="Đăng xuất" danger onClick={async () => { close(); await logout(); window.location.replace('/login') }} />
              </>
            )}
          </Dropdown>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
      <WorkspaceSidebar onCreateItem={() => setCreateItemOpen(true)} />

      {/* ===== main ===== */}
      <div className="flex min-w-0 flex-1 flex-col">
        {crumbs.length > 0 && !(isIotLab && !sidebarCollapsed) && (
          <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-app bg-surface px-3 sm:px-4">
            {sidebarCollapsed && current && <button className="-ml-1 flex h-7 w-7 items-center justify-center rounded text-3 transition-colors hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800" title="Hiện sidebar" onClick={toggleSidebar}><PanelLeftOpen size={16} /></button>}
            {isItemDetail && <button className="mr-1 flex h-7 items-center gap-1 rounded px-1.5 text-[12.5px] font-medium text-2 transition-colors hover:bg-dntu-50 hover:text-dntu-700 dark:hover:bg-dntu-950" title="Quay lại trang trước" onClick={() => nav(-1)}><ArrowLeft size={14} />Quay lại</button>}
            <nav className="flex min-w-0 items-center gap-1.5 text-[13px]">
              {crumbs.map((c, i) => (
                <span key={i} className="flex min-w-0 items-center gap-1.5">
                  {i > 0 && <ChevronRight size={12} strokeWidth={2} className="shrink-0 text-ink-300 dark:text-ink-600" />}
                  {c.to
                    ? <NavLink to={c.to} className="truncate font-medium text-2 hover:text-1">{c.label}</NavLink>
                    : i === crumbs.length - 1
                      ? <span className="font-display truncate text-[14.5px] font-semibold text-1">{c.label}</span>
                      : <span className="truncate font-medium text-2">{c.label}</span>}
                  {c.badge != null && <span className="rounded bg-dntu-600 px-1.5 py-px text-[10px] font-bold text-white">{c.badge}</span>}
                </span>
              ))}
            </nav>
          </div>
        )}

        <main className="min-h-0 flex-1 overflow-y-auto bg-surface">
          <Outlet />
        </main>
      </div>
      </div>

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onCreateWorkspace={() => setCreateWsOpen(true)} onCreateItem={() => setCreateItemOpen(true)} />
      {current && <ItemCreateModal open={createItemOpen} onClose={() => setCreateItemOpen(false)} slug={current.slug} defaultProjectId={loc.pathname.match(/^\/[^/]+\/projects\/([0-9a-f-]{36})/)?.[1]} />}
      {current && <ProjectCreateModal />}
      <CreateWorkspaceModal open={createWsOpen} onClose={() => setCreateWsOpen(false)} />
    </div>
  )
}

function WorkspaceMenu({ email, workspaces, current, badge, onGo, onCreate }: {
  email?: string; workspaces: { id: string; slug: string; name: string }[]; current?: { id: string; slug: string } | null
  badge: (name: string, size: number) => ReactNode; onGo: (path: string) => void; onCreate: () => void
}) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const list = needle ? workspaces.filter(w => w.name.toLowerCase().includes(needle) || w.slug.toLowerCase().includes(needle)) : workspaces
  return (
    <>
      {email && (
        <div className="mb-1 border-b border-app px-2.5 pb-2 pt-1">
          <div className="truncate text-[11px] text-3">Đăng nhập với</div>
          <div className="truncate text-[12.5px] font-medium text-2">{email}</div>
        </div>
      )}
      {workspaces.length > 5 && (
        <div className="relative px-1 pb-1.5 pt-0.5" onClick={e => e.stopPropagation()}>
          <Search size={13} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-[55%] text-3" />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm workspace…"
            onKeyDown={e => { if (e.key === 'Enter' && list[0]) { e.preventDefault(); onGo(`/${list[0].slug}`) } }}
            className="input no-focus-ring h-8 py-0 pl-8 text-[13px]" />
        </div>
      )}
      <div className="flex items-center justify-between px-2.5 pb-1 pt-1 text-[10.5px] font-semibold uppercase tracking-wider text-3">
        <span>Workspace của bạn</span><span className="tabular-nums normal-case tracking-normal">{needle ? `${list.length}/${workspaces.length}` : workspaces.length}</span>
      </div>
      <div className="max-h-[220px] overflow-y-auto">
        {list.length === 0 && <div className="px-2.5 py-3 text-[13px] text-3">Không có workspace nào khớp “{q}”.</div>}
        {list.map(w => (
          <button key={w.id} onClick={() => onGo(`/${w.slug}`)}
            className={cx('flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-1.5 text-left text-[13px] transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950',
              w.id === current?.id ? 'font-semibold text-1' : 'font-medium text-2')}>
            {badge(w.name, 20)}
            <span className="min-w-0 flex-1 truncate">{w.name}</span>
            {w.id === current?.id && <Check size={14} className="shrink-0 text-dntu-600" />}
          </button>
        ))}
      </div>
      <div className="my-1 border-t border-app" />
      {current && <MenuItem label="Cài đặt workspace" icon={<Settings size={15} />} onClick={() => onGo(`/${current.slug}/settings`)} />}
      <MenuItem label="Lời mời tham gia" icon={<Mail size={15} />} onClick={() => onGo('/invites')} />
      <MenuItem label="Tạo workspace mới" icon={<Plus size={15} />} onClick={onCreate} />
    </>
  )
}

interface Crumb { label: string; to?: string; badge?: number | null }

function buildCrumbs(pathname: string, wsName: string, projects: { id: string; name: string; itemCount?: number }[]): Crumb[] {
  if (!wsName) return []
  const parts = pathname.split('/').filter(Boolean)
  const crumbs: Crumb[] = [{ label: wsName }]
  if (parts[1] === 'projects' && parts[2]) {
    const p = projects.find(x => x.id === parts[2])
    if (p && parts[3] === 'items' && parts[4]) {
      crumbs.push({ label: 'Projects', to: `/${parts[0]}/projects` })
      crumbs.push({ label: p.name, to: `/${parts[0]}/projects/${p.id}` })
      crumbs.push({ label: 'Chi tiết' })
      return crumbs
    }
    if (p) {
      crumbs.push({ label: 'Projects', to: `/${parts[0]}/projects` })
      crumbs.push({ label: p.name })
      return crumbs
    }
  }
  const names: Record<string, string> = {
    'my-work': 'Việc của tôi', intake: 'Hộp thư đến', analytics: 'Phân tích',
    activity: 'Hoạt động', members: 'Thành viên', notifications: 'Thông báo', profile: 'Hồ sơ & cài đặt', settings: 'Cài đặt workspace',
    projects: 'Projects', drafts: 'Nháp', stickies: 'Ghi chú', archives: 'Lưu trữ',
    items: 'Công việc', initiatives: 'Mục tiêu', dashboards: 'Dashboards',
  }
  if (parts[1] && names[parts[1]]) crumbs.push({ label: names[parts[1]] })
  else if (!parts[1]) crumbs.push({ label: 'Trang chủ' })
  return crumbs
}

function NotificationPanel({ close, slug }: { close: () => void; slug?: string }) {
  const nav = useNavigate()
  const { data, isPending, isError, refetch } = useQuery({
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
        {isPending && <div className="flex justify-center py-5" role="status" aria-label="Đang tải thông báo"><Spinner /></div>}
        {isError && (
          <div className="flex flex-col items-center gap-2 px-3 py-3 text-center text-xs text-3" role="status">
            <FeedbackArt kind="error" size={52} />
            <span>Không tải được thông báo.</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => refetch()}>Thử lại</button>
          </div>
        )}
        {data?.items?.length === 0 && !isError && (
          <div className="flex flex-col items-center gap-2 px-3 py-3 text-center text-xs text-3">
            <FeedbackArt kind="notifications" size={60} />
            <span>Không có thông báo mới.</span>
          </div>
        )}
        {data?.items?.map(n => (
          <button key={n.id} onClick={() => open(n)} className="flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2.5 text-left hover:bg-dntu-50 dark:hover:bg-dntu-950">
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
