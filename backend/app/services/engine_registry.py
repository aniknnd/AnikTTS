"""Engine registry: one model loaded at a time (spec §14), honest device reporting."""
import threading
from pathlib import Path
from ..config import STORAGE_DIR
from .settings_store import resolve_device

_lock = threading.Lock()
_loaded: dict[str, object] = {}
_devices: dict[str, str] = {}

def model_dir(model_id: str) -> Path: return STORAGE_DIR / "models" / model_id

def get_engine(model_id: str):
    with _lock:
        if model_id in _loaded: return _loaded[model_id]
        for other in list(_loaded):  # avoid holding two large models
            try: _loaded[other].unload()
            except Exception: pass
            _loaded.pop(other, None); _devices.pop(other, None)
        from ..engines.tts.f5tts import F5TTSEngine, IndicF5Engine
        from ..engines.tts.chatterbox import ChatterboxEngine
        from ..engines.stt.faster_whisper import FasterWhisperEngine
        cls = {"f5-tts": F5TTSEngine, "indicf5": IndicF5Engine,
               "chatterbox-multilingual": ChatterboxEngine}.get(model_id)
        if cls is None:
            if model_id.startswith("faster-whisper"):
                size = model_id.replace("faster-whisper-", "")
                eng = FasterWhisperEngine(size)
            else: raise KeyError(f"no engine adapter for {model_id}")
        else: eng = cls()
        eng.load()
        _loaded[model_id] = eng
        _devices[model_id] = getattr(eng, "device_used", resolve_device())
        return eng

def unload(model_id: str):
    with _lock:
        eng = _loaded.pop(model_id, None); _devices.pop(model_id, None)
        if eng:
            try: eng.unload()
            except Exception: pass

def status(model_id: str) -> dict:
    return dict(loaded=model_id in _loaded, device=_devices.get(model_id))
