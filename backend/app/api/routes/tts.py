from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.db_models import Generation, ModelRecord
from ...services import generation_service

router = APIRouter(prefix="/tts", tags=["tts"])

class GenerateReq(BaseModel):
    text: str; model_id: str; voice_profile_id: int | None = None
    language: str = "en"; speed: float = 1.0; exaggeration: float = 0.5

@router.post("/generate")
def generate(body: GenerateReq, db: Session = Depends(get_db)):
    if not body.text.strip(): raise HTTPException(400, "text is empty")
    m = db.get(ModelRecord, body.model_id)
    if not m: raise HTTPException(404, "model not in catalog")
    if m.installation_status != "installed": raise HTTPException(409, f"{body.model_id} is not installed — install it in the Model Library first")
    langs = (m.metadata_json or {}).get("supported_languages", [])
    if langs and body.language not in langs and not any(body.language in l for l in langs):
        raise HTTPException(400, f"{body.model_id} does not support language '{body.language}'. Supported: {langs}")
    if body.model_id in ("f5-tts", "indicf5") and not body.voice_profile_id:
        raise HTTPException(400, f"{body.model_id} needs a cloned voice profile (reference clip + transcript). Create one in Voice Cloning.")
    job_id = generation_service.start(body.model_id, body.voice_profile_id, body.text.strip(), body.language,
                                      dict(speed=body.speed, exaggeration=body.exaggeration))
    return dict(job_id=job_id)

@router.get("/jobs/{job_id}")
def job(job_id: str):
    j = generation_service.JOBS.get(job_id)
    if not j: raise HTTPException(404, "unknown job")
    return j

@router.get("/history")
def history(db: Session = Depends(get_db)):
    return [dict(id=g.id, model_id=g.model_id, voice_profile_id=g.voice_profile_id, input_text=g.input_text,
                 output_audio_path=g.output_audio_path, file=Path(g.output_audio_path).name if g.output_audio_path else None,
                 duration=g.duration, generation_time=g.generation_time, created_at=str(g.created_at))
            for g in db.query(Generation).order_by(Generation.created_at.desc()).limit(100)]
from pathlib import Path

@router.delete("/history/{gen_id}")
def delete_gen(gen_id: int, db: Session = Depends(get_db)):
    g = db.get(Generation, gen_id)
    if not g: raise HTTPException(404, "not found")
    if g.output_audio_path: Path(g.output_audio_path).unlink(missing_ok=True)
    db.delete(g); db.commit(); return dict(status="deleted")
