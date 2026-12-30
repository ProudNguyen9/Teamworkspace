// Luật an toàn của agent trên TeamWorkspace — phải trùng khớp với AiAgentSafetyRules (clientApp = 'teamworkspace')
// ở Skill_Bridge_Backend/src/DNTU.SkillBridge.Application/AiAssistant/Tools/UiAgentAiTools.cs.

export const FORBIDDEN_UI_PREFIXES = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/magic',
  '/admin',
  '/profile',
  '/account',
  '/auth',
  '/payments',
  '/sepay',
]

export const FORBIDDEN_API_PREFIXES = [
  '/api/v1/auth',
  '/api/v1/account',
  '/api/v1/payments',
  '/api/v1/sepay',
  '/api/v1/integrations/sepay',
  '/api/v1/company/funding-orders',
  '/api/v1/admin',
  '/api/v1/tokens',
  '/api/v1/webhooks',
  '/internal',
]

function matchesPrefix(path: string, prefix: string): boolean {
  const lower = path.toLowerCase()
  const p = prefix.toLowerCase()
  return lower === p || lower.startsWith(`${p}/`)
}

export function isForbiddenUiRoute(rawRoute: string): boolean {
  if (!rawRoute) return false
  const trimmed = rawRoute.trim()
  if (trimmed.includes('://') || trimmed.startsWith('//') || trimmed.includes('\\') || trimmed.includes('..') || trimmed.includes(':')) {
    return true
  }
  const pathOnly = trimmed.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/'
  if (FORBIDDEN_UI_PREFIXES.some(prefix => matchesPrefix(pathOnly, prefix))) return true
  const segments = pathOnly.replace(/^\/+/, '').split('/').filter(Boolean)
  if (segments.length >= 2 && segments[1].toLowerCase() === 'settings') return true
  return false
}

export function isForbiddenApiRequest(_method: string, rawPath: string): boolean {
  if (!rawPath) return false
  const pathOnly = rawPath.split(/[?#]/, 1)[0].trim().replace(/\/+$/, '') || '/'
  if (FORBIDDEN_API_PREFIXES.some(prefix => matchesPrefix(pathOnly, prefix))) return true
  if (pathOnly.toLowerCase().includes('/api-tokens') || pathOnly.toLowerCase().includes('/webhooks')) return true
  return false
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function isMutatingMethod(method: string): boolean {
  return MUTATING_METHODS.has(method.toUpperCase())
}

/**
 * Request ghi được tự duyệt khi agent đang chạy (không hỏi người dùng):
 * - lời gọi của chính trợ lý AI;
 * - ghi nhận "xem gần đây" phát sinh ngầm khi mở trang;
 * - phiên mô phỏng IoT: biên dịch/chạy/dừng và tác động linh kiện — không đổi dữ liệu dự án ngoài chính phiên mô phỏng.
 * Mọi request ghi khác (lưu mạch/code, tạo/sửa/xóa công việc, bật chia sẻ...) đều phải được người dùng đồng ý.
 */
const AUTO_APPROVE_RULES: { method: string; pattern: RegExp }[] = [
  { method: '*', pattern: /\/ai-assistant\// },
  { method: 'POST', pattern: /^\/api\/v1\/workspaces\/[^/]+\/recents$/ },
  { method: 'POST', pattern: /^\/api\/v1\/workspaces\/[^/]+\/projects\/[^/]+\/iot\/sim$/ },
  { method: 'DELETE', pattern: /^\/api\/v1\/iot\/sim\/[^/]+$/ },
  { method: 'POST', pattern: /^\/api\/v1\/iot\/sim\/[^/]+\/(pin|cmd|mqtt|serial)$/ },
  { method: 'POST', pattern: /^\/api\/v1\/workspaces\/[^/]+\/projects\/[^/]+\/network\/sim$/ },
  { method: 'DELETE', pattern: /^\/api\/v1\/net\/sim\/[^/]+$/ },
  { method: 'POST', pattern: /^\/api\/v1\/net\/sim\/[^/]+\/(exec|link)$/ },
]

export function isAutoApprovedRequest(method: string, rawPath: string): boolean {
  const pathOnly = rawPath.split(/[?#]/, 1)[0].replace(/\/+$/, '')
  const m = method.toUpperCase()
  return AUTO_APPROVE_RULES.some(r => (r.method === '*' || r.method === m) && r.pattern.test(pathOnly))
}

/** Mô tả ngắn một request ghi cho hộp xác nhận. */
export function describeWriteRequest(method: string, url: string, body: unknown): string {
  const verb = ({ POST: 'Tạo/gửi', PUT: 'Cập nhật', PATCH: 'Sửa', DELETE: 'Xóa' } as Record<string, string>)[method.toUpperCase()] ?? method
  let preview = ''
  if (body && typeof body === 'object' && !(body instanceof FormData)) {
    try {
      const json = JSON.stringify(body)
      preview = json.length > 220 ? `${json.slice(0, 220)}…` : json
    } catch { /* body không tuần tự hóa được */ }
  }
  return `${verb} — ${method.toUpperCase()} ${url.split('?')[0]}${preview ? `\n${preview}` : ''}`
}
