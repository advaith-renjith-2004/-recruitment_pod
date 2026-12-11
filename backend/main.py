"""FastAPI application entrypoint for Podex."""

from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
import shutil
from typing import Any, Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import pandas as pd
from pydantic import BaseModel, Field, field_validator

from backend.matcher import PodMatchEngine, build_college_email, generate_college_id
from backend.schemas import MatchRequest, MatchResponse

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
TMP_DIR = Path("/tmp")

engine = PodMatchEngine()


def _source_csv_path() -> Path:
    candidates = [
        BASE_DIR / "data" / "placement_factors_cleaned.csv",
        BASE_DIR / "placement_factors_cleaned.csv",
    ]
    for path in candidates:
        if path.exists():
            return path
    return candidates[0]


def _is_writable_path(path: Path) -> bool:
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        probe = path.parent / f".write_test_{os_pid()}"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink(missing_ok=True)
        return True
    except Exception:
        return False


def os_pid() -> int:
    import os

    return os.getpid()


def _resolve_writable_csv_path() -> Path:
    source = _source_csv_path()
    if _is_writable_path(source):
        return source

    tmp_csv = TMP_DIR / "podex_data" / source.name
    tmp_csv.parent.mkdir(parents=True, exist_ok=True)
    if source.exists() and not tmp_csv.exists():
        shutil.copy2(source, tmp_csv)
    return tmp_csv


CSV_PATH = _resolve_writable_csv_path()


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
    status: Literal["Unplaced - Eligible", "Placed - Standard", "Placed - Dream"] = "Unplaced - Eligible"
    updated_by: str | None = Field(default=None, max_length=120)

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
        cleaned = value.strip()
        if cleaned.startswith("B.Tech - "):
            cleaned = cleaned.replace("B.Tech - ", "", 1).strip()
        return cleaned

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
    """Convert form/API payload into Podex's student dictionary schema with College ID and Email."""
    existing = existing or {}
    full_branch = f"B.Tech - {payload.branch}" if not payload.branch.startswith("B.Tech - ") else payload.branch
    college_id = generate_college_id(
        payload.pod_id,
        full_branch,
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
                "domain": payload.branch,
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
                "summary": f"Applied {', '.join(payload.top_skills[:3]) or 'domain skills'} in {payload.branch}.",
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
        "honors_or_minor": existing.get("honors_or_minor"),
        "publications": existing.get("publications") or [],
        "certifications_and_workshops": existing.get("certifications_and_workshops") or [],
        "semester_cgpa": semester_cgpa,
        "updated_by": payload.updated_by or existing.get("updated_by") or "cgpu@mbcet.ac.in",
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


def _upsert_in_memory_student(record: dict[str, Any]) -> None:
    """Update or insert student record in engine.students and invalidate cached roster."""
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

    if hasattr(engine, "students_by_id") and isinstance(engine.students_by_id, dict):
        engine.students_by_id[pod_id] = record

    if hasattr(engine, "invalidate_roster_cache") and callable(engine.invalidate_roster_cache):
        engine.invalidate_roster_cache()


def _append_or_update_csv(record: dict[str, Any]) -> Path:
    """Append a new student row or update an existing row in the writable CSV."""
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
                df = pd.concat([df, pd.DataFrame([row_values])[df.columns]], ignore_index=True)
        else:
            df = pd.concat([df, pd.DataFrame([row_values])[df.columns]], ignore_index=True)

        df.to_csv(target_path, index=False)
    else:
        pd.DataFrame([row_values]).to_csv(target_path, index=False)

    return target_path


@asynccontextmanager
async def lifespan(_: FastAPI):
    _ = engine.students
    _ = engine.fit_artifact
    try:
        engine.ensure_ollama_running()
    except Exception:
        pass
    yield


app = FastAPI(
    title="Podex",
    description="Reverse-recruitment and bias-free candidate discovery portal.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

if FRONTEND_DIR.exists():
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
        raise HTTPException(status_code=404, detail="Manifest not found")
    return FileResponse(manifest_file, media_type="application/manifest+json")


@app.get("/favicon.png", include_in_schema=False)
def serve_favicon() -> FileResponse:
    favicon_file = FRONTEND_DIR / "favicon.png"
    if not favicon_file.exists():
        raise HTTPException(status_code=404, detail="Favicon not found")
    return FileResponse(favicon_file, media_type="image/png")


@app.get("/api/health")
def health_check() -> dict[str, object]:
    ollama_model = engine.resolve_ollama_model(timeout=1.0)
    active_csv = _resolve_writable_csv_path()
    return {
        "status": "ok",
        "student_count": len(engine.students),
        "csv_path": str(active_csv),
        "csv_exists": active_csv.exists(),
        "model_loaded": engine.model_path.exists(),
        "ollama_available": ollama_model is not None,
        "ollama_model": ollama_model,
    }


@app.get("/api/metadata")
def get_metadata() -> dict[str, object]:
    branches = sorted({s["branch"] for s in engine.students})
    cgpas = [float(s["cgpa"]) for s in engine.students]
    return {
        "branches": branches,
        "min_cgpa": min(cgpas) if cgpas else 0.0,
        "max_cgpa": max(cgpas) if cgpas else 10.0,
        "total_students": len(engine.students),
    }


@app.post("/api/match", response_model=MatchResponse)
def match_candidates(req: MatchRequest) -> dict[str, object]:
    return engine.match_candidates(
        job_description=req.job_description,
        min_cgpa=req.min_cgpa,
        max_live_backlogs=req.max_live_backlogs,
        allowed_branches=req.allowed_branches,
        top_k=req.top_k,
    )


@app.get("/api/admin/audit")
def admin_audit() -> dict[str, object]:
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
    return audit


@app.post("/api/admin/students")
def upsert_student(payload: StudentRecordInput) -> dict[str, object]:
    existing = next(
        (s for s in engine.students if str(s.get("student_id", "")).upper() == payload.pod_id),
        None,
    )
    record = _build_student_record(payload, existing=existing)

    try:
        saved_csv_path = _append_or_update_csv(record)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to write to CSV: {exc}") from exc

    _upsert_in_memory_student(record)
    return {
        "status": "saved_to_csv",
        "csv_file": str(saved_csv_path),
        "student_id": payload.pod_id,
        "student": record,
    }