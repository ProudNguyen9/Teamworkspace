import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { get, patch, post } from '../lib/api'
import { useAuth, applyTheme } from '../stores/auth'
import { useWorkspace } from '../stores/workspace'
import { Avatar, toast } from '../components/ui'
import { timeAgo } from '../lib/utils'

type SessionInfo = { id: string; userAgent?: string; ip?: string; createdAt: string; isCurrent: boolean }
type TokenInfo = { id: string; name: string; prefix: string; lastUsedAt?: string; createdAt: string }

export function ProfilePage() {
  const { me, loadMe } = useAuth()
  const wsSlug = useWorkspace(x => x.current?.slug)
  const qc = useQueryClient()
  const [displayName, setDisplayName] = useState(me?.displayName ?? '')
  const [passwords, setPasswords] = useState({ current: '', next: '' })
  const [tokenName, setTokenName] = useState('')
  const [newToken, setNewToken] = useState('')

  const { data: sessions, refetch: refetchSessions } = useQuery({ queryKey: ['sessions'], queryFn: () => get<SessionInfo[]>('/api/v1/auth/sessions') })
  const { data: tokens, refetch: refetchTokens } = useQuery({ queryKey: ['api-tokens', wsSlug], queryFn: () => get<TokenInfo[]>(`/api/v1/workspaces/${wsSlug}/api-tokens`), enabled: !!wsSlug })

  const saveProfile = useMutation({
    mutationFn: () => patch('/api/v1/me/profile', { displayName }),
    onSuccess: async () => { toast.ok('Đã lưu hồ sơ.'); await loadMe() },
    onError: (e: any) => toast.err(e.message),
  })

  const changePw = useMutation({
    mutationFn: () => post('/api/v1/auth/change-password', { currentPassword: passwords.current, newPassword: passwords.next }),
    onSuccess: () => { toast.ok('Đã đổi mật khẩu.'); setPasswords({ current: '', next: '' }) },
    onError: (e: any) => toast.err(e.message),
  })

  async function createToken(e: FormEvent) {
    e.preventDefault()
    try {
      const res = await post<{ token: string }>(`/api/v1/workspaces/${wsSlug}/api-tokens`, { name: tokenName })
      setNewToken(res.token)
      setTokenName('')
      refetchTokens()
    } catch (err: any) { toast.err(err.message) }
  }

  if (!me) return null
  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <h1 className="font-display mb-6 text-xl font-bold text-1">Cài đặt tài khoản</h1>

      <section className="card mb-6 p-5">
        <h2 className="mb-4 text-[14px] font-bold text-1">Hồ sơ</h2>
        <div className="mb-4 flex items-center gap-4">
          <Avatar name={me.displayName} src={me.avatarUrl} size={56} />
          <div>
            <div className="text-[15px] font-semibold text-1">{me.displayName}</div>
            <div className="text-xs text-3">{me.email}{me.studentCode ? ` · ${me.studentCode}` : ''}</div>
          </div>
        </div>
        <form onSubmit={e => { e.preventDefault(); saveProfile.mutate() }} className="flex gap-2">
          <input className="input" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Tên hiển thị" />
          <button className="btn btn-primary shrink-0" disabled={saveProfile.isPending || !displayName.trim()}>Lưu</button>
        </form>
      </section>

      <section className="card mb-6 p-5">
        <h2 className="mb-4 text-[14px] font-bold text-1">Đổi mật khẩu</h2>
        <form onSubmit={e => { e.preventDefault(); changePw.mutate() }} className="space-y-3">
          <input className="input" type="password" value={passwords.current} onChange={e => setPasswords(p => ({ ...p, current: e.target.value }))} placeholder="Mật khẩu hiện tại" required />
          <input className="input" type="password" value={passwords.next} onChange={e => setPasswords(p => ({ ...p, next: e.target.value }))} placeholder="Mật khẩu mới (tối thiểu 8 ký tự)" required minLength={8} />
          <button className="btn btn-primary btn-sm" disabled={changePw.isPending}>Đổi mật khẩu</button>
        </form>
      </section>

      <PreferencesSection />

      <NotificationPrefsSection />

      <section className="card mb-6 p-5">
        <h2 className="mb-4 text-[14px] font-bold text-1">Phiên đăng nhập</h2>
        {(sessions ?? []).map(s => (
          <div key={s.id} className="flex items-center gap-3 border-b border-app py-2 last:border-0">
            <div className="flex-1">
              <div className="text-[13px] font-medium text-1">{s.userAgent || 'Thiết bị không rõ'} {s.isCurrent && <span className="chip bg-mint-100 text-mint-700" style={{ background: '#d9f5ec', color: '#00755c' }}>Phiên này</span>}</div>
              <div className="text-[11px] text-3">{s.ip} · {timeAgo(s.createdAt)}</div>
            </div>
            {!s.isCurrent && <button className="btn btn-ghost btn-sm text-dntu-600" onClick={async () => { await (await import('../lib/api')).del(`/api/v1/auth/sessions/${s.id}`); refetchSessions() }}>Đăng xuất</button>}
          </div>
        ))}
      </section>

      <section className="card p-5">
        <h2 className="mb-1 text-[14px] font-bold text-1">API token</h2>
        <p className="mb-4 text-xs text-3">Dùng cho tích hợp/script gọi API ngoài. Token chỉ hiển thị một lần khi tạo.</p>
        {newToken && (
          <div className="mb-4 rounded-lg border border-mint-500/40 p-3" style={{ background: '#ecfbf5' }}>
            <div className="mb-1 text-xs font-semibold text-mint-700" style={{ color: '#00755c' }}>Token mới — copy ngay, sẽ không hiện lại:</div>
            <code className="block select-all break-all font-mono text-xs text-1">{newToken}</code>
          </div>
        )}
        <form onSubmit={createToken} className="mb-4 flex gap-2">
          <input className="input" value={tokenName} onChange={e => setTokenName(e.target.value)} placeholder="Tên token (vd: script báo cáo)" required />
          <button className="btn btn-primary shrink-0 btn-sm">Tạo token</button>
        </form>
        {(tokens ?? []).map(t => (
          <div key={t.id} className="flex items-center gap-3 border-b border-app py-2 last:border-0">
            <div className="flex-1">
              <div className="text-[13px] font-medium text-1">{t.name}</div>
              <div className="font-mono text-[11px] text-3">{t.prefix}… · tạo {timeAgo(t.createdAt)}{t.lastUsedAt ? ` · dùng ${timeAgo(t.lastUsedAt)}` : ''}</div>
            </div>
            <button className="btn btn-ghost btn-sm text-dntu-600" onClick={async () => { await (await import('../lib/api')).del(`/api/v1/workspaces/${wsSlug}/api-tokens/${t.id}`); refetchTokens(); qc.invalidateQueries({ queryKey: ['api-tokens'] }) }}>Thu hồi</button>
          </div>
        ))}
      </section>
    </div>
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
      await patch('/api/v1/me/preferences', body)
      if (body.theme) applyTheme(body.theme as string)
      toast.ok('Đã lưu tùy chọn.')
    } catch { toast.err('Không lưu được.') }
  }

  return (
    <section className="card mb-6 p-5">
      <h2 className="mb-4 text-[14px] font-bold text-1">Giao diện & khu vực</h2>
      <div className="grid gap-3 sm:grid-cols-2">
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
  const { data, refetch } = useQuery({ queryKey: ['notif-prefs'], queryFn: () => get<NotifPrefs>('/api/v1/notifications/preferences') })
  async function toggle(key: keyof NotifPrefs, value: boolean) {
    if (!data) return
    await (await import('../lib/api')).put('/api/v1/notifications/preferences', { ...data, [key]: value })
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
    <section className="card mb-6 p-5">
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
