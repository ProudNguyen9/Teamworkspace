import type { AiChatSessionSummary } from './assistant.types'

export interface RoleWelcomeChip {
  label: string
  prompt: string
}

export const ROLE_DISPLAY_LABEL: Record<string, string> = {
  STUDENT: 'Cổng Sinh Viên',
  COMPANY: 'Cổng Doanh Nghiệp',
  LECTURER: 'Cổng Giảng Viên',
  ADMIN: 'Cổng Quản Trị',
  SUPER_ADMIN: 'Cổng Quản Trị',
  GUEST: 'Khách',
}

export const ROLE_WELCOME_CHIPS: Record<string, RoleWelcomeChip[]> = {
  GUEST: [
    {
      label: 'Đề tài IT / AI đang tuyển',
      prompt: 'Tìm các đề tài IT / AI đang tuyển sinh viên trên sàn',
    },
    {
      label: 'Quy trình DNTU SkillBridge',
      prompt: 'Giải thích quy trình tham gia DNTU SkillBridge cho Sinh viên & Doanh nghiệp?',
    },
    {
      label: 'Dẫn đi xem Sàn đề tài',
      prompt: 'Dẫn mình đi xem trang Sàn đề tài công khai',
    },
  ],
  STUDENT: [
    {
      label: 'Tiến độ & việc hôm nay',
      prompt: 'Phân tích tiến độ dự án & việc cần làm hôm nay',
    },
    {
      label: 'Việc trễ hạn của nhóm',
      prompt: 'Việc nào của nhóm đang trễ hạn?',
    },
    {
      label: 'Mở Việc của tôi & tạo task',
      prompt: 'Mở Việc của tôi và tạo giúp một công việc mới',
    },
    {
      label: 'Hướng dẫn dùng bảng Kanban',
      prompt: 'Hướng dẫn tôi dùng bảng Kanban',
    },
  ],
  COMPANY: [
    {
      label: 'Hồ sơ ứng tuyển chờ duyệt',
      prompt: 'Tổng hợp hồ sơ ứng tuyển đang chờ doanh nghiệp duyệt',
    },
    {
      label: 'Biên bản họp sang Kanban',
      prompt: 'Giúp mình chuyển nội dung biên bản họp thành các đầu việc Kanban rõ ràng',
    },
    {
      label: 'Tiến độ & việc hôm nay',
      prompt: 'Phân tích tiến độ dự án & việc cần làm hôm nay',
    },
    {
      label: 'Lịch họp & thông báo mới',
      prompt: 'Kiểm tra lịch họp & thông báo mới nhất',
    },
  ],
  LECTURER: [
    {
      label: 'Rủi ro trễ hạn dự án',
      prompt: 'Dự án nào tôi hướng dẫn đang có rủi ro trễ hạn?',
    },
    {
      label: 'Đề tài & bài nộp chờ duyệt',
      prompt: 'Danh sách đề tài & bài nộp chờ tôi thẩm định',
    },
    {
      label: 'Thông báo học vụ',
      prompt: 'Tóm tắt thông báo học vụ cần xử lý',
    },
    {
      label: 'Hỗ trợ chấm điểm Rubric',
      prompt: 'Tổng hợp mức độ đóng góp của các thành viên để tôi tham khảo chấm Rubric',
    },
  ],
  ADMIN: [
    {
      label: 'Tổng quan & Skill Gap',
      prompt: 'Phân tích tổng quan toàn hệ thống & Skill Gap',
    },
    {
      label: 'Hồ sơ công ty & GV chờ duyệt',
      prompt: 'Có bao nhiêu công ty và giảng viên đang chờ duyệt?',
    },
    {
      label: 'Thống kê kiểm duyệt hệ thống',
      prompt: 'Tóm tắt thống kê kiểm duyệt & thông báo hệ thống',
    },
    {
      label: 'Giám sát sức khỏe đồ án',
      prompt: 'Kiểm tra tình trạng tiến độ chung và các dự án cần lưu ý trên toàn cổng',
    },
  ],
}

export function resolveAiAttachmentUrl(rawUrl: string): string {
  if (!rawUrl) return ''
  if (/^(https?:|blob:|data:|\/sb\/)/i.test(rawUrl)) return rawUrl
  if (rawUrl.startsWith('/api/') || rawUrl.startsWith('/uploads/')) {
    return `/sb${rawUrl}`
  }
  return rawUrl
}

export function isImeConfirmEnter(event: {
  key: string
  keyCode?: number
  nativeEvent?: { isComposing?: boolean }
}): boolean {
  return Boolean(event.nativeEvent?.isComposing) || event.keyCode === 229
}

export function getWorkspaceSlugFromPath(pathname?: string): string {
  const path = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '')
  const seg = path.split('/').filter(Boolean)[0]
  return seg || ''
}

export function getAssistantStudioPath(sessionId?: string | null, pathname?: string): string {
  const slug = getWorkspaceSlugFromPath(pathname)
  const base = slug ? `/${slug}/assistant` : '/assistant'
  return sessionId ? `${base}?session=${encodeURIComponent(sessionId)}` : base
}

export function groupAiSessionsByDate(
  sessions: AiChatSessionSummary[],
): Array<{ label: string; items: AiChatSessionSummary[] }> {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const oneDayMs = 86_400_000

  const buckets: Record<string, AiChatSessionSummary[]> = {
    'Hôm nay': [],
    'Hôm qua': [],
    '7 ngày trước': [],
    '30 ngày trước': [],
    'Cũ hơn': [],
  }

  for (const s of sessions) {
    const rawTs = s.lastMessageAt || s.createdAt
    const ms = new Date(rawTs).getTime()
    if (!Number.isFinite(ms) || ms >= startOfToday) {
      buckets['Hôm nay'].push(s)
    } else if (ms >= startOfToday - oneDayMs) {
      buckets['Hôm qua'].push(s)
    } else if (ms >= startOfToday - 7 * oneDayMs) {
      buckets['7 ngày trước'].push(s)
    } else if (ms >= startOfToday - 30 * oneDayMs) {
      buckets['30 ngày trước'].push(s)
    } else {
      buckets['Cũ hơn'].push(s)
    }
  }

  return Object.entries(buckets)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }))
}

export function getSkillBridgePortalUrlForRole(role?: string | null): string {
  const envUrl = import.meta.env.VITE_SKILLBRIDGE_URL as string | undefined
  const base = (envUrl && envUrl.trim()) || 'http://localhost:3000'
  switch ((role ?? '').toUpperCase()) {
    case 'COMPANY':
      return `${base.replace(/\/$/, '')}/company/assistant`
    case 'LECTURER':
      return `${base.replace(/\/$/, '')}/lecturer/assistant`
    case 'ADMIN':
    case 'SUPER_ADMIN':
      return `${base.replace(/\/$/, '')}/admin/assistant`
    default:
      return `${base.replace(/\/$/, '')}/student/assistant`
  }
}

export interface PendingAiUploadItem {
  localId: string
  previewUrl: string
  fileName: string
  mimeType: string
  uploading: boolean
  attachment?: import('./assistant.types').AiChatAttachment
}
