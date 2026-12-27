"""End-to-end smoke test against the running API (127.0.0.1:8000).
Usage: .venv/bin/python e2e_test.py [path/to/reference.wav] [transcript]"""
import sys, time, json, urllib.request, uuid
from pathlib import Path

BASE = "http://127.0.0.1:8000/api"
def req(method, path, body=None, form=None):
    if form is not None:
        import mimetypes, io
        boundary = "----" + uuid.uuid4().hex
        data = io.BytesIO()
        for k, (fname, content, ctype) in form.items():
            data.write(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{k}\"; filename=\"{fname}\"\r\nContent-Type: {ctype}\r\n\r\n".encode()); data.write(content); data.write(b"\r\n")
        data.write(f"--{boundary}--\r\n".encode())
        r = urllib.request.Request(BASE+path, data=data.getvalue(), method=method, headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    elif body is not None:
        r = urllib.request.Request(BASE+path, data=json.dumps(body).encode(), method=method, headers={"Content-Type": "application/json"})
    else:
        r = urllib.request.Request(BASE+path, method=method)
    with urllib.request.urlopen(r, timeout=120) as resp:
        return json.loads(resp.read().decode())

def wait_job(path):
    while True:
        j = req("GET", path)
        print("  job:", {k: j.get(k) for k in ("status", "progress", "error", "device") if k in j})
        if j.get("status") == "done": return j
        if j.get("status") == "failed": raise RuntimeError(j.get("error"))
        time.sleep(3)

ref = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/ref.wav")
transcript = sys.argv[2] if len(sys.argv) > 2 else "Some call me the devil."
print("upload", ref)
up = req("POST", "/audio/upload", form={"file": (ref.name, ref.read_bytes(), "audio/wav")})
print("recording:", {k: up.get(k) for k in ("id", "duration", "warnings")})
v = req("POST", "/voices", body=dict(name="E2E test voice", model_id="f5-tts", recording_id=up["id"], language="en", transcript=transcript, consent=True))
print("voice:", v)
g = req("POST", "/tts/generate", body=dict(text="Hello, this is a cloned voice test from AnikTTS.", model_id="f5-tts", voice_profile_id=v["id"], language="en", speed=1.0))
j = wait_job(f"/tts/jobs/{g['job_id']}")
print("generated:", j.get("file"), j.get("duration"), "device:", j.get("device"))
print("history:", req("GET", "/tts/history")[0]["file"])
# STT round-trip on the generated speech
up2 = req("POST", "/audio/upload", form={"file": (j["file"], (Path(__file__).parent/"storage"/"generated"/j["file"]).read_bytes(), "audio/wav")})
s = req("POST", "/stt/transcribe", body=dict(model_id="faster-whisper-small", recording_id=up2["id"], language="en"))
sj = wait_job(f"/stt/jobs/{s['job_id']}")
print("TRANSCRIPT:", sj.get("text"))
print("E2E OK")
