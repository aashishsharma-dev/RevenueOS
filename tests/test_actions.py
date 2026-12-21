"""Check the records available to the read-only planner."""
import sqlite3
from contextlib import closing

import pytest
from fastapi.testclient import TestClient

import app.overview as overview
from app.main import app
from app.renewals import FIXTURE

client = TestClient(app)


def test_existing_work_does_not_change_pipeline():
    a = client.get("/api/accounts/A-101/overview").json()
    assert a["pipeline_cents"] == 35_000_000
    assert a["billing_exceptions"] == []
    assert a["deal_links"] == [{"asset_id":"AS-103", "opportunity_id":"O-101", "purpose":"Upgrade"}]
    assert [(r["id"], r["contract_id"]) for r in a["renewal_reviews"]] == [("R-105", "C-105")]


def test_billing_evidence_and_ownership():
    transit = client.get("/api/accounts/A-102/overview").json()
    assert [(b["id"], b["approved_cents"]) for b in transit["billing_exceptions"]] == [("W-201",180000)]
    assert transit["renewal_reviews"] == []
    assert len(transit["deal_links"]) == 2
    missing = client.get("/api/accounts/A-201/overview?seller_id=seller-2")
    assert missing.status_code == 404
    assert "W-401" not in str(transit)


@pytest.mark.parametrize("change", [
    "approved_cents=NULL", "billing_state='Invoiced'", "billing_state='Waived'",
    "billing_state='Unknown'", "due_on='2026-12-19'", "checked_on='2026-12-20'",
    "checked_on='2026-12-08'"
])
def test_unverified_or_not_overdue_is_not_an_exception(monkeypatch, change):
    def snapshot():
        conn = sqlite3.connect(":memory:")
        conn.row_factory = sqlite3.Row
        conn.executescript(FIXTURE)
        conn.execute("UPDATE service_charges SET " + change + " WHERE id='W-201'")
        return conn
    monkeypatch.setattr(overview, "demo_database", snapshot)
    assert overview.account_overview("seller-1", "A-102")["billing_exceptions"] == []


def test_closed_deal_and_future_review_are_excluded(monkeypatch):
    def snapshot():
        conn = sqlite3.connect(":memory:")
        conn.row_factory = sqlite3.Row
        conn.executescript(FIXTURE)
        conn.execute("UPDATE opportunities SET closed=1 WHERE id='O-101'")
        conn.execute("UPDATE renewal_reviews SET opened_on='2026-12-20'")
        return conn
    monkeypatch.setattr(overview, "demo_database", snapshot)
    result = overview.account_overview("seller-1", "A-101")
    assert result["deal_links"] == result["renewal_reviews"] == []


def test_no_cross_account_or_duplicate_links():
    with closing(sqlite3.connect(":memory:")) as conn:
        conn.executescript(FIXTURE)
        for values in [("AS-103","O-401"), ("AS-401","O-101"), ("AS-103","O-101")]:
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute("INSERT INTO deal_assets VALUES ('A-101',?,?,'Upgrade')", values)
