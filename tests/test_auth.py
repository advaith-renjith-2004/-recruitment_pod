"""Tests for credential verification, company registration, and multi-tenant isolation."""

from __future__ import annotations

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

import backend.main as main_mod


def test_all_four_roles_require_valid_credentials(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("PODEX_AUTH_STORE_PATH", str(tmp_path / "auth_store.json"))

    with TestClient(main_mod.app) as client:
        # Unauthenticated protected calls fail
        assert client.get("/api/auth/me").status_code == 401
        assert client.get("/api/tasks").status_code == 401
        assert client.get("/api/admin/students").status_code == 401
        assert client.post("/api/match", json={"job_description": "Python"}).status_code == 401

        # Wrong password rejected
        bad_res = client.post(
            "/api/auth/login",
            json={"email": "hr.lead@company.com", "password": "wrong-password", "expected_role": "hr"},
        )
        assert bad_res.status_code == 401

        # Role mismatch rejected
        mismatch_res = client.post(
            "/api/auth/login",
            json={"email": "talent@company.com", "password": "recruiter2026", "expected_role": "admin"},
        )
        assert mismatch_res.status_code == 403

        # Valid logins for all 4 roles
        for email, pw, role in [
            ("hr.lead@company.com", "hr2026", "hr"),
            ("talent@company.com", "recruiter2026", "recruiter"),
            ("cgpu.coord@college.edu", "cgpu2026", "cgpu"),
            ("dean.placements@college.edu", "admin2026", "admin"),
        ]:
            res = client.post(
                "/api/auth/login",
                json={"email": email, "password": pw, "expected_role": role},
            )
            assert res.status_code == 200, res.text
            body = res.json()
            assert body["user"]["role"] == role
            assert body["user"]["companyId"]
            assert body["token"]


def test_company_registration_and_tenant_isolation(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("PODEX_AUTH_STORE_PATH", str(tmp_path / "auth_store.json"))

    with TestClient(main_mod.app) as client:
        # Register new company recruiter
        reg_res = client.post(
            "/api/auth/register-company",
            json={
                "company_name": "Nova Robotics",
                "email": "hiring@novarobotics.io",
                "password": "StrongPassword123",
                "confirm_password": "StrongPassword123",
                "full_name": "Asha Nair",
            },
        )
        assert reg_res.status_code == 201, reg_res.text
        reg_body = reg_res.json()
        assert reg_body["user"]["role"] == "recruiter"
        assert reg_body["user"]["companyId"].startswith("comp_nova_robotics_")

        # Newly registered company starts with an empty/isolated task & submission list
        tasks_res = client.get("/api/tasks")
        assert tasks_res.status_code == 200
        assert tasks_res.json()["tasks"] == []

        subs_res = client.get("/api/submissions")
        assert subs_res.status_code == 200
        assert subs_res.json()["submissions"] == []

        # Recruiter cannot access CGPU/Admin endpoints
        assert client.get("/api/admin/students").status_code == 403
        assert client.get("/api/admin/audit").status_code == 403

        # Cross-tenant task submission is forbidden
        cross_sub = client.post(
            "/api/submissions",
            json={"taskId": "TASK-1042", "taskTitle": "Cross tenant", "candidates": [], "note": "test"},
        )
        assert cross_sub.status_code == 403
