import { authApi } from '../api/auth'
import type { NotificationItemResponse } from '../api/generated'
import { tw } from '../api'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Activity, BarChart3, Bell, ChevronDown, FileText, FolderKanban, Home, Inbox, Keyboard, Layers, LogOut, Menu, Moon, Plus, Search, Settings, Star, Sun, User, Users,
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
  const { me, logout, setMe } = useAuth()
  const { workspaces, current, select, loadWorkspaces, projects } = useWorkspace()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [createWsOpen, setCreateWsOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [pendingGoKey, setPendingGoKey] = useState(false)

  useEffect(() => { loadWorkspaces() }, []) // eslint-disable-line
  useRealtime(!!me)
  useEffect(() => { if (slug) select(slug) }, [slug, workspaces.length]) // eslint-disable-line
  useEffect(() => { setMobileNavOpen(false) }, [slug])
  useEffect(() => { if (me) applyTheme(me.theme) }, [me?.theme]) // eslint-disable-line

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
        className={cx('fixed inset-y-0 left-0 z-50 flex w-[248px] shrink-0 flex-col border-r border-app bg-surface transition-transform duration-200 md:static md:z-auto md:translate-x-0', mobileNavOpen ? 'translate-x-0' : '-translate-x-full')}>
        {/* workspace switcher */}
        <div className="border-b border-app p-3">
          <Dropdown width={248} trigger={
            <button className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-ink-100 dark:hover:bg-ink-800">
              {current ? (
                <>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold text-white" style={{ background: '#ab1f24' }}>
                    {current.name.trim()[0]?.toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-1">{current.name}</span>
                    <span className="block text-[11px] text-3">{current.memberCount} thành viên · {current.role}</span>
                  </span>
                  <ChevronDown size={15} className="text-3" />
                </>
              ) : (
                <>
                  <OwlMark size={36} />
                  <span className="flex-1 text-[13.5px] font-semibold text-1">Chọn workspace</span>
                  <ChevronDown size={15} className="text-3" />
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

        {/* nav */}
        {current && (
          <nav className="flex-1 overflow-y-auto p-2.5">
            <NavLink to={`/${current.slug}`} end className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <Home size={16} /> Trang chủ
            </NavLink>
            <NavLink to={`/${current.slug}/my-work`} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <Layers size={16} /> Việc của tôi
            </NavLink>
            <NavLink to={`/${current.slug}/intake`} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <Inbox size={16} /> Hộp thư đến
            </NavLink>
            <NavLink to={`/${current.slug}/analytics`} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <BarChart3 size={16} /> Phân tích
            </NavLink>
            <NavLink to={`/${current.slug}/activity`} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
              <Activity size={16} /> Hoạt động
            </NavLink>

            {!!favorites?.length && (
              <>
                <div className="mb-1 mt-4 flex items-center gap-1.5 px-2">
                  <Star size={11} className="text-amber-500" fill="currentColor" />
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-3">Yêu thích</span>
                </div>
                {favorites.slice(0, 5).map(f => f.targetType === 'project' ? (
                  <NavLink key={f.id} to={`/${current.slug}/projects/${f.targetId}`} className="nav-item">
                    <FolderKanban size={15} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{f.detail?.name ?? f.detail?.name ?? 'Project'}</span>
                  </NavLink>
                ) : f.targetType === 'page' && f.detail?.projectId ? (
                  <NavLink key={f.id} to={`/${current.slug}/projects/${f.detail.projectId}?tab=pages&page=${f.targetId}`} className="nav-item">
                    <FileText size={15} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{f.detail?.name ?? f.detail?.name ?? 'Trang wiki'}</span>
                  </NavLink>
                ) : null)}
              </>
            )}

            <div className="mb-1 mt-5 flex items-center justify-between px-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-3">Projects</span>
              {ability.can('create', 'Project') && <button className="rounded p-0.5 text-3 hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800" onClick={() => nav(`/${current.slug}/projects/new`)}>
                <Plus size={14} />
              </button>}
            </div>
            {projects.length === 0 && <div className="px-2 py-2 text-xs text-3">Chưa có project nào.</div>}
            {projects.map(p => (
              <NavLink key={p.id} to={`/${current.slug}/projects/${p.id}`} className={({ isActive }) => cx('nav-item', isActive && 'active')}>
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[9px] font-bold text-white" style={{ background: p.color }}>{p.key.slice(0, 2)}</span>
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
              </NavLink>
            ))}
          </nav>
        )}

        {/* bottom user */}
        <div className="border-t border-app p-2.5">
          <div className="flex items-center gap-1">
            <Dropdown align="left" width={230} trigger={
              <button className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-ink-100 dark:hover:bg-ink-800">
                <Avatar name={me?.displayName ?? '?'} src={me?.avatarUrl} size={30} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-1">{me?.displayName}</span>
                  <span className="block truncate text-[11px] text-3">{me?.email}</span>
                </span>
              </button>
            }>
              {close => (
                <>
                  <MenuItem icon={<User size={15} />} label="Hồ sơ & cài đặt" onClick={() => { close(); nav('/profile') }} />
                  {me?.isSystemAdmin && <MenuItem icon={<Settings size={15} />} label="Quản trị hệ thống" onClick={() => { close(); nav('/admin') }} />}
                  <div className="my-1 border-t border-app" />
                  <MenuItem icon={<LogOut size={15} />} label="Đăng xuất" danger onClick={async () => { close(); await logout(); nav('/login') }} />
                </>
              )}
            </Dropdown>
            <button className="btn btn-ghost btn-sm px-2" onClick={toggleTheme} title="Đổi giao diện sáng/tối">
              {me?.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </aside>

      {/* ===== main ===== */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-13 shrink-0 items-center gap-2 border-b border-app bg-surface px-3 py-2.5 sm:gap-3 sm:px-4">
          <button className="btn btn-ghost btn-sm px-2 md:hidden" title="Mở menu" onClick={() => setMobileNavOpen(true)}><Menu size={18} /></button>
          <button onClick={() => setPaletteOpen(true)}
            className="flex w-40 items-center gap-2.5 rounded-lg border border-app bg-app px-3 py-1.5 text-[13px] text-3 transition-colors hover:border-ink-400 sm:w-72">
            <Search size={14} /> Tìm kiếm hoặc ra lệnh…
            <kbd className="ml-auto rounded border border-app bg-surface px-1.5 text-[10px] font-semibold text-3">Ctrl K</kbd>
          </button>
          <div className="flex-1" />
          {current && (
            <NavLink to={`/${current.slug}/members`} className="btn btn-outline btn-sm"><Users size={14} /> Thành viên</NavLink>
          )}
          <button className="btn btn-ghost btn-sm px-2" title="Phím tắt (?)" onClick={() => setShortcutsOpen(true)}><Keyboard size={16} /></button>
          <Dropdown align="right" width={340} trigger={
            <button className="btn btn-ghost btn-sm relative px-2">
              <Bell size={17} />
              {!!unread?.count && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-dntu-600 px-1 text-[9px] font-bold text-white">{unread.count > 99 ? '99+' : unread.count}</span>}
            </button>
          }>
            {close => <NotificationPanel close={close} slug={current?.slug} />}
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
