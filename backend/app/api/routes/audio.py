import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from ...database import get_db
from ...config import STORAGE_DIR
from ...models.db_models import Recording
from ...services.audio_processor import ALLOWED_EXT, probe, to_mp3
from ...services.settings_store import get_settings

router = APIRouter(prefix="/audio", tags=["audio"])
KINDS = {"generated": STORAGE_DIR/"generated", "recordings": STORAGE_DIR/"recordings", "voices": STORAGE_DIR/"voices"}

def save_recording(db: Session, upload: UploadFile) -> dict:
    s = get_settings()
    ext = Path(upload.filename or "").suffix.lower()
    if ext not in ALLOWED_EXT: raise HTTPException(415, f"Unsupported format {ext}. Allowed: {sorted(ALLOWED_EXT)}")
    data = upload.file.read()
    if len(data) > s["max_upload_mb"] * 1048576: raise HTTPException(413, f"File exceeds {s['max_upload_mb']} MB limit")
    if not data: raise HTTPException(400, "Empty file")
    d = STORAGE_DIR/"recordings"; d.mkdir(parents=True, exist_ok=True)
    path = d / f"rec-{uuid.uuid4().hex[:12]}{ext}"
    path.write_bytes(data)
    try: meta = probe(path)
    except Exception as e:
        path.unlink(missing_ok=True); raise HTTPException(422, f"Invalid/corrupted audio: {str(e)[:200]}")
    if meta["duration"] > s["max_recording_seconds"]:
        path.unlink(missing_ok=True); raise HTTPException(413, f"Recording longer than {s['max_recording_seconds']}s limit")
    r = Recording(filename=upload.filename or path.name, file_path=str(path), duration=meta["duration"], format=ext.lstrip("."))
    db.add(r); db.commit()
    return dict(id=r.id, filename=r.filename, path=str(path), **meta)

@router.post("/upload")
async def upload(file: UploadFile = File(...), db: Session = Depends(get_db)):
    return save_recording(db, file)

@router.get("/recordings")
def recordings(db: Session = Depends(get_db)):
    return [dict(id=r.id, filename=r.filename, file_path=r.file_path, duration=r.duration, format=r.format, created_at=str(r.created_at)) for r in db.query(Recording).order_by(Recording.created_at.desc()).limit(100)]

@router.get("/files/{kind}/{name:path}")
def serve(kind: str, name: str):
    if kind not in KINDS: raise HTTPException(404, "unknown kind")
    p = (KINDS[kind] / name).resolve()
    base = KINDS[kind].resolve()
    if base not in p.parents and p != base: raise HTTPException(403, "path traversal blocked")
    # voice refs live under voices/<id>/ref.wav — allow one level of subdir
    if not p.exists():
        hits = list(base.rglob(name))
        if not hits: raise HTTPException(404, "file not found")
        p = hits[0]
    return FileResponse(p)

@router.get("/generated/{name}/mp3")
def mp3(name: str):
    src = (STORAGE_DIR/"generated"/name).resolve()
    if STORAGE_DIR.resolve() not in src.parents or not src.exists(): raise HTTPException(404, "not found")
    if src.suffix != ".wav": raise HTTPException(400, "wav only")
    out = src.with_suffix(".mp3")
    if not out.exists(): to_mp3(src, out)
    return FileResponse(out, media_type="audio/mpeg", filename=out.name)
