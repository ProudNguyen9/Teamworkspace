import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import {
  Archive, ArrowLeft, Briefcase, ChevronDown, Cpu, ListChecks, ChevronRight, Ellipsis, FileText, Folder, FolderInput, FolderOpen, FolderOutput, FolderPlus, FolderX, GripVertical, Home,
  Layers, Link2, LogOut, MessageSquare, PanelLeftClose, Pencil, Pin, PinOff, Plus, Search, Server, Settings, SlidersHorizontal, Sparkles, SquarePen, Star, StarOff, Target, Trash2, X,
} from 'lucide-react'
import { isSkillBridgeMode } from '../api/sb-mode'
import { getSkillBridgePortalUrl } from '../lib/nav'
import { useAuth } from '../stores/auth'
import { useSkillBridgeCard } from '../features/skillbridge/SkillBridgeProjectCard'
import { useChatDock } from '../features/chat/chat-dock-store'
import { tw } from '../api'
import type { FavoriteFolderResponse, FavoriteResponse } from '../api/generated'
import { useWorkspace } from '../stores/workspace'
import { openProjectCreate } from '../stores/projectCreate'
import { useAbility } from '../lib/ability'
import { cx } from '../lib/utils'
import { Confirm, MenuItem, Popover, toast } from '../components/ui'
import type { Project } from '../lib/types'
import { CustomizeNavModal } from './CustomizeNavModal'
import { PERSONAL_ITEMS, WORKSPACE_ITEMS, moveKey, sortByOrder, useNavPrefs, type NavMode } from './navPrefs'

// ---------- trạng thái sidebar: thu gọn + độ rộng (nhớ theo trình duyệt) ----------
const COLLAPSE_KEY = 'tw.sidebar.collapsed'
const WIDTH_KEY = 'tw.sidebar.width'
const MIN_W = 220, MAX_W = 340, DEFAULT_W = 252
const clampW = (n: number) => Math.min(MAX_W, Math.max(MIN_W, Number.isFinite(n) && n > 0 ? n : DEFAULT_W))

export const useSidebar = create<{ collapsed: boolean; width: number; toggle: () => void; setCollapsed: (v: boolean) => void; setWidth: (n: number) => void }>(set => ({
  collapsed: localStorage.getItem(COLLAPSE_KEY) === '1',
  width: clampW(Number(localStorage.getItem(WIDTH_KEY))),
  toggle: () => set(s => { localStorage.setItem(COLLAPSE_KEY, s.collapsed ? '0' : '1'); return { collapsed: !s.collapsed } }),
  setCollapsed: v => { localStorage.setItem(COLLAPSE_KEY, v ? '1' : '0'); set({ collapsed: v }) },
  setWidth: n => { const w = clampW(n); localStorage.setItem(WIDTH_KEY, String(w)); set({ width: w }) },
}))

function useStoredFlag(key: string, initial = true) {
  const [v, setV] = useState(() => { const s = localStorage.getItem(key); return s == null ? initial : s === '1' })
  const set = useCallback((next: boolean) => { localStorage.setItem(key, next ? '1' : '0'); setV(next) }, [key])
  return [v, set] as const
}

const NARROW = '(max-width: 767px)'
function useNarrow() {
  const [n, setN] = useState(() => window.matchMedia(NARROW).matches)
  useEffect(() => {
    const m = window.matchMedia(NARROW)
    const h = () => setN(m.matches)
    m.addEventListener('change', h)
    return () => m.removeEventListener('change', h)
  }, [])
  return n
}

const PROJECT_RE = /^\/[^/]+\/projects\/([0-9a-f-]{36})/
const navCls = ({ isActive }: { isActive: boolean }) => cx('nav-item', isActive && 'active')
const iconBtn = 'flex h-6 w-6 items-center justify-center rounded text-3 transition-colors hover:bg-ink-100 hover:text-1 dark:hover:bg-ink-800'

type Panel = 'more' | 'projects' | null

export function WorkspaceSidebar({ onCreateItem }: { onCreateItem: () => void }) {
  const loc = useLocation()
  const ability = useAbility()
  const { current, projects } = useWorkspace()
  const { collapsed, width, toggle, setCollapsed, setWidth } = useSidebar()
  const narrow = useNarrow()
  const { prefs, save } = useNavPrefs(current?.slug)
  const sbMode = isSkillBridgeMode()
  const me = useAuth(s => s.me)
  const activeProjectId = loc.pathname.match(PROJECT_RE)?.[1]
  const { data: sbCard } = useSkillBridgeCard(current?.slug, activeProjectId, sbMode && !!activeProjectId)
  const sbReturnUrl = sbMode
    ? getSkillBridgePortalUrl(me?.kind, {
        sbProjectId: sbCard?.linked ? sbCard.sbProjectId : null,
        isSystemAdmin: me?.isSystemAdmin,
      })
    : null
  const unreadChat = useChatDock(s => s.unreadTotal)
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [wsOpen, setWsOpen] = useStoredFlag('tw.sidebar.wsOpen')
  const [projectsOpen, setProjectsOpen] = useStoredFlag('tw.sidebar.projectsOpen')
  const [favOpen, setFavOpen] = useStoredFlag('tw.sidebar.favOpen')
  const [resizing, setResizing] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const dragStart = useRef({ x: 0, w: 0 })

  // màn hình hẹp: sidebar tự thu gọn, mở ra thì nổi đè lên nội dung
  useEffect(() => { if (narrow) setCollapsed(true) }, [narrow, setCollapsed])
  // đổi trang: đóng panel phụ, màn hẹp thì đóng luôn sidebar
  useEffect(() => {
    setPanel(null)
    if (window.matchMedia(NARROW).matches) setCollapsed(true)
    if (PROJECT_RE.test(loc.pathname)) setProjectsOpen(true)
  }, [loc.pathname, loc.search, setCollapsed, setProjectsOpen])

  // bấm ra ngoài: đóng panel phụ (và sidebar nổi trên màn hẹp)
  useEffect(() => {
    if (!panel && !(narrow && !collapsed)) return
    const down = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (wrapRef.current?.contains(t) || t.closest('[data-floating]') || customizeOpen) return
      setPanel(null)
      if (narrow) setCollapsed(true)
    }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(null) }
    // capture: mousedown trong Modal/Drawer bị stopPropagation nên bubble listener không chạy được
    document.addEventListener('mousedown', down, true)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down, true); document.removeEventListener('keydown', key) }
  }, [panel, narrow, collapsed, customizeOpen, setCollapsed])

  // kéo mép phải để đổi độ rộng
  useEffect(() => {
    if (!resizing) return
    const move = (e: MouseEvent) => setWidth(dragStart.current.w + e.clientX - dragStart.current.x)
    const up = () => setResizing(false)
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', up)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    return () => {
      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', up)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [resizing, setWidth])

  const { data: favorites } = useQuery({
    queryKey: ['favorites', current?.slug],
    queryFn: () => tw.getApiV1WorkspacesSlugFavorites(current!.slug),
    enabled: !!current?.slug,
  })
  const favoriteIds = useMemo(() => new Set((favorites ?? []).filter(f => f.targetType === 'project').map(f => f.targetId)), [favorites])
  const joined = useMemo(() => sortByOrder(projects.filter(p => p.myRole !== 'None' && !p.archivedAt), prefs.projectOrder), [projects, prefs.projectOrder])

  if (!current || collapsed) return null
  const base = `/${current.slug}`
  const personal = prefs.personalOrder.filter(k => prefs.personal[k]).map(k => PERSONAL_ITEMS.find(i => i.key === k)!)
  const pinned = prefs.workspaceOrder.filter(k => prefs.pinned[k]).map(k => WORKSPACE_ITEMS.find(i => i.key === k)!)
  const shown = prefs.projectLimit ? joined.slice(0, prefs.projectLimit) : joined
  const reorder = (from: string, to: string) => save({ projectOrder: moveKey(joined.map(p => p.id), from, to) })
  const canCreateProject = ability.can('create', 'Project')

  return (
    <>
      {narrow && <button aria-label="Đóng sidebar" className="fixed inset-x-0 bottom-0 top-9 z-30 bg-black/30" onClick={() => setCollapsed(true)} />}
      <div ref={wrapRef} className={cx('z-40 flex shrink-0', narrow ? 'fixed bottom-0 left-0 top-9 shadow-xl' : 'relative')} style={{ width }}>
        <aside aria-label="Điều hướng" className="flex h-full w-full flex-col border-r border-app bg-surface">
          <div className="mb-2 flex h-10 shrink-0 items-center gap-0.5 border-b border-app pl-3.5 pr-2">
            <span className="flex min-w-0 flex-1 items-center gap-2 truncate text-[13px] font-semibold tracking-[0.01em] text-1">
              <span aria-hidden className="h-1.5 w-1.5 shrink-0 rotate-45 bg-dntu-600" />Dự án
            </span>
            <button className={iconBtn} title="Tùy chỉnh điều hướng" onClick={() => setCustomizeOpen(true)}><SlidersHorizontal size={14} /></button>
            <button className={iconBtn} title="Thu gọn sidebar" onClick={toggle}><PanelLeftClose size={15} /></button>
          </div>

          <div className="px-2.5 pb-2">
            <button disabled={!ability.can('create', 'Item')} onClick={onCreateItem}
              title={ability.can('create', 'Item') ? 'Tạo công việc mới' : 'Khách chỉ có quyền xem'}
              className="flex w-full items-center gap-2 rounded-md border border-app bg-surface px-2.5 py-1.5 text-[13px] font-medium text-1 transition-colors hover:border-ink-400 hover:bg-app disabled:cursor-not-allowed disabled:opacity-50">
              <SquarePen size={14} className="text-2" /> Tạo công việc
            </button>
          </div>

          <nav className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
            <NavLink to={base} end className={navCls}><Home size={15} /> Trang chủ</NavLink>
            {personal.map(it => <NavLink key={it.key} to={base + it.path} className={navCls}><it.icon size={15} /> {it.label}</NavLink>)}
            {sbMode && (
              <>
                <NavLink to={`${base}/messages`} className={navCls}>
                  <MessageSquare size={15} />
                  <span className="flex-1">Tin nhắn</span>
                  {unreadChat > 0 && (
                    <span className="rounded-full bg-[#ab1f24] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                      {unreadChat > 99 ? '99+' : unreadChat}
                    </span>
                  )}
                </NavLink>
                <NavLink to={`${base}/assistant`} className={navCls}>
                  <Sparkles size={15} /> Cú Trí Tuệ
                </NavLink>
              </>
            )}

            <FavoritesGroup slug={current.slug} favorites={favorites ?? []} open={favOpen} onToggle={() => setFavOpen(!favOpen)} />

            <Group title="Workspace" open={wsOpen} onToggle={() => setWsOpen(!wsOpen)}>
              <NavLink to={`${base}/projects`} end className={navCls}><Briefcase size={15} /> Projects</NavLink>
              {pinned.map(it => <NavLink key={it.key} to={base + it.path} className={navCls}><it.icon size={15} /> {it.label}</NavLink>)}
              {pinned.length < WORKSPACE_ITEMS.length && (
                <button className={cx('nav-item w-full', panel === 'more' && 'bg-ink-100 text-1 dark:bg-ink-800')} aria-expanded={panel === 'more'}
                  onClick={() => setPanel(p => p === 'more' ? null : 'more')}>
                  <Ellipsis size={15} /> {panel === 'more' ? 'Ẩn bớt' : 'Thêm'}
                </button>
              )}
            </Group>

            <Group title="Projects" open={projectsOpen} onToggle={() => setProjectsOpen(!projectsOpen)}
              action={canCreateProject && <button className={cx(iconBtn, 'h-5 w-5 opacity-0 focus:opacity-100 group-hover/head:opacity-100')} title="Tạo project" onClick={openProjectCreate}><Plus size={13} /></button>}>
              {joined.length === 0 ? (
                <div className="px-2 py-1.5 text-[12px] leading-relaxed text-3">
                  {projects.length === 0 && canCreateProject ? <>
                    Workspace chưa có project.{' '}
                    <button type="button" className="font-medium text-dntu-600 hover:underline" onClick={openProjectCreate}>Tạo project đầu tiên</button>
                  </> : <>
                    Bạn chưa tham gia project nào.{' '}
                    <NavLink to={`${base}/projects`} className="font-medium text-dntu-600 hover:underline">Xem project trong workspace</NavLink>
                  </>}
                </div>
              ) : (
                <ProjectRows slug={current.slug} projects={shown} navMode={prefs.navMode} favoriteIds={favoriteIds} onReorder={reorder} />
              )}
              {shown.length < joined.length && (
                <button className={cx('nav-item w-full', panel === 'projects' && 'bg-ink-100 text-1 dark:bg-ink-800')} aria-expanded={panel === 'projects'}
                  onClick={() => setPanel(p => p === 'projects' ? null : 'projects')}>
                  <Ellipsis size={15} /> {panel === 'projects' ? 'Ẩn bớt' : `Xem thêm (${joined.length - shown.length})`}
                </button>
              )}
            </Group>
          </nav>

          <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-app px-3.5 text-[11px] text-3">
            <span className="flex min-w-0 items-center gap-1.5 truncate">
              <img src="/dntu-logo.svg" alt="" width={14} height={14} /> DNTU TeamWorkspace
            </span>
            {sbReturnUrl && (
              <a
                href={sbReturnUrl}
                title="Trở về SkillBridge"
                className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-dntu-600 transition-colors hover:bg-dntu-50 dark:hover:bg-dntu-950"
              >
                <ArrowLeft size={11} /> SkillBridge
              </a>
            )}
          </div>
        </aside>

        {!narrow && (
          <div role="separator" aria-orientation="vertical" aria-label="Kéo để đổi độ rộng sidebar" tabIndex={0}
            aria-valuemin={MIN_W} aria-valuemax={MAX_W} aria-valuenow={width} title="Kéo để đổi độ rộng · nhấp đúp để thu gọn"
            className={cx('no-focus-ring absolute -right-0.5 top-0 z-10 h-full w-1 cursor-ew-resize transition-colors hover:bg-dntu-600/40 focus-visible:bg-dntu-600/60 focus-visible:outline-none', resizing && 'bg-dntu-600/60')}
            onMouseDown={e => { dragStart.current = { x: e.clientX, w: width }; setResizing(true) }}
            onDoubleClick={toggle}
            onKeyDown={e => {
              if (e.key === 'ArrowLeft') setWidth(width - 10)
              else if (e.key === 'ArrowRight') setWidth(width + 10)
              else if (e.key === 'Home') setWidth(MIN_W)
              else if (e.key === 'End') setWidth(MAX_W)
              else return
              e.preventDefault()
            }} />
        )}

        {panel === 'more' && (
          <SidePanel title="Workspace" narrow={narrow} onClose={() => setPanel(null)}>
            <MorePanel base={base} order={prefs.workspaceOrder} pinned={prefs.pinned}
              onPin={(k, v) => save({ pinned: { ...prefs.pinned, [k]: v } })}
              onMove={(a, b) => save({ workspaceOrder: moveKey(prefs.workspaceOrder, a, b) })} />
          </SidePanel>
        )}
        {panel === 'projects' && (
          <SidePanel title="Projects" narrow={narrow} onClose={() => setPanel(null)}
            action={canCreateProject && <button className={iconBtn} title="Tạo project" onClick={openProjectCreate}><Plus size={14} /></button>}>
            <ProjectsPanel slug={current.slug} projects={joined} navMode={prefs.navMode} favoriteIds={favoriteIds} onReorder={reorder} />
          </SidePanel>
        )}
      </div>

      <CustomizeNavModal open={customizeOpen} onClose={() => setCustomizeOpen(false)} prefs={prefs} onSave={save} />
    </>
  )
}

function Group({ title, open, onToggle, action, children }: { title: string; open: boolean; onToggle: () => void; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-4">
      <div className="group/head mb-0.5 flex h-6 items-center justify-between px-1.5">
        <button className="flex items-center gap-1 text-[11px] font-semibold text-3 hover:text-2" onClick={onToggle} aria-expanded={open}>
          {title} <ChevronDown size={11} className={cx('transition-transform', !open && '-rotate-90')} />
        </button>
        {action}
      </div>
      {open && <div className="flex flex-col gap-px">{children}</div>}
    </div>
  )
}

// ---------- panel phụ trượt ra cạnh sidebar ----------
function SidePanel({ title, action, onClose, narrow, children }: { title: string; action?: ReactNode; onClose: () => void; narrow?: boolean; children: ReactNode }) {
  return (
    <div className={cx('anim-pop absolute top-0 z-40 flex h-full flex-col bg-surface shadow-[10px_0_24px_-14px_rgba(36,38,43,0.35)]',
      narrow ? 'inset-x-0' : 'left-full w-[272px] border-r border-app')}>
      <div className="flex h-10 shrink-0 items-center gap-0.5 pl-3.5 pr-2">
        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-3">{title}</span>
        {action}
        <button className={iconBtn} title="Đóng" onClick={onClose}><X size={14} /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">{children}</div>
    </div>
  )
}

function MorePanel({ base, order, pinned, onPin, onMove }: {
  base: string; order: typeof WORKSPACE_ITEMS[number]['key'][]; pinned: Record<string, boolean>
  onPin: (k: typeof WORKSPACE_ITEMS[number]['key'], v: boolean) => void; onMove: (a: typeof order[number], b: typeof order[number]) => void
}) {
  const [drag, setDrag] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-px">
      {order.map(k => {
        const it = WORKSPACE_ITEMS.find(i => i.key === k)!
        return (
          <div key={k} draggable data-ai-drag={`Sidebar: ${it.label}`} data-ai-drag-hint="thả lên mục sidebar khác" onDragStart={e => { setDrag(k); e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => { setDrag(null); setOver(null) }}
            onDragOver={e => { if (drag) { e.preventDefault(); setOver(k) } }}
            onDrop={e => { e.preventDefault(); if (drag) onMove(drag as typeof k, k); setDrag(null); setOver(null) }}
            className={cx('group/row relative flex items-center rounded-md', drag === k && 'opacity-40', over === k && drag !== k && 'shadow-[inset_0_2px_0_0_var(--color-dntu-600)]')}>
            <GripVertical size={12} className="absolute -left-2 hidden cursor-grab text-ink-300 group-hover/row:block" aria-hidden />
            <NavLink to={base + it.path} className={({ isActive }) => cx('nav-item min-w-0 flex-1 pr-8', isActive && 'active')}>
              <it.icon size={15} /> <span className="truncate">{it.label}</span>
            </NavLink>
            <button className={cx('absolute right-1 rounded p-1 transition-colors', pinned[k] ? 'text-dntu-600' : 'text-3 opacity-0 hover:text-1 group-hover/row:opacity-100')}
              title={pinned[k] ? 'Bỏ ghim khỏi sidebar' : 'Ghim lên sidebar'} onClick={() => onPin(k, !pinned[k])}>
              {pinned[k] ? <PinOff size={13} /> : <Pin size={13} />}
            </button>
          </div>
        )
      })}
    </div>
  )
}

function ProjectsPanel({ slug, projects, navMode, favoriteIds, onReorder }: {
  slug: string; projects: Project[]; navMode: NavMode; favoriteIds: Set<string>; onReorder: (from: string, to: string) => void
}) {
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase()
  const list = t ? projects.filter(p => p.name.toLowerCase().includes(t) || p.key.toLowerCase().includes(t)) : projects
  return (
    <>
      <label className="relative mb-2 block">
        <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-3" />
        <input autoFocus className="input py-1.5 pl-8 text-[13px]" placeholder="Tìm project…" value={q} onChange={e => setQ(e.target.value)} />
      </label>
      {list.length === 0
        ? <div className="px-2 py-6 text-center text-[12.5px] text-3">Không có project nào khớp “{q}”.</div>
        : <ProjectRows slug={slug} projects={list} navMode={navMode} favoriteIds={favoriteIds} onReorder={t ? undefined : onReorder} />}
    </>
  )
}

// ---------- yêu thích: thư mục + kéo thả vào thư mục ----------
type FavMenu = { kind: 'fav'; fav: FavoriteResponse; anchor: DOMRect } | { kind: 'folder'; folder: FavoriteFolderResponse; anchor: DOMRect }

function FavoritesGroup({ slug, favorites, open, onToggle }: { slug: string; favorites: FavoriteResponse[]; open: boolean; onToggle: () => void }) {
  const qc = useQueryClient()
  const loc = useLocation()
  const { data: folders } = useQuery({ queryKey: ['favorite-folders', slug], queryFn: () => tw.getApiV1WorkspacesSlugFavoriteFolders(slug) })
  const [adding, setAdding] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [folderOpen, setFolderOpen] = useState<Record<string, boolean>>({})
  const [menu, setMenu] = useState<FavMenu | null>(null)
  const [dragFav, setDragFav] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<FavoriteFolderResponse | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  const items = favorites.filter(f => f.detail)
  if (!items.length && !folders?.length) return null
  const base = `/${slug}`
  const refresh = () => { qc.invalidateQueries({ queryKey: ['favorites', slug] }); qc.invalidateQueries({ queryKey: ['favorite-folders', slug] }) }

  async function run(fn: () => Promise<unknown>, ok?: string) {
    try { await fn(); if (ok) toast.ok(ok); refresh() } catch { toast.err('Không cập nhật được Yêu thích.') }
  }
  const moveTo = (favId: string, folderId: string | null) => run(() => tw.patchApiV1WorkspacesSlugFavoritesFid(slug, favId, { folderId }))
  async function submitFolder() {
    const name = draft.trim()
    const id = renaming
    setAdding(false); setRenaming(null); setDraft('')
    if (!name) return
    await run(() => id ? tw.patchApiV1WorkspacesSlugFavoriteFoldersFid(slug, id, { name }) : tw.postApiV1WorkspacesSlugFavoriteFolders(slug, { name }))
  }
  const dropProps = (folderId: string | null) => ({
    onDragOver: (e: DragEvent) => { if (dragFav) { e.preventDefault(); setOver(folderId ?? 'root') } },
    onDragLeave: () => setOver(o => o === (folderId ?? 'root') ? null : o),
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      const f = items.find(x => x.id === dragFav)
      setDragFav(null); setOver(null)
      if (f && f.folderId !== folderId) moveTo(f.id, folderId)
    },
  })

  const folderInput = (
    <input autoFocus className="input mb-px h-7 py-0 text-[12.5px]" placeholder="Tên thư mục…" value={draft} onChange={e => setDraft(e.target.value)}
      onBlur={submitFolder} onKeyDown={e => { if (e.key === 'Enter') submitFolder(); if (e.key === 'Escape') { setAdding(false); setRenaming(null); setDraft('') } }} />
  )

  const favRow = (f: FavoriteResponse, nested = false) => {
    const d = f.detail!
    const to = f.targetType === 'project' ? `${base}/projects/${f.targetId}` : `${base}/projects/${d.projectId}?tab=pages&page=${f.targetId}`
    return (
      <div key={f.id} draggable onDragStart={e => { setDragFav(f.id); e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => { setDragFav(null); setOver(null) }}
        className={cx('group/row relative flex items-center rounded-md', dragFav === f.id && 'opacity-40', nested && 'pl-4')}>
        <Link to={to} className={cx('nav-item min-w-0 flex-1 pr-7', loc.pathname === to && 'active')}>
          {f.targetType === 'project'
            ? <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] text-[7.5px] font-bold text-white" style={{ background: d.color }}>{d.key.slice(0, 2)}</span>
            : <FileText size={14} className="shrink-0" />}
          <span className="min-w-0 flex-1 truncate">{d.name}</span>
        </Link>
        <button data-popover-trigger title="Tác vụ"
          className={cx('absolute right-1', iconBtn, 'h-5 w-5', menu?.kind === 'fav' && menu.fav.id === f.id ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100')}
          onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setMenu(m => m?.kind === 'fav' && m.fav.id === f.id ? null : { kind: 'fav', fav: f, anchor: r }) }}>
          <Ellipsis size={13} />
        </button>
      </div>
    )
  }

  return (
    <div className="mt-4">
      <div {...dropProps(null)} className={cx('group/head mb-0.5 flex h-6 items-center justify-between rounded px-1.5', over === 'root' && 'bg-dntu-50 dark:bg-dntu-950/60')}>
        <button className="flex items-center gap-1 text-[11px] font-semibold text-3 hover:text-2" onClick={onToggle} aria-expanded={open}>
          Yêu thích <ChevronDown size={11} className={cx('transition-transform', !open && '-rotate-90')} />
        </button>
        <button className={cx(iconBtn, 'h-5 w-5 opacity-0 focus:opacity-100 group-hover/head:opacity-100')} title="Tạo thư mục"
          onClick={() => { if (!open) onToggle(); setRenaming(null); setDraft(''); setAdding(true) }}>
          <FolderPlus size={13} />
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-px">
          {adding && folderInput}
          {(folders ?? []).map(fd => {
            const inside = items.filter(f => f.folderId === fd.id)
            const isOpen = folderOpen[fd.id] ?? true
            return (
              <div key={fd.id}>
                {renaming === fd.id ? folderInput : (
                  <div {...dropProps(fd.id)} className={cx('group/row relative flex items-center rounded-md', over === fd.id && 'bg-dntu-50 ring-1 ring-dntu-600/40 dark:bg-dntu-950/60')}>
                    <button className="nav-item min-w-0 flex-1 pr-7" onClick={() => setFolderOpen(s => ({ ...s, [fd.id]: !isOpen }))} aria-expanded={isOpen}>
                      {isOpen ? <FolderOpen size={14} className="shrink-0" /> : <Folder size={14} className="shrink-0" />}
                      <span className="min-w-0 flex-1 truncate text-left">{fd.name}</span>
                      <span className="text-[11px] tabular-nums text-3">{inside.length || ''}</span>
                    </button>
                    <button data-popover-trigger title="Tác vụ thư mục"
                      className={cx('absolute right-1', iconBtn, 'h-5 w-5', menu?.kind === 'folder' && menu.folder.id === fd.id ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100')}
                      onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setMenu(m => m?.kind === 'folder' && m.folder.id === fd.id ? null : { kind: 'folder', folder: fd, anchor: r }) }}>
                      <Ellipsis size={13} />
                    </button>
                  </div>
                )}
                {isOpen && (inside.length
                  ? inside.map(f => favRow(f, true))
                  : <div className="py-1 pl-9 text-[11.5px] text-3">Kéo mục yêu thích vào đây</div>)}
              </div>
            )
          })}
          {items.filter(f => !f.folderId || !(folders ?? []).some(fd => fd.id === f.folderId)).map(f => favRow(f))}
        </div>
      )}

      <Popover anchor={menu?.anchor ?? null} onClose={closeMenu} width={220}>
        {menu?.kind === 'fav' && (() => {
          const f = menu.fav
          return (
            <>
              <MenuItem icon={<StarOff size={14} />} label="Bỏ yêu thích" onClick={() => { closeMenu(); run(() => tw.deleteApiV1WorkspacesSlugFavorites(slug, { targetType: f.targetType, targetId: f.targetId }), 'Đã bỏ khỏi Yêu thích.') }} />
              {(folders ?? []).filter(fd => fd.id !== f.folderId).map(fd => (
                <MenuItem key={fd.id} icon={<FolderInput size={14} />} label={`Chuyển vào “${fd.name}”`} onClick={() => { closeMenu(); moveTo(f.id, fd.id) }} />
              ))}
              {f.folderId && <MenuItem icon={<FolderOutput size={14} />} label="Đưa ra khỏi thư mục" onClick={() => { closeMenu(); moveTo(f.id, null) }} />}
            </>
          )
        })()}
        {menu?.kind === 'folder' && (
          <>
            <MenuItem icon={<Pencil size={14} />} label="Đổi tên" onClick={() => { const fd = menu.folder; closeMenu(); setAdding(false); setDraft(fd.name); setRenaming(fd.id) }} />
            <MenuItem icon={<Trash2 size={14} />} label="Xóa thư mục" danger onClick={() => { const fd = menu.folder; closeMenu(); setDeleting(fd) }} />
          </>
        )}
      </Popover>
      <Confirm open={!!deleting} onClose={() => setDeleting(null)} confirmLabel="Xóa thư mục" icon={<FolderX size={18} strokeWidth={1.9} />}
        onConfirm={() => { const fd = deleting; if (fd) run(() => tw.deleteApiV1WorkspacesSlugFavoriteFoldersFid(slug, fd.id), 'Đã xóa thư mục.') }}
        title="Xóa thư mục?" message={`Thư mục “${deleting?.name ?? ''}” sẽ bị xóa; các mục yêu thích bên trong vẫn được giữ lại.`} />
    </div>
  )
}

// ---------- danh sách project: accordion / tab, kéo thả bằng tay cầm, menu "…" ----------
const WORK_TABS = ['kanban', 'list', 'table', 'calendar', 'gantt']

function ProjectRows({ slug, projects, navMode, favoriteIds, onReorder }: {
  slug: string; projects: Project[]; navMode: NavMode; favoriteIds: Set<string>; onReorder?: (from: string, to: string) => void
}) {
  const loc = useLocation()
  const activeId = loc.pathname.match(PROJECT_RE)?.[1]
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => activeId ? { [activeId]: true } : {})
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ project: Project; anchor: DOMRect } | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  // mở sẵn project đang xem
  useEffect(() => { if (activeId) setExpanded(x => x[activeId] ? x : { ...x, [activeId]: true }) }, [activeId])

  const accordion = navMode === 'accordion'
  const params = new URLSearchParams(loc.search)
  const tab = params.get('tab') ?? 'kanban'

  return (
    <>
      {projects.map(p => {
        const open = accordion && !!expanded[p.id]
        const pbase = `/${slug}/projects/${p.id}`
        const here = activeId === p.id
        const toggleOpen = () => setExpanded(x => ({ ...x, [p.id]: !x[p.id] }))
        const isIot = p.kind === 'Iot'
        const isNet = p.kind === 'Network'
        const onIot = here && loc.pathname.endsWith('/iot')
        const onNet = here && loc.pathname.endsWith('/network')
        const iotView = params.get('view') ?? 'lab'
        const iotSub = (view: 'lab' | 'wiki' | 'tasks', label: string, icon: ReactNode) => (
          <Link key={view} to={view === 'lab' ? `${pbase}/iot` : `${pbase}/iot?view=${view}`} aria-current={onIot && iotView === view ? 'page' : undefined}
            className={cx('nav-item !py-[5px] text-[12.5px]', onIot && iotView === view && 'active')}>{icon} {label}</Link>
        )
        const netSub = (view: 'lab' | 'wiki' | 'tasks', label: string, icon: ReactNode) => (
          <Link key={view} to={view === 'lab' ? `${pbase}/network` : `${pbase}/network?view=${view}`} aria-current={onNet && iotView === view ? 'page' : undefined}
            className={cx('nav-item !py-[5px] text-[12.5px]', onNet && iotView === view && 'active')}>{icon} {label}</Link>
        )
        const sub = (key: string, label: string, icon: ReactNode, activeWhen: (t: string) => boolean) => (
          <Link key={key} to={`${pbase}?tab=${key}`} aria-current={here && activeWhen(tab) ? 'page' : undefined} className={cx('nav-item !py-[5px] text-[12.5px]', here && activeWhen(tab) && 'active')}>{icon} {label}</Link>
        )
        return (
          <div key={p.id} data-project-row
            onDragOver={e => { if (dragId) { e.preventDefault(); setOverId(p.id) } }}
            onDrop={e => { e.preventDefault(); if (dragId && onReorder) onReorder(dragId, p.id); setDragId(null); setOverId(null) }}
            className={cx('rounded-md', dragId === p.id && 'opacity-40', overId === p.id && dragId !== p.id && 'shadow-[inset_0_2px_0_0_var(--color-dntu-600)]')}>
            <div className={cx('group/row relative flex items-center rounded-md', menu?.project.id === p.id && 'bg-ink-100 dark:bg-ink-800')}>
              {onReorder && (
                <span draggable title="Kéo để sắp xếp" data-ai-drag={`Sắp xếp dự án: ${p.name}`}
                  onDragStart={e => { setDragId(p.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.id); const row = e.currentTarget.closest('[data-project-row]'); if (row) e.dataTransfer.setDragImage(row, 16, 14) }}
                  onDragEnd={() => { setDragId(null); setOverId(null) }}
                  className={cx('absolute -left-2.5 z-10 flex h-full cursor-grab items-center text-ink-300 opacity-40 hover:text-2 group-hover/row:opacity-100', dragId && 'cursor-grabbing')}>
                  <GripVertical size={12} />
                </span>
              )}
              {accordion ? (
                <button className="nav-item min-w-0 flex-1 pr-12 text-left" onClick={toggleOpen} aria-expanded={open}>
                  <ProjectBadge p={p} /><span className="min-w-0 flex-1 truncate">{p.name}</span>
                </button>
              ) : (
                <NavLink to={pbase} className={cx('nav-item min-w-0 flex-1 pr-7', here && 'active')}>
                  <ProjectBadge p={p} /><span className="min-w-0 flex-1 truncate">{p.name}</span>
                </NavLink>
              )}
              <div className="absolute right-1 flex items-center gap-0.5">
                <button data-popover-trigger title="Tác vụ project"
                  className={cx(iconBtn, 'h-5 w-5', menu?.project.id === p.id ? 'opacity-100' : 'opacity-0 focus:opacity-100 group-hover/row:opacity-100')}
                  onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setMenu(m => m?.project.id === p.id ? null : { project: p, anchor: r }) }}>
                  <Ellipsis size={13} />
                </button>
                {accordion && (
                  <button className={cx(iconBtn, 'h-5 w-5', open || menu?.project.id === p.id ? 'opacity-100' : 'opacity-0 focus:opacity-100 group-hover/row:opacity-100')}
                    title={open ? 'Thu gọn' : 'Mở rộng'} aria-expanded={open} onClick={toggleOpen}>
                    <ChevronRight size={13} className={cx('transition-transform', open && 'rotate-90')} />
                  </button>
                )}
              </div>
            </div>
            {open && (
              <div className="relative mb-1 mt-px flex flex-col gap-px pl-6">
                <span className="absolute bottom-1 left-[15px] top-0 w-px bg-[var(--tw-border)]" aria-hidden />
                {isIot ? (<>
                  {iotSub('lab', 'Thực hành', <Cpu size={14} />)}
                  {iotSub('wiki', 'Trang wiki', <FileText size={14} />)}
                  {iotSub('tasks', 'Phân công', <ListChecks size={14} />)}
                </>) : isNet ? (<>
                  {netSub('lab', 'Hạ tầng mạng', <Server size={14} />)}
                  {netSub('wiki', 'Trang wiki', <FileText size={14} />)}
                  {netSub('tasks', 'Phân công', <ListChecks size={14} />)}
                </>) : (<>
                  {sub('kanban', 'Công việc', <Layers size={14} />, t => WORK_TABS.includes(t) || /\/items\//.test(loc.pathname))}
                  {p.cyclesEnabled && sub('sprints', 'Sprint', <Target size={14} />, t => t === 'sprints')}
                  {p.pagesEnabled && sub('pages', 'Trang wiki', <FileText size={14} />, t => t === 'pages')}
                </>)}
              </div>
            )}
          </div>
        )
      })}
      <ProjectMenu slug={slug} target={menu} onClose={closeMenu} isFavorite={!!menu && favoriteIds.has(menu.project.id)} />
    </>
  )
}

function ProjectBadge({ p }: { p: Project }) {
  return <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded text-[8.5px] font-bold text-white" style={{ background: p.color }}>{p.key.slice(0, 2)}</span>
}

function ProjectMenu({ slug, target, onClose, isFavorite }: { slug: string; target: { project: Project; anchor: DOMRect } | null; onClose: () => void; isFavorite: boolean }) {
  const nav = useNavigate()
  const loc = useLocation()
  const qclient = useQueryClient()
  const { current, reloadProjects } = useWorkspace()
  const [confirm, setConfirm] = useState<{ kind: 'archive' | 'leave'; project: Project } | null>(null)
  const p = target?.project
  const wsAdmin = current?.role === 'Owner' || current?.role === 'Admin'
  const canAdmin = !!p && (wsAdmin || p.myRole === 'Lead')
  const canLeave = !!p && (p.myRole === 'Member' || p.myRole === 'Viewer')

  async function toggleFavorite(project: Project) {
    onClose()
    try {
      if (isFavorite) await tw.deleteApiV1WorkspacesSlugFavorites(slug, { targetType: 'project', targetId: project.id })
      else await tw.postApiV1WorkspacesSlugFavorites(slug, { targetType: 'project', targetId: project.id })
      qclient.invalidateQueries({ queryKey: ['favorites', slug] })
      toast.ok(isFavorite ? 'Đã bỏ khỏi Yêu thích.' : 'Đã thêm vào Yêu thích.')
    } catch { toast.err('Không cập nhật được Yêu thích.') }
  }

  async function copyLink(project: Project) {
    onClose()
    try { await navigator.clipboard.writeText(`${window.location.origin}/${slug}/projects/${project.id}`); toast.ok('Đã sao chép liên kết project.') }
    catch { toast.err('Trình duyệt chặn sao chép — hãy thử lại.') }
  }

  async function run(kind: 'archive' | 'leave', project: Project) {
    try {
      if (kind === 'archive') await tw.postApiV1WorkspacesSlugProjectsPidArchive(slug, project.id)
      else await tw.postApiV1WorkspacesSlugProjectsPidLeave(slug, project.id)
      toast.ok(kind === 'archive' ? `Đã lưu trữ ${project.name}.` : `Bạn đã rời ${project.name}.`)
      if (loc.pathname.includes(`/projects/${project.id}`)) nav(`/${slug}`)
      await reloadProjects()
      qclient.invalidateQueries({ queryKey: ['favorites', slug] })
    } catch (e) { toast.err((e as Error).message || 'Thao tác không thành công.') }
  }

  return (
    <>
      <Popover anchor={target?.anchor ?? null} onClose={onClose} width={220}>
        {p && (
          <>
            <MenuItem icon={isFavorite ? <StarOff size={14} /> : <Star size={14} />} label={isFavorite ? 'Bỏ yêu thích' : 'Thêm vào Yêu thích'} onClick={() => toggleFavorite(p)} />
            <MenuItem icon={<Link2 size={14} />} label="Sao chép liên kết" onClick={() => copyLink(p)} />
            <MenuItem icon={<Settings size={14} />} label="Cài đặt project" onClick={() => { onClose(); nav(`/${slug}/projects/${p.id}?tab=settings`) }} />
            {(canAdmin || canLeave) && <div className="my-1 border-t border-app" />}
            {canAdmin && <MenuItem icon={<Archive size={14} />} label="Lưu trữ project" onClick={() => { onClose(); setConfirm({ kind: 'archive', project: p }) }} />}
            {canLeave && <MenuItem icon={<LogOut size={14} />} label="Rời project" danger onClick={() => { onClose(); setConfirm({ kind: 'leave', project: p }) }} />}
          </>
        )}
      </Popover>
      <Confirm open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => confirm && run(confirm.kind, confirm.project)}
        title={confirm?.kind === 'archive' ? 'Lưu trữ project?' : 'Rời project?'}
        message={confirm?.kind === 'archive'
          ? `“${confirm.project.name}” sẽ ẩn khỏi sidebar và danh sách. Quản trị viên có thể khôi phục ở mục Lưu trữ.`
          : `Bạn sẽ không còn nhận thông báo và không sửa được công việc trong “${confirm?.project.name ?? ''}”.`}
        confirmLabel={confirm?.kind === 'archive' ? 'Lưu trữ' : 'Rời project'} danger={false}
        icon={confirm?.kind === 'archive' ? <Archive size={18} strokeWidth={1.9} /> : <LogOut size={18} strokeWidth={1.9} />} />
    </>
  )
}
