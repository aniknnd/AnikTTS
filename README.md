# AnikTTS — Local AI Voice Cloning & Speech Studio

Fully local voice cloning + TTS + STT. No cloud APIs, no subscriptions.
Backend binds `127.0.0.1` only. Clone only your own voice, or one you have explicit permission for.

## Run (Phase 1)
```bash
# backend (Python 3.12 venv)
cd backend && python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000

# frontend (separate terminal)
cd frontend && npm install && npm run dev   # http://127.0.0.1:5173 (proxies /api)
```
See `DEVELOPMENT_REPORT.md` for status, verified facts, and next phases.
