from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "test_collections.db"
    monkeypatch.setenv("COLLECTIONS_DB_PATH", str(db_file))
    monkeypatch.setenv("HINDSIGHT_API_KEY", "")
    monkeypatch.setenv("GROQ_API_KEY", "")

    from config import settings
    settings.refresh()

    import db
    db.reset_and_seed_db()

    from app import app
    return TestClient(app)


def test_health_and_dashboard(client: TestClient) -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    dash = client.get("/api/dashboard")
    assert dash.status_code == 200
    data = dash.json()
    assert data["summary"]["total_overdue"] > 0
    assert len(data["customers"]) >= 7
    assert data["customers"][0]["chase_rank"] == 1


def test_memory_off_vs_on_and_gst_retain(client: TestClient) -> None:
    off_resp = client.post(
        "/api/customers/sri-balaji-traders/draft",
        json={"use_memory": False},
    )
    assert off_resp.status_code == 200
    off_data = off_resp.json()
    assert off_data["use_memory"] is False
    assert off_data["recalled_memories"] == []
    assert off_data["recommended_channel"] == "Email"

    on_resp = client.post(
        "/api/customers/sri-balaji-traders/draft",
        json={"use_memory": True},
    )
    assert on_resp.status_code == 200
    on_data = on_resp.json()
    assert on_data["use_memory"] is True
    assert len(on_data["recalled_memories"]) > 0
    assert "Phone" in on_data["recommended_channel"]

    # Log GST dispute note and verify the draft adapts immediately
    retain_resp = client.post(
        "/api/customers/sri-balaji-traders/interactions",
        json={
            "channel": "Phone Call",
            "outcome": "dispute",
            "tone": "neutral",
            "summary": "Ramesh says the GST number on INV-2041 is wrong.",
        },
    )
    assert retain_resp.status_code == 200

    adapted_resp = client.post(
        "/api/customers/sri-balaji-traders/draft",
        json={"use_memory": True},
    )
    assert adapted_resp.status_code == 200
    adapted = adapted_resp.json()
    assert "gst" in adapted["draft_message"].lower()


def test_reflect_mark_paid_and_create_customer(client: TestClient) -> None:
    reflect_resp = client.post("/api/customers/sri-balaji-traders/reflect")
    assert reflect_resp.status_code == 200
    ref = reflect_resp.json()
    assert ref["customer_id"] == "sri-balaji-traders"
    assert len(ref["playbook_steps"]) >= 1

    partial_resp = client.post(
        "/api/invoices/INV-2088/pay",
        json={"payment_amount": 20000, "note": "NEFT part-payment"},
    )
    assert partial_resp.status_code == 200
    assert partial_resp.json()["invoice"]["status"] == "overdue"
    assert partial_resp.json()["invoice"]["outstanding"] == 40000

    pay_resp = client.post("/api/invoices/INV-2088/pay", json={})
    assert pay_resp.status_code == 200
    assert pay_resp.json()["invoice"]["status"] == "paid"

    csv_resp = client.get("/api/export/csv")
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers.get("content-type", "")
    assert "Sri Balaji Traders" in csv_resp.text

    create_resp = client.post(
        "/api/customers",
        json={
            "name": "Apex Kirana Wholesale",
            "contact_name": "Kiran Rao",
            "invoice_no": "INV-2999",
            "amount": 55000,
            "days_overdue": 12,
        },
    )
    assert create_resp.status_code == 200
    assert create_resp.json()["customer"]["name"] == "Apex Kirana Wholesale"

    reset_resp = client.post("/api/demo/reset")
    assert reset_resp.status_code == 200
    assert reset_resp.json()["reset"]["customers_seeded"] == 8


def test_server_only_credentials(client: TestClient) -> None:
    assert "/api/settings/keys" not in client.get("/openapi.json").json()["paths"]
    assert set(client.get("/api/health").json()) == {
        "status", "hindsight_connected", "groq_connected", "mode"
    }
    for path in ("/", "/static/app.js", "/static/styles.css"):
        response = client.get(path)
        assert response.status_code == 200
        for marker in ("keysModal", "inputGroqKey", "inputHindsightKey", "/api/settings/keys"):
            assert marker not in response.text
