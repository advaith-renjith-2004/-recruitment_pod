"""Tests for strict backend filtering in /api/match (empty search, CGPA cutoff, branches, no-match)."""

from __future__ import annotations

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

import backend.main as main_mod


def _login_recruiter(client: TestClient) -> None:
    res = client.post(
        "/api/auth/login",
        json={"email": "talent@company.com", "password": "recruiter2026", "expected_role": "recruiter"},
    )
    assert res.status_code == 200, res.text


def test_match_strict_filters_and_empty_search(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("PODEX_AUTH_STORE_PATH", str(tmp_path / "auth_store.json"))

    with TestClient(main_mod.app) as client:
        _login_recruiter(client)

        # 1. Empty search returns eligible candidates matching CGPA + branch constraints
        r_empty = client.post(
            "/api/match",
            json={
                "job_description": "   ",
                "min_cgpa": 8.0,
                "max_live_backlogs": 0,
                "allowed_branches": ["B.Tech - Computer Science and Engineering"],
                "top_k": 50,
            },
        )
        assert r_empty.status_code == 200
        cands_empty = r_empty.json()["candidates"]
        assert len(cands_empty) > 0
        for c in cands_empty:
            assert c["cgpa"] >= 8.0
            assert c["live_backlogs"] <= 0
            assert c["branch"] == "B.Tech - Computer Science and Engineering"

        # 2. Multi-branch check returns only selected branches
        selected = [
            "B.Tech - Civil Engineering",
            "B.Tech - Mechanical Engineering",
        ]
        r_multi = client.post(
            "/api/match",
            json={
                "job_description": "",
                "min_cgpa": 7.5,
                "max_live_backlogs": 1,
                "allowed_branches": selected,
                "top_k": 50,
            },
        )
        assert r_multi.status_code == 200
        cands_multi = r_multi.json()["candidates"]
        assert len(cands_multi) > 0
        for c in cands_multi:
            assert c["cgpa"] >= 7.5
            assert c["live_backlogs"] <= 1
            assert c["branch"] in selected

        # 3. No-match state: empty branch selection or impossible CGPA returns [] cleanly
        r_no_branch = client.post(
            "/api/match",
            json={
                "job_description": "Python",
                "min_cgpa": 0.0,
                "max_live_backlogs": 10,
                "allowed_branches": [],
                "top_k": 20,
            },
        )
        assert r_no_branch.status_code == 200
        assert r_no_branch.json()["candidates"] == []

        r_high_cgpa = client.post(
            "/api/match",
            json={
                "job_description": "Python",
                "min_cgpa": 10.0,
                "max_live_backlogs": 0,
                "allowed_branches": ["B.Tech - Computer Science and Engineering"],
                "top_k": 20,
            },
        )
        assert r_high_cgpa.status_code == 200
        for c in r_high_cgpa.json()["candidates"]:
            assert c["cgpa"] >= 10.0
