from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import init_db
from .api.routes.dashboard import router as dashboard_router
from .api.routes.models import router as models_router
from .api.routes.hardware import router as hardware_router
from .api.routes.voices import router as voices_router
from .api.routes.tts import router as tts_router
from .api.routes.stt import router as stt_router
from .api.routes.audio import router as audio_router
from .api.routes.settings import router as settings_router

app = FastAPI(title="AnikTTS", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["*"])
for r in (dashboard_router, models_router, hardware_router, voices_router, tts_router, stt_router, audio_router, settings_router):
    app.include_router(r, prefix="/api")

@app.on_event("startup")
def _startup(): init_db()

@app.get("/api/health")
def health(): return dict(status="ok", service="AnikTTS", version="1.0.0")
