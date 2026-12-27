import type { Dashboard, ModelInfo, Voice, Recording, Generation, Settings } from '../types'

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, init)
  if (!r.ok) { let d = 'Request failed'; try { d = (await r.json()).detail ?? d } catch {} throw new Error(d) }
  return r.json()
}
const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export const fileUrl = (kind: string, name: string) => `/api/audio/files/${kind}/${encodeURIComponent(name)}`

export const api = {
  dashboard: () => req<Dashboard>('/api/dashboard'),
  models: (t?: string) => req<ModelInfo[]>(`/api/models${t ? `?model_type=${t}` : ''}`),
  install: (id: string) => req(`/api/models/${id}/install`, { method: 'POST' }),
  cancelInstall: (id: string) => req(`/api/models/${id}/cancel`, { method: 'POST' }),
  uninstall: (id: string) => req(`/api/models/${id}`, { method: 'DELETE' }),
  upload: async (file: File | Blob, name = 'recording.webm') => {
    const fd = new FormData(); fd.append('file', file, name)
    return req<Recording & { warnings?: string[] }>('/api/audio/upload', { method: 'POST', body: fd })
  },
  voices: () => req<Voice[]>('/api/voices'),
  createVoice: (b: object) => req<Voice>('/api/voices', json(b)),
  renameVoice: (id: number, name: string) => req<Voice>(`/api/voices/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }),
  deleteVoice: (id: number) => req(`/api/voices/${id}`, { method: 'DELETE' }),
  generate: (b: object) => req<{ job_id: string }>('/api/tts/generate', json(b)),
  ttsJob: (id: string) => req<any>(`/api/tts/jobs/${id}`),
  history: () => req<Generation[]>('/api/tts/history'),
  deleteGen: (id: number) => req(`/api/tts/history/${id}`, { method: 'DELETE' }),
  transcribe: (b: object) => req<{ job_id: string }>('/api/stt/transcribe', json(b)),
  sttJob: (id: string) => req<any>(`/api/stt/jobs/${id}`),
  transcriptions: () => req<any[]>('/api/stt/transcriptions'),
  settings: () => req<Settings>('/api/settings'),
  saveSettings: (b: object) => req<Settings>('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }),
}
export const poll = async <T>(fn: () => Promise<T & { status: string }>, onTick?: (j: T) => void, timeoutMs = 30 * 60 * 1000): Promise<T> => {
  const t0 = Date.now()
  for (;;) {
    const j: any = await fn(); onTick?.(j)
    if (j.status === 'done') return j
    if (j.status === 'failed' || j.status === 'error') throw new Error(j.error || 'job failed')
    if (Date.now() - t0 > timeoutMs) throw new Error('Timed out waiting for job — check backend logs')
    await new Promise(r => setTimeout(r, 1500))
  }
}
