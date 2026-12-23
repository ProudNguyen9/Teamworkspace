// Non-Orval SkillBridge transports: AI SSE streaming & binary uploads.
import { loadTokens } from '../lib/api'

export interface AiSseEvent {
  event: string
  data: unknown
}

export async function consumeAiSseResponse(
  path: string,
  body: unknown,
  onEvent: (ev: AiSseEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const token = loadTokens()?.accessToken
  const res = await fetch(`/sb${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    signal,
  })

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `AI stream failed (${res.status})`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const blocks = buffer.split(/\r?\n\r?\n/)
    buffer = blocks.pop() ?? ''

    for (const block of blocks) {
      let event = 'message'
      const dataLines: string[] = []
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
      }
      if (!dataLines.length) continue
      const raw = dataLines.join('\n')
      let parsed: unknown = raw
      try { parsed = JSON.parse(raw) } catch { /* leave as raw text */ }
      onEvent({ event, data: parsed })
    }
  }
}

export async function uploadSbMultipart<T>(path: string, formData: FormData, signal?: AbortSignal): Promise<T> {
  const token = loadTokens()?.accessToken
  const res = await fetch(`/sb${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
    signal,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `Upload failed (${res.status})`)
  }
  const json = await res.json()
  return (json && typeof json === 'object' && 'data' in json ? json.data : json) as T
}
