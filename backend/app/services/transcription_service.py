import threading, uuid
from pathlib import Path
from ..config import STORAGE_DIR
from ..database import SessionLocal
from ..models.db_models import Transcription
from .engine_registry import get_engine

JOBS: dict[str, dict] = {}

def _fmt_ts(s: float) -> str:
    h, rem = divmod(int(s), 3600); m, sec = divmod(rem, 60)
    return f"{h:02d}:{m:02d}:{sec:02d},{int((s-int(s))*1000):03d}"

def to_srt(segments: list[dict]) -> str:
    return "\n\n".join(f"{i+1}\n{_fmt_ts(s['start'])} --> {_fmt_ts(s['end'])}\n{s['text']}" for i, s in enumerate(segments)) + "\n"

def _run(job_id, model_id, audio_path, language):
    job = JOBS[job_id]; db = SessionLocal()
    try:
        job["status"] = "running"; job["progress"] = 0.2
        eng = get_engine(model_id)
        r = eng.transcribe(Path(audio_path), language=language)
        t = Transcription(model_id=model_id, source_path=str(audio_path), text=r["text"], segments=r["segments"], language=r.get("language"))
        db.add(t); db.commit()
        job.update(status="done", progress=1.0, transcription_id=t.id, text=r["text"],
                   segments=r["segments"], language=r.get("language"), device=r.get("device"))
    except Exception as e:
        job.update(status="failed", error=str(e)[:600])
    finally: db.close()

def start(model_id, audio_path, language) -> str:
    job_id = uuid.uuid4().hex[:12]
    JOBS[job_id] = dict(status="queued", progress=0.0, error=None)
    threading.Thread(target=_run, args=(job_id, model_id, str(audio_path), language), daemon=True).start()
    return job_id
