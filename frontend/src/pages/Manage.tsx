import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2, Pencil, Check } from 'lucide-react'
import { api, fileUrl } from '../services/api'
import { Card, Badge } from '../components/ui'
import { WaveformPlayer } from '../components/Audio'
import { useAppStore } from '../stores/appStore'
import { langName } from './VoiceCloning'

export function ProfilesPage() {
  const qc = useQueryClient(); const setPage = useAppStore(s => s.setPage)
  const voices = useQuery({ queryKey: ['voices'], queryFn: api.voices })
  const [editing, setEditing] = useState<number | null>(null); const [draft, setDraft] = useState('')
  const del = useMutation({ mutationFn: api.deleteVoice, onSuccess: () => qc.invalidateQueries({ queryKey: ['voices'] }) })
  const rename = useMutation({ mutationFn: ({ id, name }: any) => api.renameVoice(id, name), onSuccess: () => { setEditing(null); qc.invalidateQueries({ queryKey: ['voices'] }) } })
  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Voice Profiles</h1><p className="text-sm text-slate-400 mt-1">Each profile is bound to the model that created it and stores its reference clip locally.</p></div>
    {(voices.data ?? []).length === 0 ? <Card><p className="text-sm text-slate-400">No profiles yet.</p>
      <button onClick={() => setPage('clone')} className="mt-3 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-sm font-medium">Clone a voice</button></Card>
    : (voices.data ?? []).map(v => <Card key={v.id}>
      <div className="flex flex-wrap items-center gap-2">
        {editing === v.id ? <span className="inline-flex items-center gap-2"><input autoFocus value={draft} onChange={e => setDraft(e.target.value)} className="rounded-lg bg-[#0b0e14] border border-[#232a38] px-2 py-1 text-sm"/>
          <button onClick={() => rename.mutate({ id: v.id, name: draft })}><Check size={16}/></button></span>
        : <><span className="font-medium">{v.name}</span><button className="text-slate-500 hover:text-white" onClick={() => { setEditing(v.id); setDraft(v.name) }}><Pencil size={14}/></button></>}
        <Badge tone="violet">{v.model_id}</Badge><Badge>{langName(v.language)}</Badge>
        <span className="ml-auto"><button className="text-slate-500 hover:text-red-300" onClick={() => { if (confirm(`Delete profile “${v.name}” and its reference audio?`)) del.mutate(v.id) }}><Trash2 size={17}/></button></span>
      </div>
      {v.transcript && <p className="text-xs text-slate-500 mt-2">Ref transcript: “{v.transcript}”</p>}
      <div className="mt-3"><WaveformPlayer src={`/api/audio/files/voices/${v.id}/ref.wav`} height={44}/></div>
    </Card>)}
  </div>
}

export function HistoryPage() {
  const history = useQuery({ queryKey: ['history'], queryFn: api.history })
  const qc = useQueryClient()
  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">History</h1><p className="text-sm text-slate-400 mt-1">Every local generation. Audio files live in <code>backend/storage/generated/</code>.</p></div>
    {(history.data ?? []).length === 0 ? <Card><p className="text-sm text-slate-500">No generations yet — create one in Speech Studio.</p></Card>
    : (history.data ?? []).map(g => <Card key={g.id}>
      <p className="text-sm">{g.input_text}</p>
      <p className="text-xs text-slate-500 mt-1">{g.model_id} · {g.duration ?? '?'}s · {g.generation_time ?? '?'}s · {new Date(g.created_at).toLocaleString()}</p>
      {g.file && <div className="mt-3 flex items-center gap-3"><div className="flex-1"><WaveformPlayer src={fileUrl('generated', g.file)} height={44}/></div>
        <button className="text-slate-400 hover:text-red-300" onClick={async () => { await api.deleteGen(g.id); qc.invalidateQueries({ queryKey: ['history'] }) }}><Trash2 size={17}/></button></div>}
    </Card>)}
  </div>
}

export function SettingsPage() {
  const qc = useQueryClient()
  const s = useQuery({ queryKey: ['settings'], queryFn: api.settings })
  const [draft, setDraft] = useState<any>(null)
  const cur = draft ?? s.data
  const save = useMutation({ mutationFn: () => api.saveSettings(cur), onSuccess: () => { setDraft(null); qc.invalidateQueries({ queryKey: ['settings'] }) } })
  if (!cur) return <p className="text-slate-400">Loading settings…</p>
  return <div className="space-y-5 max-w-xl">
    <div><h1 className="text-2xl font-semibold">Settings</h1><p className="text-sm text-slate-400 mt-1">Stored in <code>backend/storage/settings.json</code>. Changes apply to new model loads.</p></div>
    <Card className="space-y-4">
      <label className="block text-sm">Compute device
        <select className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={cur.device} onChange={e => setDraft({ ...cur, device: e.target.value })}>
          <option value="auto">Auto (GPU if available, else CPU)</option><option value="cpu">CPU only</option><option value="rocm">AMD ROCm (via PyTorch HIP)</option><option value="cuda">CUDA</option></select>
        <span className="text-xs text-slate-500">The actual device in use is shown on the Dashboard and Speech Studio — AnikTTS never claims GPU while running on CPU.</span></label>
      <label className="block text-sm">Max upload size (MB)<input type="number" min={1} max={500} className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={cur.max_upload_mb} onChange={e => setDraft({ ...cur, max_upload_mb: Number(e.target.value) })}/></label>
      <label className="block text-sm">Max recording length (seconds)<input type="number" min={10} max={3600} className="mt-1 w-full rounded-xl bg-[#0b0e14] border border-[#232a38] px-3 py-2" value={cur.max_recording_seconds} onChange={e => setDraft({ ...cur, max_recording_seconds: Number(e.target.value) })}/></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cur.noise_reduction} onChange={e => setDraft({ ...cur, noise_reduction: e.target.checked })}/> Noise reduction by default when creating voice profiles</label>
      <button disabled={save.isPending} onClick={() => save.mutate()} className="rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 px-5 py-2 text-sm font-medium">{save.isPending ? 'Saving…' : 'Save settings'}</button>
      {save.isSuccess && <span className="text-sm text-emerald-300 ml-2">Saved</span>}
    </Card>
    <Card><h2 className="font-medium">Privacy & security (built-in)</h2>
      <ul className="text-sm text-slate-400 list-disc ml-5 mt-2 space-y-1">
        <li>Backend binds <code>127.0.0.1</code> only — never exposed to the internet by default.</li>
        <li>All recordings, profiles and generated audio stay on this machine; nothing is uploaded.</li>
        <li>Files are confined to app-managed storage folders (path traversal blocked); downloads only from the trusted catalog; no downloaded scripts are executed.</li>
        <li>Voice creation requires explicit confirmation that you own the voice or have permission.</li>
      </ul></Card>
  </div>
}
