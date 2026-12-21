"""Check the evidence and the count, including records we must leave out."""
import sqlite3
from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from app.assets import inventory
from app.main import app
from app.renewals import AS_OF, FIXTURE

client = TestClient(app)


def account(account_id="A-101"):
    response = client.get(f"/api/accounts/{account_id}/overview")
    assert response.status_code == 200
    return response.json()


@pytest.fixture
def db():
    # Only this private test copy accepts edits.
    with closing(sqlite3.connect(":memory:")) as conn:
        conn.row_factory = sqlite3.Row
        conn.executescript(FIXTURE)
        yield conn


def test_one_status_per_serial_and_totals_stay_separate():
    data = account()
    inv = data["inventory"]
    assert inv["counts"] == {"Installed": 6, "Retired": 1, "Returned": 1, "Unverified": 2}
    assert len({a["serial"] for a in inv["assets"]}) == len(inv["assets"]) == 10
    assert len(data["purchases"]) == 4 and data["purchased_cents"] == 245_000_000
    assert {a["purchase_id"] for a in inv["assets"]} == {p["id"] for p in data["purchases"]}
    assert {a["sku"] for a in inv["assets"]} == {p["sku"] for p in inv["products"]}


def test_conflicting_model_and_missing_report_remain_unknown():
    rows = {a["id"]: a for a in account()["inventory"]["assets"]}
    radio = rows["AS-106"]
    assert radio["sku"] == "RD-80" and radio["purchase_id"] == "P-102"
    assert radio["reports"][0]["reported_sku"] == "CM-20"
    assert radio["reports"][0]["status"] == "Installed"
    assert "Field radio (RD-80)" in radio["reason"]
    assert "Outdoor camera (CM-20)" in radio["reason"]
    assert radio["status"] == rows["AS-109"]["status"] == "Unverified"
    assert rows["AS-109"]["reports"] == []


def test_matching_reports_count_once_and_keep_both_sources():
    rows = account()["inventory"]["assets"]
    assert [a["id"] for a in rows if a["status"] == "Installed"] == [
        "AS-101", "AS-102", "AS-103", "AS-107", "AS-108", "AS-110"]
    assert [r["id"] for r in rows[0]["reports"]] == ["F-101", "F-111"]


def test_later_return_overrides_install_and_ignores_future_report(db):
    db.executescript("""
        INSERT INTO asset_reports VALUES ('F-X','A-101','GW1001','GW-40','Returned','2026-12-19');
        INSERT INTO asset_reports VALUES ('F-Y','A-101','GW1001','GW-40','Installed','2026-12-20');
    """)
    inv = inventory(db, "A-101", AS_OF.isoformat())
    assert inv["counts"]["Installed"] == 5 and inv["counts"]["Returned"] == 2
    assert inv["assets"][0]["status"] == "Returned"
    assert [r["id"] for r in inv["assets"][0]["reports"]] == ["F-X"]


def test_conflicting_latest_status_is_never_arbitrarily_selected(db):
    db.execute("UPDATE asset_reports SET status='Retired' WHERE id='F-111'")
    item = inventory(db, "A-101", AS_OF.isoformat())["assets"][0]
    assert item["status"] == "Unverified" and "disagree" in item["reason"]


def test_missing_field_data_does_not_mean_retired():
    inv = account("A-103")["inventory"]
    assert inv["counts"] == {"Installed": 0, "Retired": 0, "Returned": 0, "Unverified": 1}
    assert inv["assets"][0]["id"] == "AS-301"


def test_empty_snapshot_and_pre_delivery_reports(db):
    assert inventory(db, "A-101", "2018-01-01")["assets"] == []
    db.execute("UPDATE asset_reports SET observed_on='2018-01-01' WHERE id='F-102'")
    assert inventory(db, "A-101", AS_OF.isoformat())["assets"][1]["status"] == "Unverified"


def test_account_scope_includes_field_reports(db):
    # Another seller can have the same serial. Never merge across accounts.
    db.execute("INSERT INTO assets VALUES ('AS-X','A-201','P-401','GW-40','GW1001')")
    db.execute("INSERT INTO asset_reports VALUES ('F-X','A-201','GW1001','GW-40','Retired','2026-12-18')")
    row = inventory(db, "A-101", AS_OF.isoformat())["assets"][0]
    assert row["status"] == "Installed"
    assert client.get("/api/accounts/A-201/overview?seller_id=seller-2").status_code == 404
    assert "GW7001" not in str(account())
    assert [a["id"] for a in account("A-102")["inventory"]["assets"]] == ["AS-201", "AS-202", "AS-203"]


@pytest.mark.parametrize("order,serial", [("P-401", "NEW"), ("P-101", "GW1001")])
def test_reject_wrong_account_or_duplicate_serial(db, order, serial):
    with pytest.raises(sqlite3.IntegrityError):
        db.execute("INSERT INTO assets VALUES ('AS-X','A-101',?,'GW-40',?)", (order, serial))
