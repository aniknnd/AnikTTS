import { useQuery } from '@tanstack/react-query'
import { Cpu, HardDrive, MemoryStick, Mic, FileAudio, Library, AudioLines, AlertTriangle } from 'lucide-react'
import { api } from '../services/api'
import { Card, Badge } from '../components/ui'
import { useAppStore } from '../stores/appStore'

const Stat = ({ icon, label, value, sub }: any) => (
  <Card><div className="flex items-center gap-2 text-slate-400 text-sm">{icon}{label}</div>
  <div className="text-3xl font-semibold mt-2">{value}</div>{sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}</Card>)

export default function Dashboard() {
  const { data, isLoading, error } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard, refetchInterval: 5000 })
  const setPage = useAppStore(s => s.setPage)
  if (isLoading) return <p className="text-slate-400">Loading dashboard…</p>
  if (error || !data) return <Card><p className="text-red-300">Backend unreachable. Start it: <code>cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000</code></p></Card>
  const h = data.hardware
  const qa = [
    { label: 'Clone a Voice', desc: 'Voice Cloning studio', page: 'clone' as const, icon: <Mic size={18}/> },
    { label: 'Generate Speech', desc: 'Text-to-Speech studio', page: 'studio' as const, icon: <AudioLines size={18}/> },
    { label: 'Transcribe Audio', desc: 'Speech-to-Text', page: 'transcribe' as const, icon: <FileAudio size={18}/> },
    { label: 'Browse Models', desc: 'Model Library', page: 'models' as const, icon: <Library size={18}/> },
  ]
  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Dashboard</h1><p className="text-sm text-slate-400 mt-1">Fully local. Your recordings never leave this machine.</p></div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Stat icon={<AudioLines size={16}/>} label="Installed TTS" value={data.installed_tts} sub={`${data.catalog_tts} in catalog`} />
      <Stat icon={<FileAudio size={16}/>} label="Installed STT" value={data.installed_stt} sub={`${data.catalog_stt} in catalog`} />
      <Stat icon={<Mic size={16}/>} label="Voice profiles" value={data.voice_profiles} sub="Cloned voices" />
      <Stat icon={<HardDrive size={16}/>} label="Model disk" value={`${data.models_disk_mb} MB`} sub={`${h.disk.free_gb} GB free`} />
    </div>
    <div className="grid md:grid-cols-2 gap-4">
      <Card>
        <h2 className="font-medium flex items-center gap-2"><Cpu size={17}/> Hardware <Badge tone="slate">{h.os}</Badge></h2>
        <dl className="text-sm mt-3 space-y-1.5 text-slate-300">
          <div className="flex justify-between"><dt className="text-slate-500">CPU</dt><dd>{h.cpu.logical_cores} threads · {h.cpu.physical_cores} cores</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">RAM</dt><dd>{Math.round(h.ram_available_mb/1024)} / {Math.round(h.ram_total_mb/1024)} GB free ({h.ram_percent}%)</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Disk</dt><dd>{h.disk.free_gb} GB free of {h.disk.total_gb} GB</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">FFmpeg</dt><dd>{h.ffmpeg ? 'available' : 'missing'}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">PyTorch</dt><dd>{h.torch.installed ? h.torch.version : 'not installed (Phase 2/3)'}</dd></div>
        </dl>
        {h.gpus.length === 0 && <p className="text-amber-300 text-sm mt-3 flex gap-2"><AlertTriangle size={16}/> No GPU detected — CPU execution will be used.</p>}
        {h.gpus.map((g, i) => <div key={i} className="mt-3 rounded-xl bg-[#0b0e14] border border-[#232a38] p-3 text-sm">
          <div className="flex justify-between"><span>{g.name}</span><Badge tone={g.backend === 'rocm' ? 'violet' : 'green'}>{g.backend}</Badge></div>
          {g.vram_total_mb != null && <div className="text-slate-500 mt-1">VRAM {g.vram_used_mb ?? '?'} / {g.vram_total_mb} MB</div>}
        </div>)}
      </Card>
      <Card>
        <h2 className="font-medium">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 mt-3">
          {qa.map(a => <button key={a.label} onClick={() => setPage(a.page)} className="text-left rounded-xl border border-[#232a38] bg-[#0b0e14] p-3 hover:border-violet-400/60 transition">
            <div className="text-violet-300">{a.icon}</div><div className="font-medium mt-2 text-sm">{a.label}</div><div className="text-xs text-slate-500">{a.desc}</div></button>)}
        </div>
        <h3 className="font-medium mt-5 text-sm text-slate-300">Recent generations</h3>
        {data.recent_generations.length === 0 ? <p className="text-sm text-slate-500 mt-2">None yet — install a TTS model, clone a voice, then generate speech.</p>
          : data.recent_generations.map(g => <p key={g.id} className="text-sm text-slate-400 truncate mt-1">“{g.text}” {g.file && <a className="text-violet-300 underline ml-1" href={`/api/audio/files/generated/${g.file}`} target="_blank" rel="noreferrer">▶ play</a>}</p>)}
      </Card>
    </div>
  </div>
}
