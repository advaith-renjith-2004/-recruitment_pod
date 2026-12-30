"""FastAPI application entrypoint for Podex."""

from __future__ import annotations

from contextlib import asynccontextmanager
import csv
from datetime import datetime, timezone
import io
import logging
import os
from pathlib import Path
import shutil
import tempfile
from typing import Any, Literal

from fastapi import FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
import pandas as pd
from pydantic import BaseModel, Field, field_validator

from backend.auth import (
    authenticate_user,
    clear_session_cookie,
    create_session_token,
    get_current_user,
    load_auth_store,
    record_audit_event,
    register_company_recruiter,
    require_roles,
    save_auth_store,
    set_session_cookie,
)

from backend.matcher import (
    ALL_BRANCHES,
    PodMatchEngine,
    build_college_email,
    find_cohort_csv_path,
    generate_college_id,
    normalize_branch_name,
)

try:
    from backend.firebase_store import (
        STUDENTS_COLLECTION,
        get_firestore_client,
        get_firestore_status,
        list_firestore_students,
        upsert_student_record,
    )
except Exception as _fs_import_exc:  # pragma: no cover
    STUDENTS_COLLECTION = "pod_students"
    _FS_IMPORT_ERROR = f"Firestore helper unavailable: {_fs_import_exc}"

    def get_firestore_client() -> Any | None:
        return None

    def get_firestore_status() -> dict[str, Any]:
        return {"configured": False, "collection": STUDENTS_COLLECTION, "error": _FS_IMPORT_ERROR}

    def upsert_student_record(payload: dict[str, Any]) -> dict[str, Any]:
        raise RuntimeError(_FS_IMPORT_ERROR)

    def list_firestore_students() -> list[dict[str, Any]]:
        return []

BASE_DIR = Path(__file__).resolve().parent.parent
REACT_DIST_DIR = BASE_DIR / "frontend-react" / "dist"
FRONTEND_DIR = REACT_DIST_DIR if REACT_DIST_DIR.exists() else BASE_DIR / "frontend"
TMP_DIR = Path(tempfile.gettempdir())

engine = PodMatchEngine()
_FIRESTORE_SYNCED = False


def _is_writable_path(path: Path) -> bool:
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        probe = path.parent / f".write_test_{os.getpid()}"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink(missing_ok=True)
        return True
    except Exception:
        return False


def _resolve_writable_csv_path() -> Path:
    source = find_cohort_csv_path()
    if source is not None:
        source_path = Path(source)
        if _is_writable_path(source_path):
            return source_path
        tmp_csv = TMP_DIR / "podex_data" / source_path.name
        tmp_csv.parent.mkdir(parents=True, exist_ok=True)
        if source_path.exists() and not tmp_csv.exists():
            shutil.copy2(source_path, tmp_csv)
        return tmp_csv

    fallback_csv = TMP_DIR / "podex_data" / "placement_factors_cleaned.csv"
    fallback_csv.parent.mkdir(parents=True, exist_ok=True)
    return fallback_csv


class LoginPayload(BaseModel):
    email: str = Field(..., min_length=2, max_length=160)
    password: str = Field(..., min_length=1, max_length=200)
    expected_role: Literal["hr", "recruiter", "cgpu", "admin"] | None = None


class RegisterCompanyPayload(BaseModel):
    company_name: str = Field(..., min_length=2, max_length=160)
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=8, max_length=200)
    confirm_password: str = Field(..., min_length=8, max_length=200)
    full_name: str | None = Field(default=None, max_length=120)


class HrTaskCreatePayload(BaseModel):
    id: str | None = Field(default=None, max_length=64)
    title: str = Field(..., min_length=2, max_length=200)
    jd: str = Field(..., min_length=2, max_length=4000)
    minCgpa: float = Field(default=0.0, ge=0.0, le=10.0)
    maxBacklogs: int = Field(default=10, ge=0, le=30)
    targetCount: int = Field(default=5, ge=1, le=500)
    assignedRecruiter: str = Field(default="", max_length=160)
    deadline: str = Field(default="", max_length=64)


class SubmissionCreatePayload(BaseModel):
    taskId: str | None = Field(default=None, max_length=64)
    taskTitle: str = Field(default="General Candidate Search", max_length=200)
    candidates: list[dict[str, Any]] = Field(default_factory=list)
    note: str = Field(default="", max_length=2000)


class MatchRequestPayload(BaseModel):
    job_description: str = Field(default="")
    min_cgpa: float = Field(default=0.0, ge=0.0, le=10.0)
    max_live_backlogs: int = Field(default=10, ge=0, le=30)
    allowed_branches: list[str] | None = None
    top_k: int = Field(default=20, ge=0, le=5000)


class ChatRequestPayload(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[dict[str, str]] = Field(default_factory=list)
    min_cgpa: float = Field(default=0.0, ge=0.0, le=10.0)
    max_live_backlogs: int = Field(default=10, ge=0, le=30)
    allowed_branches: list[str] | None = None
    top_k: int = Field(default=20, ge=0, le=5000)


class StudentRecordInput(BaseModel):
    pod_id: str = Field(..., min_length=2, max_length=64)
    college_id: str | None = Field(default=None, max_length=64)
    email: str | None = Field(default=None, max_length=120)
    branch: str = Field(..., min_length=2, max_length=120)
    cgpa: float = Field(..., ge=0.0, le=10.0)
    live_backlogs: int = Field(0, ge=0, le=30)
    closed_backlogs: int = Field(0, ge=0, le=50)
    projects_count: int = Field(0, ge=0, le=50)
    internships_count: int = Field(0, ge=0, le=30)
    top_skills: list[str] = Field(default_factory=list)
    status: Literal["Unplaced - Eligible", "Placed"] = "Unplaced - Eligible"
    updated_by: str | None = Field(default=None, max_length=120)

    @field_validator("status", mode="before")
    @classmethod
    def normalize_status(cls, value: Any) -> str:
        raw = str(value or "").strip()
        if raw.lower().startswith("placed"):
            return "Placed"
        return "Unplaced - Eligible"

    @field_validator("pod_id")
    @classmethod
    def normalize_pod_id(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("Pod ID cannot be empty")
        return cleaned

    @field_validator("college_id")
    @classmethod
    def normalize_college_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().upper()
        return cleaned or None

    @field_validator("branch")
    @classmethod
    def normalize_branch(cls, value: str) -> str:
        return normalize_branch_name(value)

    @field_validator("top_skills", mode="before")
    @classmethod
    def parse_skills(cls, value: Any) -> list[str]:
        if isinstance(value, str):
            items = [part.strip() for part in value.split(",")]
        elif isinstance(value, list):
            items = [str(part).strip() for part in value]
        else:
            items = []
        return [item for item in items if item]


def _build_student_record(payload: StudentRecordInput, existing: dict[str, Any] | None = None) -> dict[str, Any]:
    existing = existing or {}
    college_id = generate_college_id(
        payload.pod_id,
        payload.branch,
        0,
        payload.college_id or existing.get("college_id"),
    )
    college_email = (payload.email or "").strip() or build_college_email(college_id)

    projects = list(existing.get("projects") or [])
    while len(projects) < payload.projects_count:
        idx = len(projects) + 1
        projects.append(
            {
                "title": f"Academic / Capstone Project #{idx}",
                "domain": payload.branch.replace("B.Tech - ", ""),
                "description": f"Built using {', '.join(payload.top_skills[:4]) or 'core engineering stack'}.",
            }
        )
    if len(projects) > payload.projects_count:
        projects = projects[: payload.projects_count]

    internships = list(existing.get("internships") or [])
    while len(internships) < payload.internships_count:
        idx = len(internships) + 1
        internships.append(
            {
                "role": f"Engineering Intern #{idx}",
                "company_type": "Industry / R&D",
                "duration_months": 2,
                "summary": f"Applied {', '.join(payload.top_skills[:3]) or 'domain skills'} in {payload.branch.replace('B.Tech - ', '')}.",
            }
        )
    if len(internships) > payload.internships_count:
        internships = internships[: payload.internships_count]

    semester_cgpa = existing.get("semester_cgpa")
    if not isinstance(semester_cgpa, list) or not semester_cgpa:
        semester_cgpa = [round(max(5.0, min(10.0, payload.cgpa)), 2)] * 6

    skills = payload.top_skills or list(existing.get("skills") or [])

    return {
        **existing,
        "student_id": payload.pod_id,
        "college_id": college_id,
        "email": college_email,
        "college_email": college_email,
        "branch": payload.branch,
        "cgpa": round(float(payload.cgpa), 2),
        "live_backlogs": int(payload.live_backlogs),
        "closed_backlogs": int(payload.closed_backlogs),
        "projects": projects,
        "internships": internships,
        "skills": skills,
        "placement_status": payload.status,
        "already_placed": payload.status != "Unplaced - Eligible",
        "semester_cgpa": semester_cgpa,
        "updated_by": payload.updated_by or existing.get("updated_by") or "cgpu@mbcet.ac.in",
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


def _upsert_in_memory_student(record: dict[str, Any]) -> None:
    students = engine.students
    pod_id = record["student_id"]
    replaced = False
    for i, item in enumerate(students):
        if item.get("student_id") == pod_id:
            students[i] = {**item, **record}
            replaced = True
            break
    if not replaced:
        students.append(record)
    engine.invalidate_roster_cache()


def _append_or_update_csv(record: dict[str, Any]) -> Path:
    target_path = _resolve_writable_csv_path()
    target_path.parent.mkdir(parents=True, exist_ok=True)

    row_values: dict[str, Any] = {
        "student_id": record["student_id"],
        "pod_id": record["student_id"],
        "college_id": record["college_id"],
        "email": record["email"],
        "branch": record["branch"],
        "cgpa": record["cgpa"],
        "live_backlogs": record["live_backlogs"],
        "closed_backlogs": record["closed_backlogs"],
        "projects_count": len(record.get("projects") or []),
        "internships_count": len(record.get("internships") or []),
        "skills": ", ".join(record.get("skills") or []),
        "top_skills": ", ".join(record.get("skills") or []),
        "placement_status": record["placement_status"],
        "already_placed": int(bool(record["already_placed"])),
        "updated_by": record["updated_by"],
        "updated_at": record["updated_at"],
    }

    if target_path.exists():
        df = pd.read_csv(target_path)
        for col, val in row_values.items():
            if col not in df.columns:
                df[col] = None
        id_col = "student_id" if "student_id" in df.columns else ("pod_id" if "pod_id" in df.columns else None)
        if id_col:
            mask = df[id_col].astype(str).str.strip().str.upper() == record["student_id"]
            if mask.any():
                for col, val in row_values.items():
                    df.loc[mask, col] = val
            else:
                df = pd.concat([df, pd.DataFrame([row_values])], ignore_index=True)
        else:
            df = pd.concat([df, pd.DataFrame([row_values])], ignore_index=True)
        df.to_csv(target_path, index=False)
    else:
        pd.DataFrame([row_values]).to_csv(target_path, index=False)

    return target_path


def _sync_firestore_into_engine(force: bool = False) -> tuple[int, str | None]:
    """Merge persisted Firestore pod_students records into engine.students without losing base CSV records."""
    global _FIRESTORE_SYNCED
    if _FIRESTORE_SYNCED and not force:
        return 0, None

    try:
        client = get_firestore_client()
        if client is None:
            _FIRESTORE_SYNCED = True
            status = get_firestore_status()
            return 0, status.get("error")

        fs_records = list_firestore_students()
        students = engine.students
        by_id = {
            str(s.get("student_id", "")).strip().upper(): idx
            for idx, s in enumerate(students)
            if s.get("student_id")
        }

        merged_count = 0
        for fs_item in fs_records:
            pod_id = str(fs_item.get("student_id") or fs_item.get("pod_id") or "").strip().upper()
            if not pod_id:
                continue

            branch_val = normalize_branch_name(str(fs_item.get("branch") or "Electrical and Computer Engineering"))
            college_id = str(fs_item.get("college_id") or "").strip().upper() or generate_college_id(
                pod_id, branch_val, 0, None
            )
            email_val = str(fs_item.get("email") or fs_item.get("college_email") or "").strip() or build_college_email(
                college_id
            )

            normalized = {
                **fs_item,
                "student_id": pod_id,
                "college_id": college_id,
                "email": email_val,
                "college_email": email_val,
                "branch": branch_val,
                "cgpa": round(float(fs_item.get("cgpa") or 0.0), 2),
                "live_backlogs": int(float(fs_item.get("live_backlogs") or 0)),
                "closed_backlogs": int(float(fs_item.get("closed_backlogs") or 0)),
            }

            if pod_id in by_id:
                idx = by_id[pod_id]
                students[idx] = {**students[idx], **normalized}
            else:
                by_id[pod_id] = len(students)
                students.append(normalized)
            merged_count += 1

        if merged_count > 0:
            engine.invalidate_roster_cache()
        _FIRESTORE_SYNCED = True
        return merged_count, None
    except Exception as exc:
        return 0, f"Firestore sync error: {exc}"


@asynccontextmanager
async def lifespan(_: FastAPI):
    startup_log = logging.getLogger("podex.startup")
    try:
        _ = engine.students
    except Exception as exc:
        startup_log.warning("Deferred student cohort initialization: %s", exc)
    try:
        _sync_firestore_into_engine(force=True)
    except Exception as exc:
        startup_log.warning("Deferred Firestore sync during startup: %s", exc)
    try:
        _ = engine.fit_artifact
    except Exception as exc:
        startup_log.warning("Deferred fit artifact initialization: %s", exc)
    yield


app = FastAPI(
    title="Podex",
    description="Reverse-recruitment and bias-free candidate discovery portal.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logging.getLogger("podex.api").exception("Unhandled server error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Check backend server logs."},
    )

if FRONTEND_DIR.exists():
    if (FRONTEND_DIR / "assets").exists():
        app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIR / "assets")), name="assets")
    if (FRONTEND_DIR / "icons").exists():
        app.mount("/icons", StaticFiles(directory=str(FRONTEND_DIR / "icons")), name="icons")
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")


@app.get("/", include_in_schema=False)
def serve_index() -> FileResponse:
    index_file = FRONTEND_DIR / "index.html"
    if not index_file.exists():
        raise HTTPException(status_code=404, detail="Frontend index.html not found")
    return FileResponse(index_file)


@app.get("/sw.js", include_in_schema=False)
def serve_sw() -> FileResponse:
    sw_file = FRONTEND_DIR / "sw.js"
    if not sw_file.exists():
        sw_file = BASE_DIR / "frontend" / "sw.js"
    if not sw_file.exists():
        raise HTTPException(status_code=404, detail="Service worker not found")
    return FileResponse(
        sw_file,
        media_type="application/javascript",
        headers={"Service-Worker-Allowed": "/"},
    )


@app.get("/manifest.json", include_in_schema=False)
def serve_manifest() -> FileResponse:
    manifest_file = FRONTEND_DIR / "manifest.json"
    if not manifest_file.exists():
        manifest_file = BASE_DIR / "frontend" / "manifest.json"
    if not manifest_file.exists():
        raise HTTPException(status_code=404, detail="Manifest not found")
    return FileResponse(manifest_file, media_type="application/manifest+json")


@app.get("/favicon.png", include_in_schema=False)
def serve_favicon() -> FileResponse:
    favicon_file = FRONTEND_DIR / "favicon.png"
    if not favicon_file.exists():
        favicon_file = BASE_DIR / "frontend" / "favicon.png"
    if not favicon_file.exists():
        raise HTTPException(status_code=404, detail="Favicon not found")
    return FileResponse(favicon_file, media_type="image/png")


@app.get("/favicon.svg", include_in_schema=False)
def serve_favicon_svg() -> FileResponse:
    svg_file = FRONTEND_DIR / "favicon.svg"
    if not svg_file.exists():
        raise HTTPException(status_code=404, detail="SVG favicon not found")
    return FileResponse(svg_file, media_type="image/svg+xml")


@app.get("/favicon-16x16.png", include_in_schema=False)
def serve_favicon_16() -> FileResponse:
    f = FRONTEND_DIR / "favicon-16x16.png"
    if not f.exists():
        raise HTTPException(status_code=404, detail="Favicon 16x16 not found")
    return FileResponse(f, media_type="image/png")


@app.get("/favicon-32x32.png", include_in_schema=False)
def serve_favicon_32() -> FileResponse:
    f = FRONTEND_DIR / "favicon-32x32.png"
    if not f.exists():
        raise HTTPException(status_code=404, detail="Favicon 32x32 not found")
    return FileResponse(f, media_type="image/png")


@app.get("/apple-touch-icon.png", include_in_schema=False)
def serve_apple_touch_icon() -> FileResponse:
    f = FRONTEND_DIR / "apple-touch-icon.png"
    if not f.exists():
        raise HTTPException(status_code=404, detail="Apple touch icon not found")
    return FileResponse(f, media_type="image/png")


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    fs_sync_err: str | None = None
    try:
        _, fs_sync_err = _sync_firestore_into_engine()
    except Exception as exc:
        fs_sync_err = str(exc)

    try:
        active_csv = _resolve_writable_csv_path()
    except Exception:
        active_csv = None

    try:
        llm_info = engine.llm_status()
    except Exception:
        llm_info = {"cloud_llm_configured": False, "provider": "unavailable", "model": "Domain + Merit Ranker"}

    try:
        fs_status = get_firestore_status()
    except Exception as exc:
        fs_status = {"configured": False, "collection": STUDENTS_COLLECTION, "error": str(exc)}

    try:
        student_count = len(engine.students)
    except Exception:
        student_count = 0

    try:
        model_loaded = engine.model_path.exists()
    except Exception:
        model_loaded = False

    return {
        "status": "ok",
        "hosting": "vercel_serverless" if os.getenv("VERCEL") else "local_or_server",
        "student_count": student_count,
        "csv_path": str(active_csv) if active_csv else None,
        "csv_exists": bool(active_csv and active_csv.exists()),
        "model_loaded": model_loaded,
        "ollama_available": False,
        "ollama_model": None,
        "cloud_llm_configured": llm_info["cloud_llm_configured"],
        "llm_provider": llm_info["provider"],
        "llm_model": llm_info["model"],
        "firestore_configured": bool(fs_status.get("configured")),
        "firestore_collection": fs_status.get("collection", STUDENTS_COLLECTION),
        "firestore_error": fs_status.get("error") or fs_sync_err,
    }


@app.get("/api/metadata")
def get_metadata() -> dict[str, Any]:
    try:
        _sync_firestore_into_engine()
    except Exception as exc:
        logging.getLogger("podex.api").warning("Metadata Firestore sync skipped: %s", exc)

    try:
        students = engine.students
    except Exception:
        students = []

    cgpas = [float(s.get("cgpa") or 0.0) for s in students]
    try:
        llm_info = engine.llm_status()
    except Exception:
        llm_info = {"cloud_llm_configured": False, "provider": "unavailable", "model": "Domain + Merit Ranker"}

    return {
        "branches": ALL_BRANCHES,
        "min_cgpa": min(cgpas) if cgpas else 0.0,
        "max_cgpa": max(cgpas) if cgpas else 10.0,
        "total_students": len(students),
        "llm": llm_info,
    }


@app.post("/api/auth/login")
def auth_login(payload: LoginPayload, response: Response) -> dict[str, Any]:
    try:
        user = authenticate_user(payload.email, payload.password, expected_role=payload.expected_role)
        token = create_session_token(user)
        set_session_cookie(response, token)
        record_audit_event(user, "auth.login", user["role"])
        return {"user": user, "token": token}
    except HTTPException:
        raise
    except Exception as exc:
        logging.getLogger("podex.auth").exception("Unexpected error during login for %s", payload.email)
        raise HTTPException(
            status_code=500,
            detail="Authentication service error. Check backend server logs.",
        ) from exc


@app.post("/api/auth/register-company", status_code=201)
def auth_register_company(payload: RegisterCompanyPayload, response: Response) -> dict[str, Any]:
    try:
        user = register_company_recruiter(
            company_name=payload.company_name,
            email=payload.email,
            password=payload.password,
            confirm_password=payload.confirm_password,
            full_name=payload.full_name,
        )
        token = create_session_token(user)
        set_session_cookie(response, token)
        record_audit_event(user, "auth.register_company", user["companyId"])
        return {"user": user, "token": token}
    except HTTPException:
        raise
    except Exception as exc:
        logging.getLogger("podex.auth").exception("Unexpected error during company registration for %s", payload.email)
        raise HTTPException(
            status_code=500,
            detail="Registration service error. Check backend server logs.",
        ) from exc


@app.get("/api/auth/me")
def auth_me(request: Request) -> dict[str, Any]:
    try:
        user = get_current_user(request)
        return {"user": user}
    except HTTPException:
        raise
    except Exception as exc:
        logging.getLogger("podex.auth").exception("Unexpected error during /api/auth/me")
        raise HTTPException(
            status_code=500,
            detail="Authentication service error. Check backend server logs.",
        ) from exc


@app.post("/api/auth/logout")
def auth_logout(request: Request, response: Response) -> dict[str, Any]:
    try:
        user = get_current_user(request)
        record_audit_event(user, "auth.logout", user["role"])
    except HTTPException:
        pass
    clear_session_cookie(response)
    return {"status": "logged_out"}


@app.get("/api/tasks")
def list_company_tasks(request: Request) -> dict[str, Any]:
    user = require_roles(request, {"hr", "recruiter", "cgpu", "admin"})
    store = load_auth_store()
    all_tasks = store.get("tasks", [])
    if user["role"] in {"cgpu", "admin"}:
        tasks = all_tasks
    else:
        tasks = [t for t in all_tasks if t.get("companyId") == user["companyId"]]
    return {"tasks": tasks, "companyId": user["companyId"]}


@app.post("/api/tasks", status_code=201)
def create_company_task(payload: HrTaskCreatePayload, request: Request) -> dict[str, Any]:
    user = require_roles(request, {"hr", "admin"})
    store = load_auth_store()
    task_id = (payload.id or "").strip() or f"TASK-{int(datetime.now(timezone.utc).timestamp() * 1000) % 9000 + 1000}"
    new_task = {
        "id": task_id,
        "companyId": user["companyId"],
        "companyName": user.get("companyName", ""),
        "title": payload.title.strip(),
        "jd": payload.jd.strip(),
        "minCgpa": float(payload.minCgpa),
        "maxBacklogs": int(payload.maxBacklogs),
        "targetCount": int(payload.targetCount),
        "assignedRecruiter": payload.assignedRecruiter.strip() or user["email"],
        "deadline": payload.deadline.strip(),
        "status": "In Progress",
        "completed": False,
        "submittedCount": 0,
        "createdAt": datetime.now(timezone.utc).strftime("%m/%d/%Y"),
        "createdBy": user["email"],
    }
    store["tasks"].insert(0, new_task)
    save_auth_store(store)
    record_audit_event(user, "tasks.create", f"{task_id}:{user['companyId']}")
    return {"task": new_task}


@app.get("/api/submissions")
def list_company_submissions(request: Request) -> dict[str, Any]:
    user = require_roles(request, {"hr", "recruiter", "cgpu", "admin"})
    store = load_auth_store()
    all_subs = store.get("submissions", [])
    if user["role"] in {"cgpu", "admin"}:
        subs = [s for s in all_subs if s.get("status") == "Approved by HR"]
    else:
        subs = [s for s in all_subs if s.get("companyId") == user["companyId"]]
    return {"submissions": subs, "companyId": user["companyId"]}


@app.post("/api/submissions", status_code=201)
def create_company_submission(payload: SubmissionCreatePayload, request: Request) -> dict[str, Any]:
    user = require_roles(request, {"recruiter", "hr"})
    store = load_auth_store()
    task_id = (payload.taskId or "").strip() or None

    if task_id:
        task_obj = next((t for t in store.get("tasks", []) if t.get("id") == task_id), None)
        if not task_obj:
            raise HTTPException(status_code=404, detail="Referenced HR task not found.")
        if task_obj.get("companyId") != user["companyId"]:
            raise HTTPException(status_code=403, detail="Cross-tenant task access is forbidden.")
        task_obj["status"] = "Completed"
        task_obj["completed"] = True
        task_obj["submittedCount"] = int(task_obj.get("submittedCount") or 0) + len(payload.candidates)

    sub_id = f"SUB-{int(datetime.now(timezone.utc).timestamp() * 1000) % 9000 + 1000}"
    new_sub = {
        "id": sub_id,
        "companyId": user["companyId"],
        "companyName": user.get("companyName", ""),
        "taskId": task_id,
        "taskTitle": payload.taskTitle.strip() or "General Candidate Search",
        "candidates": payload.candidates,
        "note": payload.note.strip(),
        "recruiterId": user["userId"],
        "recruiterName": user.get("name", user["email"]),
        "recruiterEmail": user["email"],
        "submittedAt": datetime.now(timezone.utc).strftime("%b %d, %H:%M UTC"),
        "status": "Pending HR Review",
    }
    store.setdefault("submissions", []).insert(0, new_sub)
    save_auth_store(store)
    record_audit_event(user, "submissions.create", f"{sub_id}:{user['companyId']}")
    return {"submission": new_sub}


@app.post("/api/submissions/{sub_id}/approve")
def approve_company_submission(sub_id: str, request: Request) -> dict[str, Any]:
    user = require_roles(request, {"hr", "admin"})
    store = load_auth_store()
    sub = next((s for s in store.get("submissions", []) if s.get("id") == sub_id), None)
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found.")
    if user["role"] != "admin" and sub.get("companyId") != user["companyId"]:
        raise HTTPException(status_code=403, detail="Cross-tenant submission approval is forbidden.")

    sub["status"] = "Approved by HR"
    sub["approvedBy"] = user["email"]
    if sub.get("taskId"):
        for t in store.get("tasks", []):
            if t.get("id") == sub["taskId"] and t.get("companyId") == sub.get("companyId"):
                t["status"] = "Completed"
                t["completed"] = True
    save_auth_store(store)
    record_audit_event(user, "submissions.approve", f"{sub_id}:{sub.get('companyId')}")
    return {"submission": sub}


@app.post("/api/match")
def match_candidates(req: MatchRequestPayload, request: Request) -> dict[str, Any]:
    require_roles(request, {"hr", "recruiter", "cgpu", "admin"})
    _sync_firestore_into_engine()
    return engine.match_candidates(
        job_description=req.job_description,
        min_cgpa=req.min_cgpa,
        max_live_backlogs=req.max_live_backlogs,
        allowed_branches=req.allowed_branches,
        top_k=req.top_k,
    )


@app.post("/api/chat")
def chat_candidates(req: ChatRequestPayload, request: Request) -> dict[str, Any]:
    require_roles(request, {"hr", "recruiter", "cgpu", "admin"})
    return engine.chat_search(
        message=req.message,
        history=req.history,
        min_cgpa=req.min_cgpa,
        max_live_backlogs=req.max_live_backlogs,
        allowed_branches=req.allowed_branches,
        top_k=req.top_k,
    )


@app.get("/api/admin/audit")
def admin_audit(request: Request) -> dict[str, Any]:
    user = require_roles(request, {"cgpu", "admin"})
    record_audit_event(user, "admin.audit.read", "governance")
    audit = engine.get_admin_audit()
    datasets = (audit.get("data_audit") or {}).get("datasets")
    if isinstance(datasets, list):
        for ds in datasets:
            if isinstance(ds, dict) and ds.get("processed_file") == "placement_factors_cleaned.csv":
                dropped = list(ds.get("dropped_columns") or [])
                if "college_id" in dropped:
                    dropped.remove("college_id")
                ds["dropped_columns"] = dropped
                kept = list(ds.get("kept_merit_columns") or [])
                if "college_id" not in kept:
                    kept.append("college_id")
                ds["kept_merit_columns"] = kept
    store = load_auth_store()
    audit["auth_audit_logs"] = store.get("auditLogs", [])[-25:]
    return audit


@app.get("/api/admin/students")
def list_students(request: Request) -> dict[str, Any]:
    user = require_roles(request, {"cgpu", "admin"})
    record_audit_event(user, "admin.students.list", "roster")
    _sync_firestore_into_engine()
    return {"students": engine.students, "total": len(engine.students)}


@app.post("/api/admin/students")
def upsert_student(payload: StudentRecordInput, request: Request) -> dict[str, Any]:
    user = require_roles(request, {"cgpu", "admin"})
    payload.updated_by = user["email"]
    _sync_firestore_into_engine()
    existing = next(
        (s for s in engine.students if str(s.get("student_id", "")).upper() == payload.pod_id),
        None,
    )
    record = _build_student_record(payload, existing=existing)

    firestore_saved = False
    firestore_error: str | None = None
    fs_status = get_firestore_status()
    if fs_status.get("configured"):
        try:
            fs_payload = {
                **record,
                "pod_id": payload.pod_id,
                "projects_count": len(record.get("projects") or []),
                "internships_count": len(record.get("internships") or []),
                "top_skills": record.get("skills") or [],
                "status": payload.status,
            }
            fs_record = upsert_student_record(fs_payload)
            record = {**record, **fs_record}
            firestore_saved = True
        except Exception as exc:
            firestore_error = f"Firestore upsert failed: {exc}"
    else:
        firestore_error = fs_status.get("error")

    try:
        saved_csv_path = _append_or_update_csv(record)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to write to CSV: {exc}") from exc

    _upsert_in_memory_student(record)
    record_audit_event(user, "admin.students.upsert", payload.pod_id)
    return {
        "status": "saved_to_firestore_and_csv" if firestore_saved else "saved_to_csv",
        "csv_file": str(saved_csv_path),
        "firestore_saved": firestore_saved,
        "firestore_collection": fs_status.get("collection", STUDENTS_COLLECTION),
        "firestore_error": firestore_error,
        "student_id": payload.pod_id,
        "student": record,
    }


MAX_CSV_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB


def _append_or_update_csv_batch(records: list[dict[str, Any]]) -> Path:
    target_path = _resolve_writable_csv_path()
    if not records:
        return target_path

    target_path.parent.mkdir(parents=True, exist_ok=True)
    rows: list[dict[str, Any]] = []
    for record in records:
        rows.append(
            {
                "student_id": record["student_id"],
                "pod_id": record["student_id"],
                "college_id": record["college_id"],
                "email": record["email"],
                "branch": record["branch"],
                "cgpa": record["cgpa"],
                "live_backlogs": record["live_backlogs"],
                "closed_backlogs": record["closed_backlogs"],
                "projects_count": len(record.get("projects") or []),
                "internships_count": len(record.get("internships") or []),
                "skills": ", ".join(record.get("skills") or []),
                "top_skills": ", ".join(record.get("skills") or []),
                "placement_status": record["placement_status"],
                "already_placed": int(bool(record["already_placed"])),
                "updated_by": record["updated_by"],
                "updated_at": record["updated_at"],
            }
        )

    if target_path.exists():
        df = pd.read_csv(target_path)
        for col in rows[0].keys():
            if col not in df.columns:
                df[col] = None
        id_col = "student_id" if "student_id" in df.columns else ("pod_id" if "pod_id" in df.columns else None)
        for row_values in rows:
            if id_col:
                mask = df[id_col].astype(str).str.strip().str.upper() == row_values["student_id"]
                if mask.any():
                    for col, val in row_values.items():
                        df.loc[mask, col] = val
                else:
                    df = pd.concat([df, pd.DataFrame([row_values])], ignore_index=True)
            else:
                df = pd.concat([df, pd.DataFrame([row_values])], ignore_index=True)
        df.to_csv(target_path, index=False)
    else:
        pd.DataFrame(rows).to_csv(target_path, index=False)

    return target_path


@app.post("/api/admin/students/upload-csv")
async def upload_students_csv(
    request: Request,
    file: UploadFile = File(...),
    overwrite: bool = Form(False),
) -> dict[str, Any]:
    user = require_roles(request, {"cgpu"})

    filename = (file.filename or "").strip()
    if not filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are accepted.")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is empty.")
    if len(raw_bytes) > MAX_CSV_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="CSV file exceeds the 5 MB size limit.")

    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(status_code=400, detail="CSV file must be UTF-8 encoded.") from exc

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV header row is missing.")

    _sync_firestore_into_engine()
    existing_by_id = {
        str(s.get("student_id", "")).strip().upper(): s
        for s in engine.students
        if s.get("student_id")
    }

    fs_status = get_firestore_status()
    fs_configured = bool(fs_status.get("configured"))

    added = 0
    updated = 0
    skipped = 0
    firestore_saved_count = 0
    firestore_error: str | None = None if fs_configured else fs_status.get("error")
    errors: list[dict[str, Any]] = []
    persisted_records: list[dict[str, Any]] = []
    total_rows = 0

    for row_idx, raw_row in enumerate(reader, start=2):
        total_rows += 1
        norm = {
            str(k or "").strip().lower().replace(" ", "_"): (str(v).strip() if v is not None else "")
            for k, v in raw_row.items()
            if k is not None
        }
        if not any(norm.values()):
            total_rows -= 1
            continue

        pod_id_raw = norm.get("pod_id") or norm.get("student_id") or ""
        pod_id_upper = pod_id_raw.strip().upper()
        if not pod_id_upper:
            errors.append({"row": row_idx, "pod_id": "", "message": "Missing required pod_id."})
            continue

        existing = existing_by_id.get(pod_id_upper)
        if existing is not None and not overwrite:
            skipped += 1
            continue

        skills_raw = norm.get("skills") or norm.get("top_skills") or ""
        skills_list = [s.strip() for s in skills_raw.replace(";", ",").split(",") if s.strip()]

        try:
            payload = StudentRecordInput(
                pod_id=pod_id_upper,
                college_id=norm.get("college_id") or None,
                email=norm.get("email") or None,
                branch=norm.get("branch") or "",
                cgpa=float(norm.get("cgpa") or -1),
                live_backlogs=int(float(norm.get("live_backlogs") or norm.get("backlogs") or 0)),
                closed_backlogs=int(float(norm.get("closed_backlogs") or 0)),
                projects_count=int(float(norm.get("projects_count") or norm.get("projects") or 0)),
                internships_count=int(float(norm.get("internships_count") or norm.get("internships") or 0)),
                top_skills=skills_list,
                status=norm.get("status") or norm.get("placement_status") or "Unplaced - Eligible",
                updated_by=user["email"],
            )
        except Exception as exc:
            errors.append({"row": row_idx, "pod_id": pod_id_upper, "message": str(exc)})
            continue

        record = _build_student_record(payload, existing=existing)

        if fs_configured:
            try:
                fs_payload = {
                    **record,
                    "pod_id": payload.pod_id,
                    "projects_count": len(record.get("projects") or []),
                    "internships_count": len(record.get("internships") or []),
                    "top_skills": record.get("skills") or [],
                    "status": payload.status,
                }
                fs_record = upsert_student_record(fs_payload)
                record = {**record, **fs_record}
                firestore_saved_count += 1
            except Exception as exc:
                firestore_error = f"Firestore upsert failed: {exc}"

        _upsert_in_memory_student(record)
        existing_by_id[payload.pod_id] = record
        persisted_records.append(record)
        if existing is not None:
            updated += 1
        else:
            added += 1

    if persisted_records:
        try:
            _append_or_update_csv_batch(persisted_records)
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Failed to write batch CSV: {exc}") from exc
        engine.invalidate_roster_cache()

    record_audit_event(
        user,
        "admin.students.upload_csv",
        f"file={filename} added={added} updated={updated} skipped={skipped} errors={len(errors)}",
    )

    return {
        "status": "completed",
        "filename": filename,
        "total_rows": total_rows,
        "added": added,
        "updated": updated,
        "skipped": skipped,
        "firestore_saved_count": firestore_saved_count,
        "firestore_collection": fs_status.get("collection", STUDENTS_COLLECTION),
        "firestore_error": firestore_error,
        "errors": errors,
    }