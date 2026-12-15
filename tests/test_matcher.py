"""Verification suite for Pod-Match AI: datasets, ML inference, hybrid matching, and 4-role persistent workflows."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

import backend.main as main_mod
from backend.matcher import (
    AUDIT_SUMMARY_PATH,
    METRICS_PATH,
    MODEL_PATH,
    STUDENTS_PATH,
    is_student_unplaced,
)
from backend.state_store import PortalStateStore
from data.generate_mock_pod import BRANCHES, validate_students

BASE_DIR = Path(__file__).resolve().parent.parent


def test_mock_pod_dataset_integrity() -> None:
    assert STUDENTS_PATH.exists(), "mock_pod_students.json must exist"
    with STUDENTS_PATH.open("r", encoding="utf-8") as f:
        students = json.load(f)
    validate_students(students)
    unplaced = [s for s in students if s["placement_status"] == "Unplaced - Eligible"]
    assert 30 <= len(unplaced) <= 45


def test_kaggle_processed_datasets_bias_stripped() -> None:
    placement_csv = BASE_DIR / "data" / "processed" / "placement_factors_cleaned.csv"
    resume_csv = BASE_DIR / "data" / "processed" / "resume_screening_cleaned.csv"
    assert placement_csv.exists(), "placement_factors_cleaned.csv missing"
    assert resume_csv.exists(), "resume_screening_cleaned.csv missing"
    assert AUDIT_SUMMARY_PATH.exists(), "audit_summary.json missing"

    df_p = pd.read_csv(placement_csv, nrows=50)
    df_r = pd.read_csv(resume_csv, nrows=50)
    sensitive = {"age", "gender", "university_tier", "iq"}
    assert not (sensitive & set(df_p.columns))
    assert not (sensitive & set(df_r.columns))
    assert "target_hired" in df_p.columns
    assert "target_hired" in df_r.columns


def test_model_artifacts_and_inference() -> None:
    assert MODEL_PATH.exists(), "fit_model.joblib must exist"
    assert METRICS_PATH.exists(), "metrics.json must exist"
    with METRICS_PATH.open("r", encoding="utf-8") as f:
        metrics = json.load(f)
    for key in ("accuracy", "precision", "recall", "f1", "roc_auc"):
        assert key in metrics["metrics"]
        assert 0.0 <= metrics["metrics"][key] <= 1.0
    assert metrics["metrics"]["roc_auc"] >= 0.80

    scores = main_mod.engine.score_tabular_fit(main_mod.engine.students[:10])
    assert len(scores) == 10
    assert all(0.0 <= s <= 100.0 for s in scores)


def test_deterministic_eligibility_filter() -> None:
    filtered = main_mod.engine.filter_eligible_students(
        min_cgpa=8.0,
        max_live_backlogs=0,
        allowed_branches=["ECE"],
    )
    assert len(filtered) > 0
    for s in filtered:
        assert is_student_unplaced(s) is True
        assert s["cgpa"] >= 8.0
        assert s["live_backlogs"] == 0
        assert s["branch"] == "B.Tech - Electronics and Communication Engineering"

    all_eligible = main_mod.engine.filter_eligible_students(
        min_cgpa=0.0,
        max_live_backlogs=5,
        allowed_branches=BRANCHES,
    )
    assert all(s["placement_status"] == "Unplaced - Eligible" for s in all_eligible)


def test_semantic_ranking_relevance() -> None:
    ece = [s for s in main_mod.engine.students if s["branch"] == "B.Tech - Electronics and Communication Engineering"][0]
    civil = [s for s in main_mod.engine.students if s["branch"] == "B.Tech - Civil Engineering"][0]

    embedded_jd = "STM32 Embedded C firmware, RTOS, KiCad PCB design, LoRaWAN IoT telemetry, and TinyML."
    scores_emb = main_mod.engine.score_semantic_similarity([ece, civil], embedded_jd)
    assert scores_emb[0] > scores_emb[1]

    civil_jd = "ETABS seismic structural design, Autodesk Revit 4D BIM, STAAD.Pro, and QGIS urban flood modeling."
    scores_civ = main_mod.engine.score_semantic_similarity([ece, civil], civil_jd)
    assert scores_civ[1] > scores_civ[0]


def test_hybrid_matching_and_top5_explanations() -> None:
    result = main_mod.engine.match_candidates(
        job_description="Python FastAPI backend microservices, PostgreSQL, Docker, and React TypeScript.",
        min_cgpa=6.5,
        max_live_backlogs=0,
        allowed_branches=[],
        top_k=12,
    )
    assert result["total_students"] == 50
    assert result["eligible_students"] >= result["returned_count"] > 5
    candidates = result["candidates"]

    for idx, cand in enumerate(candidates, start=1):
        assert cand["rank"] == idx
        assert cand["already_placed"] is False
        expected_hybrid = round(0.60 * cand["semantic_score"] + 0.40 * cand["tabular_score"], 2)
        assert cand["match_score"] == pytest.approx(expected_hybrid, abs=0.02)
        if idx <= 5:
            assert len(cand["explanation_bullets"]) == 2
            assert (
                cand["explanation_source"].startswith("ollama:")
                or cand["explanation_source"] == "rule-based-fallback"
            )
        else:
            assert cand["explanation_bullets"] == []
            assert cand["explanation_source"] == "not-top-5"

    scores = [c["match_score"] for c in candidates]
    assert scores == sorted(scores, reverse=True)


def test_end_to_end_multi_role_workflow(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    isolated_store = PortalStateStore(db_path=tmp_path / "portal_test.db")
    monkeypatch.setattr(main_mod, "store", isolated_store)

    with TestClient(main_mod.app) as client:
        # Verify portal HTML & health
        assert client.get("/").status_code == 200
        h = client.get("/api/health").json()
        assert h["status"] == "ok"
        assert h["student_count"] == 50

        # 1. Login checks for all 4 roles
        for role, ident in [
            ("student", "POD-2027-001"),
            ("faculty", "cgpu.coord@mbcet.ac.in"),
            ("recruiter", "talent@infospica.com"),
            ("admin", "dean.placements@mbcet.ac.in"),
        ]:
            r_login = client.post(
                "/api/auth/login",
                json={"role": role, "identifier": ident, "passcode": "demo"},
            )
            assert r_login.status_code == 200
            assert r_login.json()["role"] == role

        # 2. Student submits new project -> Pending Review
        r_sub = client.post(
            "/api/students/POD-2027-001/submissions",
            json={
                "record_type": "project",
                "title": "Campus Smart Grid MQTT Broker",
                "domain_or_org": "Industrial IoT",
                "description": "Designed an edge telemetry pipeline using ESP32, MQTT, and TimescaleDB.",
                "skills_added": ["MQTT", "TimescaleDB"],
            },
        )
        assert r_sub.status_code == 200
        sub_id = r_sub.json()["submission"]["submission_id"]
        assert r_sub.json()["submission"]["status"] == "Pending Review"

        # 3. Faculty approves submission -> verifies & syncs onto student profile
        r_rev = client.post(
            f"/api/faculty/submissions/{sub_id}/review",
            json={"action": "approve", "faculty_note": "Verified lab demo", "reviewed_by": "cgpu.coord@mbcet.ac.in"},
        )
        assert r_rev.status_code == 200
        assert r_rev.json()["submission"]["status"] == "Verified"

        student_portal = client.get("/api/students/POD-2027-001/portal").json()
        proj_titles = [p["title"] for p in student_portal["student"]["projects"]]
        assert "Campus Smart Grid MQTT Broker" in proj_titles

        # 4. Recruiter searches (contact masked initially for unapproved candidates) & submits shortlist
        r_match = client.post(
            "/api/match",
            json={
                "job_description": "Python FastAPI microservices, PostgreSQL, Docker, or MQTT telemetry.",
                "min_cgpa": 6.5,
                "max_live_backlogs": 0,
                "allowed_branches": [],
                "company_type": "Technopark IT Firm",
                "recruiter_email": "hiring@vayudrive.in",
                "top_k": 5,
            },
        )
        assert r_match.status_code == 200
        top_cand = r_match.json()["candidates"][0]
        assert top_cand["contact_unlocked"] is False
        assert "Masked" in top_cand["contact_email"]

        target_sid = top_cand["student_id"]
        r_sl = client.post(
            "/api/recruiter/shortlists",
            json={
                "company_name": "VayuDrive EV Systems",
                "recruiter_email": "hiring@vayudrive.in",
                "company_type": "EV & Embedded R&D",
                "role_title": "Systems Engineer",
                "job_description": "Python FastAPI and telemetry systems",
                "min_cgpa": 6.5,
                "max_live_backlogs": 0,
                "allowed_branches": [],
                "candidate_ids": [target_sid],
                "candidate_scores": {target_sid: top_cand["match_score"]},
            },
        )
        assert r_sl.status_code == 200
        req_id = r_sl.json()["shortlist_request"]["request_id"]

        # 5. Faculty approves shortlist -> unlocks contacts + dispatches student invite
        r_dec = client.post(
            f"/api/faculty/shortlists/{req_id}/decision",
            json={"action": "approve", "faculty_note": "Approved for Round 1", "reviewed_by": "cgpu.coord@mbcet.ac.in"},
        )
        assert r_dec.status_code == 200
        assert r_dec.json()["shortlist_request"]["status"] == "Approved"

        # Recruiter now sees unlocked institutional contact email
        rec_shortlists = client.get("/api/recruiter/shortlists?recruiter_email=hiring@vayudrive.in").json()
        approved_req = next(x for x in rec_shortlists["shortlist_requests"] if x["request_id"] == req_id)
        assert approved_req["candidate_details"][0]["contact_email"].endswith("@mbcet.ac.in")

        # 6. Student sees interview invite and accepts it
        st_invites = client.get(f"/api/students/{target_sid}/portal").json()["invites"]
        matching_inv = next(inv for inv in st_invites if inv["request_id"] == req_id)
        r_acc = client.post(
            f"/api/students/{target_sid}/invites/{matching_inv['invite_id']}/respond",
            json={"action": "accept", "student_note": "Confirmed availability"},
        )
        assert r_acc.status_code == 200
        assert r_acc.json()["invite"]["status"] == "Accepted"

        # 7. Admin revokes recruiter access and sees audit trail
        r_revoke = client.post(
            "/api/admin/recruiters/REC-002/access",
            json={"action": "revoke", "admin_id": "dean.placements@mbcet.ac.in"},
        )
        assert r_revoke.status_code == 200
        assert r_revoke.json()["recruiter"]["access_status"] == "Revoked"

        r_blocked = client.post(
            "/api/auth/login",
            json={"role": "recruiter", "identifier": "hiring@vayudrive.in", "passcode": "demo"},
        )
        assert r_blocked.status_code == 403

        r_audit = client.get("/api/admin/audit").json()
        assert r_audit["cohort"]["total_students"] == 50
        assert len(r_audit["audit_logs"]) >= 5
