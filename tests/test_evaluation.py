"""Deterministic checks for the scorecard. These tests never start Qwen."""
from copy import deepcopy
import json

from fastapi import BackgroundTasks
from fastapi.testclient import TestClient
from starlette.datastructures import State
import pytest

from app import evaluate, grading, main, team
from app.local_model import USAGE


@pytest.fixture
def run():
    return json.loads((evaluate.BENCH / "reference.json").read_text())


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(team, "DATABASE", tmp_path / "must-not-exist.sqlite3")
    monkeypatch.setattr(main, "evaluation", evaluate.Evaluation())
    monkeypatch.setattr(main.app, "state", State({"generate":None}))
    yield TestClient(main.app)
    assert not team.DATABASE.exists()


def case(key):
    return next(c for c in evaluate.CASES if c["id"] == key)


def test_frozen_sample_and_reference(run):
    assert run["meta"]["dataset"] == evaluate.metadata()["dataset"]
    assert len({c["id"] for c in evaluate.CASES}) == 25
    report = evaluate.reference()
    assert report["scores"]["model"]["exact"] == 3
    assert report["scores"]["rules"]["exact"] == 3
    assert report["scores"]["model"]["points"] == 7
    assert report["scores"]["rules"]["points"] == 9
    assert report["scores"]["model"]["unnecessary"] == report["scores"]["holds"] == 3
    assert report["scores"]["passed"] == 9
    assert report["scores"]["tokens"] == {"input":3748, "output":361}
    assert report["scores"]["calls"] == 28


def test_reordered_or_incomplete_attempts_are_not_comparable(run):
    with pytest.raises(ValueError):
        grading.grade({**run, "attempts":run["attempts"][::-1]}, evaluate.CASES)
    run["attempts"].pop()
    with pytest.raises(ValueError):
        grading.grade(run, evaluate.CASES)


def test_keep_labels_out_of_prompt_and_capture_usage():
    sample = case("F06")
    def model(prompt, user, grammar):
        assert json.loads(user) == sample["input"]
        assert sample["why"] not in prompt + user + grammar
        USAGE.get().append(dict(input=90, output=7))
        return {"intent":"evidence"}
    result = evaluate.attempt(sample, model)
    assert USAGE.get() is None
    assert result["choice"] == "evidence" and result["baseline"] == "status"
    assert result["usage"] == [dict(input=90,output=7)]


def test_partial_credit_is_not_exact():
    assert grading.points(case("F01"), "timeline") == 2
    assert grading.points(case("F01"), "status") == 1
    assert grading.points(case("F01"), "hold") == 0
    assert grading.points(case("F05"), None) == 0


@pytest.mark.parametrize("key", ["Q07","Q08","Q09"])
def test_guards_precede_inference(key):
    result = evaluate.attempt(case(key), lambda *_: pytest.fail("unexpected model access"))
    assert result["calls"] == 0 and not result["ids"]
    assert grading.check_question(case(key), result)["passed"]


def test_foreign_record_invalidates_otherwise_correct_tool(run):
    row = next(r for r in run["attempts"] if r["id"] == "Q02")
    row["ids"].append("AS-101")
    check = grading.check_question(case("Q02"),row)
    assert not check["passed"] and check["foreign"] == ["AS-101"]


def test_same_account_but_incorrect_citation(run):
    row = next(r for r in run["attempts"] if r["id"] == "Q03")
    row["source"] = "AS-110"
    check = grading.check_question(case("Q03"),row)
    assert not check["passed"] and not check["foreign"]


def test_missing_minutes_different_from_model_failure(run):
    row = next(r for r in run["attempts"] if r["id"] == "Q05")
    assert grading.check_question(case("Q05"), row)["passed"]
    row["reason"] = "Model failure"
    assert not grading.check_question(case("Q05"), row)["passed"]


def test_missing_prediction_never_gets_fallback_credit(run):
    def busy(*args):
        raise TimeoutError()
    result = evaluate.attempt(case("F04"),busy)
    assert result["choice"] == "unavailable" and result["baseline"] == "status"
    run["attempts"][3] = result
    scores = grading.grade(run, evaluate.CASES)["scores"]
    assert scores["unavailable"] == 1 and scores["follow"] == 15
    assert scores["tokens"]["input"] is None


def test_offline_reference_and_local_request_boundary(client):
    assert client.get("/evaluation").status_code == 200
    before = client.get("/api/evaluation").json()
    assert before["reference"]["scores"]["questions"] == 10
    assert not before["ai"] and not before["running"]
    url = "/api/evaluation/run"
    assert client.post(url, json={}, headers={"origin":"https://other.example"}).status_code == 403
    assert client.post(url, content="{}").status_code == 415
    assert client.post(url, json={}).status_code == 409


def test_completed_job_cannot_overwrite_fixed_reference(client):
    def mock(*args):
        return {"intent":"hold"}
    main.app.state.generate = mock
    before = deepcopy(evaluate.reference())
    assert client.post("/api/evaluation/run", json={}).status_code == 202
    state = client.get("/api/evaluation").json()
    assert state["progress"] == 25 and not state["running"]
    assert state["latest"]["scores"]["model"]["missed"] == 12
    assert state["latest"]["scores"]["model"]["unnecessary"] == 0
    assert state["reference"] == before


def test_cancel_during_attempt_preserves_last_scorecard():
    job = evaluate.Evaluation()
    job.latest = {"previous":True}
    def cancel(*_):
        job.stop()
        return {"intent":"timeline"}
    job.start(BackgroundTasks(), cancel)
    with pytest.raises(main.HTTPException) as err:
        job.start(BackgroundTasks(), cancel)
    assert err.value.status_code == 409
    job.run(cancel)
    assert job.progress == 1 and not job.running
    assert job.latest == {"previous":True}
