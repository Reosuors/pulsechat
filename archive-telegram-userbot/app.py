# -*- coding: utf-8 -*-
"""
PulseChat — Subaru Engine Control Service
=========================================
خدمة تحكّم معزولة تشغّل سورس سوبارو (Telethon userbot) كعملية منفصلة لكل مستخدم.

المبادئ:
1. كل مستخدم له مجلد معزول: /data/sessions/<uid>/
2. لا تُعاد أبداً قيم API_HASH / BOT_TOKEN / Session String للواجهة.
3. كل السجلات تمرّ عبر redact() قبل الإرجاع.
4. حدود موارد (CPU/RAM) لكل عملية عبر rlimits.
5. التحقق من هوية المستخدم عبر Firebase ID Token (firebase-admin).

التشغيل:
    uvicorn app:app --host 0.0.0.0 --port 8080
متغيرات البيئة المطلوبة:
    SERVICE_TOKEN        توكن مشترك بين الواجهة وهذه الخدمة
    FIREBASE_CREDENTIALS مسار ملف serviceAccount.json
    SUBARU_SRC           مسار مجلد سورس سوبارو (يحتوي main.py)
    DATA_DIR             مجلد بيانات الجلسات (افتراضي: /data/sessions)
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import time
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

try:
    import firebase_admin
    from firebase_admin import auth as fb_auth
    from firebase_admin import credentials as fb_credentials
except ImportError:  # pragma: no cover
    firebase_admin = None

DATA_DIR = Path(os.getenv("DATA_DIR", "/data/sessions"))
SUBARU_SRC = Path(os.getenv("SUBARU_SRC", "/opt/subaru"))
SERVICE_TOKEN = os.getenv("SERVICE_TOKEN", "")

# IPv4 + net + cpu + fsize + nproc + address space
MAX_MEM_BYTES = int(os.getenv("MAX_MEM_MB", "512")) * 1024 * 1024
MAX_CPU_SECONDS = int(os.getenv("MAX_CPU_SECONDS", "3600"))

_redactions = re.compile(
    r"("
    r"[0-9a-f]{32}"                       # session string / md5-like
    r"|api[_-]?hash\s*[:=]\s*\S+"
    r"|\d{5,}:[A-Za-z0-9_-]{30,}"         # bot token
    r"|\+?\d{9,15}"                       # phone numbers
    r")",
    re.IGNORECASE,
)

app = FastAPI(title="PulseChat Subaru Engine", version="1.0.0")


# ---------------------------------------------------------------- helpers
def redact(text: str) -> str:
    return _redactions.sub("‹محجوب›", text)


def session_dir(uid: str) -> Path:
    if not re.fullmatch(r"[A-Za-z0-9_-]{6,64}", uid):
        raise HTTPException(400, "معرّف مستخدم غير صالح")
    d = DATA_DIR / uid
    d.mkdir(parents=True, exist_ok=True)
    return d


def pid_file(uid: str) -> Path:
    return session_dir(uid) / "engine.pid"


def is_running(uid: str) -> int | None:
    """يرجع PID إذا كانت العملية حيّة."""
    pf = pid_file(uid)
    if not pf.exists():
        return None
    try:
        pid = int(pf.read_text().strip())
        os.kill(pid, 0)
        return pid
    except (ValueError, ProcessLookupError, PermissionError):
        pf.unlink(missing_ok=True)
        return None


def _limits() -> None:  # يعمل داخل العملية الابنة قبل exec
    import resource

    resource.setrlimit(resource.RLIMIT_AS, (MAX_MEM_BYTES, MAX_MEM_BYTES))
    resource.setrlimit(resource.RLIMIT_CPU, (MAX_CPU_SECONDS, MAX_CPU_SECONDS))
    resource.setrlimit(resource.RLIMIT_NPROC, (64, 64))


def verify_service(x_service_token: str = Header(default="")) -> None:
    if not SERVICE_TOKEN or x_service_token != SERVICE_TOKEN:
        raise HTTPException(401, "توكن الخدمة غير صالح")


_initialised = False


def verify_user(authorization: str = Header(default="")) -> str:
    """يتحقق من Firebase ID Token ويرجع uid."""
    global _initialised
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "مطلوب Firebase ID Token")
    token = authorization.split(" ", 1)[1]
    if firebase_admin is None:
        raise HTTPException(503, "firebase-admin غير مثبّت على الخدمة")
    if not _initialised:
        cred_path = os.getenv("FIREBASE_CREDENTIALS")
        if not cred_path or not Path(cred_path).exists():
            raise HTTPException(503, "FIREBASE_CREDENTIALS غير مضبوط")
        firebase_admin.initialize_app(fb_credentials.Certificate(cred_path))
        _initialised = True
    try:
        decoded = fb_auth.verify_id_token(token)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(401, f"توكن غير صالح: {type(exc).__name__}") from exc
    return decoded["uid"]


# ---------------------------------------------------------------- models
class EngineStart(BaseModel):
    api_id: int = Field(gt=0)
    api_hash: str = Field(min_length=8)
    bot_token: str | None = None
    session_name: str = "subaru"
    safe_mode: bool = True


# ---------------------------------------------------------------- routes
@app.get("/health")
def health():
    return {"ok": True, "subaru_src_present": (SUBARU_SRC / "main.py").exists()}


@app.get("/sessions/{uid}/status")
def status(uid: str, _uid: str = Depends(verify_user)):
    if uid != _uid:
        raise HTTPException(403, "لا تملك صلاحية على هذه الجلسة")
    pid = is_running(uid)
    d = session_dir(uid)
    log = d / "engine.log"
    last_error = ""
    if log.exists():
        tail = log.read_text(errors="ignore").splitlines()[-50:]
        for line in reversed(tail):
            if any(k in line.lower() for k in ("error", "traceback", "exception", "فشل")):
                last_error = redact(line.strip())[:300]
                break
    return {
        "running": pid is not None,
        "connected": pid is not None and bool(last_error) is False,
        "last_error": last_error,
        "session_file_exists": any(d.glob("*.session")),
    }


@app.post("/sessions/{uid}/start")
def start(uid: str, body: EngineStart, _uid: str = Depends(verify_user)):
    if uid != _uid:
        raise HTTPException(403, "لا تملك صلاحية على هذه الجلسة")
    if is_running(uid):
        raise HTTPException(409, "المحرك يعمل مسبقاً")

    d = session_dir(uid)
    if not (SUBARU_SRC / "main.py").exists():
        raise HTTPException(500, "سورس سوبارو غير موجود على الخدمة")

    # نسخة معزولة من السورس لكل مستخدم (بدون مشاركة ملفات .session)
    run_dir = d / "subaru"
    if not run_dir.exists():
        shutil.copytree(SUBARU_SRC, run_dir, ignore=shutil.ignore_patterns("*.session", ".env", "__pycache__"))

    env_file = d / ".env"
    env_file.write_text(
        "\n".join(
            [
                f"API_ID={body.api_id}",
                f"API_HASH={body.api_hash}",
                f"SESSION_NAME={body.session_name}",
                f"BOT_TOKEN={body.bot_token or ''}",
                f"SAFE_MODE={'true' if body.safe_mode else 'false'}",
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    env_file.chmod(0o600)

    log = open(d / "engine.log", "ab")  # noqa: SIM115
    env = {
        "PATH": os.getenv("PATH", "/usr/local/bin:/usr/bin:/bin"),
        "HOME": str(d),
        "SESSION_DIR": str(d),
        "PYTHONUNBUFFERED": "1",
    }
    proc = subprocess.Popen(  # noqa: S603
        ["python", "main.py"],
        cwd=run_dir,
        env={**env, **_read_env(env_file)},
        stdout=log,
        stderr=log,
        preexec_fn=_limits,
        start_new_session=True,
    )
    pid_file(uid).write_text(str(proc.pid))
    return {"started": True, "pid": proc.pid}


def _read_env(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.strip().startswith("#"):
            k, v = line.split("=", 1)
            out[k.strip()] = v.strip()
    return out


@app.post("/sessions/{uid}/stop")
def stop(uid: str, _uid: str = Depends(verify_user)):
    if uid != _uid:
        raise HTTPException(403, "لا تملك صلاحية على هذه الجلسة")
    pid = is_running(uid)
    if not pid:
        return {"stopped": False, "reason": "المحرك متوقف أصلاً"}
    try:
        os.killpg(os.getpgid(pid), 15)
        time.sleep(1.5)
        if is_running(uid):
            os.killpg(os.getpgid(pid), 9)
    finally:
        pid_file(uid).unlink(missing_ok=True)
    return {"stopped": True}


@app.get("/sessions/{uid}/logs")
def logs(uid: str, lines: int = 100, _uid: str = Depends(verify_user)):
    if uid != _uid:
        raise HTTPException(403, "لا تملك صلاحية على هذه الجلسة")
    log = session_dir(uid) / "engine.log"
    if not log.exists():
        return {"lines": []}
    n = max(1, min(lines, 500))
    tail = log.read_text(errors="ignore").splitlines()[-n:]
    return {"lines": [redact(x) for x in tail]}
