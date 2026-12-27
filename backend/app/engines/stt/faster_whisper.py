"""Faster-Whisper STT adapter. Device is reported honestly: CTranslate2 wheels
here run on CPU (int8); CUDA/ROCm is only used if the installed build supports it."""
from pathlib import Path
from ...config import STORAGE_DIR
from ...services.settings_store import get_settings

class FasterWhisperEngine:
    def __init__(self, size: str):
        self.size = size; self.model_id = f"faster-whisper-{size}"
        self._m = None; self.device_used = "cpu"

    def get_metadata(self): return dict(id=self.model_id)
    def is_loaded(self): return self._m is not None

    def load(self):
        from faster_whisper import WhisperModel
        local = STORAGE_DIR / "models" / self.model_id
        path = str(local) if (local / "model.bin").exists() else self.size
        want_gpu = get_settings()["device"] in ("auto", "cuda", "rocm")
        device, compute = "cpu", "int8"
        if want_gpu:
            try:
                import torch
                if torch.cuda.is_available():
                    device, compute = "cuda", "float16"
            except Exception: pass
        try:
            self._m = WhisperModel(path, device=device, compute_type=compute)
            self.device_used = device
        except Exception:
            self._m = WhisperModel(path, device="cpu", compute_type="int8"); self.device_used = "cpu"
        return self

    def unload(self): self._m = None

    def transcribe(self, audio: Path, language: str | None = None) -> dict:
        if not self._m: self.load()
        segments, info = self._m.transcribe(str(audio), language=language or None, vad_filter=True)
        segs = [dict(start=round(s.start, 2), end=round(s.end, 2), text=s.text.strip()) for s in segments]
        return dict(text=" ".join(s["text"] for s in segs).strip(), segments=segs,
                    language=info.language, device=self.device_used)
