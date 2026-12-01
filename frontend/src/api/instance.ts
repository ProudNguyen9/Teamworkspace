// Axios instance cho Orval — gắn JWT + tự refresh khi 401, trùng behavior với lib/api.ts
import axios, { type AxiosRequestConfig } from 'axios'
import { loadTokens, saveTokens } from '../lib/api'

export const http = axios.create({ baseURL: '/' })

http.interceptors.request.use(cfg => {
  const t = loadTokens()
  if (t?.accessToken) cfg.headers.Authorization = `Bearer ${t.accessToken}`
  return cfg
})

http.interceptors.response.use(
  r => r,
  async err => {
    const orig = err.config
    if (err.response?.status === 401 && !orig._retried && !orig.url?.includes('/auth/')) {
      orig._retried = true
      const t = loadTokens()
      if (t?.refreshToken) {
        try {
          const res = await axios.post('/api/v1/auth/refresh', { refreshToken: t.refreshToken })
          saveTokens(res.data?.data ?? res.data)
          return http(orig)
        } catch {
          saveTokens(null)
          window.dispatchEvent(new Event('tw:logout'))
        }
      }
    }
    return Promise.reject(err)
  },
)

// Orval mutator: unwrap envelope { data } khi có
export const apiInstance = async <T>(config: AxiosRequestConfig): Promise<T> => {
  const res = await http({ ...config })
  const json = res.data
  return (json && typeof json === 'object' && 'data' in json ? json.data : json) as T
}
