import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Download, Trash2, RefreshCw } from 'lucide-react'
import { api, poll, fileUrl } from '../services/api'
import { Card, Badge } from '../components/ui'
import { WaveformPlayer } from '../components/Audio'
import { useAppStore } from '../stores/appStore'
import { langName } from './VoiceCloning'

export default function SpeechStudio() {
  const qc = useQueryClient(); const setPage = useAppStore(s => s.setPage)
  const [text, setText] = useState('')
  const [modelId, setModelId] = useState(''); const [voiceId, setVoiceId] = useState('')
  const [lang, setLang] = useState('en'); const [speed, setSpeed] = useState(1); const [exagg, setExagg] = useState(0.5)
  const [progress, setProgress] = useState<number | null>(null); const [error, setError] = useState(''); const [result, setResult] = useState<any>(null)
  const models = useQuery({ queryKey: ['models'], queryFn: () => api.models('tts') })
  const voices = useQuery({ queryKey: ['voices'], queryFn: api.voices })
  const history = useQuery({ queryKey: ['history'], queryFn: api.history })
  const installed = (models.data ?? []).filter(m => m.installation_status === 'installed')
  const model = installed.find(m => m.id === modelId) ?? installed[0]
  const modelVoices = (voices.data ?? []).filter(v => v.model_id === model?.id)
  const isF5 = model?.id === 'f5-tts' || model?.id === 'indicf5'

  const gen = useMutation({ mutationFn: async () => {
      const { job_id } = await api.generate({ text, model_id: model!.id, voice_profile_id: voiceId ? Number(voiceId) : null, language: lang, speed, exaggeration: exagg })
      return poll<any>(() => api.ttsJob(job_id), j => setProgress(Math.round((j.progress ?? 0) * 100)))
    },
    onSuccess: j => { setResult(j); qc.invalidateQueries({ queryKey: ['history'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }) },
    onError: (e: any) => setError(e.message), onSettled: () => setProgress(null) })

  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Speech Studio</h1><p className="text-sm text-slate-400 mt-1">Type text, pick a model + cloned voice, generate speech locally. Long text is chunked by sentence and reassembled in order.</p></div>
    {installed.length === 0 ? <Card><p className="text-sm text-slate-300">No TTS model installed yet.</p>
      <button onClick={() => setPage('models')} className="mt-3 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-sm font-medium">Install a model</button></Card>
    : <>
    <Card>
      <textarea rows={6} value={text} onChange={e => setText(e.target.value)} placeholder="Type or paste what should be spoken…"
        className="w-full rounded-xl bg-[#0b0e14] border border-[#232a38] p-3 text-[15px] leading-relaxed focus:outline-none focus:border-violet-500/60"/>
      <div className="flex justify-between text-xs text-slate-500 mt-1"><span>{text.length} characters</span><span>Chunks of ≤400 chars, punctuation preserved</span></div>
      <div className="grid md:grid-cols-3 gap-3 mt-4">
        <label className="text-sm">Model<select className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={model?.id} onChange={e => { setModelId(e.target.value); setVoiceId(''); const m = installed.find(x => x.id === e.target.value); if (m) setLang(m.metadata.supported_languages?.[0] ?? 'en') }}>
          {installed.map(m => <option key={m.id} value={m.id}>{m.name}{m.engine?.loaded ? ` · loaded (${m.engine.device})` : ''}</option>)}</select></label>
        <label className="text-sm">Voice profile<select className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={voiceId} onChange={e => setVoiceId(e.target.value)}>
          {!isF5 && <option value="">Default voice (no cloning)</option>}
          {modelVoices.map(v => <option key={v.id} value={v.id}>{v.name} · {langName(v.language)}</option>)}</select>
          {modelVoices.length === 0 && <span className="text-xs text-slate-500">No profiles for this model — <button className="text-violet-300 underline" onClick={() => setPage('clone')}>clone a voice</button></span>}</label>
        <label className="text-sm">Language<select className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={lang} onChange={e => setLang(e.target.value)}>
          {(model?.metadata.supported_languages ?? []).map(c => <option key={String(c)} value={String(c)}>{langName(String(c))}</option>)}</select></label>
      </div>
      <div className="flex flex-wrap items-end gap-6 mt-4">
        {isF5 && <label className="text-sm">Speed <span className="text-slate-400">{speed.toFixed(2)}×</span><input type="range" min={0.5} max={2} step={0.05} value={speed} onChange={e => setSpeed(Number(e.target.value))} className="block accent-violet-500"/></label>}
        {model?.id === 'chatterbox-multilingual' && <label className="text-sm">Exaggeration <span className="text-slate-400">{exagg.toFixed(2)}</span><input type="range" min={0} max={1.5} step={0.05} value={exagg} onChange={e => setExagg(Number(e.target.value))} className="block accent-violet-500"/></label>}
        <button disabled={!text.trim() || gen.isPending} onClick={() => { setError(''); setResult(null); gen.mutate() }}
          className="rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 px-6 py-2.5 text-sm font-medium inline-flex items-center gap-2"><RefreshCw size={15}/>{gen.isPending ? 'Generating…' : 'Generate Speech'}</button>
        {model?.engine?.device && <Badge tone="slate">device: {model.engine.device}</Badge>}
      </div>
      {progress != null && <div className="mt-4"><div className="h-2 rounded-full bg-[#232a38] overflow-hidden"><div className="h-full bg-violet-500 transition-all" style={{ width: `${progress}%` }}/></div><p className="text-xs text-slate-400 mt-1">{progress}% — model runs locally; first load can take a minute.</p></div>}
      {error && <p className="text-sm text-red-300 mt-3">Generation failed: {error} <span className="text-slate-400">(your text is preserved above)</span></p>}
    </Card>
    {result?.file && <Card><div className="flex items-center gap-2 mb-3"><h2 className="font-medium">Result</h2><Badge tone="green">{result.duration}s</Badge><Badge>{result.device}</Badge><Badge>{result.elapsed}s</Badge></div>
      <WaveformPlayer src={fileUrl('generated', result.file)}/>
      <div className="flex gap-2 mt-3">
        <a href={fileUrl('generated', result.file)} download className="inline-flex items-center gap-2 rounded-xl bg-[#1b2230] border border-[#2a3448] px-4 py-2 text-sm"><Download size={15}/> WAV</a>
        <a href={`/api/audio/generated/${result.file}/mp3`} download className="inline-flex items-center gap-2 rounded-xl bg-[#1b2230] border border-[#2a3448] px-4 py-2 text-sm"><Download size={15}/> MP3</a>
      </div></Card>}
    </>}
    <Card><h2 className="font-medium mb-3">History</h2>
      {(history.data ?? []).length === 0 ? <p className="text-sm text-slate-500">No generations yet.</p> : <div className="space-y-3">
        {(history.data ?? []).map(g => <div key={g.id} className="border border-[#232a38] rounded-xl p-3">
          <p className="text-sm text-slate-300 line-clamp-2">{g.input_text}</p>
          <p className="text-xs text-slate-500 mt-1">{g.model_id} · {g.duration ?? '?'}s · {g.generation_time ?? '?'}s · {new Date(g.created_at).toLocaleString()}</p>
          {g.file && <div className="mt-2 flex items-center gap-3"><div className="flex-1 min-w-0"><WaveformPlayer src={fileUrl('generated', g.file)} height={44}/></div>
            <a href={fileUrl('generated', g.file)} download className="text-slate-400 hover:text-white" title="Download WAV"><Download size={17}/></a>
            <button className="text-slate-400 hover:text-red-300" title="Delete" onClick={async () => { await api.deleteGen(g.id); qc.invalidateQueries({ queryKey: ['history'] }) }}><Trash2 size={17}/></button></div>}
        </div>)}
      </div>}
    </Card>
  </div>
}
