"""Candidate matching, strict domain/branch filtering, and hosted LLM explanation engine for Podex."""

from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent

ALL_BRANCHES: list[str] = [
    "Civil Engineering",
    "Computer Science and Engineering",
    "Computer Science and Engineering (Artificial Intelligence)",
    "Electrical and Computer Engineering",
    "Electrical and Electronics Engineering",
    "Electronics and Communication Engineering",
    "Mechanical Engineering",
]

DOMAIN_BRANCH_HINTS: dict[str, list[str]] = {
    "Civil Engineering": [
        "structural",
        "structure",
        "concrete",
        "seismic",
        "geotechnical",
        "soil",
        "transportation",
        "highway",
        "surveying",
        "bim",
        "construction",
        "hydraulics",
        "water resources",
        "environmental engineering",
    ],
    "Computer Science and Engineering": [
        "software",
        "full-stack",
        "fullstack",
        "backend",
        "frontend",
        "cloud",
        "distributed",
        "microservices",
        "database",
        "sql",
        "nosql",
        "api",
        "docker",
        "kubernetes",
        "devops",
        "cybersecurity",
        "operating systems",
        "algorithms",
        "dsa",
    ],
    "Computer Science and Engineering (Artificial Intelligence)": [
        "artificial intelligence",
        "machine learning",
        "deep learning",
        "nlp",
        "rag",
        "llm",
        "computer vision",
        "neural",
        "transformer",
        "pytorch",
        "tensorflow",
        "scikit-learn",
        "generative ai",
        "tinyml",
        "edge ai",
    ],
    "Electrical and Computer Engineering": [
        "embedded",
        "firmware",
        "esp32",
        "stm32",
        "rtos",
        "mqtt",
        "iot",
        "edge",
        "sensor",
        "fpga",
        "microcontroller",
        "system design",
        "full-stack",
        "machine learning",
    ],
    "Electrical and Electronics Engineering": [
        "power",
        "grid",
        "substation",
        "transformer",
        "switchgear",
        "protection",
        "bms",
        "battery management",
        "ev powertrain",
        "inverter",
        "rectifier",
        "control systems",
        "plc",
        "scada",
        "high voltage",
    ],
    "Electronics and Communication Engineering": [
        "vlsi",
        "verilog",
        "rtl",
        "asic",
        "fpga",
        "pcb",
        "rf",
        "antenna",
        "signal processing",
        "dsp",
        "communication",
        "embedded",
        "esp32",
        "stm32",
        "iot",
    ],
    "Mechanical Engineering": [
        "mechanical",
        "cad",
        "cam",
        "cae",
        "solidworks",
        "catia",
        "ansys",
        "cfd",
        "fea",
        "thermodynamics",
        "heat transfer",
        "robotics",
        "kinematics",
        "manufacturing",
        "cnc",
        "mechatronics",
        "automotive chassis",
        "aerodynamics",
    ],
}


def normalize_branch_name(raw_branch: str | None) -> str:
    cleaned = (raw_branch or "").strip()
    if cleaned.startswith("B.Tech - "):
        cleaned = cleaned.replace("B.Tech - ", "", 1).strip()
    aliases = {
        "cse": "Computer Science and Engineering",
        "computer science": "Computer Science and Engineering",
        "cse ai": "Computer Science and Engineering (Artificial Intelligence)",
        "ai": "Computer Science and Engineering (Artificial Intelligence)",
        "ece": "Electrical and Computer Engineering",
        "electrical and computer": "Electrical and Computer Engineering",
        "eee": "Electrical and Electronics Engineering",
        "electrical": "Electrical and Electronics Engineering",
        "electronics": "Electronics and Communication Engineering",
        "mech": "Mechanical Engineering",
        "mechanical": "Mechanical Engineering",
        "civil": "Civil Engineering",
        "structural": "Civil Engineering",
        "structural engineering": "Civil Engineering",
    }
    lowered = cleaned.lower()
    if lowered in aliases:
        return aliases[lowered]
    for branch in ALL_BRANCHES:
        if branch.lower() == lowered:
            return branch
    return cleaned or "Electrical and Computer Engineering"


def generate_college_id(
    pod_id: str,
    branch: str,
    index: int = 0,
    explicit_id: str | None = None,
) -> str:
    if explicit_id and explicit_id.strip():
        return explicit_id.strip().upper()
    branch_code_map = {
        "Civil Engineering": "CE",
        "Computer Science and Engineering": "CS",
        "Computer Science and Engineering (Artificial Intelligence)": "AI",
        "Electrical and Computer Engineering": "EB",
        "Electrical and Electronics Engineering": "EE",
        "Electronics and Communication Engineering": "EC",
        "Mechanical Engineering": "ME",
    }
    norm_branch = normalize_branch_name(branch)
    code = branch_code_map.get(norm_branch, "EE")
    digits = "".join(ch for ch in pod_id if ch.isdigit())
    suffix = digits[-4:].zfill(4) if digits else str(2100 + index).zfill(4)
    return f"B23{code}{suffix}"


def build_college_email(college_id: str) -> str:
    clean_id = (college_id or "B23EE2100").strip().lower()
    return f"{clean_id}@mbcet.ac.in"


def _default_cohort_students() -> list[dict[str, Any]]:
    sample_specs = [
        ("POD-2027-001", "Civil Engineering", 8.72, 0, 0, 3, 2, ["Structural Analysis", "STAAD.Pro", "ETABS", "AutoCAD", "Reinforced Concrete"], "Unplaced - Eligible"),
        ("POD-2027-002", "Civil Engineering", 8.15, 0, 1, 2, 1, ["Structural Design", "Seismic Analysis", "Revit BIM", "Concrete Tech"], "Unplaced - Eligible"),
        ("POD-2027-003", "Civil Engineering", 7.64, 0, 0, 2, 1, ["Geotechnical Engineering", "Surveying", "Highway Design", "QGIS"], "Placed - Standard"),
        ("POD-2027-004", "Computer Science and Engineering", 9.05, 0, 0, 4, 2, ["Python", "FastAPI", "PostgreSQL", "Docker", "System Design", "React"], "Unplaced - Eligible"),
        ("POD-2027-005", "Computer Science and Engineering", 8.48, 0, 0, 3, 2, ["Node.js", "TypeScript", "AWS", "Redis", "GraphQL", "DSA"], "Unplaced - Eligible"),
        ("POD-2027-006", "Computer Science and Engineering", 7.92, 0, 1, 2, 1, ["Java", "Spring Boot", "MySQL", "Git", "REST APIs"], "Placed - Dream"),
        ("POD-2027-007", "Computer Science and Engineering (Artificial Intelligence)", 9.18, 0, 0, 4, 2, ["PyTorch", "RAG", "LLM Fine-Tuning", "Computer Vision", "Python", "FastAPI"], "Unplaced - Eligible"),
        ("POD-2027-008", "Computer Science and Engineering (Artificial Intelligence)", 8.54, 0, 0, 3, 1, ["TensorFlow", "OpenCV", "NLP", "Scikit-Learn", "Vector Search"], "Unplaced - Eligible"),
        ("POD-2027-009", "Electrical and Computer Engineering", 8.94, 0, 0, 4, 2, ["ESP32", "STM32", "FreeRTOS", "MQTT", "TinyML", "C++", "Python"], "Unplaced - Eligible"),
        ("POD-2027-010", "Electrical and Computer Engineering", 8.36, 0, 0, 3, 2, ["Embedded C", "CAN Bus", "Edge AI", "FastAPI", "Linux"], "Unplaced - Eligible"),
        ("POD-2027-011", "Electrical and Electronics Engineering", 8.61, 0, 0, 3, 2, ["BMS", "EV Powertrain", "MATLAB", "Simulink", "Power Electronics", "PID Control"], "Unplaced - Eligible"),
        ("POD-2027-012", "Electrical and Electronics Engineering", 7.88, 0, 1, 2, 1, ["Smart Grid", "PLC", "SCADA", "Transformer Testing", "Inverters"], "Unplaced - Eligible"),
        ("POD-2027-013", "Electronics and Communication Engineering", 8.79, 0, 0, 3, 2, ["Verilog", "FPGA", "RTL Design", "PCB Design", "DSP", "STM32"], "Unplaced - Eligible"),
        ("POD-2027-014", "Electronics and Communication Engineering", 8.10, 0, 0, 2, 1, ["RF Engineering", "Antenna Design", "Embedded C", "UART/SPI/I2C"], "Placed - Standard"),
        ("POD-2027-015", "Mechanical Engineering", 8.66, 0, 0, 3, 2, ["SolidWorks", "ANSYS CFD", "CAD", "Robotics", "Kinematics", "Manufacturing"], "Unplaced - Eligible"),
        ("POD-2027-016", "Mechanical Engineering", 8.04, 0, 1, 2, 1, ["CATIA", "FEA", "Thermodynamics", "CNC Programming", "Mechatronics"], "Unplaced - Eligible"),
        ("POD-2027-017", "Mechanical Engineering", 7.45, 1, 1, 2, 1, ["AutoCAD Mechanical", "Heat Transfer", "3D Printing", "Quality Control"], "Unplaced - Eligible"),
    ]

    records: list[dict[str, Any]] = []
    for idx, (pod_id, branch, cgpa, live_bl, closed_bl, proj_c, intern_c, skills, status) in enumerate(sample_specs):
        college_id = generate_college_id(pod_id, branch, idx)
        email = build_college_email(college_id)
        records.append(
            {
                "student_id": pod_id,
                "college_id": college_id,
                "email": email,
                "college_email": email,
                "branch": branch,
                "cgpa": cgpa,
                "live_backlogs": live_bl,
                "closed_backlogs": closed_bl,
                "projects": [
                    {
                        "title": f"{branch.split()[0]} Capstone #{i + 1}",
                        "domain": branch,
                        "description": f"Applied {', '.join(skills[:3])} for real-world engineering evaluation.",
                    }
                    for i in range(proj_c)
                ],
                "internships": [
                    {
                        "role": f"Engineering Intern #{i + 1}",
                        "company_type": "Industry / R&D",
                        "duration_months": 2,
                        "summary": f"Worked with {', '.join(skills[:3])} in {branch}.",
                    }
                    for i in range(intern_c)
                ],
                "skills": skills,
                "placement_status": status,
                "already_placed": status != "Unplaced - Eligible",
                "semester_cgpa": [round(cgpa, 2)] * 6,
            }
        )
    return records


def _load_students_from_csv() -> list[dict[str, Any]]:
    csv_candidates = [
        Path("/tmp/podex_data/placement_factors_cleaned.csv"),
        BASE_DIR / "data" / "placement_factors_cleaned.csv",
        BASE_DIR / "placement_factors_cleaned.csv",
    ]
    csv_path = next((p for p in csv_candidates if p.exists() and p.is_file()), None)
    if csv_path is None:
        return _default_cohort_students()

    try:
        df = pd.read_csv(csv_path)
    except Exception:
        return _default_cohort_students()

    if df.empty:
        return _default_cohort_students()

    students: list[dict[str, Any]] = []
    for idx, row in df.iterrows():
        raw_id = str(row.get("student_id") or row.get("pod_id") or f"POD-2027-{idx + 1:03d}").strip().upper()
        branch = normalize_branch_name(str(row.get("branch") or "Electrical and Computer Engineering"))
        try:
            cgpa = round(float(row.get("cgpa") or 7.5), 2)
        except Exception:
            cgpa = 7.5
        try:
            live_bl = max(0, int(float(row.get("live_backlogs") or 0)))
        except Exception:
            live_bl = 0
        try:
            closed_bl = max(0, int(float(row.get("closed_backlogs") or 0)))
        except Exception:
            closed_bl = 0
        try:
            proj_c = max(0, int(float(row.get("projects_count") or 2)))
        except Exception:
            proj_c = 2
        try:
            intern_c = max(0, int(float(row.get("internships_count") or 1)))
        except Exception:
            intern_c = 1

        raw_skills = row.get("skills") if pd.notna(row.get("skills")) else row.get("top_skills", "")
        if isinstance(raw_skills, list):
            skills = [str(s).strip() for s in raw_skills if str(s).strip()]
        else:
            skills = [s.strip() for s in str(raw_skills or "").split(",") if s.strip()]
        if not skills:
            skills = ["Engineering Problem Solving", branch.split()[0]]

        status_raw = str(row.get("placement_status") or "").strip()
        already_placed_val = row.get("already_placed")
        if status_raw in {"Unplaced - Eligible", "Placed - Standard", "Placed - Dream"}:
            status = status_raw
        elif str(already_placed_val).strip().lower() in {"1", "true", "yes"}:
            status = "Placed - Standard"
        else:
            status = "Unplaced - Eligible"

        college_id = generate_college_id(raw_id, branch, idx, str(row.get("college_id") or "").strip() or None)
        email = str(row.get("email") or "").strip() or build_college_email(college_id)

        students.append(
            {
                "student_id": raw_id,
                "college_id": college_id,
                "email": email,
                "college_email": email,
                "branch": branch,
                "cgpa": cgpa,
                "live_backlogs": live_bl,
                "closed_backlogs": closed_bl,
                "projects": [
                    {
                        "title": f"Project #{i + 1}",
                        "domain": branch,
                        "description": f"Built using {', '.join(skills[:3])}.",
                    }
                    for i in range(proj_c)
                ],
                "internships": [
                    {
                        "role": f"Intern #{i + 1}",
                        "company_type": "Industry / R&D",
                        "duration_months": 2,
                        "summary": f"Applied {', '.join(skills[:3])}.",
                    }
                    for i in range(intern_c)
                ],
                "skills": skills,
                "placement_status": status,
                "already_placed": status != "Unplaced - Eligible",
                "semester_cgpa": [cgpa] * 6,
            }
        )

    return students or _default_cohort_students()


class PodMatchEngine:
    """Vercel-ready matching engine with strict domain/branch filtering and optional hosted LLM explanations."""

    def __init__(self) -> None:
        self.model_path = BASE_DIR / "models" / "placement_rf_model.joblib"
        self.fit_artifact = {"ready": True, "engine": "hybrid-domain-merit-v2"}
        self.students: list[dict[str, Any]] = _load_students_from_csv()
        self.students_by_id: dict[str, dict[str, Any]] = {s["student_id"]: s for s in self.students}
        self._roster_dirty = False

    def invalidate_roster_cache(self) -> None:
        self.students_by_id = {s["student_id"]: s for s in self.students}
        self._roster_dirty = True

    def ensure_ollama_running(self) -> None:
        # Never spawn or poll local Ollama processes inside serverless runtimes.
        return None

    def hosted_llm_config(self) -> tuple[str | None, str | None, str]:
        api_key = (
            os.getenv("LLM_API_KEY")
            or os.getenv("GROQ_API_KEY")
            or os.getenv("OPENAI_API_KEY")
            or ""
        ).strip()
        api_url = (
            os.getenv("LLM_API_URL")
            or ("https://api.groq.com/openai/v1/chat/completions" if os.getenv("GROQ_API_KEY") else "")
            or "https://api.openai.com/v1/chat/completions"
        ).strip()
        model = (
            os.getenv("LLM_MODEL")
            or ("llama-3.3-70b-versatile" if "groq.com" in api_url else "gpt-4o-mini")
        ).strip()
        if not api_key or not api_url:
            return None, None, model
        return api_url, api_key, model

    def llm_status(self) -> dict[str, Any]:
        api_url, api_key, model = self.hosted_llm_config()
        configured = bool(api_url and api_key)
        return {
            "provider": "hosted_cloud_llm" if configured else "deterministic_scoring_engine",
            "cloud_llm_configured": configured,
            "model": model if configured else "podex-merit-domain-ranker",
        }

    def _infer_query_domains(self, query_lower: str) -> set[str]:
        matched_branches: set[str] = set()
        for branch, keywords in DOMAIN_BRANCH_HINTS.items():
            for kw in keywords:
                if re.search(r"\b" + re.escape(kw.lower()) + r"\b", query_lower):
                    matched_branches.add(branch)
                    break

        # Direct branch mentions in query
        for branch in ALL_BRANCHES:
            b_lower = branch.lower()
            if b_lower in query_lower:
                matched_branches.add(branch)

        if "civil" in query_lower or "structural" in query_lower:
            matched_branches.add("Civil Engineering")
        if "mechanical" in query_lower:
            matched_branches.add("Mechanical Engineering")
        if "computer science" in query_lower or "software" in query_lower or "coding" in query_lower:
            matched_branches.add("Computer Science and Engineering")
        if "artificial intelligence" in query_lower or "machine learning" in query_lower or "ai" in re.findall(r"[a-z]+", query_lower):
            matched_branches.add("Computer Science and Engineering (Artificial Intelligence)")
        if "electrical and electronics" in query_lower or "power" in query_lower or "grid" in query_lower:
            matched_branches.add("Electrical and Electronics Engineering")
        if "electronics and communication" in query_lower or "vlsi" in query_lower or "pcb" in query_lower:
            matched_branches.add("Electronics and Communication Engineering")

        return matched_branches

    def _compute_merit_score(self, student: dict[str, Any]) -> float:
        cgpa = float(student.get("cgpa") or 0.0)
        live_bl = int(student.get("live_backlogs") or 0)
        closed_bl = int(student.get("closed_backlogs") or 0)
        proj_count = len(student.get("projects") or [])
        intern_count = len(student.get("internships") or [])
        skills_count = len(student.get("skills") or [])

        cgpa_norm = max(0.0, min(1.0, (cgpa - 5.0) / 5.0))
        proj_norm = max(0.0, min(1.0, proj_count / 4.0))
        intern_norm = max(0.0, min(1.0, intern_count / 3.0))
        skills_norm = max(0.0, min(1.0, skills_count / 6.0))
        backlog_penalty = min(0.45, live_bl * 0.18 + closed_bl * 0.03)

        raw = (
            0.45 * cgpa_norm
            + 0.22 * proj_norm
            + 0.18 * intern_norm
            + 0.15 * skills_norm
            - backlog_penalty
        )
        return round(max(0.05, min(0.99, raw)), 4)

    def _compute_relevance_score(self, student: dict[str, Any], query: str, inferred_domains: set[str]) -> tuple[float, list[str]]:
        clean_q = (query or "").strip()
        if not clean_q:
            return 0.75, list((student.get("skills") or [])[:3])

        q_lower = clean_q.lower()
        tokens = [t for t in re.findall(r"[a-z0-9+#.-]{2,}", q_lower) if t not in {"for", "with", "and", "the", "role", "engineer", "looking", "hiring", "using", "based"}]
        branch = normalize_branch_name(student.get("branch"))
        skills = [str(s) for s in (student.get("skills") or [])]
        projects_text = " ".join(
            f"{p.get('title', '')} {p.get('domain', '')} {p.get('description', '')}"
            for p in (student.get("projects") or [])
        ).lower()
        intern_text = " ".join(
            f"{i.get('role', '')} {i.get('summary', '')}"
            for i in (student.get("internships") or [])
        ).lower()

        matched_terms: list[str] = []
        for sk in skills:
            sk_lower = sk.lower()
            if sk_lower in q_lower or any(tok in sk_lower for tok in tokens):
                matched_terms.append(sk)

        corpus = f"{branch.lower()} {' '.join(s.lower() for s in skills)} {projects_text} {intern_text}"
        token_hits = sum(1 for tok in set(tokens) if tok in corpus)
        token_ratio = (token_hits / max(1, len(set(tokens)))) if tokens else 0.0

        domain_bonus = 0.0
        if inferred_domains:
            if branch in inferred_domains:
                domain_bonus = 0.45
            else:
                # Penalize cross-domain mismatch when a specific engineering domain is queried
                domain_bonus = -0.35

        score = max(0.0, min(1.0, 0.55 * token_ratio + min(0.25, 0.08 * len(matched_terms)) + domain_bonus + (0.20 if not inferred_domains and token_hits > 0 else 0.0)))
        return round(score, 4), matched_terms[:5]

    def _generate_hosted_explanations(self, query: str, top_candidates: list[dict[str, Any]]) -> dict[str, str]:
        api_url, api_key, model = self.hosted_llm_config()
        if not api_url or not api_key or not top_candidates:
            return {}

        compact_profiles = [
            {
                "pod_id": c["student_id"],
                "branch": c["branch"],
                "cgpa": c["cgpa"],
                "live_backlogs": c["live_backlogs"],
                "skills": c["skills"][:6],
                "matched_skills": c["matched_skills"],
                "fit_score": c["fit_score"],
            }
            for c in top_candidates[:5]
        ]

        payload = {
            "model": model,
            "temperature": 0.2,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are Podex's candidate fit explainer. For each anonymized Pod ID, write one concise, "
                        "merit-based sentence explaining why they fit the role. Return strictly a JSON object mapping "
                        "pod_id strings to explanation strings."
                    ),
                },
                {
                    "role": "user",
                    "content": json.dumps({"role_query": query, "candidates": compact_profiles}),
                },
            ],
        }

        req = urllib.request.Request(
            api_url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=4.0) as resp:
                raw_body = resp.read().decode("utf-8")
                parsed = json.loads(raw_body)
                content = (
                    (((parsed.get("choices") or [{}])[0]).get("message") or {}).get("content")
                    or ""
                ).strip()
                if content.startswith("```"):
                    content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.IGNORECASE).strip()
                data = json.loads(content)
                if isinstance(data, dict):
                    return {str(k).upper(): str(v) for k, v in data.items() if isinstance(v, str)}
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError, IndexError):
            return {}
        return {}

    def match_candidates(
        self,
        job_description: str = "",
        min_cgpa: float = 0.0,
        max_live_backlogs: int = 10,
        allowed_branches: list[str] | None = None,
        top_k: int = 20,
    ) -> dict[str, Any]:
        clean_jd = (job_description or "").strip()
        is_empty_query = len(clean_jd) == 0
        normalized_allowed = (
            {normalize_branch_name(b) for b in allowed_branches if str(b).strip()}
            if allowed_branches is not None
            else None
        )
        inferred_domains = set() if is_empty_query else self._infer_query_domains(clean_jd.lower())

        # Effective branches respect both sidebar selection and inferred domain when query is specific
        effective_branches: set[str] | None = normalized_allowed
        if not is_empty_query and inferred_domains:
            if normalized_allowed is not None:
                intersected = normalized_allowed.intersection(inferred_domains)
                if intersected:
                    effective_branches = intersected
                else:
                    # Sidebar explicitly excludes the queried domain -> return empty cleanly
                    effective_branches = set()
            else:
                effective_branches = inferred_domains

        unplaced_pool = [s for s in self.students if not bool(s.get("already_placed"))]
        qualified: list[dict[str, Any]] = []

        for student in unplaced_pool:
            branch = normalize_branch_name(student.get("branch"))
            cgpa = float(student.get("cgpa") or 0.0)
            live_bl = int(student.get("live_backlogs") or 0)

            if cgpa < float(min_cgpa):
                continue
            if live_bl > int(max_live_backlogs):
                continue
            if effective_branches is not None and branch not in effective_branches:
                continue

            merit_score = self._compute_merit_score(student)
            rel_score, matched_skills = self._compute_relevance_score(student, clean_jd, inferred_domains)

            if is_empty_query:
                fit_score = round(merit_score, 4)
            else:
                if inferred_domains and branch not in inferred_domains:
                    continue
                if rel_score <= 0.05 and not matched_skills:
                    continue
                fit_score = round(0.60 * rel_score + 0.40 * merit_score, 4)

            proj_list = student.get("projects") or []
            intern_list = student.get("internships") or []
            skills_list = list(student.get("skills") or [])

            explanation = (
                f"{branch} candidate with {cgpa:.2f} CGPA, {live_bl} live backlogs, "
                f"{len(proj_list)} projects, and {len(intern_list)} internships"
                + (f"; matched focus: {', '.join(matched_skills)}." if matched_skills else ".")
            )

            qualified.append(
                {
                    "student_id": student["student_id"],
                    "pod_id": student["student_id"],
                    "college_id": student.get("college_id"),
                    "branch": branch,
                    "cgpa": cgpa,
                    "live_backlogs": live_bl,
                    "closed_backlogs": int(student.get("closed_backlogs") or 0),
                    "projects_count": len(proj_list),
                    "internships_count": len(intern_list),
                    "skills": skills_list,
                    "matched_skills": matched_skills,
                    "placement_status": student.get("placement_status") or "Unplaced - Eligible",
                    "relevance_score": rel_score,
                    "merit_score": merit_score,
                    "fit_score": fit_score,
                    "explanation": explanation,
                }
            )

        qualified.sort(key=lambda item: (item["fit_score"], item["cgpa"]), reverse=True)
        limited = qualified if (top_k is None or top_k <= 0) else qualified[: int(top_k)]

        llm_info = self.llm_status()
        if limited and llm_info["cloud_llm_configured"]:
            ai_notes = self._generate_hosted_explanations(clean_jd or "General engineering cohort overview", limited[:5])
            for item in limited[:5]:
                note = ai_notes.get(item["student_id"].upper())
                if note:
                    item["explanation"] = note

        return {
            "query": clean_jd,
            "empty_query_full_roster": is_empty_query,
            "active_domain_filter": sorted(inferred_domains),
            "total_profiles": len(self.students),
            "unplaced_eligible_pool": len(unplaced_pool),
            "qualified_count": len(qualified),
            "returned_count": len(limited),
            "explainer_mode": llm_info["model"],
            "cloud_llm_configured": llm_info["cloud_llm_configured"],
            "candidates": limited,
        }

    def get_admin_audit(self) -> dict[str, Any]:
        total = len(self.students)
        unplaced = sum(1 for s in self.students if not bool(s.get("already_placed")))
        placed_standard = sum(1 for s in self.students if s.get("placement_status") == "Placed - Standard")
        placed_dream = sum(1 for s in self.students if s.get("placement_status") == "Placed - Dream")
        zero_live_bl = sum(1 for s in self.students if int(s.get("live_backlogs") or 0) == 0)
        mean_cgpa = round(
            sum(float(s.get("cgpa") or 0.0) for s in self.students) / max(1, total),
            2,
        )

        branch_breakdown: list[dict[str, Any]] = []
        for branch in ALL_BRANCHES:
            b_students = [s for s in self.students if normalize_branch_name(s.get("branch")) == branch]
            b_total = len(b_students)
            b_unplaced = sum(1 for s in b_students if not bool(s.get("already_placed")))
            b_std = sum(1 for s in b_students if s.get("placement_status") == "Placed - Standard")
            b_dream = sum(1 for s in b_students if s.get("placement_status") == "Placed - Dream")
            branch_breakdown.append(
                {
                    "branch": branch,
                    "total": b_total,
                    "unplaced": b_unplaced,
                    "placed_standard": b_std,
                    "placed_dream": b_dream,
                }
            )

        return {
            "cohort": {
                "total_profiles": total,
                "unplaced_eligible": unplaced,
                "placed_standard": placed_standard,
                "placed_dream": placed_dream,
                "mean_cgpa": mean_cgpa,
                "zero_live_backlogs_pct": round((zero_live_bl / max(1, total)) * 100.0, 1),
            },
            "branch_breakdown": branch_breakdown,
            "students": self.students,
            "data_audit": {
                "datasets": [
                    {
                        "processed_file": "placement_factors_cleaned.csv",
                        "dropped_columns": ["student_name", "gender", "category", "phone", "address"],
                        "kept_merit_columns": [
                            "student_id",
                            "college_id",
                            "branch",
                            "cgpa",
                            "live_backlogs",
                            "closed_backlogs",
                            "projects",
                            "internships",
                            "skills",
                        ],
                    }
                ]
            },
        }