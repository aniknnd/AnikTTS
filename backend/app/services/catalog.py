"""Trusted, versioned, local model catalog (spec §3, §15.9).

License/language/size facts verified against upstream repos (Dec 2026):
- Chatterbox (Resemble AI): MIT; Multilingual = 23 languages, NO Bengali
  (Bengali is an open upstream feature request, issue #247).
- F5-TTS (SWivid): MIT code; base model English/Chinese.
- IndicF5 (AI4Bharat): F5-TTS fine-tune for 11 Indic languages incl. Bengali.
  License of weights must be re-verified in-repo before redistribution.
- Faster-Whisper (SYSTRAN): MIT; Whisper (OpenAI): MIT.
Sizes are approximate download sizes and must be confirmed at install time (Phase 2).
"""
from ..models.db_models import ModelRecord

CATALOG = [
 dict(id="chatterbox-multilingual", name="Chatterbox Multilingual", model_type="tts",
   repository="https://github.com/resemble-ai/chatterbox", version="multilingual",
   license="MIT", metadata_json=dict(
     description="Resemble AI zero-shot voice cloning + expressive TTS, 23 languages, built-in watermarking.",
     supported_languages=["ar","da","de","el","en","es","fi","fr","he","hi","it","ja","ko","ms","nl","no","pl","pt","ru","sv","sw","tr","zh"],
     supports_bengali=False, voice_cloning=True, persistent_profile=False,
     ref_audio_seconds="~10s reference clip (zero-shot)", size_mb=3500, download_size_mb=3500,
     hardware="CPU ok; GPU strongly recommended", gpu=["cuda","rocm","cpu"],
     docs_url="https://github.com/resemble-ai/chatterbox", hf_repo="ResembleAI/chatterbox")),
 dict(id="f5-tts", name="F5-TTS", model_type="tts",
   repository="https://github.com/SWivid/F5-TTS", version="1.0",
   license="MIT (code); verify model weights license upstream", metadata_json=dict(
     description="Flow-matching zero-shot TTS. Base model: English (+ Chinese). Voice cloning from a short reference clip + transcript.",
     supported_languages=["en","zh"], supports_bengali=False, voice_cloning=True, persistent_profile=False,
     ref_audio_seconds="~10-15s reference clip + exact transcript", size_mb=1200, download_size_mb=1200,
     hardware="CPU ok (slow); GPU recommended", gpu=["cuda","rocm","cpu"],
     docs_url="https://github.com/SWivid/F5-TTS", hf_repo="SWivid/F5-TTS")),
 dict(id="indicf5", name="IndicF5", model_type="tts",
   repository="https://github.com/AI4Bharat/IndicF5", version="1.0",
   license="Verify in repo before redistribution (F5-TTS-derived)", metadata_json=dict(
     description="AI4Bharat F5-TTS fine-tune for 11 Indic languages incl. Bengali. Zero-shot cloning from reference audio.",
     supported_languages=["as","bn","gu","hi","kn","ml","mr","or","pa","ta","te"],
     supports_bengali=True, voice_cloning=True, persistent_profile=False,
     ref_audio_seconds="short reference clip + transcript", size_mb=1200, download_size_mb=1200,
     hardware="CPU ok (slow); GPU recommended", gpu=["cuda","rocm","cpu"],
     docs_url="https://github.com/AI4Bharat/IndicF5", hf_repo="ai4bharat/IndicF5")),
 dict(id="faster-whisper-large-v3", name="Faster-Whisper large-v3", model_type="stt",
   repository="https://github.com/SYSTRAN/faster-whisper", version="large-v3",
   license="MIT", metadata_json=dict(
     description="CTranslate2 Whisper large-v3. ~4x faster than OpenAI Whisper, low memory. Supports ~99 languages incl. Bengali.",
     supported_languages=["~99 incl. bn, en, hi"], supports_bengali=True, voice_cloning=False, persistent_profile=False,
     ref_audio_seconds=None, size_mb=3200, download_size_mb=3200,
     hardware="CPU int8 ok; GPU best", gpu=["cuda","rocm-as-hip-via-ctranslate2 (verify)","cpu"],
     docs_url="https://github.com/SYSTRAN/faster-whisper", hf_repo="Systran/faster-whisper-large-v3")),
 dict(id="faster-whisper-small", name="Faster-Whisper small", model_type="stt",
   repository="https://github.com/SYSTRAN/faster-whisper", version="small",
   license="MIT", metadata_json=dict(
     description="Lightweight multilingual STT for CPU-first machines. Lower accuracy than large-v3, esp. on noisy Indic audio.",
     supported_languages=["~99 incl. bn, en, hi"], supports_bengali=True, voice_cloning=False, persistent_profile=False,
     ref_audio_seconds=None, size_mb=500, download_size_mb=500,
     hardware="CPU-friendly", gpu=["cuda","cpu"],
     docs_url="https://github.com/SYSTRAN/faster-whisper", hf_repo="Systran/faster-whisper-small")),
]

PATTERNS = {
    "chatterbox-multilingual": ["*.safetensors", "*.pt", "*.json"],
    "f5-tts": ["F5TTS_v1_Base/*"],
    "indicf5": ["model.safetensors", "config.json", "checkpoints/vocab.txt"],
    "faster-whisper-large-v3": ["config.json", "model.bin", "preprocessor_config.json", "tokenizer.json", "vocabulary.json"],
    "faster-whisper-small": ["config.json", "model.bin", "tokenizer.json", "vocabulary.txt"],
}

def seed_catalog(db):
    for entry in CATALOG:
        entry = {**entry, "metadata_json": {**(entry.get("metadata_json") or {}),
                                             "include_patterns": PATTERNS.get(entry["id"], ["*"])}}
        existing = db.get(ModelRecord, entry["id"])
        if not existing:
            db.add(ModelRecord(**entry))
        else:
            existing.metadata_json = entry["metadata_json"]
    db.commit()
