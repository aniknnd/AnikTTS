"""TTS generation jobs: sentence chunking, engine call in a worker thread,
progress polling, WAV assembly, history. Input text is never lost on failure."""
import re, threading, time, uuid
from pathlib import Path
from ..config import STORAGE_DIR
from ..database import SessionLocal
from ..models.db_models import Generation, VoiceProfile
from .audio_processor import concat_wavs, probe
from .engine_registry import get_engine

JOBS: dict[str, dict] = {}

def chunk_text(text: str, max_chars: int = 400) -> list[str]:
    parts = re.split(r"(?<=[.!?।॥])\s+", text.strip())
    chunks, cur = [], ""
    for p in parts:
        if len(cur) + len(p) + 1 <= max_chars: cur = f"{cur} {p}".strip()
        else:
            if cur: chunks.append(cur)
            cur = p
    if cur: chunks.append(cur)
    return [c for c in chunks if c.strip()]

def _run(job_id: str, model_id: str, voice_id, text: str, language: str, params: dict):
    job = JOBS[job_id]; t0 = time.time()
    db = SessionLocal()
    try:
        job.update(status="running", progress=0.05)
        eng = get_engine(model_id)
        job["device"] = getattr(eng, "device_used", "cpu")
        voice_ref = None
        if voice_id:
            v = db.get(VoiceProfile, voice_id)
            if not v: raise ValueError("voice profile not found")
            if v.model_id != model_id: raise ValueError(f"profile '{v.name}' belongs to model {v.model_id}, not {model_id}")
            voice_ref = dict(audio=Path(v.reference_audio_path), transcript=(v.profile_metadata or {}).get("transcript", ""))
        chunks = chunk_text(text)
        tmpdir = STORAGE_DIR / "generated" / ".tmp"; tmpdir.mkdir(parents=True, exist_ok=True)
        wavs = []
        for i, c in enumerate(chunks):
            out = tmpdir / f"{job_id}-{i}.wav"
            eng.generate_speech(c, voice_ref=voice_ref, language=language, out_wav=out, **params)
            wavs.append(out)
            job["progress"] = 0.1 + 0.85 * (i + 1) / max(1, len(chunks))
        fname = f"gen-{uuid.uuid4().hex[:12]}.wav"
        final = STORAGE_DIR / "generated" / fname
        concat_wavs(wavs, final)
        for w in wavs: w.unlink(missing_ok=True)
        dur = probe(final)["duration"]
        g = Generation(model_id=model_id, voice_profile_id=int(voice_id) if voice_id else None,
                       input_text=text, output_audio_path=str(final), duration=dur,
                       generation_time=round(time.time() - t0, 2))
        db.add(g); db.commit()
        job.update(status="done", progress=1.0, generation_id=g.id, file=fname, duration=dur,
                   elapsed=round(time.time() - t0, 2))
    except Exception as e:
        job.update(status="failed", error=str(e)[:600])
    finally:
        db.close()

def start(model_id, voice_id, text, language, params) -> str:
    job_id = uuid.uuid4().hex[:12]
    JOBS[job_id] = dict(status="queued", progress=0.0, error=None, text=text)
    threading.Thread(target=_run, args=(job_id, model_id, voice_id, text, language, params or {}), daemon=True).start()
    return job_id
