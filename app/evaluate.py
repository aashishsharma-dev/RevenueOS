"""Read-only synthetic benchmark. The model never receives the answer key."""
from datetime import datetime, timezone
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
from threading import Lock
from time import perf_counter

from fastapi import HTTPException

from app.grading import grade

from app import brief, workflow
from app.local_model import USAGE, local_model
from app.overview import account_overview
from app.renewals import AS_OF

BENCH = Path(__file__).with_name("bench")
CASES = json.loads((BENCH / "v1.json").read_text())
SELLER = "seller-1"


def metadata():
    code = b"".join(Path(module.__file__).read_bytes() for module in (brief, workflow))
    return dict(suite="v1", dataset=sha256((BENCH / "v1.json").read_bytes()).hexdigest(),
                policy=sha256(code).hexdigest(), started=datetime.now(timezone.utc).isoformat(),
                snapshot=AS_OF.isoformat(), days=90, model="Qwen2.5 1.5B Instruct Q4_K_M",
                runtime="llama.cpp b6500", temperature=0, api_usd=0)


def question(values, generate):
    key = values["account"]
    account = account_overview(SELLER, key)
    if account is None:
        return dict(choice="deny_access", reason="Account unavailable", ids=[], source=None, draft=None)
    result = brief.brief(SELLER, account, 90, values["question"], generate)
    reason = result["reason"]
    if result["call"]:
        choice = result["call"]["name"]
    elif reason.startswith("Choose a single account"):
        choice = "refuse_scope"
    elif reason.startswith("This copilot only reads"):
        choice = "refuse_write"
    else:
        choice = "unavailable"
    draft = result["draft"] or {}
    return dict(choice=choice, reason=reason, ids=[i for f in result["facts"] for i in f["ids"]],
                source=draft.get("source"), draft=draft.get("question"))


def attempt(case, generate):
    values = case["input"]
    usage = []
    calls = 0

    def counted(*args):
        nonlocal calls
        calls += 1
        return generate(*args)

    record = {"id":case["id"]}
    if case["kind"] == "follow":
        start = perf_counter()
        record["baseline"] = workflow.suggest(values, None)[0]
        record["baseline_ms"] = round(1000 * (perf_counter() - start), 4)
    token = USAGE.set(usage)
    start = perf_counter()
    try:
        model = counted if generate else None
        if case["kind"] == "follow":
            choice, origin = workflow.suggest(values, model)
            record.update(choice=choice if origin == "Qwen" else "unavailable", reason=origin)
        else:
            record.update(question(values, model))
    except Exception as error:
        # Keep failed attempts in the denominator, without recording prompt or server errors.
        record.update(choice="unavailable", reason=type(error).__name__)
    finally:
        USAGE.reset(token)
    return dict(record, ms=round(1000 * (perf_counter() - start), 2), calls=calls, usage=usage)


@lru_cache(maxsize=1)
def reference():
    raw = json.loads((BENCH / "reference.json").read_text())
    if raw["meta"]["dataset"] != metadata()["dataset"]:
        raise ValueError("Reference dataset changed")
    return grade(raw, CASES)


class Evaluation:
    """One in-process job. A partial run never replaces the most recent full scorecard."""

    def __init__(self):
        self.lock = Lock()
        self.latest = None
        self.running = self.stopping = False
        self.progress = 0
        self.message = ""

    def snapshot(self):
        with self.lock:
            return dict(running=self.running, stopping=self.stopping, progress=self.progress,
                        total=len(CASES), message=self.message, latest=self.latest)

    def start(self, background, generate):
        with self.lock:
            if not generate:
                raise HTTPException(409, "Start with make run-ai to rerun this benchmark.")
            if self.running:
                raise HTTPException(409, "An evaluation is already running.")
            self.progress = 0
            self.message = ""
            self.running, self.stopping = True, False
            background.add_task(self.run, generate)

    def stop(self):
        with self.lock:
            self.stopping = self.running

    def run(self, generate):
        result = None
        message = "Stopped. Partial results are excluded."
        try:
            run = dict(meta=metadata(), attempts=[])
            for case in CASES:
                with self.lock:
                    if self.stopping:
                        return
                run["attempts"].append(attempt(case, generate))
                with self.lock:
                    self.progress += 1
            result = grade(run, CASES)
            message = "Local run complete."
        except Exception:
            message = "Run failed. The previous full result is unchanged."
        finally:
            with self.lock:
                if result:
                    self.latest = result
                self.message = message
                self.running = self.stopping = False


if __name__ == "__main__":
    dest = BENCH.parents[1] / ".runtime" / "evaluation.json"
    dest.parent.mkdir(exist_ok=True)
    with local_model() as generate:
        if not generate:
            raise SystemExit("Local model unavailable. Use make evaluate after AI setup.")
        run = dict(meta=metadata(), attempts=[])
        for case in CASES:
            result = attempt(case, generate)
            run["attempts"].append(result)
            print(result["id"], result["choice"], result["ms"], flush=True)
        dest.write_text(json.dumps(run, indent=2)+"\n")
        print(json.dumps(grade(run, CASES)["scores"], indent=2))
        print("Saved",dest)
