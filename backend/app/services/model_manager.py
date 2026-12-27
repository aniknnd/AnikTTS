"""Real model downloads from the trusted catalog only (spec §3, §15).
File-by-file HF downloads so progress/cancel work between files. No scripts executed.
"""
import fnmatch, shutil, threading
from pathlib import Path
from ..config import STORAGE_DIR
from ..database import SessionLocal
from ..models.db_models import ModelRecord

JOBS: dict[str, dict] = {}
CANCEL = set()
MODELS_DIR = STORAGE_DIR / "models"

def _files(repo: str, patterns: list[str]):
    from huggingface_hub import HfApi
    info = HfApi().model_info(repo, files_metadata=True)
    out = []
    for s in info.siblings:
        name = s.rfilename
        if name in (".gitattributes", "README.md"): continue
        if any(fnmatch.fnmatch(name, p) or fnmatch.fnmatch(Path(name).name, p) for p in patterns):
            out.append((name, (s.size or 0)//1048576))
    return out

def disk_mb(path) -> float:
    p = Path(path)
    return round(sum(f.stat().st_size for f in p.rglob("*") if f.is_file())/1048576, 1) if p.exists() else 0.0

def install_job(model_id: str):
    db = SessionLocal()
    try:
        m = db.get(ModelRecord, model_id)
        if not m: return
        meta = m.metadata_json or {}
        repo, patterns = meta.get("hf_repo"), meta.get("include_patterns", ["*"])
        m.installation_status = "downloading"; db.commit()
        dest = MODELS_DIR / model_id; dest.mkdir(parents=True, exist_ok=True)
        job = JOBS[model_id] = dict(status="downloading", current_file="", downloaded_mb=0.0, total_mb=0.0, error=None)
        files = _files(repo, patterns)
        job["total_mb"] = float(sum(s for _, s in files))
        from huggingface_hub import hf_hub_download
        for rel, _sz in files:
            if model_id in CANCEL: raise RuntimeError("cancelled by user")
            job["current_file"] = rel
            hf_hub_download(repo_id=repo, filename=rel, local_dir=str(dest))
            job["downloaded_mb"] = disk_mb(dest)
        m.installation_status = "installed"; m.installation_path = str(dest); db.commit()
        job.update(status="installed", current_file="")
    except Exception as e:
        db = SessionLocal(); m = db.get(ModelRecord, model_id)
        msg = str(e)
        if m: m.installation_status = "failed"; db.commit()
        if model_id in JOBS: JOBS[model_id].update(status="failed", error=msg[:500])
    finally:
        CANCEL.discard(model_id); db.close()

def start_install(model_id: str) -> dict:
    db = SessionLocal(); m = db.get(ModelRecord, model_id); db.close()
    if not m: raise KeyError(model_id)
    if m.installation_status == "downloading": raise RuntimeError("already downloading")
    needed = (m.metadata_json or {}).get("download_size_mb", 0)
    free = shutil.disk_usage(STORAGE_DIR).free // 1048576
    if needed and free < needed * 1.15:
        raise RuntimeError(f"Not enough disk space: need ~{needed} MB, free {free} MB")
    threading.Thread(target=install_job, args=(model_id,), daemon=True).start()
    return dict(status="started", model_id=model_id)

def cancel_install(model_id: str):
    CANCEL.add(model_id)
    if model_id in JOBS: JOBS[model_id]["status"] = "cancelling"

def uninstall(model_id: str):
    db = SessionLocal(); m = db.get(ModelRecord, model_id)
    if not m: db.close(); raise KeyError(model_id)
    dest = (MODELS_DIR / model_id).resolve()
    if dest.parent != MODELS_DIR.resolve(): db.close(); raise RuntimeError("unsafe path")
    if dest.exists(): shutil.rmtree(dest)
    m.installation_status = "not_installed"; m.installation_path = None; db.commit(); db.close()
    JOBS.pop(model_id, None)
    from .engine_registry import unload
    unload(model_id)

def job_status(model_id: str) -> dict:
    return JOBS.get(model_id, dict(status="idle"))
