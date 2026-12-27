import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Download, Trash2, XCircle, ExternalLink } from 'lucide-react'
import { api } from '../services/api'
import { Card, Badge } from '../components/ui'

export default function ModelLibrary() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'all' | 'tts' | 'stt'>('all')
  const [msg, setMsg] = useState('')
  const { data, isLoading } = useQuery({ queryKey: ['models', tab], queryFn: () => api.models(tab === 'all' ? undefined : tab), refetchInterval: 2000 })
  const invalidate = () => qc.invalidateQueries({ queryKey: ['models'] })
  const act = useMutation({ mutationFn: async ({ op, id, name }: any) => {
      if (op === 'install') await api.install(id)
      if (op === 'cancel') await api.cancelInstall(id)
      if (op === 'uninstall') await api.uninstall(id)
      return name
    }, onSuccess: () => invalidate(), onError: (e: any) => setMsg(e.message) })

  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Model Library</h1>
      <p className="text-sm text-slate-400 mt-1">Trusted local catalog. Nothing downloads until you click Install — files come only from each model's official Hugging Face repo, into <code>backend/storage/models/</code>. Inference then works fully offline.</p></div>
    <div className="flex gap-2">{(['all','tts','stt'] as const).map(t =>
      <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 rounded-full text-sm border ${tab===t ? 'bg-violet-600 border-violet-600' : 'border-[#232a38] text-slate-300'}`}>{t === 'all' ? 'All' : t.toUpperCase()}</button>)}</div>
    {msg && <p className="text-sm bg-red-500/15 border border-red-500/40 text-red-200 rounded-xl px-4 py-3">{msg}</p>}
    {isLoading && <p className="text-slate-400">Loading catalog…</p>}
    <div className="grid lg:grid-cols-2 gap-4">
      {(data ?? []).map(m => {
        const job: any = m.job ?? {}; const pct = job.total_mb ? Math.min(100, Math.round(job.downloaded_mb / job.total_mb * 100)) : 0
        return <Card key={m.id}>
        <div className="flex items-start justify-between gap-3">
          <div><h3 className="font-semibold">{m.name}</h3><p className="text-xs text-slate-500 mt-0.5">{m.version} · {m.license}</p></div>
          <div className="flex gap-1.5 flex-wrap justify-end"><Badge tone={m.model_type==='tts'?'violet':'green'}>{m.model_type.toUpperCase()}</Badge>
          <Badge tone={m.installation_status==='installed'?'green':m.installation_status==='failed'?'red':m.installation_status==='downloading'?'amber':'slate'}>{m.installation_status.replace('_',' ')}</Badge>
          {m.engine?.loaded && <Badge tone="green">loaded · {m.engine.device}</Badge>}</div>
        </div>
        <p className="text-sm text-slate-400 mt-3">{m.metadata.description}</p>
        <div className="flex flex-wrap gap-1.5 mt-3">
          {m.metadata.voice_cloning != null && <Badge tone={m.metadata.voice_cloning?'green':'slate'}>{m.metadata.voice_cloning?'Voice cloning':'No cloning'}</Badge>}
          {m.metadata.supports_bengali != null && <Badge tone={m.metadata.supports_bengali?'green':'amber'}>{m.metadata.supports_bengali?'Bengali ✓':'No Bengali'}</Badge>}
          {m.metadata.size_mb != null && <Badge>~{(m.metadata.size_mb/1000).toFixed(1)} GB</Badge>}
          {m.installation_status === 'installed' && <Badge>{m.disk_mb} MB on disk</Badge>}
        </div>
        <p className="text-xs text-slate-500 mt-3">Languages: {(m.metadata.supported_languages ?? []).join(', ')}</p>
        {m.metadata.ref_audio_seconds && <p className="text-xs text-slate-500">Reference: {m.metadata.ref_audio_seconds} (zero-shot)</p>}
        <p className="text-xs text-slate-500 mt-1">{m.metadata.hardware} · GPU: {(m.metadata.gpu ?? []).join(', ')}</p>
        {m.installation_status === 'downloading' && <div className="mt-4">
          <div className="h-2 rounded-full bg-[#232a38] overflow-hidden"><div className="h-full bg-amber-400 transition-all" style={{ width: `${pct}%` }}/></div>
          <p className="text-xs text-slate-400 mt-1">{pct}% · {job.downloaded_mb?.toFixed(0) ?? 0} / {job.total_mb?.toFixed(0) ?? '?'} MB · {job.current_file}</p></div>}
        {m.installation_status === 'failed' && <p className="text-xs text-red-300 mt-3">Last install failed: {job.error ?? 'unknown error'} — check your connection and retry.</p>}
        <div className="flex items-center gap-2 mt-4">
          {m.installation_status === 'downloading'
            ? <button onClick={() => act.mutate({ op: 'cancel', id: m.id, name: m.name })} className="inline-flex items-center gap-2 rounded-xl bg-red-600/80 px-4 py-2 text-sm font-medium"><XCircle size={15}/> Cancel download</button>
            : <button onClick={() => { setMsg(''); act.mutate({ op: 'install', id: m.id, name: m.name }) }} className="inline-flex items-center gap-2 bg-violet-600 hover:bg-violet-500 rounded-xl px-4 py-2 text-sm font-medium"><Download size={15}/>{m.installation_status === 'installed' ? 'Reinstall' : m.installation_status === 'failed' ? 'Retry install' : 'Install'}</button>}
          {m.installation_status === 'installed' && <button onClick={() => { if (confirm(`Uninstall ${m.name}? Its ${m.disk_mb} MB of files will be deleted.`)) act.mutate({ op: 'uninstall', id: m.id, name: m.name }) }} className="inline-flex items-center gap-2 rounded-xl bg-[#1b2230] border border-red-500/40 text-red-300 px-3 py-2 text-sm"><Trash2 size={15}/> Uninstall</button>}
          {m.repository && <a className="text-sm text-slate-400 hover:text-slate-200 inline-flex items-center gap-1 ml-1" href={m.repository} target="_blank" rel="noreferrer">Repo <ExternalLink size={13}/></a>}
        </div>
      </Card>})}
    </div>
  </div>
}
