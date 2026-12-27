from fastapi import APIRouter
from ...services.hardware_detector import detect
router = APIRouter(tags=["hardware"])
@router.get("/hardware")
def hardware(): return detect()
