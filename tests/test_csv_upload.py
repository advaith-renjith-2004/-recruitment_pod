"""Tests for Placement Cell Faculty-only CSV bulk upload endpoint."""

from __future__ import annotations

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

import backend.main as main_mod


def _login(client: TestClient, email: str, password: str, role: str) -> None:
    res = client.post(
        "/api/auth/login",
        json={"email": email, "password": password, "expected_role": role},
    )
    assert res.status_code == 200, res.text


def test_csv_upload_restricted_to_cgpu_only(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("PODEX_AUTH_STORE_PATH", str(tmp_path / "auth_store.json"))
    csv_bytes = b"pod_id,branch,cgpa,backlogs,projects,internships,skills,status\nPOD-2027-9901,Computer Science and Engineering,8.5,0,2,1,\"Python, FastAPI\",Unplaced - Eligible\n"

    with TestClient(main_mod.app) as client:
        # Unauthenticated -> 401
        unauth = client.post(
            "/api/admin/students/upload-csv",
            files={"file": ("students.csv", csv_bytes, "text/csv")},
        )
        assert unauth.status_code == 401

        # Admin, HR, Recruiter -> 403 Forbidden
        for email, pw, role in [
            ("dean.placements@college.edu", "admin2026", "admin"),
            ("hr.lead@company.com", "hr2026", "hr"),
            ("talent@company.com", "recruiter2026", "recruiter"),
        ]:
            _login(client, email, pw, role)
            resp = client.post(
                "/api/admin/students/upload-csv",
                files={"file": ("students.csv", csv_bytes, "text/csv")},
            )
            assert resp.status_code == 403, f"Role {role} should get 403, got {resp.status_code}"


def test_cgpu_csv_upload_validation_overwrite_and_audit(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    tmp_csv = tmp_path / "cohort_upload.csv"
    monkeypatch.setattr(main_mod, "_resolve_writable_csv_path", lambda: tmp_csv)
    monkeypatch.setenv("PODEX_AUTH_STORE_PATH", str(tmp_path / "auth_store.json"))
    monkeypatch.setattr(
        main_mod,
        "get_firestore_status",
        lambda: {"configured": True, "collection": "pod_students", "error": None},
    )
    monkeypatch.setattr(main_mod, "get_firestore_client", lambda: object())
    monkeypatch.setattr(main_mod, "list_firestore_students", lambda: [])

    persisted: dict[str, dict] = {}

    def fake_upsert(payload: dict) -> dict:
        pid = payload["pod_id"]
        persisted[pid] = payload
        return payload

    monkeypatch.setattr(main_mod, "upsert_student_record", fake_upsert)

    csv_content = (
        "pod_id,branch,cgpa,backlogs,projects,internships,skills,status\n"
        'POD-2027-9951,Computer Science and Engineering,8.90,0,3,1,"Python, FastAPI, Docker",Unplaced - Eligible\n'
        'POD-2027-9952,Electronics and Communication Engineering,12.50,0,2,0,"Verilog",Unplaced - Eligible\n'
    ).encode("utf-8")

    with TestClient(main_mod.app) as client:
        _login(client, "cgpu.coord@college.edu", "cgpu2026", "cgpu")

        # Initial upload (overwrite=false): 1 added, 0 updated, 0 skipped, 1 error (CGPA > 10)
        res1 = client.post(
            "/api/admin/students/upload-csv",
            files={"file": ("batch.csv", csv_content, "text/csv")},
            data={"overwrite": "false"},
        )
        assert res1.status_code == 200, res1.text
        b1 = res1.json()
        assert b1["added"] == 1
        assert b1["updated"] == 0
        assert b1["skipped"] == 0
        assert b1["firestore_saved_count"] == 1
        assert len(b1["errors"]) == 1
        assert b1["errors"][0]["pod_id"] == "POD-2027-9952"
        assert "POD-2027-9951" in persisted

        # Re-upload without overwrite -> POD-2027-9951 is skipped
        res2 = client.post(
            "/api/admin/students/upload-csv",
            files={"file": ("batch.csv", csv_content, "text/csv")},
            data={"overwrite": "false"},
        )
        assert res2.status_code == 200
        assert res2.json()["skipped"] == 1
        assert res2.json()["added"] == 0

        # Re-upload with overwrite=true -> POD-2027-9951 is updated
        res3 = client.post(
            "/api/admin/students/upload-csv",
            files={"file": ("batch.csv", csv_content, "text/csv")},
            data={"overwrite": "true"},
        )
        assert res3.status_code == 200
        assert res3.json()["updated"] == 1

        # Audit log recorded the upload event
        audit_res = client.get("/api/admin/audit")
        assert audit_res.status_code == 200
        logs = audit_res.json().get("auth_audit_logs", [])
        assert any(l.get("action") == "admin.students.upload_csv" for l in logs)
