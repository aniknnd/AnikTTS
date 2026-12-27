"""Chatterbox Multilingual adapter. Zero-shot cloning via optional reference clip;
also works with the built-in default voice (no profile needed)."""
from pathlib import Path
import soundfile as sf
from ...config import STORAGE_DIR
from ...services.settings_store import resolve_device

class ChatterboxEngine:
    model_id = "chatterbox-multilingual"
    languages = ["ar","da","de","el","en","es","fi","fr","he","hi","it","ja","ko","ms","nl","no","pl","pt","ru","sv","sw","tr","zh"]

    def __init__(self): self._m = None; self.device_used = "cpu"
    def get_metadata(self): return dict(id=self.model_id)
    def get_supported_languages(self): return self.languages
    def supports_voice_cloning(self): return True
    def is_loaded(self): return self._m is not None

    def load(self):
        from chatterbox.tts import ChatterboxMultilingualTTS
        self.device_used = resolve_device()
        d = STORAGE_DIR / "models" / self.model_id
        try:
            self._m = ChatterboxMultilingualTTS.from_local(str(d), device=self.device_used)
        except TypeError:
            self._m = ChatterboxMultilingualTTS.from_local(str(d))
        return self

    def unload(self):
        self._m = None
        try:
            import gc, torch; gc.collect()
            if torch.cuda.is_available(): torch.cuda.empty_cache()
        except Exception: pass

    def generate_speech(self, text, voice_ref=None, language="en", out_wav=None, **kw):
        if not self._m: self.load()
        args = dict(language_id=language, exaggeration=float(kw.get("exaggeration", 0.5)))
        if voice_ref: args["audio_prompt_path"] = str(voice_ref["audio"])
        wav = self._m.generate(str(text), **args)
        import torch
        data = wav.squeeze().detach().cpu().numpy() if hasattr(wav, "detach") else wav
        sf.write(str(out_wav), data, self._m.sr)
        return dict(path=str(out_wav), device=self.device_used)
