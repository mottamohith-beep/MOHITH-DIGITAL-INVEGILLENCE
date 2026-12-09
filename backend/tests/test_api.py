import hashlib
import os
import shutil
import stat
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


def _force_remove_readonly(func, path, _exc_info):
    os.chmod(path, stat.S_IWRITE | stat.S_IREAD)
    func(path)


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_forensics.db"
    vault_dir = tmp_path / "vault"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("VAULT_STORAGE_DIR", str(vault_dir))

    from app.config import get_settings

    get_settings.cache_clear()

    # Rebind database engine for test isolation
    import importlib
    import app.database as database_mod
    import app.main as main_mod

    importlib.reload(database_mod)
    importlib.reload(main_mod)

    with TestClient(main_mod.app) as test_client:
        yield test_client, vault_dir

    database_mod.engine.dispose()
    get_settings.cache_clear()
    if vault_dir.exists():
        shutil.rmtree(vault_dir, onerror=_force_remove_readonly)


def test_health(client):
    test_client, _ = client
    res = test_client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_overview_matches_demo_data_only(client):
    test_client, _ = client
    res = test_client.get("/api/overview")
    assert res.status_code == 200
    data = res.json()

    assert data["demo_case"]["id"] == "DI-2026-019"
    assert data["demo_case"]["is_demo"] is True
    assert data["stats"]["total_evidence"] == 7
    assert data["stats"]["hash_verified_count"] == 4
    assert data["stats"]["anomalies_detected"] == 2
    assert data["stats"]["missing_conflict_count"] == 1
    assert data["stats"]["custody_events"] == 14
    assert data["stats"]["timeline_events"] == 8

    # Chart totals match timeline_events
    chart_total = sum(point["total_events"] for point in data["anomaly_chart"])
    assert chart_total == data["stats"]["timeline_events"]

    # Creating a new case must NOT change Overview's Demo data metrics
    create_res = test_client.post(
        "/api/cases",
        json={
            "title": "External Vendor Breach",
            "description": "Independent case",
            "lead_investigator": "Det. K. Patel",
        },
    )
    assert create_res.status_code == 201
    new_case_id = create_res.json()["id"]
    assert new_case_id != "DI-2026-019"

    overview_after = test_client.get("/api/overview").json()
    assert overview_after["stats"]["total_evidence"] == 7


def test_upload_evidence_sha256_match_and_mismatch_rejection(client):
    test_client, vault_dir = client
    case_res = test_client.post(
        "/api/cases",
        json={
            "title": "Payroll CSV Audit",
            "description": "Checking upload integrity",
            "lead_investigator": "Det. S. Kim",
        },
    )
    case_id = case_res.json()["id"]

    payload = b"ts,user,action\n2026-12-01T10:00:00Z,admin,EXPORT_ALL\n"
    real_sha = hashlib.sha256(payload).hexdigest()
    wrong_sha = "0" * 64

    # 1. Mismatch must be rejected with HTTP 400
    bad_res = test_client.post(
        f"/api/cases/{case_id}/evidence",
        files={"file": ("audit.csv", payload, "text/csv")},
        data={
            "client_sha256": wrong_sha,
            "collected_by": "Det. S. Kim",
            "source_system": "Payroll-DB",
        },
    )
    assert bad_res.status_code == 400
    assert "SHA-256 verification failed" in bad_res.json()["detail"]

    # 2. Unsupported extension must be rejected
    bad_ext = test_client.post(
        f"/api/cases/{case_id}/evidence",
        files={"file": ("malware.exe", payload, "application/octet-stream")},
        data={
            "client_sha256": real_sha,
            "collected_by": "Det. S. Kim",
            "source_system": "Host-01",
        },
    )
    assert bad_ext.status_code == 400

    # 3. Matching client_sha256 succeeds and stores read-only original
    ok_res = test_client.post(
        f"/api/cases/{case_id}/evidence",
        files={"file": ("audit.csv", payload, "text/csv")},
        data={
            "client_sha256": real_sha,
            "collected_by": "Det. S. Kim",
            "source_system": "Payroll-DB",
            "notes": "Exported directly from primary replica",
        },
    )
    assert ok_res.status_code == 201
    ev = ok_res.json()
    assert ev["sha256_hash"] == real_sha
    assert ev["status"] == "verified"
    assert ev["is_immutable"] is True
    assert len(ev["custody_logs"]) == 2

    # Verify stored file on disk is read-only and matches bytes
    stored_files = list((vault_dir / case_id).iterdir())
    assert len(stored_files) == 1
    assert stored_files[0].read_bytes() == payload

    # 4. On-demand integrity verification appends custody event
    verify_res = test_client.post(f"/api/evidence/{ev['id']}/verify")
    assert verify_res.status_code == 200
    v_data = verify_res.json()
    assert v_data["matches"] is True
    assert v_data["computed_sha256"] == real_sha
    assert v_data["custody_entry"]["action"] == "INTEGRITY_CHECK"
