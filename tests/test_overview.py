from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.renewals import demo_database

client = TestClient(app)


def read(account):
    response = client.get(f"/api/accounts/{account}/overview")
    assert response.status_code == 200
    return response.json()


def test_springfield_commercial_metrics_are_separate():
    data = read("A-101")
    assert data["account"]["id"] == "A-101"
    assert data["purchased_cents"] == 245_000_000
    assert data["active_cents"] == 13_800_000
    assert data["pipeline_cents"] == 35_000_000
    assert [c["id"] for c in data["active"]] == ["C-101", "C-102", "C-103"]
    assert [o["id"] for o in data["pipeline"]] == ["O-101", "O-102"]
    assert [p["id"] for p in data["purchases"]] == ["P-104", "P-103", "P-102", "P-101"]


def test_springfield_context_and_order():
    data = read("A-101")
    assert [r["severity"] for r in data["cases"]] == ["Critical", "High"]
    assert data["meetings"][0]["id"] == "M-102"
    assert "timeline" in data["meetings"][0]["follow_up"]
    assert [p["id"] for p in data["people"]] == ["K-101", "K-102", "K-103"]


def test_transit_cents_and_resolved_case():
    data = read("A-102")
    assert data["cases"] == []
    assert data["purchased_cents"] == 25_650_050
    assert data["active_cents"] == 2_250_050
    assert data["active"][0]["ends_on"] == data["as_of"]


def test_university_has_active_contract_and_unavailable_notes():
    data = read("A-103")
    assert data["active_cents"] == 6_000_000
    assert data["pipeline"] == [] and data["pipeline_cents"] == 0
    assert data["meetings"][0]["notes"] is None


def test_hidden_account_and_override():
    hidden = client.get("/api/accounts/A-201/overview?seller_id=seller-2")
    missing = client.get("/api/accounts/A-999/overview")
    assert hidden.status_code == missing.status_code == 404
    assert hidden.json() == missing.json() == {"detail": "Account unavailable"}
    assert client.get("/api/accounts/bad/overview").status_code == 422
    assert client.post("/api/accounts/A-101/overview").status_code == 405


@pytest.mark.parametrize("account", ["A-101", "A-102", "A-103"])
def test_every_evidence_record_belongs_to_selected_account(account):
    data = read(account)
    with closing(demo_database()) as db:
        assert db.execute("PRAGMA foreign_key_check").fetchall() == []
        assert db.execute("PRAGMA query_only").fetchone()[0] == 1
        for key, table in [
            ("purchases", "purchases"), ("active", "contracts"), ("people", "contacts"),
            ("pipeline", "opportunities"), ("cases", "escalations"), ("meetings", "meetings")
        ]:
            allowed = db.execute(f"SELECT id FROM {table} WHERE account_id = ?", (account,))
            assert {r["id"] for r in data[key]} <= {r["id"] for r in allowed}
