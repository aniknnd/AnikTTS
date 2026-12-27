"""F5-TTS / IndicF5 adapter (shared code, different checkpoints). Zero-shot cloning:
needs a reference clip AND its exact transcript."""
from pathlib import Path
from ...services.settings_store import resolve_device

# model_dir duplicated here to avoid a circular import with engine_registry
from ...config import STORAGE_DIR
def model_dir(model_id: str) -> Path: return STORAGE_DIR / "models" / model_id

class F5TTSEngine:
    model_id: str = "f5-tts"
    ckpt_rel: str = "F5TTS_v1_Base/model_1250000.safetensors"
    vocab_rel: str = "F5TTS_v1_Base/vocab.txt"
    languages = ["en", "zh"]

    def __init__(self):
        self._api = None; self.device_used = "cpu"

    def get_metadata(self): return dict(id=self.model_id)
    def get_supported_languages(self): return self.languages
    def supports_voice_cloning(self): return True
    def is_loaded(self): return self._api is not None

    def load(self):
        from f5_tts.api import F5TTS
        self.device_used = resolve_device()
        d = model_dir(self.model_id)
        ckpt, vocab = d / self.ckpt_rel, d / self.vocab_rel
        if not ckpt.exists(): raise FileNotFoundError(f"checkpoint missing: {ckpt}")
        self._api = F5TTS(ckpt_file=str(ckpt), vocab_file=str(vocab), device=self.device_used)
        return self

    def unload(self):
        self._api = None
        try:
            import gc, torch
            gc.collect()
            if torch.cuda.is_available(): torch.cuda.empty_cache()
        except Exception: pass

    def generate_speech(self, text, voice_ref=None, language="en", out_wav=None, **kw):
        if not self._api: self.load()
        if voice_ref is None: raise ValueError("F5-TTS requires a voice profile (reference audio + transcript)")
        ref_audio, ref_text = voice_ref["audio"], voice_ref["transcript"]
        speed = float(kw.get("speed", 1.0))
        self._api.infer(ref_file=str(ref_audio), ref_text=str(ref_text), gen_text=str(text),
                        file_wave_output=str(out_wav), speed=speed)
        return dict(path=str(out_wav), device=self.device_used)

class IndicF5Engine(F5TTSEngine):
    model_id = "indicf5"
    ckpt_rel = "model.safetensors"
    vocab_rel = "checkpoints/vocab.txt"
    languages = ["as","bn","gu","hi","kn","ml","mr","or","pa","ta","te"]
