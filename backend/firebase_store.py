"""Firestore persistence helper for Podex student records."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

try:
    import firebase_admin  # type: ignore
    from firebase_admin import credentials, firestore  # type: ignore
except Exception:  # pragma: no cover
    firebase_admin = None  # type: ignore
    credentials = None  # type: ignore
    firestore = None  # type: ignore

BASE_DIR = Path(__file__).resolve().parent.parent
STUDENTS_COLLECTION = "pod_students"

# Optional local/server fallback path only (never commit real private keys to Git)
FALLBACK_SERVICE_ACCOUNT_PATH = BASE_DIR / "firebase-service-account.json"

# If you choose to hardcode a credential dict in backend code for local testing,
# populate it here (and rotate/remove it from Git afterward).
EMBEDDED_SERVICE_ACCOUNT_INFO: dict[str, Any] | None = None

_FIRESTORE_CLIENT: Any | None = None
_LAST_INIT_ERROR: str | None = None


def _parse_service_account_dict() -> tuple[dict[str, Any] | None, str | None]:
    raw_json = (os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON") or "").strip()
    if raw_json:
        try:
            data = json.loads(raw_json)
            if isinstance(data, dict) and data.get("private_key"):
                # Normalize escaped newlines if pasted with literal \\n
                data["private_key"] = str(data["private_key"]).replace("\\n", "\n")
                return data, None
            return None, "FIREBASE_SERVICE_ACCOUNT_JSON is missing required fields."
        except Exception as exc:
            return None, f"Invalid FIREBASE_SERVICE_ACCOUNT_JSON: {exc}"

    cred_path_env = (os.environ.get("GOOGLE_APPLICATION_CREDENTIALS") or "").strip()
    candidate_paths = [p for p in [cred_path_env, str(FALLBACK_SERVICE_ACCOUNT_PATH)] if p]
    for p_str in candidate_paths:
        p = Path(p_str)
        if p.exists() and p.is_file():
            try:
                with p.open("r", encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, dict) and data.get("private_key"):
                    data["private_key"] = str(data["private_key"]).replace("\\n", "\n")
                    return data, None
            except Exception as exc:
                return None, f"Failed reading service account file {p.name}: {exc}"

    if isinstance(EMBEDDED_SERVICE_ACCOUNT_INFO, dict) and EMBEDDED_SERVICE_ACCOUNT_INFO.get("private_key"):
        info = dict(EMBEDDED_SERVICE_ACCOUNT_INFO)
        info["private_key"] = str(info["private_key"]).replace("\\n", "\n")
        return info, None

    return (
        None,
        "Firestore is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS.",
    )


def get_firestore_client() -> Any | None:
    """Initialize and return a cached Firestore client, or None if unconfigured."""
    global _FIRESTORE_CLIENT, _LAST_INIT_ERROR

    if _FIRESTORE_CLIENT is not None:
        return _FIRESTORE_CLIENT

    if firebase_admin is None or credentials is None or firestore is None:
        _LAST_INIT_ERROR = "firebase-admin is not installed in the backend environment."
        return None

    info, err = _parse_service_account_dict()
    if err or not info:
        _LAST_INIT_ERROR = err or "Firestore credentials unavailable."
        return None

    try:
        if not firebase_admin._apps:  # type: ignore[attr-defined]
            cred = credentials.Certificate(info)
            firebase_admin.initialize_app(cred, {"projectId": info.get("project_id")})
        _FIRESTORE_CLIENT = firestore.client()
        _LAST_INIT_ERROR = None
        return _FIRESTORE_CLIENT
    except Exception as exc:
        _LAST_INIT_ERROR = f"Firestore initialization error: {exc}"
        return None


def get_firestore_status() -> dict[str, Any]:
    client = get_firestore_client()
    return {
        "configured": client is not None,
        "collection": STUDENTS_COLLECTION,
        "error": None if client is not None else _LAST_INIT_ERROR,
    }


def upsert_student_record(payload: dict[str, Any]) -> dict[str, Any]:
    """Create or update a student record in Firestore and return the normalized record."""
    client = get_firestore_client()
    if client is None:
        raise RuntimeError(
            _LAST_INIT_ERROR
            or "Firestore is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS."
        )

    pod_id = str(payload.get("pod_id") or payload.get("student_id") or "").strip().upper()
    if not pod_id:
        raise ValueError("pod_id is required.")

    skills_raw = payload.get("top_skills") if payload.get("top_skills") is not None else payload.get("skills", [])
    if isinstance(skills_raw, str):
        skills = [s.strip() for s in skills_raw.split(",") if s.strip()]
    elif isinstance(skills_raw, list):
        skills = [str(s).strip() for s in skills_raw if str(s).strip()]
    else:
        skills = []

    projects_count = max(0, int(float(payload.get("projects_count") or 0)))
    internships_count = max(0, int(float(payload.get("internships_count") or 0)))
    branch = str(payload.get("branch") or "Electrical and Computer Engineering").strip()
    status = str(payload.get("status") or payload.get("placement_status") or "Unplaced - Eligible").strip()
    cgpa = round(float(payload.get("cgpa") or 0.0), 2)
    live_backlogs = max(0, int(float(payload.get("live_backlogs") or 0)))
    closed_backlogs = max(0, int(float(payload.get("closed_backlogs") or 0)))

    doc_ref = client.collection(STUDENTS_COLLECTION).document(pod_id)
    existing_snap = doc_ref.get()
    existing_data = existing_snap.to_dict() if existing_snap.exists and isinstance(existing_snap.to_dict(), dict) else {}

    projects = list(existing_data.get("projects") or [])
    while len(projects) < projects_count:
        idx = len(projects) + 1
        projects.append({
            "title": f"Applied Project {idx}",
            "domain": branch,
            "description": f"Recorded placement cell project #{idx} for {pod_id}.",
        })
    projects = projects[:projects_count]

    internships = list(existing_data.get("internships") or [])
    while len(internships) < internships_count:
        idx = len(internships) + 1
        internships.append({
            "role": f"Internship {idx}",
            "company_type": "Industry / R&D",
            "duration_months": 2,
            "summary": f"Recorded internship #{idx} for {pod_id}.",
        })
    internships = internships[:internships_count]

    record: dict[str, Any] = {
        **existing_data,
        "student_id": pod_id,
        "pod_id": pod_id,
        "branch": branch if branch.startswith("B.Tech - ") else f"B.Tech - {branch}",
        "cgpa": cgpa,
        "live_backlogs": live_backlogs,
        "closed_backlogs": closed_backlogs,
        "projects": projects,
        "internships": internships,
        "skills": skills,
        "placement_status": status,
        "already_placed": status != "Unplaced - Eligible",
        "updated_by": str(payload.get("updated_by") or "cgpu@mbcet.ac.in"),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    doc_ref.set(record, merge=True)
    return record


def list_firestore_students() -> list[dict[str, Any]]:
    """Fetch all persisted student records from Firestore."""
    client = get_firestore_client()
    if client is None:
        return []
    docs = client.collection(STUDENTS_COLLECTION).stream()
    results: list[dict[str, Any]] = []
    for doc in docs:
        data = doc.to_dict()
        if isinstance(data, dict):
            data.setdefault("student_id", doc.id)
            results.append(data)
    return results