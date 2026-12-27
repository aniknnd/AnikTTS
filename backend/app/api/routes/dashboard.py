from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.db_models import ModelRecord, VoiceProfile, Generation
from ...services.hardware_detector import detect
from ...config import STORAGE_DIR

router = APIRouter(tags=["dashboard"])

def _dir_mb(p):
    try: return round(sum(f.stat().st_size for f in Path(p).rglob("*") if f.is_file())/1048576, 1)
    except Exception: return 0.0
from pathlib import Path

@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db)):
    models = db.query(ModelRecord).all()
    return dict(
        installed_tts=sum(1 for m in models if m.model_type=="tts" and m.installation_status=="installed"),
        installed_stt=sum(1 for m in models if m.model_type=="stt" and m.installation_status=="installed"),
        catalog_tts=sum(1 for m in models if m.model_type=="tts"),
        catalog_stt=sum(1 for m in models if m.model_type=="stt"),
        voice_profiles=db.query(VoiceProfile).count(),
        generations=db.query(Generation).count(),
        recent_generations=[dict(id=g.id, text=(g.input_text or "")[:80], file=Path(g.output_audio_path).name if g.output_audio_path else None, model_id=g.model_id, created_at=str(g.created_at)) for g in db.query(Generation).order_by(Generation.created_at.desc()).limit(5)],
        models_disk_mb=_dir_mb(STORAGE_DIR/"models"),
        hardware=detect(),
    )
