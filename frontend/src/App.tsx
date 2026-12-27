import React from 'react'
import { LayoutDashboard, Library, Mic, AudioLines, FileAudio, Users, History, Settings, AudioWaveform } from 'lucide-react'
import { useAppStore, type Page } from './stores/appStore'
import Dashboard from './pages/Dashboard'
import ModelLibrary from './pages/ModelLibrary'
import VoiceCloning from './pages/VoiceCloning'
import SpeechStudio from './pages/SpeechStudio'
import Transcription from './pages/Transcription'
import { ProfilesPage, HistoryPage, SettingsPage } from './pages/Manage'

const NAV: { id: Page; label: string; icon: any }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }, { id: 'models', label: 'Model Library', icon: Library },
  { id: 'clone', label: 'Voice Cloning', icon: Mic }, { id: 'studio', label: 'Speech Studio', icon: AudioLines },
  { id: 'transcribe', label: 'Speech Recognition', icon: FileAudio }, { id: 'profiles', label: 'Voice Profiles', icon: Users },
  { id: 'history', label: 'History', icon: History }, { id: 'settings', label: 'Settings', icon: Settings },
]
const PAGES: Record<Page, React.ComponentType> = {
  dashboard: Dashboard, models: ModelLibrary, clone: VoiceCloning, studio: SpeechStudio,
  transcribe: Transcription, profiles: ProfilesPage, history: HistoryPage, settings: SettingsPage,
}
export default function App() {
  const page = useAppStore(s => s.page), setPage = useAppStore(s => s.setPage)
  const Current = PAGES[page]
  return <div className="min-h-screen flex">
    <aside className="w-60 shrink-0 border-r border-[#232a38] bg-[#0d1017] p-4 flex flex-col gap-1 sticky top-0 h-screen">
      <div className="flex items-center gap-2 px-2 py-3"><AudioWaveform className="text-violet-400" size={22}/>
        <div><div className="font-semibold leading-tight">AnikTTS</div><div className="text-[11px] text-slate-500">Local voice studio</div></div></div>
      {NAV.map(n => <button key={n.id} onClick={() => setPage(n.id)}
        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-left ${page===n.id ? 'bg-violet-600/20 text-violet-200 border border-violet-500/40' : 'text-slate-400 hover:bg-white/5 border border-transparent'}`}>
        <n.icon size={17}/>{n.label}</button>)}
      <div className="mt-auto px-2 text-[11px] leading-relaxed text-slate-600">Local-first · binds 127.0.0.1<br/>Clone only your own voice or with explicit permission.</div>
    </aside>
    <main className="flex-1 min-w-0 p-6 max-w-6xl mx-auto w-full"><Current/></main>
  </div>
}
