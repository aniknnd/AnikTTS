# AnikTTS — Development Report (Phase 1: Foundation)

Date: 2026-12-27 · Machine: Ubuntu, i7-14700K (20c/28t), 30 GB RAM, AMD RX 9060 XT 16 GB (ROCm), 769 GB disk free, ffmpeg 8.0.

## Environment inspected (verified, not assumed)
- `python3` on PATH = 3.14 (no pip/torch) → project uses `~/.local/bin/python3.12` (3.12.16) venv. System python3.14 must NOT be used (torch wheels lag).
- Node v26.15 / npm 11.21. `rocm-smi` present; `/sys/class/drm/card1` VRAM total 16,304 MB detected via sysfs.
- **PyTorch NOT installed** — deliberately deferred to Phase 2 spike (see Known issues).

## Files created
Backend (`backend/app/`): `main.py`, `config.py` (127.0.0.1 default, upload caps), `database.py`,
`models/db_models.py` (models, voice_profiles, generations, transcriptions, recordings — files on disk, paths in DB),
`services/catalog.py` (trusted versioned catalog + seeding), `services/hardware_detector.py`,
`engines/base.py` (abstract TTS/STT interfaces, spec §10),
`api/routes/{dashboard,models,hardware,stubs}.py` (stubs = real DB lists + honest 501s for later phases).
Storage skeleton: `backend/storage/{models,voices,generated,recordings}/`.
Frontend (`frontend/src/`): `App.tsx` (sidebar §12), `pages/{Dashboard,ModelLibrary,Placeholder}.tsx`
(clone/studio/transcribe/profiles/history/settings pages with phase notes), `components/ui.tsx`
(shadcn-style Card/Badge), `services/api.ts`, `stores/appStore.ts` (zustand), `types/index.ts`.
`README.md`, `.gitignore`, `DEVELOPMENT_REPORT.md` (this file).

## Features implemented (Phase 1, all tested live)
- FastAPI backend on 127.0.0.1:8000, CORS locked to dev frontend, `/api/health`.
- SQLite via SQLAlchemy; catalog auto-seeded on startup; tables verified in `backend/aniktts.db`.
- **Hardware detection (real):** CPU cores/threads, RAM, disk, ffmpeg presence, PyTorch presence,
  AMD GPUs via `/sys/class/drm` sysfs (+ `rocm-smi` fallback), NVIDIA via `nvidia-smi`. Live result on
  this machine: AMD `0x7590` (RX 9060 XT), 16,304 MB VRAM, backend=`rocm`. No CUDA assumption anywhere.
- Dashboard API + UI: installed/catalog counts, voice-profile & generation counts, model disk usage,
  recent history, hardware card, quick actions. Auto-refresh 5 s. Backend-down state shows the run command.
- Model Library: catalog browsable/filterable (All/TTS/STT) with per-model card (license, size,
  languages, cloning support, Bengali badge, hardware/GPU, repo link). Install button returns the real
  Phase-2 message — **no fake installs** (`POST /api/models/{id}/install` → HTTP 501, verified).

## Model catalog (verified Dec 2026 against upstream)
| Model | Type | Cloning | Bengali | License | Size (≈) |
|---|---|---|---|---|---|
| Chatterbox Multilingual (Resemble AI) | TTS | zero-shot | **No** (23 langs; Bengali = open issue #247 upstream) | MIT | ~3.5 GB |
| F5-TTS (SWivid) | TTS | zero-shot | No (en/zh base) | MIT code; verify weights | ~1.2 GB |
| IndicF5 (AI4Bharat) | TTS | zero-shot | **Yes** (11 Indic langs) | Verify in repo before redistribution | ~1.2 GB |
| Faster-Whisper large-v3 | STT | n/a | Yes (~99 langs) | MIT | ~3.2 GB |
| Faster-Whisper small | STT | n/a | Yes | MIT | ~0.5 GB |

Sizes are approximate and will be confirmed at download time (Phase 2 integrity checks).

## Commands
```bash
# backend
cd AnikTTS/backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
# frontend
cd AnikTTS/frontend && npm run dev        # http://127.0.0.1:5173
# production build (verified passing: tsc + vite)
cd AnikTTS/frontend && npm run build
```
Currently running for verification: backend `:8000`, frontend `:5173` (logs in `/tmp/opencode/vf*.log`).

## Dependencies installed
Backend venv (py3.12): fastapi 0.168.5, uvicorn, pydantic, pydantic-settings, sqlalchemy 2, psutil, python-multipart.
Frontend: react 19, vite 6, tailwindcss 4 (@tailwindcss/vite), lucide-react, zustand 5, @tanstack/react-query 5, typescript 5. (`npm install-scripts approve esbuild` was required on npm 11 — done.)

## Known issues / risks
1. **AMD ROCm + PyTorch is THE critical unknown.** Plain `pip install torch` = CUDA build, useless on
   RX 9060 XT (RDNA4, gfx1200). Phase 2 must spike the ROCm wheel index and confirm `torch.cuda.is_available()`
   (ROCm exposes the CUDA API) + a tiny matmul on `cuda` device before committing to GPU paths. CPU fallback
   is the safety net and must stay first-class.
2. Faster-Whisper on AMD: CTranslate2 ROCm support is limited — likely CPU int8 there too. Honest device
   reporting (spec §8) applies: never claim GPU when on CPU.
3. IndicF5/F5-TTS weight licenses need a repo re-check before any redistribution (noted in catalog).
4. shadcn/ui: Phase 1 uses hand-written shadcn-style primitives (Card/Badge) rather than CLI-generated
   components (Radix deps deferred); swap in real shadcn components during Phase 7 polish if wanted.
5. `on_event("startup")` is deprecated in favour of lifespan handlers — migrate in Phase 2 cleanup.
6. esbuild postinstall was blocked by npm 11 policy; approved. Fresh clones need the same step (or use pnpm).

## Next phase (Phase 2 — Model Library installs)
1. ROCm torch spike on this machine (go/no-go for GPU).
2. `model_downloader` service: disk-space check → download from catalog repo/HF with SSE progress,
   cancel/retry, checksum/size verification, path-traversal-safe extraction, register in DB.
3. Uninstall + integrity re-verify; Settings UI (device override, storage path).
STOP here per spec §17 — awaiting go-ahead.
