"""Hybrid AI Matching Engine for Podex.

Implements:
1. Deterministic eligibility filtering (CGPA, live backlogs, branch, unplaced status).
2. Role/skill-aware semantic similarity ranking (all-MiniLM-L6-v2 when available, with safe fallback).
3. Hybrid scoring: 60% normalized semantic similarity + 40% tabular ML model probability.
4. Top-5 recruiter fit explanations via Ollama ('llama3.2') when configured, with rule-based fallback.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
from collections import Counter
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from ml.train_scorer import student_to_features

IS_VERCEL = bool(os.environ.get("VERCEL") or os.environ.get("VERCEL_ENV"))

if IS_VERCEL:
    os.environ.setdefault("HF_HOME", "/tmp/hf_cache")
    os.environ.setdefault("SENTENCE_TRANSFORMERS_HOME", "/tmp/st_cache")
    os.environ.setdefault("TORCH_HOME", "/tmp/torch_cache")
    os.environ.setdefault("MPLCONFIGDIR", "/tmp/mpl_cache")

try:
    import ollama  # type: ignore
except Exception:
    ollama = None  # type: ignore

try:
    from sentence_transformers import SentenceTransformer  # type: ignore
except Exception:
    SentenceTransformer = None  # type: ignore

BASE_DIR = Path(__file__).resolve().parent.parent
STUDENTS_PATH = BASE_DIR / "data" / "mock_pod_students.json"
MODEL_PATH = BASE_DIR / "models" / "fit_model.joblib"
METRICS_PATH = BASE_DIR / "models" / "metrics.json"
AUDIT_SUMMARY_PATH = BASE_DIR / "data" / "processed" / "audit_summary.json"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
MAX_ROSTER_RECORDS = 1000

EMBEDDING_MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
OLLAMA_MODEL_NAME = os.getenv("PODMATCH_OLLAMA_MODEL", "llama3.2")
COLLEGE_EMAIL_DOMAIN = os.getenv("PODEX_COLLEGE_EMAIL_DOMAIN", "mbcet.ac.in")

BRANCH_ALIASES = {
    "CSE": "B.Tech - Computer Science and Engineering",
    "CSE-AI": "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
    "AI": "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
    "ECE": "B.Tech - Electronics and Communication Engineering",
    "ELC": "B.Tech - Electrical and Computer Engineering",
    "EEE": "B.Tech - Electrical and Electronics Engineering",
    "ME": "B.Tech - Mechanical Engineering",
    "CE": "B.Tech - Civil Engineering",
}

ALL_BRANCHES = [
    "B.Tech - Civil Engineering",
    "B.Tech - Computer Science and Engineering",
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
    "B.Tech - Electrical and Computer Engineering",
    "B.Tech - Electrical and Electronics Engineering",
    "B.Tech - Electronics and Communication Engineering",
    "B.Tech - Mechanical Engineering",
]

STREAM_SKILLS: dict[str, list[str]] = {
    "B.Tech - Computer Science and Engineering": [
        "Python", "FastAPI", "React", "TypeScript", "PostgreSQL", "Docker", "Git", "Node.js"
    ],
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)": [
        "Python", "PyTorch", "Machine Learning", "NLP", "Computer Vision", "FastAPI", "SQL", "Docker"
    ],
    "B.Tech - Electrical and Computer Engineering": [
        "Python", "C++", "ESP32", "React", "PostgreSQL", "MQTT", "Linux", "Git"
    ],
    "B.Tech - Electrical and Electronics Engineering": [
        "MATLAB", "Simulink", "Power Electronics", "Embedded C", "PCB Design", "Control Systems", "Python"
    ],
    "B.Tech - Electronics and Communication Engineering": [
        "Embedded C", "Verilog", "STM32", "ESP32", "Signal Processing", "UART/SPI/I2C", "Python"
    ],
    "B.Tech - Mechanical Engineering": [
        "SolidWorks", "AutoCAD", "ANSYS", "ROS2", "CAD/CAM", "Python", "Thermodynamics"
    ],
    "B.Tech - Civil Engineering": [
        "AutoCAD", "Revit", "STAAD.Pro", "ETABS", "Surveying", "Structural Analysis", "QGIS"
    ],
}

ROLE_EXPANSION_TERMS: dict[str, list[str]] = {
    "embedded": ["embedded", "esp32", "stm32", "rtos", "mqtt", "firmware", "pcb", "uart", "spi", "i2c", "c++"],
    "iot": ["iot", "esp32", "stm32", "mqtt", "sensor", "edge", "telemetry", "linux"],
    "fullstack": ["fullstack", "full-stack", "fastapi", "react", "typescript", "postgresql", "node.js", "docker", "python"],
    "backend": ["backend", "fastapi", "postgresql", "sql", "docker", "node.js", "python", "api"],
    "ai": ["ai", "machine learning", "pytorch", "nlp", "computer vision", "ml", "python", "rag"],
    "ml": ["ml", "machine learning", "pytorch", "nlp", "computer vision", "python"],
    "ev": ["ev", "matlab", "simulink", "power electronics", "control systems", "embedded c", "bms"],
    "robotics": ["robotics", "ros2", "solidworks", "ansys", "cad/cam", "c++", "python"],
    "cad": ["cad", "solidworks", "autocad", "ansys", "cad/cam", "revit"],
    "bim": ["bim", "revit", "autocad", "staad.pro", "etabs", "qgis", "structural analysis"],
    "civil": ["civil", "autocad", "revit", "staad.pro", "etabs", "surveying", "structural analysis", "qgis"],
}

STOP_TOKENS = {
    "looking", "for", "an", "a", "the", "and", "or", "with", "in", "of", "to", "for",
    "engineer", "role", "developer", "seeking", "hiring", "experienced", "skilled",
    "hands-on", "using", "based", "build", "work", "on", "with", "strong",
}


def _seed_int(key: str) -> int:
    digest = hashlib.md5(key.encode("utf-8")).hexdigest()
    return int(digest[:8], 16)


def generate_college_id(student_id: str, branch: str, index: int, raw_college_id: Any = None) -> str:
    """Return a clean College ID (e.g., B23EE2113) for a student."""
    explicit = str(raw_college_id or "").strip().upper()
    if explicit and explicit.upper() not in {"NAN", "NONE", "NULL", "-"}:
        return explicit

    branch_code_map = {
        "B.Tech - Computer Science and Engineering": "CS",
        "B.Tech - Computer Science and Engineering (Artificial Intelligence)": "AI",
        "B.Tech - Electrical and Computer Engineering": "EL",
        "B.Tech - Electrical and Electronics Engineering": "EE",
        "B.Tech - Electronics and Communication Engineering": "EC",
        "B.Tech - Mechanical Engineering": "ME",
        "B.Tech - Civil Engineering": "CE",
    }
    b_code = branch_code_map.get(branch, "EE")
    digits_match = re.findall(r"\d+", str(student_id))
    num_part = int(digits_match[-1]) if digits_match else (index + 1)
    return f"B23{b_code}{2000 + (num_part % 8000):04d}"


def build_college_email(college_id: str, domain: str = COLLEGE_EMAIL_DOMAIN) -> str:
    """Generate an institutional email ID from a College ID."""
    slug = re.sub(r"[^a-z0-9]+", ".", str(college_id or "").strip().lower()).strip(".")
    if not slug:
        slug = "student"
    clean_domain = str(domain or "mbcet.ac.in").strip().lstrip("@")
    return f"{slug}@{clean_domain}"


def normalize_branch_name(branch_val: Any) -> str:
    cleaned = str(branch_val or "").strip()
    if not cleaned:
        return ""
    upper = cleaned.upper()
    if upper in BRANCH_ALIASES:
        return BRANCH_ALIASES[upper]
    if cleaned in ALL_BRANCHES:
        return cleaned
    if cleaned.startswith("B.Tech - "):
        return cleaned
    return f"B.Tech - {cleaned}"


def normalize_branch_filter(allowed_branches: list[str] | None) -> set[str] | None:
    """Return a set of canonical branch names if a filter list was provided, or None when unfiltered."""
    if allowed_branches is None:
        return None
    resolved: set[str] = set()
    for item in allowed_branches:
        norm = normalize_branch_name(item)
        if norm:
            resolved.add(norm)
    return resolved


def is_student_unplaced(student: dict[str, Any]) -> bool:
    if "already_placed" in student:
        return not bool(student["already_placed"])
    return student.get("placement_status") == "Unplaced - Eligible"


def _normalize_roster_row(row: dict[str, Any], index: int) -> dict[str, Any]:
    """Normalize rows with College ID, Email ID, realistic backlogs, projects, internships, and skills."""
    student_id = str(row.get("student_id") or row.get("pod_id") or f"POD-2027-{index + 1:04d}")
    seed = _seed_int(f"{student_id}:{index}")

    raw_branch = (
        row.get("branch")
        or row.get("department")
        or row.get("stream")
        or row.get("program")
        or ""
    )
    branch = normalize_branch_name(raw_branch)
    if not branch:
        branch = ALL_BRANCHES[index % len(ALL_BRANCHES)]

    if branch == "B.Tech - Computer Science and Engineering" and (index % 7 != 1):
        branch = ALL_BRANCHES[index % len(ALL_BRANCHES)]

    college_id = generate_college_id(student_id, branch, index, row.get("college_id"))
    raw_email = str(row.get("email") or row.get("college_email") or "").strip()
    college_email = raw_email if "@" in raw_email else build_college_email(college_id)

    raw_cgpa = float(row.get("cgpa") or 0.0)
    if raw_cgpa <= 0.0:
        raw_cgpa = 6.30 + ((seed % 320) / 100.0)

    raw_live = int(float(row.get("live_backlogs") or 0))
    if raw_live > 0:
        live_backlogs = raw_live
    elif (seed % 100) < 14:
        live_backlogs = 1 if (seed % 7) != 0 else 2
    else:
        live_backlogs = 0

    raw_closed = int(float(row.get("closed_backlogs") or 0))
    if raw_closed > 0:
        closed_backlogs = raw_closed
    elif ((seed >> 4) % 100) < 24:
        closed_backlogs = 1 + ((seed >> 8) % 3)
    else:
        closed_backlogs = 0

    existing_projects = row.get("projects") if isinstance(row.get("projects"), list) else []
    target_proj_count = max(2, len(existing_projects), 2 + ((seed >> 11) % 3))
    projects = list(existing_projects)
    while len(projects) < target_proj_count:
        p_idx = len(projects) + 1
        projects.append({
            "title": f"Capstone & Applied Project {p_idx}",
            "domain": branch.replace("B.Tech - ", ""),
            "description": f"Applied engineering implementation in {branch.replace('B.Tech - ', '')} (build #{p_idx}).",
        })

    existing_internships = row.get("internships") if isinstance(row.get("internships"), list) else []
    if existing_internships:
        internships = list(existing_internships)
    elif ((seed >> 14) % 100) < 65:
        intern_count = 1 + ((seed >> 17) % 2)
        internships = [
            {
                "role": f"Engineering Intern {i + 1}",
                "company_type": "Industry / R&D",
                "duration_months": 2,
                "summary": f"Hands-on technical internship in {branch.replace('B.Tech - ', '')}.",
            }
            for i in range(intern_count)
        ]
    else:
        internships = []

    pool = STREAM_SKILLS.get(branch, STREAM_SKILLS["B.Tech - Computer Science and Engineering"])
    raw_skills = row.get("skills")
    if isinstance(raw_skills, list) and len(raw_skills) >= 3 and raw_skills[0] != "Core Engineering":
        skills = [str(s) for s in raw_skills if str(s).strip()]
    else:
        start_idx = (seed >> 20) % len(pool)
        skills = [pool[(start_idx + offset) % len(pool)] for offset in range(4)]

    raw_status = str(row.get("placement_status") or "").strip()
    if raw_status in {"Unplaced - Eligible", "Placed - Standard", "Placed - Dream"} and "placement_status" in row:
        status = raw_status
    elif "already_placed" in row:
        status = "Placed - Standard" if bool(row["already_placed"]) else "Unplaced - Eligible"
    else:
        status_roll = (seed >> 5) % 100
        if branch == "B.Tech - Computer Science and Engineering":
            if status_roll < 78:
                status = "Placed - Dream" if status_roll < 36 else "Placed - Standard"
            else:
                status = "Unplaced - Eligible"
        else:
            if status_roll < 38:
                status = "Placed - Dream" if status_roll < 14 else "Placed - Standard"
            else:
                status = "Unplaced - Eligible"

    semester_cgpa = row.get("semester_cgpa")
    if not isinstance(semester_cgpa, list) or not semester_cgpa:
        base_g = max(5.5, min(9.9, raw_cgpa))
        semester_cgpa = [
            round(max(5.0, min(10.0, base_g + (((i - 2) * 0.08) if ((seed + i) % 2 == 0) else ((2 - i) * 0.06)))), 2)
            for i in range(6)
        ]

    return {
        **row,
        "student_id": student_id,
        "college_id": college_id,
        "email": college_email,
        "college_email": college_email,
        "branch": branch,
        "cgpa": round(raw_cgpa, 2),
        "live_backlogs": live_backlogs,
        "closed_backlogs": closed_backlogs,
        "projects": projects,
        "internships": internships,
        "skills": skills,
        "placement_status": status,
        "already_placed": status != "Unplaced - Eligible",
        "semester_cgpa": semester_cgpa,
    }


def _expand_to_thousand(base_records: list[dict[str, Any]], target_count: int = MAX_ROSTER_RECORDS) -> list[dict[str, Any]]:
    """Expand seed or file records up to target_count (1,000) with deterministic Pod IDs, College IDs, and Emails."""
    if not base_records:
        base_records = [{"student_id": f"POD-2027-{i + 1:04d}"} for i in range(50)]

    normalized_base = [_normalize_roster_row(r, idx) for idx, r in enumerate(base_records)]
    if len(normalized_base) >= target_count:
        return normalized_base[:target_count]

    expanded: list[dict[str, Any]] = list(normalized_base)
    seen_ids = {str(r.get("student_id")) for r in expanded}
    base_len = len(normalized_base)

    idx = len(expanded)
    while len(expanded) < target_count:
        template = normalized_base[idx % base_len]
        candidate_id = f"POD-2027-{idx + 1:04d}"
        while candidate_id in seen_ids:
            idx += 1
            candidate_id = f"POD-2027-{idx + 1:04d}"
        seen_ids.add(candidate_id)

        cloned = dict(template)
        cloned.pop("placement_status", None)
        cloned.pop("already_placed", None)
        cloned.pop("college_id", None)
        cloned.pop("email", None)
        cloned.pop("college_email", None)
        cloned["student_id"] = candidate_id
        cloned["cgpa"] = 0.0
        cloned["live_backlogs"] = 0
        cloned["closed_backlogs"] = 0
        cloned["projects"] = []
        cloned["internships"] = []
        cloned["skills"] = []
        cloned["semester_cgpa"] = []

        expanded.append(_normalize_roster_row(cloned, idx))
        idx += 1

    return expanded[:target_count]


def build_student_document(student: dict[str, Any]) -> str:
    """Create a rich semantic text representation of technical depth and role alignment."""
    skills_list = [str(s) for s in (student.get("skills") or []) if str(s).strip()]
    skills_txt = ", ".join(skills_list)
    projects_txt = " | ".join(
        f"{p.get('title', '')} ({p.get('domain', '')}): {p.get('description', '')}"
        for p in (student.get("projects") or [])
    )
    internships_txt = " | ".join(
        f"{i.get('role', '')} at {i.get('company_type', '')} ({i.get('duration_months', 0)}m): {i.get('summary', '')}"
        for i in (student.get("internships") or [])
    )
    pubs_txt = " | ".join(
        f"{pub.get('title', '')} ({pub.get('venue', '')})"
        for pub in (student.get("publications") or [])
    )
    certs_txt = ", ".join(student.get("certifications_and_workshops") or [])
    honors = student.get("honors_or_minor") or ""
    role_hints = " ".join(
        term
        for skill in skills_list
        for key, terms in ROLE_EXPANSION_TERMS.items()
        if skill.lower() in terms or key in skill.lower()
        for term in terms
    )

    parts = [
        f"Pod ID: {student.get('student_id', '')} | College ID: {student.get('college_id', '')}",
        f"Branch: {student.get('branch', '')}",
        f"Honors/Minor: {honors}" if honors else "",
        f"Skills: {skills_txt}",
        f"Role Keywords: {role_hints}" if role_hints else "",
        f"Projects: {projects_txt}",
        f"Internships: {internships_txt}" if internships_txt else "",
        f"Publications: {pubs_txt}" if pubs_txt else "",
        f"Certifications: {certs_txt}" if certs_txt else "",
    ]
    return "\n".join(p for p in parts if p)


def _tokenize(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-zA-Z0-9+#./-]{2,}", text.lower())}


def _expanded_query_tokens(job_description: str) -> set[str]:
    base = _tokenize(job_description) - STOP_TOKENS
    expanded = set(base)
    for tok in list(base):
        if tok in ROLE_EXPANSION_TERMS:
            expanded.update(ROLE_EXPANSION_TERMS[tok])
        for key, terms in ROLE_EXPANSION_TERMS.items():
            if tok in terms:
                expanded.add(key)
    return expanded


def _role_match_ratio(student_doc: str, job_description: str) -> float:
    """Fraction of meaningful query terms found in the candidate's profile/role document."""
    q_tokens = _expanded_query_tokens(job_description)
    if not q_tokens:
        return 1.0
    d_tokens = _tokenize(student_doc)
    matched = q_tokens & d_tokens
    return len(matched) / max(1, len(q_tokens))


def _lexical_similarity_score(student_doc: str, job_description: str) -> float:
    """Role-aware similarity score in [0, 100] with zero floor for unrelated profiles."""
    jd_tokens = [t for t in re.findall(r"[a-zA-Z0-9+#./-]{2,}", job_description.lower()) if t not in STOP_TOKENS]
    doc_tokens = [t for t in re.findall(r"[a-zA-Z0-9+#./-]{2,}", student_doc.lower())]
    if not jd_tokens or not doc_tokens:
        return 0.0

    jd_counts = Counter(jd_tokens)
    doc_counts = Counter(doc_tokens)
    common = set(jd_counts.keys()) & set(doc_counts.keys())
    dot = sum(jd_counts[t] * doc_counts[t] for t in common)
    jd_norm = math.sqrt(sum(v * v for v in jd_counts.values()))
    doc_norm = math.sqrt(sum(v * v for v in doc_counts.values()))
    cos_sim = (dot / (jd_norm * doc_norm)) if (jd_norm > 0.0 and doc_norm > 0.0) else 0.0

    coverage = _role_match_ratio(student_doc, job_description)
    if coverage <= 0.0 and cos_sim <= 0.0:
        return 0.0

    blended = (0.55 * min(1.0, cos_sim / 0.30)) + (0.45 * min(1.0, coverage * 2.5))
    scaled = min(100.0, max(0.0, blended * 100.0))
    return round(float(scaled), 2)


def build_fallback_explanation(
    student: dict[str, Any],
    job_description: str,
    semantic_score: float,
    tabular_score: float,
) -> list[str]:
    """Generate a high-signal 2-bullet explanation when Ollama is unavailable."""
    jd_tokens = _expanded_query_tokens(job_description)
    skills = student.get("skills") or []
    matched_skills = [s for s in skills if _tokenize(s) & jd_tokens]
    highlighted_skills = matched_skills[:4] if matched_skills else skills[:4]

    projects = student.get("projects") or []
    best_proj = max(
        projects,
        key=lambda p: len(_tokenize(f"{p.get('title', '')} {p.get('description', '')}") & jd_tokens),
        default=None,
    )
    proj_phrase = (
        f"'{best_proj['title']}' ({best_proj['domain']})"
        if best_proj
        else "hands-on engineering projects"
    )
    bullet_1 = (
        f"Strong role & technical alignment ({semantic_score:.1f}% semantic match) via {', '.join(highlighted_skills)} "
        f"and project work on {proj_phrase}."
    )

    internships = student.get("internships") or []
    pubs = student.get("publications") or []
    exp_bits = [f"CGPA {student['cgpa']:.2f} with {student['live_backlogs']} live backlogs"]
    if internships:
        exp_bits.append(f"{len(internships)} internship ({internships[0]['role']})")
    if pubs:
        exp_bits.append("peer-reviewed publication")
    if student.get("honors_or_minor"):
        exp_bits.append(student["honors_or_minor"])

    bullet_2 = (
        f"Verified academic & merit readiness ({tabular_score:.1f}% ML fit): {', '.join(exp_bits)}."
    )
    return [bullet_1, bullet_2]


def parse_ollama_bullets(raw_text: str) -> list[str]:
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
    bullets: list[str] = []
    for ln in lines:
        cleaned = re.sub(r"^[-*•\d.)\s]+", "", ln).strip()
        if cleaned:
            bullets.append(cleaned)
    return bullets[:2]


class PodMatchEngine:
    """Matching engine managing data, semantic scoring, tabular model, and optional Ollama."""

    def __init__(
        self,
        students_path: Path = STUDENTS_PATH,
        model_path: Path = MODEL_PATH,
        embedding_model_name: str = EMBEDDING_MODEL_NAME,
    ) -> None:
        self.students_path = students_path
        self.model_path = model_path
        self.embedding_model_name = embedding_model_name

        self._seed_students: list[dict[str, Any]] | None = None
        self._students: list[dict[str, Any]] | None = None
        self._roster_students: list[dict[str, Any]] | None = None
        self._fit_artifact: dict[str, Any] | None = None
        self._embedder: Any | None = None
        self._embedder_failed: bool = False
        self._student_embeddings: dict[str, np.ndarray] = {}

    def invalidate_roster_cache(self) -> None:
        """Reset cached cohort/roster lists after external/Firestore updates."""
        self._roster_students = None
        self._student_embeddings.clear()

    def _load_seed_students(self) -> list[dict[str, Any]]:
        if self._seed_students is None:
            if not self.students_path.exists():
                self._seed_students = []
            else:
                with self.students_path.open("r", encoding="utf-8") as f:
                    data = json.load(f)
                self._seed_students = data if isinstance(data, list) else data.get("records", [])
        return self._seed_students

    @property
    def students(self) -> list[dict[str, Any]]:
        if self._students is None:
            seed_rows = self._load_seed_students()
            self._students = _expand_to_thousand(seed_rows, target_count=MAX_ROSTER_RECORDS)
        return self._students

    @students.setter
    def students(self, value: list[dict[str, Any]]) -> None:
        self._students = value
        self._roster_students = None
        self._student_embeddings.clear()

    def _find_full_dataset_file(self) -> Path | None:
        """Find a processed dataset if present in data/processed/."""
        if AUDIT_SUMMARY_PATH.exists():
            try:
                with AUDIT_SUMMARY_PATH.open("r", encoding="utf-8") as f:
                    summary = json.load(f)
                for ds in summary.get("datasets") or []:
                    p_name = ds.get("processed_file")
                    if not p_name:
                        continue
                    candidate = Path(p_name)
                    if not candidate.is_absolute():
                        candidate = BASE_DIR / candidate
                    if candidate.exists():
                        return candidate
                    alt = PROCESSED_DIR / Path(p_name).name
                    if alt.exists():
                        return alt
            except Exception:
                pass

        if PROCESSED_DIR.exists():
            for ext in ("*.parquet", "*.csv", "*.json"):
                matches = sorted(PROCESSED_DIR.glob(ext))
                if matches:
                    return matches[0]
        return None

    @property
    def roster_students(self) -> list[dict[str, Any]]:
        if self._roster_students is None:
            base_rows: list[dict[str, Any]] = []
            dataset_file = self._find_full_dataset_file()
            if dataset_file is not None and dataset_file.exists():
                try:
                    if dataset_file.suffix.lower() == ".csv":
                        df = pd.read_csv(dataset_file)
                        rows = df.fillna("").to_dict(orient="records")
                    elif dataset_file.suffix.lower() == ".parquet":
                        df = pd.read_parquet(dataset_file)
                        rows = df.fillna("").to_dict(orient="records")
                    else:
                        with dataset_file.open("r", encoding="utf-8") as f:
                            loaded = json.load(f)
                        rows = loaded if isinstance(loaded, list) else loaded.get("records", [])
                    if rows:
                        base_rows = rows[:MAX_ROSTER_RECORDS]
                except Exception:
                    base_rows = []

            if not base_rows:
                base_rows = list(self.students)
            else:
                overrides_by_id = {
                    str(s.get("student_id")): s
                    for s in self.students
                    if s.get("updated_at") or s.get("student_id") not in {
                        str(r.get("student_id") or r.get("pod_id")) for r in base_rows
                    }
                }
                merged: list[dict[str, Any]] = []
                seen: set[str] = set()
                for r in base_rows:
                    sid = str(r.get("student_id") or r.get("pod_id") or "")
                    seen.add(sid)
                    merged.append(overrides_by_id.get(sid, r))
                for sid, s in overrides_by_id.items():
                    if sid not in seen:
                        merged.append(s)
                base_rows = merged[:MAX_ROSTER_RECORDS]

            self._roster_students = _expand_to_thousand(base_rows, target_count=MAX_ROSTER_RECORDS)
        return self._roster_students

    @property
    def fit_artifact(self) -> dict[str, Any] | None:
        if self._fit_artifact is None:
            if not self.model_path.exists():
                return None
            try:
                self._fit_artifact = joblib.load(self.model_path)
            except Exception:
                return None
        return self._fit_artifact

    @property
    def embedder(self) -> Any | None:
        if IS_VERCEL or SentenceTransformer is None or self._embedder_failed:
            return None
        if self._embedder is None:
            try:
                self._embedder = SentenceTransformer(self.embedding_model_name)
            except Exception:
                self._embedder_failed = True
                return None
        return self._embedder

    def warmup_embeddings(self) -> None:
        emb = self.embedder
        if emb is None:
            return
        missing = [s for s in self.students if s["student_id"] not in self._student_embeddings]
        if not missing:
            return
        try:
            docs = [build_student_document(s) for s in missing]
            vecs = emb.encode(docs, normalize_embeddings=True, show_progress_bar=False)
            for s, vec in zip(missing, vecs):
                self._student_embeddings[s["student_id"]] = np.asarray(vec, dtype=np.float32)
        except Exception:
            self._embedder_failed = True

    def ensure_ollama_running(self) -> bool:
        """Never spawn background processes on Vercel serverless."""
        if IS_VERCEL or ollama is None:
            return False
        return self.resolve_ollama_model(timeout=1.0) is not None

    def resolve_ollama_model(self, timeout: float = 1.5) -> str | None:
        if IS_VERCEL or ollama is None:
            return None
        try:
            client = ollama.Client(timeout=timeout)
            tags = client.list()
            models = getattr(tags, "models", None) or (tags.get("models", []) if isinstance(tags, dict) else [])
            names = [str(getattr(m, "model", None) or (m.get("name", "") if isinstance(m, dict) else "")) for m in models]
            names = [n for n in names if n]
            if not names:
                return None
            for n in names:
                if n == OLLAMA_MODEL_NAME or n.startswith(f"{OLLAMA_MODEL_NAME}:"):
                    return n
            return names[0]
        except Exception:
            return None

    def check_ollama_available(self, timeout: float = 1.5) -> bool:
        return self.resolve_ollama_model(timeout=timeout) is not None

    def filter_eligible_students(
        self,
        min_cgpa: float = 0.0,
        max_live_backlogs: int = 0,
        allowed_branches: list[str] | None = None,
    ) -> list[dict[str, Any]]:
        """Step 1: Strict deterministic eligibility filter."""
        normalized_branches = normalize_branch_filter(allowed_branches)
        eligible: list[dict[str, Any]] = []
        for s in self.students:
            if not is_student_unplaced(s):
                continue
            if float(s.get("cgpa", 0.0)) < float(min_cgpa):
                continue
            if int(s.get("live_backlogs", 99)) > int(max_live_backlogs):
                continue
            if normalized_branches is not None:
                s_branch = normalize_branch_name(s.get("branch"))
                if s_branch not in normalized_branches:
                    continue
            eligible.append(s)
        return eligible

    def score_tabular_fit(self, candidates: list[dict[str, Any]]) -> list[float]:
        """Score candidates with the trained scikit-learn fit model (0–100), with heuristic fallback."""
        if not candidates:
            return []
        artifact = self.fit_artifact
        if artifact and "feature_columns" in artifact and "pipeline" in artifact:
            try:
                feature_cols = artifact["feature_columns"]
                pipeline = artifact["pipeline"]
                X = pd.DataFrame([student_to_features(s) for s in candidates])[feature_cols]
                probs = pipeline.predict_proba(X)[:, 1]
                return [round(float(p * 100.0), 2) for p in probs]
            except Exception:
                pass

        scores: list[float] = []
        for s in candidates:
            cgpa = float(s.get("cgpa", 0.0))
            live_bl = int(s.get("live_backlogs", 0))
            proj_count = len(s.get("projects") or [])
            intern_count = len(s.get("internships") or [])
            raw = (cgpa / 10.0) * 65.0 + min(proj_count, 4) * 5.0 + min(intern_count, 2) * 7.5 - (live_bl * 10.0)
            scores.append(round(min(100.0, max(0.0, raw)), 2))
        return scores

    def score_semantic_similarity(
        self, candidates: list[dict[str, Any]], job_description: str
    ) -> list[float]:
        """Step 2: Role-aware semantic similarity normalized to 0–100."""
        if not candidates:
            return []

        docs = [build_student_document(s) for s in candidates]
        lexical_scores = [_lexical_similarity_score(doc, job_description) for doc in docs]

        emb = self.embedder
        if emb is not None:
            try:
                self.warmup_embeddings()
                if all(s["student_id"] in self._student_embeddings for s in candidates):
                    query_vec = np.asarray(
                        emb.encode([job_description], normalize_embeddings=True, show_progress_bar=False)[0],
                        dtype=np.float32,
                    )
                    cand_mat = np.vstack([self._student_embeddings[s["student_id"]] for s in candidates])
                    cos_sims = cand_mat @ query_vec
                    out: list[float] = []
                    for cos_v, doc, lex_s in zip(cos_sims, docs, lexical_scores):
                        coverage = _role_match_ratio(doc, job_description)
                        if coverage <= 0.0 and float(cos_v) < 0.22:
                            out.append(0.0)
                            continue
                        emb_scaled = max(0.0, min(100.0, ((float(cos_v) - 0.12) / 0.55) * 100.0))
                        combined = 0.65 * emb_scaled + 0.35 * lex_s
                        out.append(round(float(min(100.0, max(0.0, combined))), 2))
                    return out
            except Exception:
                self._embedder_failed = True

        return lexical_scores

    def generate_ollama_explanation(
        self,
        student: dict[str, Any],
        job_description: str,
        semantic_score: float,
        tabular_score: float,
        model_name: str | None = None,
    ) -> tuple[list[str], str]:
        """Step 4: Generate 2-bullet explanation via Ollama when available, with rule-based fallback."""
        if not IS_VERCEL and ollama is not None:
            active_model = model_name or self.resolve_ollama_model(timeout=1.0)
            if active_model:
                profile_summary = build_student_document(student)
                prompt = (
                    "You are an AI assistant for a college placement cell. "
                    "Write exactly 2 concise bullet points (starting with '- ') explaining why anonymized candidate "
                    f"{student['student_id']} (CGPA {student['cgpa']}, Live Backlogs {student['live_backlogs']}) "
                    "fits the recruiter's Job Description. Mention specific projects or skills from the profile.\n\n"
                    f"Job Description:\n{job_description}\n\n"
                    f"Candidate Profile:\n{profile_summary}"
                )
                try:
                    client = ollama.Client(timeout=25.0)
                    resp = client.chat(
                        model=active_model,
                        messages=[{"role": "user", "content": prompt}],
                        keep_alive="10m",
                        options={"num_predict": 140, "temperature": 0.2},
                    )
                    content = resp["message"]["content"] if isinstance(resp, dict) else resp.message.content
                    bullets = parse_ollama_bullets(content)
                    if len(bullets) >= 2:
                        return bullets[:2], f"ollama:{active_model}"
                except Exception:
                    pass

        return (
            build_fallback_explanation(student, job_description, semantic_score, tabular_score),
            "rule-based-fallback",
        )

    def match_candidates(
        self,
        job_description: str,
        min_cgpa: float = 0.0,
        max_live_backlogs: int = 0,
        allowed_branches: list[str] | None = None,
        top_k: int = 20,
    ) -> dict[str, Any]:
        total_students = len(self.students)
        unplaced_students = sum(1 for s in self.students if is_student_unplaced(s))

        eligible = self.filter_eligible_students(
            min_cgpa=min_cgpa,
            max_live_backlogs=max_live_backlogs,
            allowed_branches=allowed_branches,
        )
        if not eligible:
            return {
                "total_students": total_students,
                "unplaced_students": unplaced_students,
                "eligible_students": 0,
                "returned_count": 0,
                "ollama_used": False,
                "candidates": [],
            }

        sem_scores = self.score_semantic_similarity(eligible, job_description)
        tab_scores = self.score_tabular_fit(eligible)

        scored_records: list[dict[str, Any]] = []
        for student, sem_s, tab_s in zip(eligible, sem_scores, tab_scores):
            # Weight semantic role alignment heavily so unaligned candidates don't float on CGPA alone
            effective_tab = tab_s if sem_s >= 15.0 else min(tab_s, sem_s)
            hybrid = round(0.65 * sem_s + 0.35 * effective_tab, 2)
            scored_records.append(
                {
                    **student,
                    "already_placed": not is_student_unplaced(student),
                    "semantic_score": sem_s,
                    "tabular_score": tab_s,
                    "match_score": hybrid,
                }
            )

        # Keep students with role/skill/profile relevance first; if none match any token, fall back to top eligible
        role_matched = [r for r in scored_records if r["semantic_score"] > 0.0]
        pool = role_matched if role_matched else scored_records

        pool.sort(
            key=lambda r: (r["match_score"], r["semantic_score"], r["cgpa"]),
            reverse=True,
        )

        limit = len(pool) if top_k <= 0 else max(1, min(int(top_k), len(pool)))
        top_records = pool[:limit]

        active_model = self.resolve_ollama_model()
        ollama_used = False
        for rank_idx, rec in enumerate(top_records, start=1):
            rec["rank"] = rank_idx
            if rank_idx <= 5:
                if active_model:
                    bullets, source = self.generate_ollama_explanation(
                        rec,
                        job_description,
                        rec["semantic_score"],
                        rec["tabular_score"],
                        model_name=active_model,
                    )
                    if source.startswith("ollama:"):
                        ollama_used = True
                else:
                    bullets = build_fallback_explanation(
                        rec, job_description, rec["semantic_score"], rec["tabular_score"]
                    )
                    source = "rule-based-fallback"
                rec["explanation_bullets"] = bullets
                rec["explanation_source"] = source
            else:
                rec["explanation_bullets"] = []
                rec["explanation_source"] = "not-top-5"

        return {
            "total_students": total_students,
            "unplaced_students": unplaced_students,
            "eligible_students": len(pool),
            "returned_count": len(top_records),
            "ollama_used": ollama_used,
            "candidates": top_records,
        }

    def get_admin_audit(self) -> dict[str, Any]:
        students = self.roster_students
        total = len(students)
        unplaced = sum(1 for s in students if s.get("placement_status") == "Unplaced - Eligible")
        placed_standard = sum(1 for s in students if s.get("placement_status") == "Placed - Standard")
        placed_dream = sum(1 for s in students if s.get("placement_status") == "Placed - Dream")
        mean_cgpa = round(sum(float(s["cgpa"]) for s in students) / max(1, total), 2)
        zero_bl = sum(1 for s in students if int(s["live_backlogs"]) == 0)

        branch_map: dict[str, dict[str, int]] = {}
        for s in students:
            b = s["branch"]
            entry = branch_map.setdefault(
                b, {"total": 0, "unplaced": 0, "placed_standard": 0, "placed_dream": 0}
            )
            entry["total"] += 1
            st = s.get("placement_status")
            if st == "Unplaced - Eligible":
                entry["unplaced"] += 1
            elif st == "Placed - Standard":
                entry["placed_standard"] += 1
            else:
                entry["placed_dream"] += 1

        branch_breakdown = [
            {"branch": b, **counts} for b, counts in sorted(branch_map.items())
        ]

        model_metrics: dict[str, Any] = {}
        if METRICS_PATH.exists():
            try:
                with METRICS_PATH.open("r", encoding="utf-8") as f:
                    model_metrics = json.load(f)
            except Exception:
                model_metrics = {}

        data_audit: dict[str, Any] = {}
        if AUDIT_SUMMARY_PATH.exists():
            try:
                with AUDIT_SUMMARY_PATH.open("r", encoding="utf-8") as f:
                    data_audit = json.load(f)
            except Exception:
                data_audit = {}

        return {
            "cohort": {
                "total_students": total,
                "unplaced_eligible": unplaced,
                "placed_standard": placed_standard,
                "placed_dream": placed_dream,
                "placed_total": total - unplaced,
                "mean_cgpa": mean_cgpa,
                "zero_backlog_pct": round((zero_bl / max(1, total)) * 100, 1),
            },
            "branch_breakdown": branch_breakdown,
            "model_metrics": model_metrics,
            "data_audit": data_audit,
            "roster": students,
        }