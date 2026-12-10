"""FastAPI application entrypoint for Podex."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.matcher import PodMatchEngine
from backend.schemas import MatchRequest, MatchResponse

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"

engine = PodMatchEngine()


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
    return {
        "status": "ok",
        "student_count": len(engine.students),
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
        "min_cgpa": min(cgpas),
        "max_cgpa": max(cgpas),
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
    return engine.get_admin_audit()