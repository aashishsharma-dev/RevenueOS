"""Entitlement evidence and service dates for the fixed demo snapshot."""
from contextlib import closing
import sqlite3

import pytest
from fastapi.testclient import TestClient

from app.assets import inventory
from app.coverage import coverage_review, lifecycle_stage
from app.main import app
from app.renewals import AS_OF, FIXTURE

client = TestClient(app)
today = AS_OF.isoformat()


@pytest.fixture
def db():
    with closing(sqlite3.connect(":memory:")) as conn:
        conn.row_factory = sqlite3.Row
        conn.executescript(FIXTURE)
        yield conn


def review(db, account="A-101"):
    return coverage_review(db, account, inventory(db, account, today), today)


def by_id(report):
    return {row["id"]: row for row in report["rows"]}


def test_only_verified_installed_units_and_no_double_counting():
    data = client.get("/api/accounts/A-101/overview").json()
    report = data["coverage"]
    assert report["counts"] == {"Active": 4, "Expired": 1, "Excluded": 1}
    assert set(by_id(report)) == {a["id"] for a in data["inventory"]["assets"] if a["status"] == "Installed"}
    assert len(report["rows"]) == 6
    assert data["active_cents"] == 13_800_000


def test_reason_is_documented_and_order_scope_is_separate(db):
    rows = by_id(review(db))
    radio = rows["AS-103"]
    assert radio["status"] == "Expired"
    assert radio["terms"][0]["note_id"] == "N-105"
    assert radio["terms"][0]["contract_id"] == "C-105"
    assert "budget approval" in radio["why"]
    assert radio["stage"] == "Sales ended · Support available"
    recorder = rows["AS-110"]
    assert recorder["status"] == "Excluded" and not recorder["terms"]
    assert recorder["scope"]["id"] == "D-110"
    assert "in-house" in recorder["why"]


def test_other_account_has_inclusive_end_expected_and_unknown(db):
    rows = by_id(review(db, "A-102"))
    assert rows["AS-201"]["terms"][0]["ends_on"] == today
    assert rows["AS-201"]["status"] == "Active"
    assert rows["AS-202"]["status"] == "Expected"
    assert rows["AS-203"]["status"] == "Unknown"
    assert review(db, "A-103") == {"counts": {}, "rows": []}


def test_no_note_or_future_scope_does_not_prove_motive_or_intent(db):
    db.execute("UPDATE renewal_notes SET recorded_on='2027-01-01'")
    db.execute("UPDATE order_scope SET signed_on='2027-01-01'")
    rows = by_id(review(db))
    assert rows["AS-103"]["status"] == "Expired"
    assert "unconfirmed" in rows["AS-103"]["why"]
    assert rows["AS-103"]["terms"][0]["note_id"] is None
    assert rows["AS-110"]["status"] == "Unknown"
    assert "budget" not in str(rows)


def test_current_term_wins_over_expired_and_overlaps_count_once(db):
    db.execute("UPDATE contracts SET starts_on=? WHERE id='C-101'", (today,))
    for i, contract in enumerate(("C-101", "C-102")):
        db.execute("INSERT INTO entitlements VALUES (?, 'A-101','AS-103',?)", (f"T-{i}", contract))
    result = review(db)
    radio = by_id(result)["AS-103"]
    assert radio["status"] == "Active"
    assert sum(t["in_force"] for t in radio["terms"]) == 2
    assert result["counts"] == {"Active":5, "Excluded":1}


@pytest.mark.parametrize("contract,status", [("C-106", "Scheduled"), ("C-104", "Unknown"), ("C-102", "Active")])
def test_original_exclusion_does_not_override_later_evidence(db, contract, status):
    db.execute("INSERT INTO entitlements VALUES ('T', 'A-101','AS-110',?)", (contract,))
    item = by_id(review(db))["AS-110"]
    assert item["status"] == status
    assert item["scope"]["expectation"] == "Excluded"


def test_no_sales_or_support_date_changes_a_contract(db):
    db.execute("UPDATE lifecycle SET last_sale='2024-01-01',last_support='2025-01-01'")
    first = by_id(review(db))["AS-101"]
    assert first["stage"] == "Standard support ended" and first["status"] == "Active"
    dates = first["lifecycle"]
    assert lifecycle_stage(dates, dates["last_sale"]) == "On sale"
    assert lifecycle_stage(dates, dates["last_support"]) == "Sales ended · Support available"
    assert lifecycle_stage(None, today) == "Dates unknown"


def test_seller_scope_and_cross_account_links(db):
    assert client.get("/api/accounts/A-201/overview?seller_id=seller-2").status_code == 404
    assert "C-401" not in str(review(db))
    with pytest.raises(sqlite3.IntegrityError):
        db.execute("INSERT INTO entitlements VALUES ('T','A-101','AS-101','C-401')")
    with pytest.raises(sqlite3.IntegrityError):
        db.execute("INSERT INTO entitlements VALUES ('T','A-101','AS-401','C-101')")
