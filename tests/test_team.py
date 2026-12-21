"""Real local SQLite transactions with a fresh collaboration database per test."""
import pytest
from fastapi.testclient import TestClient

from app import team
from app.main import app

client = TestClient(app)
CITY = "/api/accounts/A-101/team"
TRANSIT = "/api/accounts/A-102/team"


@pytest.fixture(autouse=True)
def separate_db(tmp_path, monkeypatch):
    monkeypatch.setattr(team, "DATABASE", tmp_path / "test.sqlite3")
    monkeypatch.setattr(app.state, "generate", None, raising=False)


def read(url=CITY):
    return client.get(url).json()


def approval(board, index=0):
    plan = board["proposals"][index]
    return dict(actor="sales", approve=True, version=board["version"],
                proposal=plan["id"], items=plan["items"])


def assign(body=None, url=CITY):
    response = client.post(url, json=body or approval(read(url)))
    assert response.status_code == 200, response.text
    return response.json()


def act(board, i, actor, action, note=None, expected=200):
    task = board["tasks"][i]["id"]
    response = client.post(f"{CITY}/tasks/{task}", json=dict(
        actor=actor, version=board["version"], action=action, note=note))
    assert response.status_code == expected, response.text
    return response.json()


def test_proposal_only_no_assignment_until_approval():
    initial = read()
    assert not initial["tasks"] and not initial["events"]
    assert "support" in initial["members"] and "billing" not in initial["members"]
    assert initial["proposals"][0]["source"] == "S-101"
    for patch in ({"approve": False}, {"actor": "support"}, {"actor": "unknown"},
                  {"approve": None}, {"approve": 1}, {"proposal": "task-W-201"}, {"items": []},
                  {"seller_id": "seller-2"}, {"items": approval(initial)["items"][:1]}):
        assert client.post(CITY, json={**approval(initial), **patch}).status_code in (403,404,422)
    assert read() == initial


@pytest.mark.parametrize("changes", [{"due": "2026-12-19"}, {"due":"2026-02-31"},
                                    {"owner":"billing"}, {"priority":"Extreme"}, {"request":"  "}])
def test_invalid_later_step_rolls_back_whole_assignment(changes):
    body = approval(read())
    body["items"][1].update(changes)
    assert client.post(CITY, json=body).status_code == 422
    assert not read()["tasks"] and not read()["events"]


def test_persistent_handoff_and_customer_snapshot_unchanged():
    path = "/api/accounts/A-101/overview"
    before = client.get(path).json()
    board = assign()
    assert [t["owner"] for t in board["tasks"]] == ["support","success","sales"]
    assert [t["blocked"] for t in board["tasks"]] == [0,1,1]
    act(board, 1, "success", "accept", expected=409)
    act(board, 0, "sales", "accept", expected=403)
    act(board, 0, "support", "complete", "Premature", expected=409)
    act(board, 0, "billing", "comment", "Unknown member", expected=403)
    board = act(board, 0, "support", "accept")
    board = act(board, 0, "sales", "comment", "Please confirm the date.")
    assert board["tasks"][0]["status"] == "Accepted"
    assert board["tasks"][1]["blocked"]
    board = act(board, 0, "support", "start")
    act(board, 0, "support", "complete", expected=422)
    board = act(board, 0, "support", "complete", "Confirmed target, pending verification.")
    assert [t["blocked"] for t in board["tasks"]] == [0,0,1]
    assert board["tasks"][1]["status"] == "Assigned"
    for i, owner in [(1,"success"), (2,"sales")]:
        board = act(board, i, owner, "accept")
        board = act(board, i, owner, "start")
        board = act(board, i, owner, "complete", "Review finished")
    assert all(t["status"] == "Completed" for t in board["tasks"])
    assert len([e for e in board["events"] if e["event"].startswith("Unblocked")]) == 2
    assert read() == board
    assert read(TRANSIT)["tasks"] == []
    assert client.get(path).json() == before


def test_stale_write_and_duplicate_approval():
    original = approval(read())
    board = assign(original)
    assert client.post(CITY, json=original).status_code == 409
    assert client.post(CITY, json=approval(board)).status_code == 409
    newer = act(board, 0, "support", "accept")
    act(board, 0, "support", "comment", "Old tab", expected=409)
    assert read() == newer


def test_custom_work_and_dependency():
    board = assign()
    body = approval(board)
    del body["proposal"]
    body["items"] = [dict(body["items"][0], title="Contact procurement",
                          owner="renewals", priority="Low", due="2026-12-28")]
    board = assign({**body, "after":board["tasks"][0]["id"]})
    assert board["tasks"][-1]["blocked"] and board["tasks"][-1]["owner"] == "renewals"
    assert board["tasks"][-1]["priority"] == "Low"


def test_cross_account_ids_and_scoped_roles():
    board = assign()
    first = board["tasks"][0]["id"]
    body = approval(read(TRANSIT))
    assert body["items"][0]["owner"] == "billing"
    body.pop("proposal")
    assert client.post(TRANSIT, json={**body, "after":first}).status_code == 422
    assert client.post(f"{TRANSIT}/tasks/{first}", json=dict(
        version=0, actor="sales", action="comment", note="wrong account")).status_code == 404
    assert read() == board and read(TRANSIT)["events"] == []


@pytest.mark.parametrize("account", ["A-201","A-999"])
def test_unavailable_accounts(account):
    path = f"/api/accounts/{account}/team"
    assert client.get(path).status_code == 404
    assert client.post(path, json=approval(read())).status_code == 404
    assert client.post(path + "/draft/task-service", json={}).status_code == 404
    assert client.post(path + "/tasks/1", json=dict(actor="support", action="accept", version=0)).status_code == 404


def test_drafts_never_assign_or_use_activity():
    path = CITY + "/draft/task-service"
    assert "reason" in client.post(path, json={}).json()
    calls = []
    def generate(system, prompt, grammar):
        calls.append(prompt)
        return {"source":"S-101", "question":"What is the recovery timeline for the outage?"}
    app.state.generate = generate
    assert client.post(path, json={}).json()["source"] == "S-101"
    assert not read()["tasks"]
    board = act(assign(), 0, "support", "comment", "Private progress note")
    assert client.post(path, json={}).json()["source"] == "S-101"
    assert read() == board and "Private progress note" not in str(calls)
    assert client.post(TRANSIT + "/draft/task-service", json={}).status_code == 404
    assert len(calls) == 2


def test_untrusted_origin_rejected():
    assert client.post(CITY, json=approval(read()), headers={"Origin":"https://example.org"}).status_code == 403
    assert not read()["tasks"]
