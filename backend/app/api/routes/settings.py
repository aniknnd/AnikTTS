from fastapi import APIRouter, HTTPException
from ...services.settings_store import get_settings, update_settings
router = APIRouter(tags=["settings"])
@router.get("/settings")
def get_s(): return get_settings()
@router.put("/settings")
def put_s(body: dict):
    try: return update_settings(body)
    except ValueError as e: raise HTTPException(400, str(e))
