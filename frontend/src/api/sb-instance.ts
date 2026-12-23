import Axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import { ApiError, loadTokens, saveTokens } from '../lib/api'
import { applyGateHeaders, evaluateAgentHttpGate, extractSbEnvelope, sharedTryRefresh, trackInFlight } from './sb-mode'

export const sbAxios = Axios.create({ baseURL: '/sb', timeout: 30_000 })

sbAxios.interceptors.request.use(config => {
  const token = loadTokens()?.accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

function normalizeError(err: AxiosError): ApiError {
  if (err.code === 'ECONNABORTED') return new ApiError(0, 'timeout', 'SkillBridge phản hồi quá chậm — kiểm tra backend đã chạy chưa.')
  if (!err.response) return new ApiError(0, 'network', 'Không kết nối được SkillBridge API.')
  const status = err.response.status
  const body = err.response.data as any
  return new ApiError(status, body?.code ?? body?.errorCode ?? 'error', body?.message ?? err.message ?? 'Lỗi kết nối SkillBridge', body?.errors)
}

async function sbRequest<T>(config: AxiosRequestConfig, retried = false): Promise<T> {
  const gate = await evaluateAgentHttpGate(config)
  if (!gate.allow) {
    throw new ApiError(403, 'agent_blocked', gate.reason ?? 'Hành động bị chặn bởi cổng an toàn AI.')
  }
  const finalConfig = applyGateHeaders(config, gate.runId)

  try {
    const res = await trackInFlight(() => sbAxios.request(finalConfig))
    return extractSbEnvelope<T>(res)
  } catch (e) {
    const err = e as AxiosError
    const url = config.url ?? ''
    if (err.response?.status === 401 && !retried && !url.includes('/auth/')) {
      if (await sharedTryRefresh()) return sbRequest<T>(config, true)
      saveTokens(null)
      window.dispatchEvent(new Event('tw:logout'))
    }
    throw normalizeError(err)
  }
}

export function sbInstance<T>(config: AxiosRequestConfig): Promise<T> {
  if (config.params && typeof config.params === 'object') {
    const clean: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(config.params)) {
      if (v === '' || v === undefined || v === null) continue
      clean[k] = v
    }
    config = { ...config, params: clean }
  }
  return sbRequest<T>(config)
}
