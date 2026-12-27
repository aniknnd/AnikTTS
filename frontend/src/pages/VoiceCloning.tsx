import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ShieldAlert } from 'lucide-react'
import { api, fileUrl } from '../services/api'
import { Card, Badge } from '../components/ui'
import { AudioInput, WaveformPlayer } from '../components/Audio'
import { useAppStore } from '../stores/appStore'
import type { Recording } from '../types'

const LANGS: Record<string, string> = { en:'English', bn:'বাংলা (Bengali)', hi:'Hindi', zh:'中文', as:'Assamese', gu:'Gujarati', kn:'Kannada', ml:'Malayalam', mr:'Marathi', or:'Odia', pa:'Punjabi', ta:'Tamil', te:'Telugu', ar:'Arabic', de:'German', es:'Spanish', fr:'French', ja:'Japanese', ko:'Korean', pt:'Portuguese', ru:'Russian', it:'Italian' }
export const langName = (c: string) => LANGS[c] ?? c

export default function VoiceCloning() {
  const qc = useQueryClient(); const setPage = useAppStore(s => s.setPage)
  const [rec, setRec] = useState<Recording | null>(null); const [busy, setBusy] = useState(false)
  const [name, setName] = useState(''); const [modelId, setModelId] = useState(''); const [lang, setLang] = useState('en')
  const [transcript, setTranscript] = useState(''); const [consent, setConsent] = useState(false); const [denoise, setDenoise] = useState(false)
  const [msg, setMsg] = useState('')
  const models = useQuery({ queryKey: ['models'], queryFn: () => api.models('tts') })
  const installed = (models.data ?? []).filter(m => m.installation_status === 'installed' && m.metadata.voice_cloning)
  const selected = installed.find(m => m.id === modelId) ?? installed[0]
  const needsTranscript = selected?.id === 'f5-tts' || selected?.id === 'indicf5'

  const create = useMutation({ mutationFn: () => api.createVoice({ name, model_id: selected!.id, recording_id: rec!.id, language: lang, transcript, consent, denoise }),
    onSuccess: v => { setMsg(`Profile “${v.name}” created for ${v.model_id}. Use it in Speech Studio.`); setName(''); setTranscript(''); qc.invalidateQueries({ queryKey: ['voices'] }) },
    onError: (e: any) => setMsg(e.message) })

  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Voice Cloning</h1>
      <p className="text-sm text-slate-400 mt-1">Upload a clean reference clip, pick an installed cloning model, create a reusable voice profile. Zero-shot models clone from the clip itself — no training step.</p></div>
    <Card><h2 className="font-medium mb-3">1 · Reference recording</h2>
      <AudioInput busy={setBusy} onUploaded={r => { setRec(r); setMsg('') }}/>
      {busy && <p className="text-sm text-slate-400 mt-3">Uploading & analysing…</p>}
      {rec && <div className="mt-4 space-y-2">
        <div className="flex flex-wrap gap-2 text-sm"><Badge>{rec.duration}s</Badge>{rec.sample_rate && <Badge>{rec.sample_rate} Hz</Badge>}{rec.channels != null && <Badge>{rec.channels} ch</Badge>}{rec.size_mb != null && <Badge>{rec.size_mb} MB</Badge>}{rec.rms_dbfs != null && <Badge tone={rec.rms_dbfs < -45 || rec.rms_dbfs > -8 ? 'amber' : 'green'}>{rec.rms_dbfs} dBFS</Badge>}</div>
        {(rec.warnings ?? []).map((w, i) => <p key={i} className="text-sm text-amber-300 flex gap-2"><ShieldAlert size={15} className="mt-0.5 shrink-0"/>{w}</p>)}
        <WaveformPlayer src={fileUrl('recordings', (rec.path ?? rec.filename).split('/').pop()!)} height={52}/>
      </div>}
    </Card>
    <Card><h2 className="font-medium mb-3">2 · Voice profile</h2>
      {installed.length === 0 ? <div><p className="text-sm text-slate-400">No installed voice-cloning model yet.</p>
        <button onClick={() => setPage('models')} className="mt-3 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-sm font-medium">Browse the Model Library</button></div>
      : <div className="space-y-3">
        <label className="block text-sm">Model<select className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={selected?.id} onChange={e => { setModelId(e.target.value); setLang((installed.find(m => m.id === e.target.value)?.metadata.supported_languages ?? ['en'])[0] ?? 'en') }}>
          {installed.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="block text-sm">Profile name<input className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. My Bengali voice"/></label>
        <label className="block text-sm">Language<select className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={lang} onChange={e => setLang(e.target.value)}>
          {(selected?.metadata.supported_languages ?? []).map(c => <option key={c} value={c}>{langName(String(c))} ({String(c)})</option>)}</select></label>
        {needsTranscript && <label className="block text-sm">Exact transcript of the reference clip <span className="text-slate-500">(required by {selected?.name} — type precisely what was spoken)</span>
          <textarea rows={3} className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={transcript} onChange={e => setTranscript(e.target.value)}/></label>}
        <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={denoise} onChange={e => setDenoise(e.target.checked)}/> Noise reduction (ffmpeg afftdn)</label>
        <label className="flex items-start gap-2 text-sm text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5"/>
          I confirm this is my own voice, or I have explicit permission from the speaker to clone it.</label>
        <button disabled={!rec || !selected || create.isPending} onClick={() => create.mutate()}
          className="rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 px-5 py-2.5 text-sm font-medium">
          {create.isPending ? 'Creating profile…' : 'Create voice profile'}</button>
      </div>}
      {msg && <p className="text-sm mt-3 text-slate-200">{msg}</p>}
    </Card>
  </div>
}
