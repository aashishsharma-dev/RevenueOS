from contextlib import closing
import sqlite3

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.renewals import demo_database, renewal_report

client = TestClient(app)


@pytest.mark.parametrize("days,expected_ids,total", [
    (24, [], 0),
    (25, ["C-101"], 4_800_000),
    (30, ["C-101"], 4_800_000),
    (89, ["C-101"], 4_800_000),
    (90, ["C-101", "C-102"], 12_000_000),
    (91, ["C-101", "C-102", "C-103"], 13_800_000),
    (365, ["C-101", "C-102", "C-103"], 13_800_000),
])
def test_springfield_window(days, expected_ids, total):
    result = renewal_report("seller-1", "A-101", days)
    assert [row["id"] for row in result["contracts"]] == expected_ids
    assert result["total_annual_cents"] == total


def test_same_day_and_fractional_dollars():
    report = client.get("/api/accounts/A-102/renewals?days=1").json()
    assert report["contracts"][0]["ends_on"] == report["as_of"]
    assert report["total_annual_cents"] == 2_250_050


def test_default_window_and_evidence():
    report = client.get("/api/accounts/A-101/renewals").json()
    assert report["through"] == "2027-03-19"
    assert report["days"] == 90
    assert report["currency"] == "USD"
    assert report["contracts"][0]["updated_on"] == "2026-12-18"
    assert report["total_annual_cents"] == 12_000_000


def test_empty_account_window():
    report = client.get("/api/accounts/A-103/renewals").json()
    assert report["contracts"] == []
    assert report["total_annual_cents"] == 0


def test_account_list_uses_server_identity():
    result = client.get("/api/accounts?seller_id=seller-2").json()
    assert [a["id"] for a in result] == ["A-101", "A-102", "A-103"]


def test_other_owner_and_unknown_look_identical():
    hidden = client.get("/api/accounts/A-201/renewals?seller_id=seller-2")
    missing = client.get("/api/accounts/A-999/renewals")
    assert hidden.status_code == missing.status_code == 404
    assert hidden.json() == missing.json()
    assert renewal_report("seller-2", "A-201", 90)["total_annual_cents"] == 90_000_000


@pytest.mark.parametrize("days", ["0", "-1", "366", "abc", "2.5"])
def test_invalid_windows(days):
    assert client.get("/api/accounts/A-101/renewals", params={"days": days}).status_code == 422


def test_bad_id():
    assert client.get("/api/accounts/invalid/renewals").status_code == 422


def test_read_only():
    with closing(demo_database()) as db, pytest.raises(sqlite3.OperationalError, match="readonly"):
        db.execute("DELETE FROM accounts")


def test_html_and_read_only_routes():
    assert "Renewal outlook" in client.get("/").text
    assert client.post("/api/accounts/A-101/renewals").status_code == 405
