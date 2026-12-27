import { useEffect, useRef, useState } from 'react'
import { Play, Pause, Square, Mic, Upload } from 'lucide-react'
import { api } from '../services/api'
import type { Recording } from '../types'

/** Waveform player: decodes audio, draws peaks, click-to-seek. */
export function WaveformPlayer({ src, height = 64 }: { src: string; height?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const peaksRef = useRef<Float32Array>(new Float32Array(0))
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const buf = await (await fetch(src)).arrayBuffer()
        const ctx = new AudioContext()
        const decoded = await ctx.decodeAudioData(buf)
        const ch = decoded.getChannelData(0)
        const bars = 90, block = Math.floor(ch.length / bars) || 1, peaks = new Float32Array(bars)
        for (let i = 0; i < bars; i++) {
          let max = 0
          for (let j = 0; j < block; j += Math.max(1, Math.floor(block / 50))) max = Math.max(max, Math.abs(ch[i * block + j] || 0))
          peaks[i] = max
        }
        if (alive) { peaksRef.current = peaks; draw(0) }
        void ctx.close()
      } catch { if (alive) setError('preview unavailable') }
    })()
    return () => { alive = false }
  }, [src])

  const draw = (p: number) => {
    const c = canvasRef.current; if (!c) return
    const dpr = window.devicePixelRatio || 1
    c.width = c.clientWidth * dpr; c.height = height * dpr
    const g = c.getContext('2d'); if (!g) return
    g.scale(dpr, dpr)
    const w = c.clientWidth, peaks = peaksRef.current, n = peaks.length || 90
    const bw = w / n
    for (let i = 0; i < n; i++) {
      const h = Math.max(2, (peaks[i] || 0) * height)
      g.fillStyle = i / n <= p ? '#8b7cff' : '#334155'
      g.fillRect(i * bw + 1, (height - h) / 2, Math.max(1, bw - 3), h)
    }
  }
  useEffect(() => { draw(progress) }, [progress])

  const toggle = async () => {
    if (!audioRef.current) audioRef.current = new Audio(src)
    const a = audioRef.current
    if (playing) { a.pause(); setPlaying(false) }
    else { await a.play(); setPlaying(true) }
  }
  const seek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const a = audioRef.current; if (!a || !a.duration) return
    const r = e.currentTarget.getBoundingClientRect()
    a.currentTime = ((e.clientX - r.left) / r.width) * a.duration
  }
  return <div className="flex items-center gap-3">
    <button onClick={toggle} className="shrink-0 w-10 h-10 rounded-full bg-violet-600 hover:bg-violet-500 grid place-items-center" aria-label={playing ? 'Pause' : 'Play'}>
      {playing ? <Pause size={17}/> : <Play size={17}/>}
    </button>
    <canvas ref={canvasRef} style={{ height }} className="w-full cursor-pointer rounded-lg" onClick={seek}/>
    <audio ref={audioRef} src={src} className="hidden"
      onTimeUpdate={e => { const a = e.currentTarget; if (a.duration) setProgress(a.currentTime / a.duration) }}
      onEnded={() => { setPlaying(false); setProgress(0) }}/>
    {error && <span className="text-xs text-slate-500">{error}</span>}
  </div>
}

/** Upload or microphone-record an audio clip; calls onUploaded with probe metadata. */
export function AudioInput({ onUploaded, busy }: { onUploaded: (r: Recording) => void; busy: (b: boolean) => void }) {
  const [recording, setRecording] = useState(false)
  const recRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState('')

  const doUpload = async (blob: Blob, name: string) => {
    busy(true); setErr('')
    try { onUploaded(await api.upload(blob, name)) }
    catch (e: any) { setErr(e.message) } finally { busy(false) }
  }
  const toggleRec = async () => {
    if (recording) { recRef.current?.stop(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      chunksRef.current = []
      mr.ondataavailable = e => chunksRef.current.push(e.data)
      mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); setRecording(false);
        void doUpload(new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' }), 'mic-recording.webm') }
      mr.start(); recRef.current = mr; setRecording(true)
    } catch { setErr('Microphone access denied or unavailable in this browser.') }
  }
  return <div>
    <div className="flex flex-wrap gap-2">
      <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-sm font-medium"><Upload size={15}/> Upload audio</button>
      <button onClick={toggleRec} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ${recording ? 'bg-red-600' : 'bg-[#1b2230] border border-[#2a3448] hover:border-violet-400/60'}`}>
        {recording ? <><Square size={14}/> Stop recording</> : <><Mic size={15}/> Record from microphone</>}
      </button>
      <input ref={fileRef} type="file" accept=".wav,.mp3,.flac,.m4a,.ogg,.webm" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) void doUpload(f, f.name); e.target.value = '' }}/>
    </div>
    {recording && <p className="text-sm text-red-300 mt-2 animate-pulse">● Recording… speak clearly, 10+ seconds works best.</p>}
    {err && <p className="text-sm text-red-300 mt-2">{err}</p>}
    <p className="text-xs text-slate-500 mt-2">WAV, MP3, FLAC, M4A, OGG, WebM (mic). Original file is kept unchanged; a converted copy is used for cloning.</p>
  </div>
}
