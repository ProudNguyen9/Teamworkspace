import Axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { ApiError, loadTokens, saveTokens } from '../lib/api'
import { applyGateHeaders, evaluateAgentHttpGate, sharedTryRefresh, trackInFlight } from './sb-mode'

export const axios = Axios.create({ baseURL: '/', timeout: 30_000 })

axios.interceptors.request.use(config => {
  const token = loadTokens()?.accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

function normalizeError(err: AxiosError): ApiError {
  if (err.code === 'ECONNABORTED') return new ApiError(0, 'timeout', 'Máy chủ phản hồi quá chậm — kiểm tra backend đã chạy chưa rồi thử lại.')
  if (!err.response) return new ApiError(0, 'network', 'Không kết nối được máy chủ — kiểm tra backend đã chạy chưa rồi thử lại.')
  const status = err.response.status
  const body = err.response.data as any
  return new ApiError(status, body?.code ?? 'error', body?.message ?? err.message ?? 'Lỗi kết nối', body?.errors)
}

async function request<T>(config: AxiosRequestConfig, retried = false): Promise<T> {
  const gate = await evaluateAgentHttpGate(config)
  if (!gate.allow) {
    throw new ApiError(403, 'agent_blocked', gate.reason ?? 'Hành động bị chặn bởi cổng an toàn AI.')
  }
  const finalConfig = applyGateHeaders(config, gate.runId)

  try {
    const res: AxiosResponse<T> = await trackInFlight(() => axios.request<T>(finalConfig))
    return res.data
  } catch (e) {
    const err = e as AxiosError
    const url = config.url ?? ''
    if (err.response?.status === 401 && !retried && (!url.includes('/auth/') || url.endsWith('/auth/me'))) {
      if (await sharedTryRefresh()) return request<T>(config, true)
      saveTokens(null)
      window.dispatchEvent(new Event('tw:logout'))
    }
    throw normalizeError(err)
  }
}

// Mutator duy nhất cho Orval. Không unwrap envelope ở đây để type generated khớp đúng OpenAPI;
// facade auth sẽ unwrap {data} ở đúng các endpoint auth dùng envelope.
export function apiInstance<T>(config: AxiosRequestConfig): Promise<T> {
  // backend minimal-api không bind được empty string vào Guid?/DateTime? — param rỗng đồng nghĩa
  // "không lọc" ở mọi endpoint nên strip ở đây một lần thay vì từng call-site.
  if (config.params && typeof config.params === 'object') {
    const clean: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(config.params)) {
      if (v === '' || v === undefined || v === null) continue
      clean[k] = v
    }
    config = { ...config, params: clean }
  }
  return request<T>(config)
}

export function unwrapEnvelope<T>(value: unknown): T {
  if (value && typeof value === 'object' && 'data' in value) return (value as { data: T }).data
  return value as T
}
