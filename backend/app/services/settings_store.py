import json
from pathlib import Path
from ..config import STORAGE_DIR

FILE = STORAGE_DIR / "settings.json"
DEFAULTS = dict(device="auto", max_upload_mb=50, max_recording_seconds=600, noise_reduction=False)

def get_settings() -> dict:
    if FILE.exists():
        try: return {**DEFAULTS, **json.loads(FILE.read_text())}
        except Exception: pass
    return dict(DEFAULTS)

def update_settings(patch: dict) -> dict:
    cur = get_settings()
    if "device" in patch and patch["device"] not in ("auto", "cpu", "rocm", "cuda"):
        raise ValueError("device must be auto|cpu|rocm|cuda")
    for k in ("max_upload_mb", "max_recording_seconds", "noise_reduction"):
        if k in patch: cur[k] = patch[k]
    if "device" in patch: cur["device"] = patch["device"]
    FILE.write_text(json.dumps(cur, indent=2))
    return cur

def resolve_device() -> str:
    """Return 'cpu' or 'cuda'(ROCm exposes CUDA API) based on settings + actual torch."""
    pref = get_settings()["device"]
    if pref == "cpu": return "cpu"
    try:
        import torch
        if torch.cuda.is_available(): return "cuda"
    except Exception: pass
    return "cpu"
