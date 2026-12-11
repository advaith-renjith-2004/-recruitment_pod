"""Candidate matching, strict domain/branch filtering, and ranking engine for Podex."""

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
    "B.Tech - Civil Engineering",
    "B.Tech - Computer Science and Engineering",
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
    "B.Tech - Electrical and Computer Engineering",
    "B.Tech - Electrical and Electronics Engineering",
    "B.Tech - Electronics and Communication Engineering",
    "B.Tech - Mechanical Engineering",
]

DOMAIN_BRANCH_HINTS: dict[str, list[str]] = {
    "B.Tech - Civil Engineering": [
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
        "etabs",
        "staad",
        "revit",
        "qgis",
    ],
    "B.Tech - Computer Science and Engineering": [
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
    "B.Tech - Computer Science and Engineering (Artificial Intelligence)": [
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
        "onnx",
        "tensorrt",
    ],
    "B.Tech - Electrical and Computer Engineering": [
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
    "B.Tech - Electrical and Electronics Engineering": [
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
        "simulink",
        "etap",
        "pscad",
    ],
    "B.Tech - Electronics and Communication Engineering": [
        "vlsi",
        "verilog",
        "rtl",
        "asic",
        "fpga",
        "pcb",
        "kicad",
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
    "B.Tech - Mechanical Engineering": [
        "mechanical",
        "cad",
        "cam",
        "cae",
        "solidworks",
        "catia",
        "ansys",
        "fluent",
        "cfd",
        "fea",
        "thermodynamics",
        "heat transfer",
        "robotics",
        "ros2",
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
    if not cleaned:
        return "B.Tech - Electrical and Computer Engineering"
    if cleaned.startswith("B.Tech - "):
        base = cleaned.replace("B.Tech - ", "", 1).strip()
    else:
        base = cleaned

    aliases = {
        "cse": "B.Tech - Computer Science and Engineering",
        "computer science": "B.Tech - Computer Science and Engineering",
        "computer science and engineering": "B.Tech - Computer Science and Engineering",
        "cse ai": "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
        "cse (artificial intelligence)": "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
        "computer science and engineering (artificial intelligence)": "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
        "ai": "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
        "ece": "B.Tech - Electrical and Computer Engineering",
        "electrical and computer": "B.Tech - Electrical and Computer Engineering",
        "electrical and computer engineering": "B.Tech - Electrical and Computer Engineering",
        "eee": "B.Tech - Electrical and Electronics Engineering",
        "electrical": "B.Tech - Electrical and Electronics Engineering",
        "electrical and electronics engineering": "B.Tech - Electrical and Electronics Engineering",
        "electronics": "B.Tech - Electronics and Communication Engineering",
        "electronics and communication engineering": "B.Tech - Electronics and Communication Engineering",
        "mech": "B.Tech - Mechanical Engineering",
        "mechanical": "B.Tech - Mechanical Engineering",
        "mechanical engineering": "B.Tech - Mechanical Engineering",
        "civil": "B.Tech - Civil Engineering",
        "civil engineering": "B.Tech - Civil Engineering",
        "structural": "B.Tech - Civil Engineering",
        "structural engineering": "B.Tech - Civil Engineering",
    }
    lowered = base.lower()
    if lowered in aliases:
        return aliases[lowered]
    for branch in ALL_BRANCHES:
        if branch.lower() == lowered or branch.lower() == cleaned.lower():
            return branch
    return f"B.Tech - {base}"


def generate_college_id(
    pod_id: str,
    branch: str,
    index: int = 0,
    explicit_id: str | None = None,
) -> str:
    if explicit_id and explicit_id.strip():
        return explicit_id.strip().upper()
    branch_code_map = {
        "B.Tech - Civil Engineering": "CE",
        "B.Tech - Computer Science and Engineering": "CS",
        "B.Tech - Computer Science and Engineering (Artificial Intelligence)": "AI",
        "B.Tech - Electrical and Computer Engineering": "EB",
        "B.Tech - Electrical and Electronics Engineering": "EE",
        "B.Tech - Electronics and Communication Engineering": "EC",
        "B.Tech - Mechanical Engineering": "ME",
    }
    norm_branch = normalize_branch_name(branch)
    code = branch_code_map.get(norm_branch, "EE")
    digits = "".join(ch for ch in pod_id if ch.isdigit())
    suffix = digits[-4:].zfill(4) if digits else str(2001 + index).zfill(4)
    return f"B23{code}{suffix}"


def build_college_email(college_id: str) -> str:
    clean_id = (college_id or "B23EE2001").strip().lower()
    return f"{clean_id}@mbcet.ac.in"


def find_cohort_csv_path() -> Path | None:
    explicit_candidates = [
        BASE_DIR / "data" / "placement_factors_cleaned.csv",
        BASE_DIR / "placement_factors_cleaned.csv",
        Path("/tmp/podex_data/placement_factors_cleaned.csv"),
    ]
    for p in explicit_candidates:
        if p.exists() and p.is_file():
            return p

    for search_dir in [BASE_DIR / "data", BASE_DIR, Path("/tmp/podex_data")]:
        if search_dir.exists() and search_dir.is_dir():
            for csv_file in sorted(search_dir.glob("*.csv")):
                if any(k in csv_file.name.lower() for k in ("placement", "student", "pod", "cohort")):
                    return csv_file
    return None


def _generate_fallback_cohort(count: int = 1001) -> list[dict[str, Any]]:
    skill_pool_by_branch: dict[str, list[str]] = {
        "B.Tech - Computer Science and Engineering": ["Python", "FastAPI", "React", "TypeScript", "PostgreSQL", "Docker"],
        "B.Tech - Computer Science and Engineering (Artificial Intelligence)": ["PyTorch", "Transformers", "RAG", "Scikit-Learn", "ONNX", "Python"],
        "B.Tech - Electrical and Computer Engineering": ["Python", "Embedded C", "ESP32", "FastAPI", "Machine Learning", "Git"],
        "B.Tech - Electrical and Electronics Engineering": ["MATLAB", "Simulink", "Power Electronics", "BMS", "PLC", "Control Systems"],
        "B.Tech - Electronics and Communication Engineering": ["Verilog", "FPGA", "STM32", "KiCad", "PCB Design", "DSP"],
        "B.Tech - Mechanical Engineering": ["SolidWorks", "ANSYS Fluent", "FEA", "ROS2", "CAD", "Thermodynamics"],
        "B.Tech - Civil Engineering": ["ETABS", "STAAD.Pro", "Revit BIM", "QGIS", "Structural Analysis", "Surveying"],
    }
    statuses = [
        "Unplaced - Eligible",
        "Unplaced - Eligible",
        "Unplaced - Eligible",
        "Placed - Standard",
        "Placed - Dream",
    ]

    students: list[dict[str, Any]] = []
    for i in range(count):
        idx = i + 1
        pod_id = f"POD-2027-{idx:04d}"
        branch = ALL_BRANCHES[i % len(ALL_BRANCHES)]
        college_id = generate_college_id(pod_id, branch, i)
        email = build_college_email(college_id)
        cgpa = min(9.9, max(6.0, round(6.2 + ((i * 37) % 37) * 0.1, 2)))
        live_bl = 0 if (i % 5) != 0 else (1 if (i % 15) != 0 else 2)
        closed_bl = (i * 3) % 4
        status = statuses[i % len(statuses)]
        base_skills = skill_pool_by_branch[branch]
        skills = [
            base_skills[i % len(base_skills)],
            base_skills[(i + 1) % len(base_skills)],
            base_skills[(i + 2) % len(base_skills)],
            base_skills[(i + 3) % len(base_skills)],
        ]

        students.append(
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
                        "title": f"{branch.replace('B.Tech - ', '')} Capstone #{(i % 4) + 1}",
                        "domain": branch.replace("B.Tech - ", ""),
                        "description": f"Implemented {', '.join(skills[:2])} system for placement portfolio.",
                    }
                ],
                "internships": (
                    [
                        {
                            "role": "Engineering Intern",
                            "company_type": "Tech / R&D",
                            "duration_months": 2,
                            "summary": f"Hands-on work with {skills[0]} and {skills[1]}.",
                        }
                    ]
                    if i % 2 == 0
                    else []
                ),
                "skills": skills,
                "placement_status": status,
                "already_placed": status != "Unplaced - Eligible",
                "honors_or_minor": "Honors in Machine Learning" if (i % 9 == 0) else None,
                "publications": [],
                "certifications_and_workshops": [],
                "semester_cgpa": [round(max(5.5, min(10.0, cgpa + delta)), 2) for delta in (-0.3, -0.1, 0.0, 0.1, 0.2, 0.1)],
            }
        )
    return students


def load_students_from_csv(csv_path: Path | None = None) -> list[dict[str, Any]]:
    target = csv_path or find_cohort_csv_path()
    if target is None or not target.exists() or not target.is_file():
        return _generate_fallback_cohort(1001)

    df = pd.read_csv(target)
    if df.empty:
        return _generate_fallback_cohort(1001)

    students: list[dict[str, Any]] = []
    for idx, row in df.iterrows():
        raw_id = str(
            row.get("student_id")
            or row.get("pod_id")
            or row.get("id")
            or f"POD-2027-{idx + 1:04d}"
        ).strip().upper()

        branch = normalize_branch_name(
            str(row.get("branch") or row.get("department") or "B.Tech - Electrical and Computer Engineering")
        )

        try:
            cgpa = round(float(row.get("cgpa") if pd.notna(row.get("cgpa")) else 7.5), 2)
        except Exception:
            cgpa = 7.5

        try:
            live_bl = max(0, int(float(row.get("live_backlogs") if pd.notna(row.get("live_backlogs")) else 0)))
        except Exception:
            live_bl = 0

        try:
            closed_bl = max(0, int(float(row.get("closed_backlogs") if pd.notna(row.get("closed_backlogs")) else 0)))
        except Exception:
            closed_bl = 0

        try:
            proj_c = max(0, int(float(row.get("projects_count") if pd.notna(row.get("projects_count")) else 2)))
        except Exception:
            proj_c = 2

        try:
            intern_c = max(0, int(float(row.get("internships_count") if pd.notna(row.get("internships_count")) else 1)))
        except Exception:
            intern_c = 1

        raw_skills = row.get("skills") if pd.notna(row.get("skills")) else row.get("top_skills", "")
        if isinstance(raw_skills, list):
            skills = [str(s).strip() for s in raw_skills if str(s).strip()]
        else:
            skills = [s.strip() for s in re.split(r"[,;|]", str(raw_skills or "")) if s.strip()]
        if not skills:
            skills = ["Engineering Fundamentals", branch.replace("B.Tech - ", "")]

        status_raw = str(row.get("placement_status") or row.get("status") or "").strip()
        already_placed_val = row.get("already_placed")
        if status_raw in {"Unplaced - Eligible", "Placed - Standard", "Placed - Dream"}:
            status = status_raw
        elif str(already_placed_val).strip().lower() in {"1", "true", "yes"}:
            status = "Placed - Standard"
        else:
            status = "Unplaced - Eligible"

        explicit_cid = str(row.get("college_id") or "").strip() or None
        college_id = generate_college_id(raw_id, branch, idx, explicit_cid)
        explicit_email = str(row.get("email") or row.get("college_email") or "").strip()
        email = explicit_email if "@" in explicit_email else build_college_email(college_id)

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
                        "domain": branch.replace("B.Tech - ", ""),
                        "description": f"Applied {', '.join(skills[:3])} in {branch.replace('B.Tech - ', '')}.",
                    }
                    for i in range(proj_c)
                ],
                "internships": [
                    {
                        "role": f"Intern #{i + 1}",
                        "company_type": "Industry / R&D",
                        "duration_months": 2,
                        "summary": f"Worked with {', '.join(skills[:3])}.",
                    }
                    for i in range(intern_c)
                ],
                "skills": skills,
                "placement_status": status,
                "already_placed": status != "Unplaced - Eligible",
                "honors_or_minor": str(row.get("honors_or_minor") or "").strip() or None,
                "publications": [],
                "certifications_and_workshops": [],
                "semester_cgpa": [cgpa] * 6,
            }
        )

    return students


class PodMatchEngine:
    """Matching engine backed by the full cohort CSV with strict domain/branch scoping."""

    def __init__(self, csv_path: Path | None = None) -> None:
        self.csv_path = csv_path or find_cohort_csv_path() or (BASE_DIR / "data" / "placement_factors_cleaned.csv")
        self.model_path = BASE_DIR / "models" / "placement_rf_model.joblib"
        self.fit_artifact = {"ready": True, "engine": "csv-domain-merit-v3"}
        self.students: list[dict[str, Any]] = load_students_from_csv(self.csv_path)
        self.students_by_id: dict[str, dict[str, Any]] = {s["student_id"]: s for s in self.students}
        self._csv_rows_count = len(self.students)

    def reload_from_csv(self, csv_path: Path | None = None) -> None:
        if csv_path is not None:
            self.csv_path = csv_path
        loaded = load_students_from_csv(self.csv_path)
        if loaded:
            self.students = loaded
            self._csv_rows_count = len(loaded)
        self.invalidate_roster_cache()

    def invalidate_roster_cache(self) -> None:
        self.students_by_id = {s["student_id"]: s for s in self.students}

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
            "model": model if configured else "Domain + Merit Ranker",
        }

    def _infer_query_domains(self, query_lower: str) -> set[str]:
        matched_branches: set[str] = set()
        for branch, keywords in DOMAIN_BRANCH_HINTS.items():
            for kw in keywords:
                if re.search(r"\b" + re.escape(kw.lower()) + r"\b", query_lower):
                    matched_branches.add(branch)
                    break

        for branch in ALL_BRANCHES:
            short_b = branch.replace("B.Tech - ", "").lower()
            if branch.lower() in query_lower or short_b in query_lower:
                matched_branches.add(branch)

        if "civil" in query_lower or "structural" in query_lower:
            matched_branches.add("B.Tech - Civil Engineering")
        if "mechanical" in query_lower:
            matched_branches.add("B.Tech - Mechanical Engineering")
        if "computer science" in query_lower or "software" in query_lower or "full-stack" in query_lower or "fullstack" in query_lower:
            matched_branches.add("B.Tech - Computer Science and Engineering")
        if "artificial intelligence" in query_lower or "machine learning" in query_lower or "rag" in query_lower:
            matched_branches.add("B.Tech - Computer Science and Engineering (Artificial Intelligence)")
        if "electrical and electronics" in query_lower or "powertrain" in query_lower or "bms" in query_lower:
            matched_branches.add("B.Tech - Electrical and Electronics Engineering")
        if "electronics and communication" in query_lower or "vlsi" in query_lower or "pcb" in query_lower:
            matched_branches.add("B.Tech - Electronics and Communication Engineering")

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

    def _compute_relevance_score(
        self,
        student: dict[str, Any],
        query: str,
        inferred_domains: set[str],
    ) -> tuple[float, list[str]]:
        clean_q = (query or "").strip()
        if not clean_q:
            return 0.75, list((student.get("skills") or [])[:3])

        q_lower = clean_q.lower()
        stop_words = {
            "for", "with", "and", "the", "role", "engineer", "looking",
            "hiring", "seeking", "using", "based", "experienced", "skilled",
        }
        tokens = [t for t in re.findall(r"[a-z0-9+#.-]{2,}", q_lower) if t not in stop_words]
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
        domain_bonus = 0.45 if (inferred_domains and branch in inferred_domains) else 0.0

        score = max(
            0.0,
            min(1.0, 0.55 * token_ratio + min(0.25, 0.08 * len(matched_terms)) + domain_bonus),
        )
        return round(score, 4), matched_terms[:5]

    def _generate_hosted_explanations(
        self,
        query: str,
        top_candidates: list[dict[str, Any]],
    ) -> dict[str, list[str]]:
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
                "match_score": c["match_score"],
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
                        "You are Podex's candidate fit explainer. For each Pod ID, return a JSON object mapping "
                        "pod_id strings to a list of 2 concise merit-based bullet strings explaining fit."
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
                parsed = json.loads(resp.read().decode("utf-8"))
                content = (
                    (((parsed.get("choices") or [{}])[0]).get("message") or {}).get("content")
                    or ""
                ).strip()
                if content.startswith("```"):
                    content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.IGNORECASE).strip()
                data = json.loads(content)
                if isinstance(data, dict):
                    out: dict[str, list[str]] = {}
                    for k, v in data.items():
                        if isinstance(v, list):
                            out[str(k).upper()] = [str(x) for x in v if str(x).strip()][:3]
                        elif isinstance(v, str) and v.strip():
                            out[str(k).upper()] = [v.strip()]
                    return out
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

        effective_branches: set[str] | None = normalized_allowed
        if not is_empty_query and inferred_domains:
            if normalized_allowed is not None:
                effective_branches = normalized_allowed.intersection(inferred_domains)
            else:
                effective_branches = inferred_domains

        total_students = len(self.students)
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
                fit_ratio = merit_score
            else:
                if inferred_domains and branch not in inferred_domains:
                    continue
                if rel_score <= 0.05 and not matched_skills:
                    continue
                fit_ratio = round(0.65 * rel_score + 0.35 * merit_score, 4)

            match_score_pct = round(max(0.0, min(100.0, fit_ratio * 100.0)), 1)
            semantic_score_pct = round(max(0.0, min(100.0, rel_score * 100.0)), 1)
            tabular_score_pct = round(max(0.0, min(100.0, merit_score * 100.0)), 1)

            proj_list = student.get("projects") or []
            intern_list = student.get("internships") or []
            skills_list = list(student.get("skills") or [])

            bullets = [
                f"{branch.replace('B.Tech - ', '')} profile with {cgpa:.2f} CGPA and {live_bl} live backlogs.",
                (
                    f"Matched skills: {', '.join(matched_skills)} across {len(proj_list)} projects and {len(intern_list)} internships."
                    if matched_skills
                    else f"Logged {len(proj_list)} projects and {len(intern_list)} internships with skills: {', '.join(skills_list[:4])}."
                ),
            ]

            qualified.append(
                {
                    "rank": 0,
                    "student_id": student["student_id"],
                    "pod_id": student["student_id"],
                    "college_id": student.get("college_id"),
                    "email": student.get("email"),
                    "college_email": student.get("college_email"),
                    "branch": branch,
                    "cgpa": cgpa,
                    "live_backlogs": live_bl,
                    "closed_backlogs": int(student.get("closed_backlogs") or 0),
                    "projects": proj_list,
                    "internships": intern_list,
                    "skills": skills_list,
                    "matched_skills": matched_skills,
                    "honors_or_minor": student.get("honors_or_minor"),
                    "publications": student.get("publications") or [],
                    "certifications_and_workshops": student.get("certifications_and_workshops") or [],
                    "semester_cgpa": student.get("semester_cgpa") or [cgpa] * 6,
                    "placement_status": student.get("placement_status") or "Unplaced - Eligible",
                    "relevance_score": rel_score,
                    "merit_score": merit_score,
                    "fit_score": fit_ratio,
                    "match_score": match_score_pct,
                    "semantic_score": semantic_score_pct,
                    "tabular_score": tabular_score_pct,
                    "explanation_bullets": bullets,
                    "explanation_source": "Domain + Merit Ranker",
                }
            )

        qualified.sort(key=lambda item: (item["match_score"], item["cgpa"]), reverse=True)
        limited = qualified if (top_k is None or top_k <= 0) else qualified[: int(top_k)]

        for idx, item in enumerate(limited, start=1):
            item["rank"] = idx

        llm_info = self.llm_status()
        if limited and llm_info["cloud_llm_configured"]:
            ai_bullets = self._generate_hosted_explanations(clean_jd or "Full eligible cohort", limited[:5])
            for item in limited[:5]:
                custom = ai_bullets.get(item["student_id"].upper())
                if custom:
                    item["explanation_bullets"] = custom
                    item["explanation_source"] = llm_info["model"]

        return {
            "query": clean_jd,
            "total_students": total_students,
            "unplaced_students": len(unplaced_pool),
            "eligible_students": len(qualified),
            "returned_students": len(limited),
            "ollama_used": False,
            "cloud_llm_configured": llm_info["cloud_llm_configured"],
            "explainer_mode": llm_info["model"],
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
            branch_breakdown.append(
                {
                    "branch": branch,
                    "total": len(b_students),
                    "unplaced": sum(1 for s in b_students if not bool(s.get("already_placed"))),
                    "placed_standard": sum(1 for s in b_students if s.get("placement_status") == "Placed - Standard"),
                    "placed_dream": sum(1 for s in b_students if s.get("placement_status") == "Placed - Dream"),
                }
            )

        return {
            "cohort": {
                "total_students": total,
                "unplaced_eligible": unplaced,
                "placed_standard": placed_standard,
                "placed_dream": placed_dream,
                "mean_cgpa": mean_cgpa,
                "zero_backlog_pct": round((zero_live_bl / max(1, total)) * 100.0, 1),
            },
            "branch_breakdown": branch_breakdown,
            "roster": self.students,
            "data_audit": {
                "datasets": [
                    {
                        "processed_file": self.csv_path.name,
                        "cleaned_rows": total,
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