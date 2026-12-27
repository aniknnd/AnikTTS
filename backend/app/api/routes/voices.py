import json, shutil
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ...database import get_db
from ...config import STORAGE_DIR
from ...models.db_models import VoiceProfile, Recording
from ...services.audio_processor import to_model_wav
from ...services.settings_store import get_settings

router = APIRouter(prefix="/voices", tags=["voices"])

class CreateProfile(BaseModel):
    name: str; model_id: str; recording_id: int; language: str = "en"
    transcript: str = ""          # required for F5-TTS / IndicF5 (exact words in the clip)
    consent: bool = False         # must be true: own voice or explicit permission (spec §13)
    denoise: bool = False

def _out(v): return dict(id=v.id, name=v.name, model_id=v.model_id, language=v.language,
                         reference_audio_path=v.reference_audio_path,
                         transcript=(v.profile_metadata or {}).get("transcript", ""),
                         created_at=str(v.created_at))

@router.get("")
def list_voices(db: Session = Depends(get_db)):
    return [_out(v) for v in db.query(VoiceProfile).order_by(VoiceProfile.created_at.desc()).all()]

@router.post("")
def create_voice(body: CreateProfile, db: Session = Depends(get_db)):
    if not body.consent: raise HTTPException(400, "Confirmation required: only clone your own voice or one you have explicit permission for.")
    if body.model_id in ("f5-tts", "indicf5") and not body.transcript.strip():
        raise HTTPException(400, f"{body.model_id} needs the exact transcript of the reference clip.")
    rec = db.get(Recording, body.recording_id)
    if not rec: raise HTTPException(404, "recording not found — upload audio first")
    name = body.name.strip()
    if not name: raise HTTPException(400, "profile name required")
    v = VoiceProfile(name=name, model_id=body.model_id, reference_audio_path="", language=body.language,
                     profile_metadata=dict(transcript=body.transcript.strip()))
    db.add(v); db.flush()
    dest = STORAGE_DIR/"voices"/str(v.id); dest.mkdir(parents=True, exist_ok=True)
    ref = dest/"ref.wav"
    to_model_wav(Path(rec.file_path), ref, denoise=bool(body.denoise) or bool(get_settings()["noise_reduction"]))
    v.reference_audio_path = str(ref)
    (dest/"meta.json").write_text(json.dumps(dict(name=name, model_id=body.model_id, language=body.language, transcript=body.transcript.strip()), indent=2))
    db.commit()
    return _out(v)

@router.patch("/{voice_id}")
def rename(voice_id: int, body: dict, db: Session = Depends(get_db)):
    v = db.get(VoiceProfile, voice_id)
    if not v: raise HTTPException(404, "not found")
    if body.get("name"): v.name = str(body["name"]).strip()
    db.commit(); return _out(v)

@router.delete("/{voice_id}")
def delete_voice(voice_id: int, db: Session = Depends(get_db)):
    v = db.get(VoiceProfile, voice_id)
    if not v: raise HTTPException(404, "not found")
    d = (STORAGE_DIR/"voices"/str(voice_id)).resolve()
    if d.exists() and (STORAGE_DIR/"voices").resolve() in d.parents: shutil.rmtree(d)
    db.delete(v); db.commit()
    return dict(status="deleted")
