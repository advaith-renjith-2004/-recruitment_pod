"""Tests for Firestore integration and API routes in backend/main.py."""

from __future__ import annotations

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

import backend.main as main_mod


def test_health_includes_firestore_status(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        main_mod,
        "get_firestore_status",
        lambda: {
            "configured": False,
            "collection": "pod_students",
            "error": "Firestore is not configured.",
        },
    )
    monkeypatch.setattr(main_mod, "get_firestore_client", lambda: None)

    with TestClient(main_mod.app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ok"
        assert data["firestore_configured"] is False
        assert data["firestore_collection"] == "pod_students"
        assert data["firestore_error"] == "Firestore is not configured."


def _login_as(client: TestClient, email: str, password: str, expected_role: str) -> None:
    res = client.post(
        "/api/auth/login",
        json={"email": email, "password": password, "expected_role": expected_role},
    )
    assert res.status_code == 200, res.text


def test_backwards_compatible_routes_available(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("PODEX_AUTH_STORE_PATH", str(tmp_path / "auth_store.json"))
    with TestClient(main_mod.app) as client:
        for route in [
            "/",
            "/sw.js",
            "/manifest.json",
            "/favicon.png",
            "/api/health",
            "/api/metadata",
        ]:
            res = client.get(route)
            assert res.status_code == 200, f"GET {route} failed with {res.status_code}"

        _login_as(client, "cgpu.coord@college.edu", "cgpu2026", "cgpu")

        for protected_route in ["/api/admin/audit", "/api/admin/students"]:
            res = client.get(protected_route)
            assert res.status_code == 200, f"GET {protected_route} failed with {res.status_code}"

        r_match = client.post(
            "/api/match",
            json={
                "job_description": "Python FastAPI React Docker",
                "min_cgpa": 6.0,
                "max_live_backlogs": 0,
                "allowed_branches": [],
                "top_k": 5,
            },
        )
        assert r_match.status_code == 200
        assert "candidates" in r_match.json()

        r_chat = client.post(
            "/api/chat",
            json={
                "message": "Who are you?",
                "history": [],
                "min_cgpa": 0.0,
                "max_live_backlogs": 10,
            },
        )
        assert r_chat.status_code == 200
        assert "reply" in r_chat.json()


def test_firestore_sync_and_upsert_lifecycle(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    # Isolate CSV writes and auth store to tmp_path
    tmp_csv = tmp_path / "cohort.csv"
    monkeypatch.setattr(main_mod, "_resolve_writable_csv_path", lambda: tmp_csv)
    monkeypatch.setenv("PODEX_AUTH_STORE_PATH", str(tmp_path / "auth_store.json"))

    persisted_docs: dict[str, dict] = {
        "POD-2027-8888": {
            "student_id": "POD-2027-8888",
            "pod_id": "POD-2027-8888",
            "branch": "Computer Science and Engineering",
            "cgpa": 9.10,
            "live_backlogs": 0,
            "closed_backlogs": 0,
            "skills": ["Python", "FastAPI", "Firestore"],
            "placement_status": "Unplaced - Eligible",
            "already_placed": False,
        }
    }

    monkeypatch.setattr(
        main_mod,
        "get_firestore_status",
        lambda: {"configured": True, "collection": "pod_students", "error": None},
    )
    monkeypatch.setattr(main_mod, "get_firestore_client", lambda: object())
    monkeypatch.setattr(main_mod, "list_firestore_students", lambda: list(persisted_docs.values()))

    def fake_upsert(payload: dict) -> dict:
        pod_id = payload["pod_id"]
        saved = {**payload, "student_id": pod_id}
        persisted_docs[pod_id] = saved
        return saved

    monkeypatch.setattr(main_mod, "upsert_student_record", fake_upsert)
    monkeypatch.setattr(main_mod, "_FIRESTORE_SYNCED", False)

    with TestClient(main_mod.app) as client:
        _login_as(client, "cgpu.coord@college.edu", "cgpu2026", "cgpu")
        # Startup lifespan should have merged POD-2027-8888 from Firestore
        students_resp = client.get("/api/admin/students")
        assert students_resp.status_code == 200
        ids = {s.get("student_id") for s in students_resp.json()["students"]}
        assert "POD-2027-8888" in ids

        # Upsert a new/updated record via POST /api/admin/students
        upsert_resp = client.post(
            "/api/admin/students",
            json={
                "pod_id": "POD-2027-8888",
                "branch": "Computer Science and Engineering",
                "cgpa": 9.35,
                "live_backlogs": 0,
                "closed_backlogs": 0,
                "projects_count": 3,
                "internships_count": 1,
                "top_skills": ["Python", "FastAPI", "Firestore"],
                "status": "Placed",
            },
        )
        assert upsert_resp.status_code == 200
        body = upsert_resp.json()
        assert body["status"] == "saved_to_firestore_and_csv"
        assert body["firestore_saved"] is True
        assert body["firestore_collection"] == "pod_students"
        assert body["firestore_error"] is None
        assert body["student"]["cgpa"] == 9.35
        assert body["student"]["placement_status"] == "Placed"
        assert persisted_docs["POD-2027-8888"]["cgpa"] == 9.35
        assert tmp_csv.exists()


def test_firestore_upsert_failure_falls_back_to_csv(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    tmp_csv = tmp_path / "cohort_fallback.csv"
    monkeypatch.setattr(main_mod, "_resolve_writable_csv_path", lambda: tmp_csv)
    monkeypatch.setenv("PODEX_AUTH_STORE_PATH", str(tmp_path / "auth_store.json"))
    monkeypatch.setattr(
        main_mod,
        "get_firestore_status",
        lambda: {"configured": True, "collection": "pod_students", "error": None},
    )
    monkeypatch.setattr(main_mod, "get_firestore_client", lambda: object())
    monkeypatch.setattr(main_mod, "list_firestore_students", lambda: [])

    def failing_upsert(_: dict) -> dict:
        raise RuntimeError("Simulated Firestore timeout")

    monkeypatch.setattr(main_mod, "upsert_student_record", failing_upsert)

    with TestClient(main_mod.app) as client:
        _login_as(client, "cgpu.coord@college.edu", "cgpu2026", "cgpu")
        resp = client.post(
            "/api/admin/students",
            json={
                "pod_id": "POD-2027-7777",
                "branch": "Electronics and Communication Engineering",
                "cgpa": 8.40,
                "live_backlogs": 0,
                "closed_backlogs": 0,
                "projects_count": 2,
                "internships_count": 1,
                "top_skills": ["STM32", "RTOS"],
                "status": "Unplaced - Eligible",
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "saved_to_csv"
        assert body["firestore_saved"] is False
        assert "Simulated Firestore timeout" in body["firestore_error"]
        assert tmp_csv.exists()
