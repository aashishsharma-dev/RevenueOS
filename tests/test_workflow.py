"""Exercise the HTTP boundary with isolated SQLite files and a scripted model."""
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
import json

from fastapi.testclient import TestClient
import pytest

from app import pair, readiness, team, workflow
from app.main import app

BASE = "/api/accounts/A-101"
URL = BASE + "/workflows"
TEAM = BASE + "/team"
PAIR = "/api/workflows/pair"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(team, "DATABASE", tmp_path / "team.sqlite3")
    monkeypatch.setattr(app.state, "generate", None, raising=False)
    c = TestClient(app)
    plan = c.get(TEAM).json()["proposals"][0]
    response = c.post(TEAM, json=dict(actor="sales", version=0, approve=True,
                                      proposal=plan["id"], items=plan["items"]))
    assert response.status_code == 200
    return c


@pytest.fixture
def seller(client):
    code = client.post(PAIR, json={}).json()["code"]
    assert pair.grant(code)
    assert not pair.grant(code)
    return client


def inputs(c, **extra):
    data = c.get(URL).json()
    return {**dict(version=data["version"], meeting=data["meeting"], task=1), **extra}


def propose(c, **extra):
    result = c.post(URL, json=inputs(c, **extra))
    assert result.status_code == 200, result.text
    return result.json()


def decide(c, action, status=200, wid=1, **extra):
    reply = c.post(f"{URL}/{wid}", json=dict(action=action, **extra))
    assert reply.status_code == status, reply.text
    return reply.json()


def history(c):
    return c.get(URL).json()["history"]


def comment(c):
    version = c.get(TEAM).json()["version"]
    result = c.post(TEAM + "/tasks/1", json=dict(actor="support", action="comment",
                                                 version=version, note="Engineering is reviewing the timeline."))
    assert result.status_code == 200


def test_view_as_is_not_workflow_authority(client):
    assert not client.get(URL).json()["seller"]
    assert client.post(URL, json=inputs(client)).status_code == 403
    assert client.post(PAIR, json={}, headers={"origin":"https://example.com"}).status_code == 403
    assert client.post(PAIR, content="{}").status_code == 415
    assert client.post(URL, json=inputs(client, actor="sales")).status_code == 422
    assert client.post(PAIR, json={}).status_code == 200
    assert client.post(URL, json=inputs(client)).status_code == 403


def test_binding_logout_and_new_browser(seller):
    propose(seller)
    other = TestClient(app)
    decide(other, "approve", 403)
    decide(seller, "approve")
    decide(other, "execute", 403)
    seller.post("/api/workflows/lock", json={})
    decide(seller, "execute", 403)
    assert history(seller)[0]["state"] == "Approved"


def test_pairing_expiry(client, monkeypatch):
    now = pair.time.time()
    code = client.post(PAIR, json={}).json()["code"]
    monkeypatch.setattr(pair.time, "time", lambda: now + 301)
    assert not pair.grant(code)
    code = client.post(PAIR, json={}).json()["code"]
    assert pair.grant(code)
    monkeypatch.setattr(pair.time, "time", lambda: now + 3902)
    assert client.post(URL, json=inputs(client)).status_code == 403


def test_model_only_proposes_and_server_owns_fields(seller):
    calls = []
    def choose(prompt, evidence, grammar):
        calls.append(json.loads(evidence))
        return {"intent":"timeline"}
    app.state.generate = choose
    before = seller.get(TEAM).json()
    start = seller.get(BASE + "/overview").json()
    assert propose(seller)["id"] == 1
    proposal = history(seller)[0]
    assert calls == [proposal["evidence"]]
    assert set(calls[0]) == {"task", "update", "gaps"}
    assert proposal["origin"] == "Qwen" and proposal["intent"] == "timeline"
    assert proposal["item"]["owner"] == "support"
    assert proposal["item"]["due"] == (readiness.meeting_dates()[1] - timedelta(days=1)).isoformat()
    assert "flag" in proposal["observation"]
    decide(seller, "execute", 409)
    decide(seller, "approve", 422, owner="sales")
    decide(seller, "approve")
    decide(seller, "approve", 409)
    decide(seller, "execute", 422, item={"title":"Changed"})
    assert seller.get(TEAM).json() == before
    new = decide(seller, "execute")["result"]
    after = seller.get(TEAM).json()
    assert len(after["tasks"]) == 4
    task = after["tasks"][-1]
    assert task["id"] == new == after["events"][0]["task"]
    assert all(task[k] == v for k,v in proposal["item"].items())
    assert decide(seller, "execute")["result"] == new
    assert seller.get(TEAM).json() == after
    assert seller.get(BASE + "/overview").json() == start
    assert [e["event"] for e in history(seller)[0]["trail"]] == ["Proposed","Approved","Executed","Retry"]
    assert len(calls) == 1
    # The original Support action is still open. Assignment alone cannot release Sarah.
    assert after["tasks"][1]["blocked"]
    assert seller.get(URL).json()["candidates"] == []


@pytest.mark.parametrize("approved", [True, False])
def test_reject_stops_execution(seller, approved):
    propose(seller)
    if approved:
        decide(seller, "approve")
    decide(seller, "reject", 422)
    decide(seller, "reject", reason="Already covered.")
    decide(seller, "approve", 409)
    decide(seller, "execute", 409)
    assert history(seller)[0]["trail"][-1]["reason"] == "Already covered."
    assert len(seller.get(TEAM).json()["tasks"]) == 3


@pytest.mark.parametrize("reply", [{"intent":"send_email"}, {"intent":"timeline","owner":"sales"}, None])
def test_unavailable_or_invalid_model_is_labeled(seller, reply):
    if reply:
        app.state.generate = lambda *_: reply
    propose(seller)
    w = history(seller)[0]
    assert w["origin"].startswith("Rules") and w["intent"] == "status"
    assert w["state"] == "Pending"


def test_model_can_abstain(seller):
    app.state.generate = lambda *_: {"intent":"hold"}
    assert "No proposal" in propose(seller)["message"]
    assert not history(seller)


def test_account_scope_blocked_work_duplicates_and_date(seller):
    assert seller.get("/api/accounts/A-999/workflows").status_code == 404
    assert seller.post(URL, json=inputs(seller, task=3)).status_code == 409
    assert seller.post(URL, json=inputs(seller, meeting=readiness.meeting_dates()[0].isoformat())).status_code == 422
    propose(seller)
    assert seller.post(URL, json=inputs(seller)).status_code == 409
    assert seller.post("/api/accounts/A-102/workflows/1", json={"action":"approve"}).status_code == 404
    assert not seller.get("/api/accounts/A-102/workflows").json()["history"]


def test_changed_during_inference(seller):
    def update(*_):
        comment(seller)
        return {"intent":"timeline"}
    app.state.generate = update
    assert seller.post(URL, json=inputs(seller)).status_code == 409
    assert not history(seller)


@pytest.mark.parametrize("approved", [True, False])
def test_team_update_invalidates_prior_review(seller, approved):
    propose(seller)
    if approved:
        decide(seller, "approve")
    comment(seller)
    decide(seller, "execute" if approved else "approve", 409)
    assert history(seller)[0]["trail"][-1]["event"] == "Expired"
    assert len(seller.get(TEAM).json()["tasks"]) == 3


def test_day_rollover(seller, monkeypatch):
    propose(seller)
    today, day = readiness.meeting_dates()
    monkeypatch.setattr(readiness, "meeting_dates", lambda selected=None: (today+timedelta(days=1), day))
    decide(seller, "approve", 409)
    assert history(seller)[0]["state"] == "Expired"


def test_concurrent_execution_creates_one_task(seller):
    propose(seller)
    decide(seller, "approve")
    with ThreadPoolExecutor(max_workers=2) as pool:
        ids = list(pool.map(lambda _: decide(seller,"execute")["result"], range(2)))
    assert ids[0] == ids[1]
    assert len(seller.get(TEAM).json()["tasks"]) == 4
    assert [e["event"] for e in history(seller)[0]["trail"]][-2:] == ["Executed","Retry"]


def test_log_failure_rolls_back_task_and_allows_retry(seller, monkeypatch):
    propose(seller)
    decide(seller, "approve")
    before = seller.get(TEAM).json()
    def fail(*args):
        raise RuntimeError("Simulated audit failure")
    with monkeypatch.context() as m:
        m.setattr(workflow,"log",fail)
        with pytest.raises(RuntimeError, match="audit failure"):
            decide(seller,"execute")
    assert seller.get(TEAM).json() == before
    assert history(seller)[0]["state"] == "Approved"
    assert decide(seller,"execute")["result"] == 4


def test_short_outcome_unblocks_next_owner_but_remains_a_gap(seller):
    for action in ("accept", "start", "complete"):
        version = seller.get(TEAM).json()["version"]
        response = seller.post(TEAM + "/tasks/1", json=dict(version=version, actor="support", action=action,
                                                            note="done" if action == "complete" else None))
        assert response.status_code == 200
    data = seller.get(URL).json()
    assert [r["id"] for r in data["candidates"]] == [1, 2]
    propose(seller)
    proposal = history(seller)[0]
    assert proposal["citation"] == data["candidates"][0]["source"]
    assert proposal["evidence"]["update"] == "done"
    assert [r["id"] for r in seller.get(URL).json()["candidates"]] == [2]
    propose(seller, task=2)
    decide(seller, "approve")
    decide(seller, "execute")
    assert history(seller)[0]["state"] == "Expired"
    assert [r["id"] for r in seller.get(URL).json()["candidates"]] == [2]
