import Axios, { type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { loadTokens, saveTokens } from '../lib/api'
import type { AuthTokens } from '../lib/types'

export type IntegrationMode = 'Standalone' | 'SkillBridge'

export interface ProviderConfig {
  googleEnabled: boolean
  googleClientId: string | null
  mode: IntegrationMode
}

let cachedProviders: ProviderConfig | null = null
let inflightProviders: Promise<ProviderConfig> | null = null

export async function getProviders(): Promise<ProviderConfig> {
  if (cachedProviders) return cachedProviders
  inflightProviders ??= Axios.get<ProviderConfig>('/api/v1/auth/providers', { baseURL: '/' })
    .then(res => {
      const data = res.data as Partial<ProviderConfig>
      const cfg: ProviderConfig = {
        googleEnabled: Boolean(data?.googleEnabled),
        googleClientId: data?.googleClientId ?? null,
        mode: data?.mode === 'SkillBridge' ? 'SkillBridge' : 'Standalone',
      }
      cachedProviders = cfg
      return cfg
    })
    .catch(() => ({ googleEnabled: false, googleClientId: null, mode: 'Standalone' as IntegrationMode }))
    .finally(() => { inflightProviders = null })
  return inflightProviders
}

export function getCachedMode(): IntegrationMode {
  return cachedProviders?.mode ?? 'Standalone'
}

export function isSkillBridgeMode(): boolean {
  return cachedProviders?.mode === 'SkillBridge'
}

// Single-flight refresh shared between /api (TeamWorkspace) and /sb/api (SkillBridge)
let sharedRefresh: Promise<boolean> | null = null

export async function sharedTryRefresh(): Promise<boolean> {
  const tokens = loadTokens()
  if (!tokens?.refreshToken) return false
  sharedRefresh ??= (async () => {
    try {
      const mode = (await getProviders()).mode
      const url = mode === 'SkillBridge' ? '/sb/api/v1/auth/refresh' : '/api/v1/auth/refresh'
      const res = await Axios.post(url, { refreshToken: tokens.refreshToken }, { baseURL: '/' })
      const body = res.data
      const next = (body?.data ?? body) as AuthTokens
      if (!next?.accessToken) throw new Error('Invalid refresh response')
      saveTokens(next)
      return true
    } catch {
      saveTokens(null)
      return false
    } finally {
      window.setTimeout(() => { sharedRefresh = null }, 300)
    }
  })()
  return sharedRefresh
}

// Bộ đếm request đang bay (cả /api lẫn /sb) — agent chờ trang "lắng" trước khi chụp lại giao diện.
let inFlightRequests = 0
const inFlightListeners = new Set<() => void>()

export function getInFlightRequestCount(): number {
  return inFlightRequests
}

export function subscribeInFlightChange(listener: () => void): () => void {
  inFlightListeners.add(listener)
  return () => { inFlightListeners.delete(listener) }
}

export async function trackInFlight<T>(run: () => Promise<T>): Promise<T> {
  inFlightRequests += 1
  inFlightListeners.forEach(f => f())
  try {
    return await run()
  } finally {
    inFlightRequests = Math.max(0, inFlightRequests - 1)
    inFlightListeners.forEach(f => f())
  }
}

// Agent HTTP Gate hook (attached by features/assistant once mounted)
export type AgentHttpGateFn = (method: string, url: string, body?: unknown) => Promise<{ allow: boolean; runId?: string; reason?: string }>

let activeAgentGate: AgentHttpGateFn | null = null

export function setAgentHttpGate(gate: AgentHttpGateFn | null) {
  activeAgentGate = gate
}

export async function evaluateAgentHttpGate(config: AxiosRequestConfig): Promise<{ allow: boolean; runId?: string; reason?: string }> {
  if (!activeAgentGate) return { allow: true }
  const method = (config.method ?? 'GET').toUpperCase()
  const url = config.url ?? ''
  return activeAgentGate(method, url, config.data)
}

export function applyGateHeaders(config: AxiosRequestConfig, runId?: string): AxiosRequestConfig {
  if (!runId) return config
  config.headers = { ...(config.headers ?? {}), 'X-Ai-Agent-Run': runId }
  return config
}

export async function exchangeSsoCode(code: string): Promise<{
  accessToken: string
  refreshToken: string
  sessionId?: string | null
  redirectPath: string
}> {
  const res = await Axios.post('/api/v1/auth/sso-exchange', { code }, { baseURL: '/' })
  return res.data
}

export function extractSbEnvelope<T>(res: AxiosResponse<T>): T {
  const body = res.data as any
  return body && typeof body === 'object' && 'data' in body ? body.data : body
}
