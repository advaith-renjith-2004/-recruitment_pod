"""Authentication, password hashing, signed session tokens, and multi-tenant storage for Podex."""

from __future__ import annotations

import base64
from datetime import datetime, timezone
import hashlib
import hmac
import json
import logging
import os
from pathlib import Path
import re
import secrets
import tempfile
import time
from typing import Any

from fastapi import HTTPException, Request, Response

BASE_DIR = Path(__file__).resolve().parent.parent
TMP_DIR = Path(tempfile.gettempdir())
SESSION_COOKIE_NAME = "podex_session_token"
SESSION_TTL_SECONDS = 60 * 60 * 24  # 24 hours
PBKDF2_ITERATIONS = 120_000

VALID_ROLES = {"hr", "recruiter", "cgpu", "admin"}

logger = logging.getLogger("podex.auth")

# Cached fallback secret for local development if PODEX_AUTH_SECRET is not set.
_DEV_SECRET_CACHE: bytes | None = None


def _get_auth_secret() -> bytes:
    global _DEV_SECRET_CACHE
    env_secret = (os.environ.get("PODEX_AUTH_SECRET") or "").strip()
    if env_secret:
        return env_secret.encode("utf-8")
    if _DEV_SECRET_CACHE is not None:
        return _DEV_SECRET_CACHE

    secret_file = resolve_auth_store_path().parent / ".podex_dev_secret"
    try:
        if secret_file.exists():
            stored = secret_file.read_text(encoding="utf-8").strip()
            if stored:
                _DEV_SECRET_CACHE = stored.encode("utf-8")
                return _DEV_SECRET_CACHE
        secret_file.parent.mkdir(parents=True, exist_ok=True)
        generated = secrets.token_hex(32)
        secret_file.write_text(generated, encoding="utf-8")
        _DEV_SECRET_CACHE = generated.encode("utf-8")
        return _DEV_SECRET_CACHE
    except Exception:
        _DEV_SECRET_CACHE = secrets.token_hex(32).encode("utf-8")
        return _DEV_SECRET_CACHE


def _is_writable_dir(directory: Path) -> bool:
    try:
        directory.mkdir(parents=True, exist_ok=True)
        probe = directory / f".auth_write_probe_{os.getpid()}"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink(missing_ok=True)
        return True
    except Exception:
        return False


def resolve_auth_store_path() -> Path:
    custom = (os.environ.get("PODEX_AUTH_STORE_PATH") or "").strip()
    if custom:
        return Path(custom)
    preferred = BASE_DIR / "data" / "podex_auth_store.json"
    if _is_writable_dir(preferred.parent):
        return preferred
    fallback = TMP_DIR / "podex_data" / "podex_auth_store.json"
    fallback.parent.mkdir(parents=True, exist_ok=True)
    return fallback


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        parts = stored_hash.split("$")
        if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
            return False
        iterations = int(parts[1])
        salt = bytes.fromhex(parts[2])
        expected = bytes.fromhex(parts[3])
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
        return hmac.compare_digest(candidate, expected)
    except Exception:
        return False


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode((encoded + padding).encode("ascii"))


def create_session_token(user: dict[str, Any]) -> str:
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "PODEX"}, separators=(",", ":")).encode("utf-8"))
    now = int(time.time())
    payload_dict = {
        "userId": user["userId"],
        "email": user["email"],
        "role": user["role"],
        "companyId": user["companyId"],
        "companyName": user.get("companyName", ""),
        "name": user.get("name", ""),
        "iat": now,
        "exp": now + SESSION_TTL_SECONDS,
    }
    payload = _b64url_encode(json.dumps(payload_dict, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(_get_auth_secret(), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def decode_session_token(token: str) -> dict[str, Any] | None:
    try:
        parts = token.strip().split(".")
        if len(parts) != 3:
            return None
        header_b64, payload_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(_get_auth_secret(), signing_input, hashlib.sha256).digest()
        provided_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, provided_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        if payload.get("role") not in VALID_ROLES:
            return None
        return payload
    except Exception:
        return None


def _default_seed_data() -> dict[str, Any]:
    hr_pw = os.environ.get("PODEX_SEED_HR_PASSWORD", "hr2026")
    rec_pw = os.environ.get("PODEX_SEED_RECRUITER_PASSWORD", "recruiter2026")
    cgpu_pw = os.environ.get("PODEX_SEED_CGPU_PASSWORD", "cgpu2026")
    admin_pw = os.environ.get("PODEX_SEED_ADMIN_PASSWORD", "admin2026")

    return {
        "companies": {
            "comp_acme_partner": {
                "companyId": "comp_acme_partner",
                "companyName": "Company Solutions",
                "createdAt": "2026-12-20T09:00:00+00:00",
            },
            "college_cgpu": {
                "companyId": "college_cgpu",
                "companyName": "College CGPU Placement Cell",
                "createdAt": "2026-12-20T09:00:00+00:00",
            },
        },
        "users": [
            {
                "userId": "usr_hr_lead",
                "email": "hr.lead@company.com",
                "passwordHash": hash_password(hr_pw),
                "role": "hr",
                "companyId": "comp_acme_partner",
                "companyName": "Company Solutions",
                "name": "Company HR Lead & Manager",
                "org": "Company Solutions / Corporate Partner",
                "scope": "Task Assignment, Recruiter Review & CGPU Chat",
                "avatar": "HR",
            },
            {
                "userId": "usr_recruiter_default",
                "email": "talent@company.com",
                "passwordHash": hash_password(rec_pw),
                "role": "recruiter",
                "companyId": "comp_acme_partner",
                "companyName": "Company Solutions",
                "name": "Company Talent Recruiter",
                "org": "Company Solutions / Corporate Partner",
                "scope": "Candidate Search & Shortlist Submission to HR",
                "avatar": "TR",
            },
            {
                "userId": "usr_cgpu_coord",
                "email": "cgpu.coord@college.edu",
                "passwordHash": hash_password(cgpu_pw),
                "role": "cgpu",
                "companyId": "college_cgpu",
                "companyName": "College CGPU Placement Cell",
                "name": "Prof. Placement Coordinator",
                "org": "College CGPU Placement Cell",
                "scope": "Cohort Management, Student CRUD & HR Chat",
                "avatar": "PC",
            },
            {
                "userId": "usr_admin_dean",
                "email": "dean.placements@college.edu",
                "passwordHash": hash_password(admin_pw),
                "role": "admin",
                "companyId": "college_cgpu",
                "companyName": "College Executive Administration",
                "name": "Dean of Corporate Relations",
                "org": "College Executive Administration",
                "scope": "Full Institutional Governance & Audit",
                "avatar": "AD",
            },
        ],
        "tasks": [
            {
                "id": "TASK-1042",
                "companyId": "comp_acme_partner",
                "companyName": "Company Solutions",
                "title": "Full-Stack Cloud & FastAPI Engineers (2027 Batch)",
                "jd": "Hiring Full-Stack & Cloud Backend Engineers proficient in Python FastAPI, React TypeScript, PostgreSQL, Docker, and Kubernetes for scalable SaaS microservices.",
                "minCgpa": 7.0,
                "maxBacklogs": 0,
                "targetCount": 5,
                "assignedRecruiter": "talent@company.com",
                "deadline": "2026-12-30",
                "status": "In Progress",
                "completed": False,
                "submittedCount": 0,
                "createdAt": "12/20/2026",
                "createdBy": "hr.lead@company.com",
            }
        ],
        "submissions": [],
        "auditLogs": [],
    }


def load_auth_store() -> dict[str, Any]:
    path = resolve_auth_store_path()
    candidates = [path]
    bundled_seed = BASE_DIR / "data" / "podex_auth_store.json"
    if bundled_seed != path and bundled_seed.exists():
        candidates.append(bundled_seed)

    for candidate in candidates:
        if candidate.exists():
            try:
                data = json.loads(candidate.read_text(encoding="utf-8"))
                if isinstance(data, dict) and isinstance(data.get("users"), list):
                    data.setdefault("companies", {})
                    data.setdefault("tasks", [])
                    data.setdefault("submissions", [])
                    data.setdefault("auditLogs", [])
                    if candidate != path:
                        save_auth_store(data)
                    return data
            except Exception as exc:
                logger.warning("Failed reading auth store %s: %s", candidate, exc)

    seed = _default_seed_data()
    save_auth_store(seed)
    return seed


def save_auth_store(store: dict[str, Any]) -> None:
    path = resolve_auth_store_path()
    serialized = json.dumps(store, indent=2)
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(serialized, encoding="utf-8")
    except Exception as exc:
        fallback = TMP_DIR / "podex_data" / "podex_auth_store.json"
        if fallback != path:
            logger.warning("Primary auth store %s is not writable (%s); using %s", path, exc, fallback)
            fallback.parent.mkdir(parents=True, exist_ok=True)
            fallback.write_text(serialized, encoding="utf-8")
        else:
            raise


def sanitize_user_public(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "userId": user["userId"],
        "email": user["email"],
        "role": user["role"],
        "companyId": user["companyId"],
        "companyName": user.get("companyName", ""),
        "name": user.get("name", user["email"]),
        "org": user.get("org", user.get("companyName", "")),
        "scope": user.get("scope", ""),
        "avatar": user.get("avatar", "PX"),
    }


def authenticate_user(email: str, password: str, expected_role: str | None = None) -> dict[str, Any]:
    normalized_email = email.strip().lower()
    if not normalized_email or not password:
        raise HTTPException(status_code=400, detail="Email/User ID and password are required.")

    store = load_auth_store()
    user = next((u for u in store["users"] if str(u.get("email", "")).strip().lower() == normalized_email), None)
    if not user or not verify_password(password, str(user.get("passwordHash", ""))):
        raise HTTPException(status_code=401, detail="Invalid credentials. Please check your ID and password.")

    if expected_role and expected_role in VALID_ROLES and user["role"] != expected_role:
        raise HTTPException(
            status_code=403,
            detail=f"This account is registered under the '{user['role'].upper()}' role, not '{expected_role.upper()}'.",
        )

    return sanitize_user_public(user)


def register_company_recruiter(
    company_name: str,
    email: str,
    password: str,
    confirm_password: str,
    full_name: str | None = None,
) -> dict[str, Any]:
    cleaned_company = company_name.strip()
    cleaned_email = email.strip().lower()

    if len(cleaned_company) < 2:
        raise HTTPException(status_code=400, detail="Company name must be at least 2 characters.")
    if "@" not in cleaned_email and len(cleaned_email) < 3:
        raise HTTPException(status_code=400, detail="Enter a valid work email or user ID.")
    if len(password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters long.")
    if password != confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    store = load_auth_store()
    if any(str(u.get("email", "")).strip().lower() == cleaned_email for u in store["users"]):
        raise HTTPException(status_code=409, detail="An account with this work email / user ID already exists.")

    slug = re.sub(r"[^a-z0-9]+", "_", cleaned_company.lower()).strip("_")[:24] or "tenant"
    company_id = f"comp_{slug}_{secrets.token_hex(3)}"
    user_id = f"usr_{secrets.token_hex(6)}"
    display_name = (full_name or "").strip() or f"{cleaned_company} Recruiter"
    initials = "".join(part[0] for part in cleaned_company.split()[:2]).upper() or "RC"

    store["companies"][company_id] = {
        "companyId": company_id,
        "companyName": cleaned_company,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }

    new_user = {
        "userId": user_id,
        "email": cleaned_email,
        "passwordHash": hash_password(password),
        "role": "recruiter",
        "companyId": company_id,
        "companyName": cleaned_company,
        "name": display_name,
        "org": f"{cleaned_company} / Corporate Partner",
        "scope": "Candidate Search & Shortlist Submission to HR",
        "avatar": initials[:2],
    }
    store["users"].append(new_user)
    save_auth_store(store)
    return sanitize_user_public(new_user)


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        max_age=SESSION_TTL_SECONDS,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")


def extract_token_from_request(request: Request) -> str | None:
    auth_header = request.headers.get("Authorization") or ""
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    cookie_token = request.cookies.get(SESSION_COOKIE_NAME)
    if cookie_token:
        return cookie_token.strip()
    return None


def get_current_user(request: Request) -> dict[str, Any]:
    token = extract_token_from_request(request)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required. Please sign in.")
    payload = decode_session_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Session expired or invalid. Please sign in again.")

    store = load_auth_store()
    user = next((u for u in store["users"] if u.get("userId") == payload.get("userId")), None)
    if not user:
        raise HTTPException(status_code=401, detail="Account no longer exists. Please sign in again.")
    return sanitize_user_public(user)


def require_roles(request: Request, allowed_roles: set[str]) -> dict[str, Any]:
    user = get_current_user(request)
    if user["role"] not in allowed_roles:
        raise HTTPException(
            status_code=403,
            detail=f"Access denied for role '{user['role']}'. Required: {', '.join(sorted(allowed_roles))}.",
        )
    return user


def record_audit_event(user: dict[str, Any], action: str, target: str = "") -> None:
    try:
        store = load_auth_store()
        logs = store.setdefault("auditLogs", [])
        logs.append(
            {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "userId": user["userId"],
                "email": user["email"],
                "role": user["role"],
                "companyId": user["companyId"],
                "action": action,
                "target": target,
            }
        )
        # Keep the audit log bounded
        if len(logs) > 500:
            store["auditLogs"] = logs[-500:]
        save_auth_store(store)
    except Exception:
        pass
