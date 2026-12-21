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
            assert path.startswith("./") and (build.SITE / path).exists()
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
