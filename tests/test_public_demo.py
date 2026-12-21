"""Keep the published subset reproducible and isolated from local collaboration data."""
import json
from pathlib import Path
import re

from app import team
from demo import build


def test_static_build_matches_committed_files(tmp_path, monkeypatch):
    site = build.SITE
    preview = tmp_path / "site"
    monkeypatch.setattr(team, "DATABASE", tmp_path / "never-open.sqlite3")
    monkeypatch.setattr(build, "SITE", preview)
    build.build()
    assert not team.DATABASE.exists()
    assert {p.name for p in preview.iterdir()} == {p.name for p in site.iterdir()}
    for file in preview.iterdir():
        assert file.read_bytes() == (site / file.name).read_bytes()


def test_public_site_uses_only_relative_assets_and_browser_logic():
    for page in build.SITE.glob("*.html"):
        for path in re.findall(r'(?:href|src)="([^"]+)"',page.read_text()):
            if path.startswith("#"):
                assert f'id="{path[1:]}"' in page.read_text()
                continue
            if path.startswith(("https://","data:")):
                continue
            resource, _, fragment = path.partition("#")
            assert resource.startswith("./")
            target = build.SITE / resource
            if target.is_dir():
                target = target / "index.html"
            assert target.is_file() and target.resolve().is_relative_to(build.SITE.resolve())
            if fragment:
                assert f'id="{fragment}"' in target.read_text()
    for script in build.SITE.glob("*.js"):
        text = script.read_text()
        assert all(x not in text for x in ("fetch(", "XMLHttpRequest", "127.0.0.1", "localhost", "seller-2"))


def test_portfolio_admits_only_three_fictional_accounts():
    raw = (build.SITE / "fixtures.js").read_text()
    data = json.loads(raw.split(" = ",1)[1].strip().removesuffix(";"))
    assert {a["id"] for a in data["accounts"]} == {"A-101","A-102","A-103"}
    assert "A-201" not in raw
    assert data["example"]["choice"] == "timeline"
    assert all(r["passed"] and r["calls"] for r in data["replay"])


def test_meeting_prep_replays_both_real_benchmark_decisions():
    raw = (build.SITE / "fixtures.js").read_text()
    data = json.loads(raw.split(" = ", 1)[1].strip().removesuffix(";"))
    report = build.reference()
    cases = {row["id"]: row for row in report["rows"]}
    assert data["example"] == cases["F01"]
    assert data["counterexample"] == cases["F05"]
    for key in ("example", "counterexample"):
        assert data[key]["choice"] == "timeline"
        assert data[key]["calls"] > 0
    assert data["example"]["expected"] == "timeline"
    assert data["counterexample"]["expected"] == "hold"
    assert data["timeline"] == report["playbook"]["timeline"]
    assert data["scores"] == report["scores"]


def test_springfield_tour_matches_the_account_and_team_plan():
    raw = (build.SITE / "fixtures.js").read_text()
    city = json.loads(raw.split(" = ", 1)[1].strip().removesuffix(";"))["A-101"]
    plan = next(plan for plan in city["plans"] if plan["id"] == "task-service")
    assert [item["owner"] for item in plan["items"]] == ["support", "success", "sales"]
    assert plan["source"] in [case["id"] for case in city["overview"]["cases"]
                              if case["severity"] == "Critical"]
    assert city["overview"]["meetings"][0]["follow_up"]
    assert city["overview"]["pipeline_cents"] == 35_000_000
    report = build.renewal_report("seller-1", "A-101", 90)
    assert report["total_annual_cents"] == 12_000_000
