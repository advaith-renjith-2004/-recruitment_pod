from fastapi import FastAPI, HTTPException, Depends, File, UploadFile, Form
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import json
import os
from pathlib import Path
import uvicorn
from backend.matcher import PodMatchEngine
from backend.schemas import ProjectItem, InternshipItem, PublicationItem, MatchRequest, CandidateMatch, MatchResponse

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"

app = FastAPI()

# Mount static files from frontend/ at /
if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

@app.get("/sw.js", include_in_schema=False)
def serve_sw() -> FileResponse:
    sw_file = FRONTEND_DIR / "sw.js"
    if not sw_file.exists():
        raise HTTPException(status_code=404, detail="Service worker not found")
    return FileResponse(sw_file, headers={"Service-Worker-Allowed": "/"})

@app.get("/manifest.json", include_in_schema=False)
def serve_manifest() -> FileResponse:
    manifest_file = FRONTEND_DIR / "manifest.json"
    if not manifest_file.exists():
        raise HTTPException(status_code=404, detail="Manifest not found")
    return FileResponse(manifest_file)

@app.get("/", include_in_schema=False)
def serve_index() -> FileResponse:
    index_file = FRONTEND_DIR / "index.html"
    if not index_file.exists():
        raise HTTPException(status_code=404, detail="Frontend index.html not found")
    return FileResponse(index_file)

# CORS configuration
origins = [
    "http://localhost",
    "http://localhost:8000",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize the matcher engine
matcher_engine = PodMatchEngine()

# Load portal state from data/portal_state.json
portal_state_path = Path("data/portal_state.json")
if portal_state_path.exists():
    with portal_state_path.open("r", encoding="utf-8") as f:
        portal_state = json.load(f)
else:
    portal_state = {
        "pending_updates": {},
        "faculty_queue": [],
        "recruiter_shortlists": [],
        "placement_policy": {},
        "audit_log": []
    }

# Save portal state to data/portal_state.json
def save_portal_state():
    with portal_state_path.open("w", encoding="utf-8") as f:
        json.dump(portal_state, f, indent=4)

# Helper function to get student record
def get_student_record(student_id: str):
    students_path = Path("data/mock_pod_students.json")
    with students_path.open("r", encoding="utf-8") as f:
        students = json.load(f)
    student = next((s for s in students if s["student_id"] == student_id), None)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    return student

# Helper function to get pending updates for a student
def get_pending_updates(student_id: str):
    return portal_state.get("pending_updates", {}).get(student_id, [])

# Helper function to save pending updates for a student
def save_pending_updates(student_id: str, updates: List[dict]):
    portal_state["pending_updates"][student_id] = updates
    save_portal_state()

# Helper function to get faculty queue
def get_faculty_queue():
    return portal_state.get("faculty_queue", [])

# Helper function to save faculty queue
def save_faculty_queue(queue: List[dict]):
    portal_state["faculty_queue"] = queue
    save_portal_state()

# Helper function to get recruiter shortlists
def get_recruiter_shortlists():
    return portal_state.get("recruiter_shortlists", [])

# Helper function to save recruiter shortlists
def save_recruiter_shortlists(shortlists: List[dict]):
    portal_state["recruiter_shortlists"] = shortlists
    save_portal_state()

# Helper function to get placement policy
def get_placement_policy():
    return portal_state.get("placement_policy", {})

# Helper function to save placement policy
def save_placement_policy(policy: dict):
    portal_state["placement_policy"] = policy
    save_portal_state()

# Helper function to get audit log
def get_audit_log():
    return portal_state.get("audit_log", [])

# Helper function to save audit log
def save_audit_log(log: List[dict]):
    portal_state["audit_log"] = log
    save_portal_state()

# Endpoint to get student record
@app.get("/api/students/{student_id}")
async def get_student(student_id: str):
    student = get_student_record(student_id)
    pending_updates = get_pending_updates(student_id)
    return {"student": student, "pending_updates": pending_updates}

# Endpoint to save pending updates for a student
@app.post("/api/students/{student_id}/updates")
async def save_student_updates(student_id: str, updates: List[dict]):
    save_pending_updates(student_id, updates)
    return {"message": "Updates saved successfully"}

# Endpoint to get faculty queue
@app.get("/api/faculty/queue")
async def get_faculty_queue_endpoint():
    return {"queue": get_faculty_queue()}

# Endpoint to verify student updates
@app.post("/api/faculty/verify")
async def verify_student_updates(update_id: str, action: str):
    queue = get_faculty_queue()
    updated_queue = [u for u in queue if u["id"] != update_id]
    if action == "approve":
        updated_queue.append({"id": update_id, "status": "approved"})
    elif action == "return":
        updated_queue.append({"id": update_id, "status": "returned"})
    save_faculty_queue(updated_queue)
    return {"message": "Update verified successfully"}

# Endpoint to run backend/matcher.py
@app.post("/api/search")
async def search(job_description: str, min_cgpa: float = 0.0, max_live_backlogs: int = 0, allowed_branches: List[str] = None):
    policy = get_placement_policy()
    results = matcher_engine.match_candidates(
        job_description=job_description,
        min_cgpa=min_cgpa,
        max_live_backlogs=max_live_backlogs,
        allowed_branches=allowed_branches,
        top_k=20,
    )
    return results

# Endpoint to submit recruiter shortlist
@app.post("/api/shortlists")
async def submit_shortlist(shortlist: List[dict]):
    save_recruiter_shortlists(shortlist)
    return {"message": "Shortlist submitted successfully"}

# Endpoint to approve recruiter shortlist
@app.post("/api/shortlists/{id}/approve")
async def approve_shortlist(id: str):
    shortlists = get_recruiter_shortlists()
    updated_shortlists = [s for s in shortlists if s["id"] != id]
    updated_shortlists.append({"id": id, "status": "approved"})
    save_recruiter_shortlists(updated_shortlists)
    return {"message": "Shortlist approved successfully"}

# Endpoint to get admin overview
@app.get("/api/admin/overview")
async def get_admin_overview():
    branch_stats = matcher_engine.get_admin_audit()["branch_breakdown"]
    audit_log = get_audit_log()
    return {"branch_stats": branch_stats, "audit_log": audit_log}

# Run the app
if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
