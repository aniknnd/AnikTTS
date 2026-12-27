"""Audio probing / conversion via soundfile + ffmpeg. Originals are never modified."""
import math, shutil, subprocess
from pathlib import Path
import numpy as np
import soundfile as sf

ALLOWED_EXT = {".wav", ".mp3", ".flac", ".m4a", ".ogg", ".webm"}

def probe(path: Path) -> dict:
    info = sf.info(str(path))
    db_level = None
    try:
        data, _ = sf.read(str(path), always_2d=False)
        rms = float(np.sqrt(np.mean(np.square(np.asarray(data, dtype="float64"))))) if np.size(data) else 0.0
        db_level = round(20 * math.log10(rms), 1) if rms > 0 else -120.0
    except Exception:
        pass
    warnings = []
    if info.duration and info.duration < 3: warnings.append("Recording is very short (<3s) — cloning quality will suffer; 10s+ of clean speech is best.")
    if db_level is not None and db_level < -45: warnings.append(f"Very quiet recording ({db_level} dBFS RMS) — speak closer to the mic.")
    if db_level is not None and db_level > -8: warnings.append(f"Very loud / clipping risk ({db_level} dBFS RMS).")
    return dict(duration=round(info.duration or 0, 2), sample_rate=info.samplerate, channels=info.channels,
                format=info.format, rms_dbfs=db_level, warnings=warnings,
                size_mb=round(Path(path).stat().st_size/1048576, 2))

def to_model_wav(src: Path, dst: Path, sample_rate: int = 24000, normalize: bool = True, denoise: bool = False) -> Path:
    if not shutil.which("ffmpeg"): raise RuntimeError("ffmpeg not found on PATH")
    dst.parent.mkdir(parents=True, exist_ok=True)
    filt = "highpass=f=80"
    if denoise: filt += ",afftdn=nf=-25"
    if normalize: filt += ",loudnorm=I=-16:TP=-1.5:LRA=11"
    r = subprocess.run(["ffmpeg", "-y", "-i", str(src), "-af", filt, "-ar", str(sample_rate), "-ac", "1", str(dst)],
                       capture_output=True, text=True, timeout=300)
    if r.returncode != 0: raise RuntimeError(f"ffmpeg conversion failed: {r.stderr[-500:]}")
    return dst

def concat_wavs(parts: list[Path], out: Path) -> Path:
    chunks, sr = [], None
    for p in parts:
        d, s = sf.read(str(p))
        if sr is None: sr = s
        elif s != sr: raise RuntimeError("sample rate mismatch between chunks")
        chunks.append(d)
    sf.write(str(out), np.concatenate(chunks) if chunks else np.zeros(0), sr or 24000)
    return out

def to_mp3(src_wav: Path, dst: Path) -> Path:
    dst.parent.mkdir(parents=True, exist_ok=True)
    r = subprocess.run(["ffmpeg", "-y", "-i", str(src_wav), "-codec:a", "libmp3lame", "-q:a", "2", str(dst)],
                       capture_output=True, text=True, timeout=300)
    if r.returncode != 0: raise RuntimeError(f"mp3 export failed: {r.stderr[-400:]}")
    return dst
