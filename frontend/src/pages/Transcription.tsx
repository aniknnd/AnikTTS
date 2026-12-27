import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Copy, Download } from 'lucide-react'
import { api, poll } from '../services/api'
import { Card, Badge } from '../components/ui'
import { AudioInput } from '../components/Audio'
import { useAppStore } from '../stores/appStore'
import { langName } from './VoiceCloning'
import type { Recording } from '../types'

const LANG_OPTS = ['', 'en', 'bn', 'hi', 'ar', 'zh', 'fr', 'de', 'es', 'ja', 'ko', 'pt', 'ru', 'it', 'ta', 'te', 'ml', 'mr', 'kn', 'gu', 'pa', 'or', 'as']

export default function Transcription() {
  const qc = useQueryClient(); const setPage = useAppStore(s => s.setPage)
  const [rec, setRec] = useState<Recording | null>(null); const [busyUp, setBusyUp] = useState(false)
  const [modelId, setModelId] = useState(''); const [lang, setLang] = useState('')
  const [progress, setProgress] = useState<number | null>(null); const [error, setError] = useState(''); const [result, setResult] = useState<any>(null); const [copied, setCopied] = useState(false)
  const models = useQuery({ queryKey: ['models'], queryFn: () => api.models('stt') })
  const past = useQuery({ queryKey: ['transcriptions'], queryFn: api.transcriptions })
  const installed = (models.data ?? []).filter(m => m.installation_status === 'installed')
  const model = installed.find(m => m.id === modelId) ?? installed[0]

  const run = useMutation({ mutationFn: async () => {
      const { job_id } = await api.transcribe({ model_id: model!.id, recording_id: rec!.id, language: lang || null })
      return poll<any>(() => api.sttJob(job_id), j => setProgress(Math.round((j.progress ?? 0) * 100)))
    }, onSuccess: r => { setResult(r); qc.invalidateQueries({ queryKey: ['transcriptions'] }) },
    onError: (e: any) => setError(e.message), onSettled: () => setProgress(null) })

  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Speech Recognition</h1><p className="text-sm text-slate-400 mt-1">Offline transcription with Faster-Whisper — separate from voice cloning. Audio never leaves this machine.</p></div>
    <Card><h2 className="font-medium mb-3">1 · Audio</h2><AudioInput busy={setBusyUp} onUploaded={setRec}/>
      {busyUp && <p className="text-sm text-slate-400 mt-2">Uploading…</p>}
      {rec && <p className="text-sm mt-3 text-slate-300">{rec.filename} · {rec.duration}s {rec.sample_rate ? `· ${rec.sample_rate} Hz` : ''}</p>}</Card>
    <Card><h2 className="font-medium mb-3">2 · Transcribe</h2>
      {installed.length === 0 ? <><p className="text-sm text-slate-400">No STT model installed.</p>
        <button onClick={() => setPage('models')} className="mt-3 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-sm font-medium">Install Faster-Whisper</button></>
      : <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Model<select className="mt-1 rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2 block" value={model?.id} onChange={e => setModelId(e.target.value)}>
          {installed.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="text-sm">Language<select className="mt-1 rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2 block" value={lang} onChange={e => setLang(e.target.value)}>
          {LANG_OPTS.map(c => <option key={c} value={c}>{c ? `${langName(c)} (${c})` : 'Auto-detect'}</option>)}</select></label>
        <button disabled={!rec || run.isPending} onClick={() => { setError(''); setResult(null); run.mutate() }}
          className="rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 px-5 py-2 text-sm font-medium">Transcribe</button>
        {progress != null && <span className="text-sm text-slate-400">{progress}%</span>}
      </div>}
      {error && <p className="text-sm text-red-300 mt-3">{error}</p>}
      {result && <div className="mt-4">
        <div className="flex gap-2 mb-2"><Badge tone="green">lang: {result.language}</Badge><Badge>device: {result.device}</Badge></div>
        <div className="rounded-xl bg-[#0b0e14] border border-[#232a38] p-4 whitespace-pre-wrap text-[15px] leading-relaxed">{result.text || '(no speech detected)'}</div>
        <div className="flex flex-wrap gap-2 mt-3">
          <button onClick={async () => { await navigator.clipboard.writeText(result.text); setCopied(true); setTimeout(() => setCopied(false), 1500) }} className="inline-flex items-center gap-2 rounded-xl bg-[#1b2230] border border-[#2a3448] px-4 py-2 text-sm"><Copy size={15}/>{copied ? 'Copied' : 'Copy'}</button>
          <a href={`/api/stt/transcriptions/${result.transcription_id}/export?fmt=txt`} download className="inline-flex items-center gap-2 rounded-xl bg-[#1b2230] border border-[#2a3448] px-4 py-2 text-sm"><Download size={15}/> TXT</a>
          <a href={`/api/stt/transcriptions/${result.transcription_id}/export?fmt=srt`} download className="inline-flex items-center gap-2 rounded-xl bg-[#1b2230] border border-[#2a3448] px-4 py-2 text-sm"><Download size={15}/> SRT subtitles</a>
        </div></div>}
    </Card>
    <Card><h2 className="font-medium mb-3">Past transcriptions</h2>
      {(past.data ?? []).length === 0 ? <p className="text-sm text-slate-500">None yet.</p> : (past.data ?? []).map((t: any) =>
        <div key={t.id} className="border-b border-[#232a38] py-2 last:border-0"><p className="text-sm text-slate-300 line-clamp-2">{t.text}</p>
          <p className="text-xs text-slate-500 mt-1">{t.model_id} · {t.language ?? '?'} · {new Date(t.created_at).toLocaleString()} · <a className="underline" href={`/api/stt/transcriptions/${t.id}/export?fmt=srt`} download>SRT</a></p></div>)}
    </Card>
  </div>
}
