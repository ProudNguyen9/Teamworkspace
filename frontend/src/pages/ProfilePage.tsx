import { authApi, type SessionInfo, type SessionStatus } from '../api/auth'
import { tw } from '../api'
import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth, applyTheme } from '../stores/auth'
import { useWorkspace } from '../stores/workspace'
import { Avatar, Confirm, EmptyState, toast } from '../components/ui'
import { timeAgo, fmtDate, cx } from '../lib/utils'
import { ChevronLeft, ChevronRight, KeyRound, LogOut, Monitor, Search, Smartphone, Terminal, X } from 'lucide-react'

type TabKey = 'profile' | 'security' | 'notifications' | 'tokens'

const KIND_LABEL: Record<string, string> = { Student: 'Sinh viên', Lecturer: 'Giảng viên', Company: 'Doanh nghiệp' }

export function ProfilePage() {
  const { me } = useAuth()
  const wsSlug = useWorkspace(x => x.current?.slug ?? '') ?? ''
  const [tab, setTab] = useState<TabKey>('profile')

  if (!me) return null
  const tabs: { key: TabKey; label: string }[] = [
    { key: 'profile', label: 'Hồ sơ' },
    { key: 'security', label: 'Bảo mật' },
    { key: 'notifications', label: 'Thông báo' },
    { key: 'tokens', label: 'API token' },
  ]

  return (
    <div className="mx-auto w-full max-w-[820px] px-4 pb-20 pt-8 sm:px-6">
      {/* dải danh tính — thông tin nhận diện gộp một chỗ, không lặp lại trong từng thẻ */}
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <Avatar name={me.displayName} src={me.avatarUrl} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[22px] font-bold leading-tight text-1">{me.displayName}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-2">
            <span className="max-w-full truncate">{me.email}</span>
            {me.isSystemAdmin && <span className="chip bg-dntu-100 text-dntu-700 dark:bg-dntu-500/15 dark:text-dntu-200">Quản trị hệ thống</span>}
            <span className="chip bg-ink-100 text-2 dark:bg-ink-800">{KIND_LABEL[me.kind] ?? me.kind}</span>
            {(me.studentCode || me.lecturerCode) &&
              <span className="chip bg-ink-100 font-mono text-2 dark:bg-ink-800">{me.studentCode ?? me.lecturerCode}</span>}
          </div>
        </div>
      </header>

      <nav className="mb-6 flex gap-1 border-b border-app" aria-label="Phần cài đặt">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} aria-current={tab === t.key ? 'page' : undefined}
            className={cx('-mb-px border-b-2 px-3 py-2 text-[13.5px] font-semibold transition-colors',
              tab === t.key
                ? 'border-dntu-600 text-dntu-600 dark:border-dntu-300 dark:text-dntu-200'
                : 'border-transparent text-3 hover:text-2')}>
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'profile' && <ProfileTab />}
      {tab === 'security' && <SecurityTab />}
      {tab === 'notifications' && <NotificationPrefsSection />}
      {tab === 'tokens' && <TokensTab wsSlug={wsSlug} />}
    </div>
  )
}

// ---------- hồ sơ ----------
function ProfileTab() {
  const { me, loadMe } = useAuth()
  const [displayName, setDisplayName] = useState(me?.displayName ?? '')

  const saveProfile = useMutation({
    mutationFn: () => authApi.updateProfile(displayName),
    onSuccess: async () => { toast.ok('Đã lưu hồ sơ.'); await loadMe() },
    onError: (e: any) => toast.err(e.message),
  })

  if (!me) return null
  const rows: [string, string][] = [
    ['Email', me.email],
    ...(me.studentCode ? [['Mã sinh viên', me.studentCode] as [string, string]] : []),
    ...(me.lecturerCode ? [['Mã giảng viên', me.lecturerCode] as [string, string]] : []),
  ]

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <h2 className="mb-4 text-[14px] font-bold text-1">Thông tin cá nhân</h2>
        <form onSubmit={e => { e.preventDefault(); saveProfile.mutate() }} className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-[13px] font-medium text-2">Tên hiển thị</span>
            <input className="input" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Tên hiển thị" required minLength={2} />
          </label>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-lg border border-app bg-app/60 p-3 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k} className="flex min-w-0 items-baseline justify-between gap-3">
                <dt className="shrink-0 text-[12.5px] text-3">{k}</dt>
                <dd className="truncate text-[13px] font-medium text-1">{v}</dd>
              </div>
            ))}
          </dl>
          <button className="btn btn-primary btn-sm" disabled={saveProfile.isPending || displayName.trim() === me.displayName || !displayName.trim()}>
            {saveProfile.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </form>
      </section>

      <PreferencesSection />
    </div>
  )
}

// ---------- bảo mật: mật khẩu + phiên đăng nhập ----------
function SecurityTab() {
  const [passwords, setPasswords] = useState({ current: '', next: '' })

  const changePw = useMutation({
    mutationFn: () => authApi.changePassword(passwords.current, passwords.next),
    onSuccess: () => { toast.ok('Đã đổi mật khẩu.'); setPasswords({ current: '', next: '' }) },
    onError: (e: any) => toast.err(e.message),
  })

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <h2 className="mb-4 text-[14px] font-bold text-1">Đổi mật khẩu</h2>
        <form onSubmit={e => { e.preventDefault(); changePw.mutate() }} className="space-y-3">
          <input className="input" type="password" value={passwords.current} onChange={e => setPasswords(p => ({ ...p, current: e.target.value }))} placeholder="Mật khẩu hiện tại" required />
          <input className="input" type="password" value={passwords.next} onChange={e => setPasswords(p => ({ ...p, next: e.target.value }))} placeholder="Mật khẩu mới (tối thiểu 8 ký tự)" required minLength={8} />
          <button className="btn btn-primary btn-sm" disabled={changePw.isPending}>{changePw.isPending ? 'Đang đổi…' : 'Đổi mật khẩu'}</button>
        </form>
      </section>

      <SessionsPanel />
    </div>
  )
}

// ---------- phiên đăng nhập: tìm kiếm + lọc trạng thái + phân trang ----------
function deviceMeta(ua?: string | null): { browser: string; os: string; icon: 'desktop' | 'mobile' | 'terminal' } {
  const s = ua ?? ''
  const browser = /Edg(e|A|iOS)\//.test(s) ? 'Edge'
    : /OPR\//.test(s) ? 'Opera'
    : /SamsungBrowser/.test(s) ? 'Samsung Internet'
    : /Chrome\//.test(s) ? 'Chrome'
    : /Firefox\//.test(s) ? 'Firefox'
    : /Safari\//.test(s) ? 'Safari'
    : /curl\//i.test(s) ? 'curl'
    : /postman/i.test(s) ? 'Postman'
    : s ? 'Trình duyệt khác' : 'Thiết bị không rõ'
  const os = /Windows/.test(s) ? 'Windows'
    : /Android/.test(s) ? 'Android'
    : /iPhone|iPad|iPod/.test(s) ? 'iOS'
    : /Mac OS X/.test(s) ? 'macOS'
    : /Linux/.test(s) ? 'Linux' : ''
  const icon = /Mobi|Android|iPhone|iPad/.test(s) ? 'mobile' : /curl|postman|python|node|java/i.test(s) ? 'terminal' : 'desktop'
  return { browser, os, icon }
}

function DeviceIcon({ kind }: { kind: 'desktop' | 'mobile' | 'terminal' }) {
  const cls = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app bg-app/60 text-2'
  return (
    <span className={cls}>
      {kind === 'mobile' ? <Smartphone size={16} /> : kind === 'terminal' ? <Terminal size={16} /> : <Monitor size={16} />}
    </span>
  )
}

function SessionsPanel() {
  const qc = useQueryClient()
  const [status, setStatus] = useState<SessionStatus>('active')
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [confirmOthers, setConfirmOthers] = useState(false)
  const SIZE = 20

  useEffect(() => {
    const t = setTimeout(() => { setTerm(q.trim()); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [q])
  useEffect(() => { setPage(1) }, [status])

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['sessions', status, term, page],
    queryFn: () => authApi.sessions({ status, q: term || undefined, page, pageSize: SIZE }),
    placeholderData: prev => prev,
  })

  const revoke = useMutation({
    mutationFn: (id: string) => authApi.revokeSession(id),
    onSuccess: () => { toast.ok('Đã đăng xuất phiên này.'); qc.invalidateQueries({ queryKey: ['sessions'] }) },
    onError: (e: any) => toast.err(e.message ?? 'Không đăng xuất được phiên này.'),
  })

  const logoutOthers = useMutation({
    mutationFn: () => authApi.logoutOthers(),
    onSuccess: () => { toast.ok('Đã đăng xuất mọi thiết bị khác.'); qc.invalidateQueries({ queryKey: ['sessions'] }) },
    onError: (e: any) => toast.err(e.message ?? 'Không thực hiện được.'),
  })

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const from = data && total > 0 ? (data.page - 1) * data.pageSize + 1 : 0
  const to = data ? Math.min(data.page * data.pageSize, total) : 0
  const lastPage = Math.max(Math.ceil(total / SIZE), 1)

  const statusChips: [SessionStatus, string][] = [
    ['active', 'Đang hoạt động'], ['ended', 'Đã kết thúc'], ['all', 'Tất cả'],
  ]

  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[14px] font-bold text-1">Phiên đăng nhập</h2>
          <p className="mt-0.5 text-xs text-3">Các thiết bị đang đăng nhập bằng tài khoản của bạn.</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => setConfirmOthers(true)}>
          <LogOut size={14} /> Đăng xuất thiết bị khác
        </button>
      </div>

      {/* thanh công cụ: tìm kiếm + lọc trạng thái */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-3" />
          <input className="input pl-8 pr-8" value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm theo thiết bị hoặc địa chỉ IP…" aria-label="Tìm phiên đăng nhập" />
          {q && <button onClick={() => setQ('')} aria-label="Xóa tìm kiếm" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-3 hover:text-2"><X size={14} /></button>}
        </div>
        <div className="flex gap-0.5 rounded-lg border border-app bg-app p-0.5" role="tablist" aria-label="Lọc trạng thái phiên">
          {statusChips.map(([key, label]) => (
            <button key={key} onClick={() => setStatus(key)} role="tab" aria-selected={status === key}
              className={cx('rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors',
                status === key ? 'bg-surface text-1 shadow-sm' : 'text-3 hover:text-2')}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2" aria-hidden>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-2">
              <div className="h-9 w-9 animate-pulse rounded-lg bg-ink-100 dark:bg-ink-800" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 w-40 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />
                <div className="h-2.5 w-64 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <EmptyState artwork="error" title="Không tải được phiên đăng nhập"
          hint="Có lỗi khi kết nối tới máy chủ. Thử tải lại danh sách."
          action={<button className="btn btn-outline btn-sm" onClick={() => refetch()}>Thử lại</button>} />
      ) : items.length === 0 ? (
        <EmptyState artwork="empty"
          title={term ? 'Không có phiên nào khớp tìm kiếm' : status === 'ended' ? 'Chưa có phiên nào kết thúc' : 'Chưa có phiên đăng nhập nào'}
          hint={term ? `Không tìm thấy phiên nào cho “${term}”. Thử từ khóa khác — ví dụ Chrome, Windows hoặc một đoạn IP.` : 'Khi bạn đăng nhập trên thiết bị khác, danh sách sẽ hiện ở đây.'} />
      ) : (
        <ul className="divide-y divide-(--tw-border)">
          {items.map(s => <SessionRow key={s.id} s={s} busy={revoke.isPending && revoke.variables === s.id} onRevoke={() => revoke.mutate(s.id)} />)}
        </ul>
      )}

      {total > 0 && !isLoading && !isError && (
        <div className="mt-3 flex items-center justify-between border-t border-app pt-3 text-[12.5px] text-3">
          <span>Hiển thị {from}–{to} của {total} phiên{isFetching ? ' …' : ''}</span>
          <div className="flex items-center gap-1">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)} aria-label="Trang trước"><ChevronLeft size={14} /></button>
            <span className="tabular-nums">{page}/{lastPage}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= lastPage} onClick={() => setPage(p => p + 1)} aria-label="Trang sau"><ChevronRight size={14} /></button>
          </div>
        </div>
      )}

      <Confirm open={confirmOthers} onClose={() => setConfirmOthers(false)}
        title="Đăng xuất mọi thiết bị khác?"
        message="Mọi phiên đăng nhập trên thiết bị khác sẽ bị kết thúc ngay. Phiên hiện tại của bạn vẫn giữ nguyên."
        confirmLabel="Đăng xuất thiết bị khác" danger={false}
        onConfirm={() => logoutOthers.mutateAsync()} />
    </section>
  )
}

function SessionRow({ s, busy, onRevoke }: { s: SessionInfo; busy: boolean; onRevoke: () => void }) {
  const { browser, os, icon } = deviceMeta(s.userAgent)
  const ended = s.revokedAt != null
  return (
    <li className="flex items-center gap-3 py-3">
      <DeviceIcon kind={icon} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] font-medium text-1">
          <span className="truncate">{browser}</span>
          {os && <span className="font-normal text-3">· {os}</span>}
          {s.isCurrent && <span className="chip bg-mint-100 text-mint-700 dark:bg-mint-500/15">Phiên này</span>}
          {ended && <span className="chip bg-ink-100 text-3 dark:bg-ink-800">Đã kết thúc</span>}
        </div>
        <div className="mt-0.5 truncate text-[11.5px] text-3">
          IP {s.ip || '—'} · đăng nhập {timeAgo(s.createdAt)} · hết hạn {fmtDate(s.expiresAt)}
        </div>
      </div>
      {!s.isCurrent && !ended && (
        <button className="btn btn-ghost btn-sm shrink-0 text-dntu-600 dark:text-dntu-300" disabled={busy} onClick={onRevoke}>
          {busy ? 'Đang xử lý…' : 'Đăng xuất'}
        </button>
      )}
    </li>
  )
}

// ---------- giao diện & ngôn ngữ ----------
function PreferencesSection() {
  const { me } = useAuth()
  const [theme, setTheme] = useState(me?.theme ?? 'system')
  const [language, setLanguage] = useState((me as any)?.language ?? 'vi')
  const [timezone, setTimezone] = useState((me as any)?.timezone ?? 'Asia/Ho_Chi_Minh')
  const [startOfWeek, setStartOfWeek] = useState(1)

  async function save(body: Record<string, unknown>) {
    try {
      await authApi.updatePreferences(body)
      if (body.theme) applyTheme(body.theme as string)
      toast.ok('Đã lưu tùy chọn.')
    } catch { toast.err('Không lưu được.') }
  }

  return (
    <section className="card p-5">
      <h2 className="mb-4 text-[14px] font-bold text-1">Giao diện & khu vực</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1 block text-[13px] font-medium text-2">Giao diện</span>
          <select className="input" value={theme} onChange={e => { setTheme(e.target.value); save({ theme: e.target.value }) }}>
            <option value="system">Theo hệ thống</option>
            <option value="light">Sáng</option>
            <option value="dark">Tối</option>
          </select>
        </div>
        <div>
          <span className="mb-1 block text-[13px] font-medium text-2">Ngôn ngữ</span>
          <select className="input" value={language} onChange={e => { setLanguage(e.target.value); save({ language: e.target.value }) }}>
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
        </div>
        <div>
          <span className="mb-1 block text-[13px] font-medium text-2">Múi giờ</span>
          <select className="input" value={timezone} onChange={e => { setTimezone(e.target.value); save({ timezone: e.target.value }) }}>
            <option value="Asia/Ho_Chi_Minh">Việt Nam (GMT+7)</option>
            <option value="Asia/Bangkok">Bangkok (GMT+7)</option>
            <option value="Asia/Singapore">Singapore (GMT+8)</option>
            <option value="Asia/Tokyo">Tokyo (GMT+9)</option>
            <option value="UTC">UTC</option>
          </select>
        </div>
        <div>
          <span className="mb-1 block text-[13px] font-medium text-2">Tuần bắt đầu</span>
          <select className="input" value={startOfWeek} onChange={e => { setStartOfWeek(Number(e.target.value)); save({ startOfWeek: Number(e.target.value) }) }}>
            <option value={1}>Thứ hai</option>
            <option value={0}>Chủ nhật</option>
          </select>
        </div>
      </div>
    </section>
  )
}

// ---------- notification preferences ----------
type NotifPrefs = { itemAssigned: boolean; commentOnSubscribed: boolean; invites: boolean; mentions: boolean; emailNotifications: boolean }
function NotificationPrefsSection() {
  const { data, refetch } = useQuery({ queryKey: ['notif-prefs'], queryFn: () => tw.getApiV1NotificationsPreferences() })
  async function toggle(key: keyof NotifPrefs, value: boolean) {
    if (!data) return
    await tw.putApiV1NotificationsPreferences({ itemAssigned: data.itemAssigned ?? true, commentOnSubscribed: data.commentOnSubscribed ?? true, invites: data.invites ?? true, mentions: data.mentions ?? true, emailNotifications: data.emailNotifications ?? false, [key]: value })
    refetch()
    toast.ok('Đã lưu.')
  }
  if (!data) return null
  const rows: [keyof NotifPrefs, string, string][] = [
    ['itemAssigned', 'Được giao việc', 'Khi ai đó giao công việc cho bạn'],
    ['commentOnSubscribed', 'Bình luận mới', 'Trên công việc bạn đang theo dõi'],
    ['mentions', 'Nhắc tên', 'Khi ai đó @mention bạn'],
    ['invites', 'Lời mời', 'Mời vào workspace hoặc project'],
    ['emailNotifications', 'Gửi qua email', 'Nhận thông báo đồng thời qua email'],
  ]
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-[14px] font-bold text-1">Thông báo</h2>
      {rows.map(([key, label, hint]) => (
        <label key={key} className="flex cursor-pointer items-center gap-3 border-b border-app py-2.5 last:border-0">
          <input type="checkbox" className="h-4 w-4 accent-dntu-600" checked={!!data[key]} onChange={e => toggle(key, e.target.checked)} />
          <span className="flex-1">
            <span className="block text-[13px] font-medium text-1">{label}</span>
            <span className="block text-[11px] text-3">{hint}</span>
          </span>
        </label>
      ))}
    </section>
  )
}

// ---------- API token theo workspace ----------
function TokensTab({ wsSlug }: { wsSlug: string }) {
  const qc = useQueryClient()
  const [tokenName, setTokenName] = useState('')
  const [newToken, setNewToken] = useState('')

  const { data: tokens, refetch, isLoading } = useQuery({
    queryKey: ['api-tokens', wsSlug],
    queryFn: () => tw.getApiV1WorkspacesSlugApiTokens(wsSlug),
    enabled: !!wsSlug,
  })

  async function createToken(e: FormEvent) {
    e.preventDefault()
    try {
      const res = await tw.postApiV1WorkspacesSlugApiTokens(wsSlug, { name: tokenName })
      setNewToken(res.token)
      setTokenName('')
      refetch()
    } catch (err: any) { toast.err(err.message) }
  }

  return (
    <section className="card p-5">
      <h2 className="mb-1 flex items-center gap-2 text-[14px] font-bold text-1"><KeyRound size={15} className="text-2" /> API token</h2>
      <p className="mb-4 text-xs text-3">Dùng cho tích hợp/script gọi API ngoài. Token chỉ hiển thị một lần khi tạo.</p>
      {newToken && (
        <div className="mb-4 rounded-lg border border-mint-500/40 bg-mint-50 p-3 dark:bg-mint-500/10">
          <div className="mb-1 text-xs font-semibold text-mint-700 dark:text-mint-500">Token mới — copy ngay, sẽ không hiện lại:</div>
          <code className="block select-all break-all font-mono text-xs text-1">{newToken}</code>
        </div>
      )}
      {!wsSlug ? (
        <EmptyState artwork="empty" title="Chưa có workspace đang mở"
          hint="API token gắn với từng workspace. Hãy mở một workspace rồi quay lại trang này." />
      ) : (
        <>
          <form onSubmit={createToken} className="mb-4 flex gap-2">
            <input className="input" value={tokenName} onChange={e => setTokenName(e.target.value)} placeholder="Tên token (vd: script báo cáo)" required />
            <button className="btn btn-primary shrink-0 btn-sm">Tạo token</button>
          </form>
          {isLoading ? (
            <div className="space-y-2" aria-hidden>
              {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />)}
            </div>
          ) : (tokens ?? []).length === 0 ? (
            <EmptyState artwork="empty" title="Chưa có token nào"
              hint="Tạo token đầu tiên để kết nối script hoặc tích hợp ngoài với workspace này." />
          ) : (
            (tokens ?? []).map(t => (
              <div key={t.id} className="flex items-center gap-3 border-b border-app py-2 last:border-0">
                <div className="flex-1">
                  <div className="text-[13px] font-medium text-1">{t.name}</div>
                  <div className="font-mono text-[11px] text-3">{t.prefix}… · tạo {timeAgo(t.createdAt)}{t.lastUsedAt ? ` · dùng ${timeAgo(t.lastUsedAt)}` : ''}</div>
                </div>
                <button className="btn btn-ghost btn-sm text-dntu-600 dark:text-dntu-300" onClick={async () => { await tw.deleteApiV1WorkspacesSlugApiTokensTid(wsSlug, t.id); refetch(); qc.invalidateQueries({ queryKey: ['api-tokens'] }) }}>Thu hồi</button>
              </div>
            ))
          )}
        </>
      )}
    </section>
  )
}
