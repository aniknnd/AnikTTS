from pathlib import Path
from pydantic_settings import BaseSettings

BASE_DIR = Path(__file__).resolve().parent.parent  # backend/
STORAGE_DIR = BASE_DIR / "storage"

class Settings(BaseSettings):
    app_name: str = "AnikTTS"
    host: str = "127.0.0.1"  # local-first: never bind publicly by default
    port: int = 8000
    database_url: str = f"sqlite:///{BASE_DIR / 'aniktts.db'}"
    storage_dir: Path = STORAGE_DIR
    max_upload_mb: int = 50
    max_recording_seconds: int = 600
    class Config:
        env_prefix = "ANIKTTS_"

settings = Settings()
for d in ("models", "voices", "generated", "recordings"):
    (STORAGE_DIR / d).mkdir(parents=True, exist_ok=True)
