"""Real hardware detection. Never assumes CUDA (spec §8).
AMD path: rocm-smi + /sys/class/drm. NVIDIA path: nvidia-smi. PyTorch optional.
"""
import shutil, subprocess, platform, os
from pathlib import Path
import psutil

def _run(cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=8).stdout
    except Exception:
        return ""

def _amd_gpus():
    gpus = []
    sysdrm = Path("/sys/class/drm")
    if sysdrm.exists():
        for card in sorted(sysdrm.glob("card[0-9]*")):
            vendor = (card / "device" / "vendor")
            if not vendor.exists() or vendor.read_text().strip() != "0x1002":
                continue
            name = ""
            p = card / "device" / "device"
            dev_id = p.read_text().strip() if p.exists() else "unknown"
            total = used = None
            mem = card / "device" / "mem_info_vram_total"
            memu = card / "device" / "mem_info_vram_used"
            if mem.exists(): total = int(mem.read_text())
            if memu.exists(): used = int(memu.read_text())
            gpus.append(dict(vendor="AMD", device_id=dev_id, name=f"AMD GPU {dev_id}",
                             vram_total_mb=total//1048576 if total else None,
                             vram_used_mb=used//1048576 if used else None, backend="rocm"))
    if not gpus and shutil.which("rocm-smi"):
        out = _run(["rocm-smi", "--showmeminfo", "vram"])
        total = None
        for line in out.splitlines():
            if "VRAM Total" in line:
                try: total = int(line.rsplit(":",1)[1].strip().split()[0])//1048576
                except Exception: pass
        if total: gpus.append(dict(vendor="AMD", name="AMD GPU (rocm-smi)", vram_total_mb=total, backend="rocm"))
    return gpus

def _nvidia_gpus():
    if not shutil.which("nvidia-smi"): return []
    out = _run(["nvidia-smi", "--query-gpu=name,memory.total,memory.used", "--format=csv,noheader,nounits"])
    gpus = []
    for line in out.splitlines():
        parts = [p.strip() for p in line.split(",")]
        if len(parts) == 3:
            gpus.append(dict(vendor="NVIDIA", name=parts[0], vram_total_mb=int(parts[1]), vram_used_mb=int(parts[2]), backend="cuda"))
    return gpus

def detect():
    torch_info = {"installed": False}
    try:
        import torch
        torch_info = dict(installed=True, version=torch.__version__,
            cuda_available=bool(torch.cuda.is_available()),
            hip=getattr(torch.version, "hip", None),
            mps_available=bool(getattr(torch.backends, "mps", None) and torch.backends.mps.is_available()),
            device_count=torch.cuda.device_count() if torch.cuda.is_available() else 0)
    except Exception as e:
        torch_info["error"] = f"{type(e).__name__}: {e}"
    disk = psutil.disk_usage("/")
    vm = psutil.virtual_memory()
    return dict(
        cpu=dict(platform=platform.processor() or platform.machine(), arch=platform.machine(),
                 physical_cores=psutil.cpu_count(logical=False), logical_cores=psutil.cpu_count(logical=True),
                 freq_mhz=psutil.cpu_freq().current if psutil.cpu_freq() else None),
        ram_total_mb=vm.total//1048576, ram_available_mb=vm.available//1048576,
        ram_percent=vm.percent,
        disk=dict(path="/", total_gb=round(disk.total/1e9,1), free_gb=round(disk.free/1e9,1), used_percent=round(disk.percent,1)),
        gpus=_amd_gpus() + _nvidia_gpus(),
        torch=torch_info,
        python=platform.python_version(),
        os=f"{platform.system()} {platform.release()}",
        ffmpeg=bool(shutil.which("ffmpeg")),
    )
