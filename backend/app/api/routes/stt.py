from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.db_models import ModelRecord, Recording, Transcription
from ...services import transcription_service
from ...services.transcription_service import to_srt

router = APIRouter(prefix="/stt", tags=["stt"])

class TranscribeReq(BaseModel):
    model_id: str; recording_id: int; language: str | None = None

@router.post("/transcribe")
def transcribe(body: TranscribeReq, db: Session = Depends(get_db)):
    m = db.get(ModelRecord, body.model_id)
    if not m or m.installation_status != "installed": raise HTTPException(409, "install an STT model first (Model Library)")
    rec = db.get(Recording, body.recording_id)
    if not rec: raise HTTPException(404, "recording not found — upload audio first")
    job_id = transcription_service.start(body.model_id, rec.file_path, body.language)
    return dict(job_id=job_id)

@router.get("/jobs/{job_id}")
def job(job_id: str):
    j = transcription_service.JOBS.get(job_id)
    if not j: raise HTTPException(404, "unknown job")
    return j

@router.get("/transcriptions")
def list_t(db: Session = Depends(get_db)):
    return [dict(id=t.id, model_id=t.model_id, text=t.text, language=t.language, created_at=str(t.created_at))
            for t in db.query(Transcription).order_by(Transcription.created_at.desc()).limit(50)]

@router.get("/transcriptions/{tid}/export")
def export(tid: int, fmt: str = "txt", db: Session = Depends(get_db)):
    t = db.get(Transcription, tid)
    if not t: raise HTTPException(404, "not found")
    segs = t.segments or []
    if fmt == "srt":
        body = to_srt(segs) if segs else t.text
        return Response(body, media_type="text/plain", headers={"Content-Disposition": f'attachment; filename="transcription-{tid}.srt"'})
    return Response(t.text or "", media_type="text/plain", headers={"Content-Disposition": f'attachment; filename="transcription-{tid}.txt"'})
