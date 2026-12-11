// Tùy chỉnh điều hướng sidebar — lưu theo từng user + workspace qua preferences API (key/value JSON).
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Archive, BarChart3, Compass, FolderKanban, Grid2x2, Inbox, Layers, ListChecks, PencilLine, StickyNote, Users, type LucideIcon } from 'lucide-react'
import { tw } from '../api'
import { toast } from '../components/ui'

export interface NavEntry<K extends string> { key: K; label: string; path: string; icon: LucideIcon; hint: string }

export type PersonalKey = 'myWork' | 'drafts' | 'stickies'
export type WorkspaceKey = 'intake' | 'allItems' | 'initiatives' | 'teamspaces' | 'dashboards' | 'analytics' | 'activity' | 'members' | 'archives'
/** accordion: bấm tên project để xổ menu con trong sidebar · tabs: bấm là mở project, điều hướng bằng thanh tab trong trang */
export type NavMode = 'accordion' | 'tabs'

export const PERSONAL_ITEMS: NavEntry<PersonalKey>[] = [
  { key: 'myWork', label: 'Việc của tôi', path: '/my-work', icon: Layers, hint: 'Việc được giao, việc bạn tạo và đang theo dõi' },
  { key: 'drafts', label: 'Nháp', path: '/drafts', icon: PencilLine, hint: 'Công việc soạn dở, chưa đưa vào backlog' },
  { key: 'stickies', label: 'Ghi chú', path: '/stickies', icon: StickyNote, hint: 'Giấy nhớ riêng tư, chỉ mình bạn thấy' },
]

export const WORKSPACE_ITEMS: NavEntry<WorkspaceKey>[] = [
  { key: 'intake', label: 'Hộp thư đến', path: '/intake', icon: Inbox, hint: 'Yêu cầu chờ duyệt từ mọi project' },
  { key: 'allItems', label: 'Công việc', path: '/items', icon: ListChecks, hint: 'Duyệt và lọc công việc trên mọi project' },
  { key: 'initiatives', label: 'Mục tiêu', path: '/initiatives', icon: Compass, hint: 'Mục tiêu chiến lược gom nhiều project' },
  { key: 'teamspaces', label: 'Không gian nhóm', path: '/teamspaces', icon: FolderKanban, hint: 'Nhóm project theo khoa/lớp/nhóm' },
  { key: 'dashboards', label: 'Dashboards', path: '/dashboards', icon: Grid2x2, hint: 'Bảng số liệu tự thiết kế' },
  { key: 'analytics', label: 'Phân tích', path: '/analytics', icon: BarChart3, hint: 'Tiến độ, khối lượng việc toàn workspace' },
  { key: 'activity', label: 'Hoạt động', path: '/activity', icon: Activity, hint: 'Nhật ký thay đổi trên mọi project' },
  { key: 'members', label: 'Thành viên', path: '/members', icon: Users, hint: 'Danh sách và vai trò thành viên' },
  { key: 'archives', label: 'Lưu trữ', path: '/archives', icon: Archive, hint: 'Project đã lưu trữ, khôi phục khi cần' },
]

export interface NavPrefs {
  personal: Record<PersonalKey, boolean>
  personalOrder: PersonalKey[]
  pinned: Record<WorkspaceKey, boolean>
  workspaceOrder: WorkspaceKey[]
  navMode: NavMode
  /** null = hiện tất cả project */
  projectLimit: number | null
  /** thứ tự project do user kéo thả; project mới chưa có trong danh sách sẽ nằm cuối */
  projectOrder: string[]
}

export const NAV_DEFAULTS: NavPrefs = {
  personal: { myWork: true, drafts: true, stickies: true },
  personalOrder: PERSONAL_ITEMS.map(i => i.key),
  pinned: { intake: true, allItems: true, initiatives: true, teamspaces: false, dashboards: false, analytics: true, activity: false, members: false, archives: false },
  workspaceOrder: WORKSPACE_ITEMS.map(i => i.key),
  navMode: 'accordion',
  projectLimit: null,
  projectOrder: [],
}

/** giữ thứ tự đã lưu, bỏ khóa lạ, bổ sung khóa mới vào cuối */
function fixOrder<K extends string>(saved: unknown, all: K[]): K[] {
  const list = Array.isArray(saved) ? saved.filter((k): k is K => all.includes(k as K)) : []
  return [...new Set([...list, ...all])]
}

function normalize(raw: Partial<NavPrefs> | null | undefined): NavPrefs {
  return {
    personal: { ...NAV_DEFAULTS.personal, ...raw?.personal },
    personalOrder: fixOrder(raw?.personalOrder, NAV_DEFAULTS.personalOrder),
    pinned: { ...NAV_DEFAULTS.pinned, ...raw?.pinned },
    workspaceOrder: fixOrder(raw?.workspaceOrder, NAV_DEFAULTS.workspaceOrder),
    navMode: raw?.navMode === 'tabs' ? 'tabs' : 'accordion',
    projectLimit: typeof raw?.projectLimit === 'number' && raw.projectLimit > 0 ? Math.floor(raw.projectLimit) : null,
    projectOrder: Array.isArray(raw?.projectOrder) ? raw.projectOrder.filter(x => typeof x === 'string') : [],
  }
}

export function useNavPrefs(slug?: string) {
  const qc = useQueryClient()
  const key = `nav.sidebar.${slug}`
  const query = useQuery({
    queryKey: ['pref', key],
    enabled: !!slug,
    queryFn: async () => {
      const r = await tw.getApiV1WorkspacesSlugPreferencesKey(slug!, key)
      try { return normalize(JSON.parse(r.valueJson)) } catch { return NAV_DEFAULTS }
    },
  })
  const prefs = query.data ?? NAV_DEFAULTS

  async function save(patch: Partial<NavPrefs>) {
    if (!slug) return
    const next = normalize({ ...prefs, ...patch })
    qc.setQueryData(['pref', key], next)
    try { await tw.putApiV1WorkspacesSlugPreferencesKey(slug, key, { valueJson: JSON.stringify(next) }) }
    catch {
      toast.err('Chưa lưu được tùy chỉnh điều hướng.')
      qc.invalidateQueries({ queryKey: ['pref', key] })
    }
  }

  return { prefs, save }
}

export function sortByOrder<T extends { id: string }>(list: T[], order: string[]): T[] {
  const idx = new Map(order.map((id, i) => [id, i]))
  return list.map((x, i) => ({ x, r: idx.get(x.id) ?? order.length + i })).sort((a, b) => a.r - b.r).map(e => e.x)
}

/** di chuyển phần tử `from` tới vị trí của `to` (dùng cho kéo thả) */
export function moveKey<K>(list: K[], from: K, to: K): K[] {
  if (from === to) return list
  const next = list.filter(k => k !== from)
  next.splice(next.indexOf(to), 0, from)
  return next
}
