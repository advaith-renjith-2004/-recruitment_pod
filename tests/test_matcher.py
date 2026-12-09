"""Verification suite for Pod-Match AI: datasets, eligibility filtering, ML inference, embeddings, and FastAPI."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend.main import app, engine
from backend.matcher import (
    AUDIT_SUMMARY_PATH,
    METRICS_PATH,
    MODEL_PATH,
    STUDENTS_PATH,
    is_student_unplaced,
)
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

    scores = engine.score_tabular_fit(engine.students[:10])
    assert len(scores) == 10
    assert all(0.0 <= s <= 100.0 for s in scores)


def test_deterministic_eligibility_filter() -> None:
    filtered = engine.filter_eligible_students(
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

    # Placed students must never appear even with permissive constraints
    all_eligible = engine.filter_eligible_students(
        min_cgpa=0.0,
        max_live_backlogs=5,
        allowed_branches=BRANCHES,
    )
    assert all(s["placement_status"] == "Unplaced - Eligible" for s in all_eligible)


def test_semantic_ranking_relevance() -> None:
    ece = [s for s in engine.students if s["branch"] == "B.Tech - Electronics and Communication Engineering"][0]
    civil = [s for s in engine.students if s["branch"] == "B.Tech - Civil Engineering"][0]

    embedded_jd = "STM32 Embedded C firmware, RTOS, KiCad PCB design, LoRaWAN IoT telemetry, and TinyML."
    scores_emb = engine.score_semantic_similarity([ece, civil], embedded_jd)
    assert scores_emb[0] > scores_emb[1], "ECE student should outrank Civil student on embedded firmware JD"

    civil_jd = "ETABS seismic structural design, Autodesk Revit 4D BIM, STAAD.Pro, and QGIS urban flood modeling."
    scores_civ = engine.score_semantic_similarity([ece, civil], civil_jd)
    assert scores_civ[1] > scores_civ[0], "Civil student should outrank ECE student on BIM/structural JD"


def test_hybrid_matching_and_top5_explanations() -> None:
    result = engine.match_candidates(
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

    # Verify descending order
    scores = [c["match_score"] for c in candidates]
    assert scores == sorted(scores, reverse=True)


def test_fastapi_endpoints() -> None:
    with TestClient(app) as client:
        r_root = client.get("/")
        assert r_root.status_code == 200
        assert "Pod-Match AI" in r_root.text

        r_manifest = client.get("/manifest.json")
        assert r_manifest.status_code == 200
        assert r_manifest.json()["name"] == "Pod-Match AI — MBCET"

        r_sw = client.get("/sw.js")
        assert r_sw.status_code == 200
        assert r_sw.headers.get("service-worker-allowed") == "/"

        r_health = client.get("/api/health")
        assert r_health.status_code == 200
        assert r_health.json()["status"] == "ok"
        assert r_health.json()["student_count"] == 50
        assert r_health.json()["model_loaded"] is True

        r_meta = client.get("/api/metadata")
        assert r_meta.status_code == 200
        assert len(r_meta.json()["branches"]) == 7

        r_match = client.post(
            "/api/match",
            json={
                "job_description": "PyTorch computer vision, Hugging Face transformers, and ONNX deployment.",
                "min_cgpa": 7.0,
                "max_live_backlogs": 0,
                "allowed_branches": [
                    "B.Tech - Computer Science and Engineering (Artificial Intelligence)",
                    "B.Tech - Computer Science and Engineering",
                ],
                "top_k": 10,
            },
        )
        assert r_match.status_code == 200
        data = r_match.json()
        assert data["returned_count"] > 0
        assert len(data["candidates"][0]["explanation_bullets"]) == 2

        r_audit = client.get("/api/admin/audit")
        assert r_audit.status_code == 200
        audit = r_audit.json()
        assert audit["cohort"]["total_students"] == 50
        assert len(audit["branch_breakdown"]) == 7
        assert len(audit["roster"]) == 50
