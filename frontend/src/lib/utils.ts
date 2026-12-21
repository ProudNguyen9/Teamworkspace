import clsx, { type ClassValue } from 'clsx'

export const cx = (...a: ClassValue[]) => clsx(...a)

export function timeAgo(iso: string): string {
  const d = new Date(iso).getTime()
  const diff = Date.now() - d
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'vừa xong'
  if (m < 60) return `${m} phút trước`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} giờ trước`
  const days = Math.floor(h / 24)
  if (days < 30) return `${days} ngày trước`
  return new Date(iso).toLocaleDateString('vi-VN')
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return ''
  return new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** ngày trong nhật ký có thể là dd/MM/yyyy (dữ liệu cũ) hoặc yyyy-MM-dd; không hợp lệ thì trả nguyên văn */
export function fmtActivityDate(v?: string | null): string {
  if (!v) return ''
  const vn = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (vn) return `${vn[1].padStart(2, '0')}/${vn[2].padStart(2, '0')}/${vn[3]}`
  const d = new Date(v.length <= 10 ? v + 'T00:00:00' : v)
  return Number.isNaN(+d) ? v : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export const PRIORITIES = [
  { value: 'None', label: 'Không', color: '#8a93a5' },
  { value: 'Low', label: 'Thấp', color: '#5d9cec' },
  { value: 'Medium', label: 'Trung bình', color: '#f5a524' },
  { value: 'High', label: 'Cao', color: '#e8833a' },
  { value: 'Urgent', label: 'Khẩn cấp', color: '#e5484d' },
]
export const priorityMeta = (p: string) => PRIORITIES.find(x => x.value === p) ?? PRIORITIES[0]

export const STATE_GROUPS: Record<string, string> = {
  Backlog: 'Tồn đọng', Unstarted: 'Chưa làm', Started: 'Đang làm', Completed: 'Hoàn thành', Cancelled: 'Đã hủy',
}

export function dueState(due?: string | null, done?: boolean): 'ok' | 'soon' | 'over' | '' {
  if (!due || done) return ''
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(due + 'T00:00:00')
  const diff = Math.floor((d.getTime() - today.getTime()) / 86400000)
  if (diff < 0) return 'over'
  if (diff <= 2) return 'soon'
  return 'ok'
}
