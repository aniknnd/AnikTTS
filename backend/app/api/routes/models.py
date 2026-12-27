from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.db_models import ModelRecord
from ...services import model_manager
from ...services.engine_registry import status as engine_status

router = APIRouter(prefix="/models", tags=["models"])

def _out(m):
    return dict(id=m.id, name=m.name, model_type=m.model_type, repository=m.repository, version=m.version,
                license=m.license, installation_status=m.installation_status, installation_path=m.installation_path,
                metadata=m.metadata_json or {}, created_at=str(m.created_at),
                engine=engine_status(m.id), job=model_manager.job_status(m.id),
                disk_mb=model_manager.disk_mb(m.installation_path) if m.installation_path else 0.0)

@router.get("")
def list_models(model_type: str | None = None, db: Session = Depends(get_db)):
    q = db.query(ModelRecord)
    if model_type: q = q.filter(ModelRecord.model_type == model_type)
    return [_out(m) for m in q.all()]

@router.get("/{model_id}")
def get_model(model_id: str, db: Session = Depends(get_db)):
    m = db.get(ModelRecord, model_id)
    if not m: raise HTTPException(404, "Model not in catalog")
    return _out(m)

@router.post("/{model_id}/install")
def install(model_id: str):
    try: return model_manager.start_install(model_id)
    except KeyError: raise HTTPException(404, "Model not in catalog")
    except RuntimeError as e: raise HTTPException(400, str(e))

@router.post("/{model_id}/cancel")
def cancel(model_id: str):
    model_manager.cancel_install(model_id); return dict(status="cancelling")

@router.delete("/{model_id}")
def uninstall(model_id: str):
    try: model_manager.uninstall(model_id); return dict(status="uninstalled")
    except KeyError: raise HTTPException(404, "Model not in catalog")
    except RuntimeError as e: raise HTTPException(400, str(e))
