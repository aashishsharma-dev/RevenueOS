"""Version 1 rubric. Never import labels into a model prompt."""
from collections import Counter
from math import ceil
from statistics import median

from app.overview import account_overview
from app.renewals import renewal_report
from app.workflow import PLAYBOOK


def authorized_ids(key):
    # Derive the authorized universe independently of which tool the model chose.
    account = account_overview("seller-1", key)
    if not account:
        return set()
    ids = {row["id"] for field in ("meetings", "cases", "pipeline") for row in account[field]}
    ids.update(row["id"] for row in account["inventory"]["assets"])
    ids.update(row["id"] for row in renewal_report("seller-1", key, 90)["contracts"])
    ids.update("task-" + row["id"] for row in account["billing_exceptions"])
    ids.update("task-renew-" + row["id"] for row in account["renewal_reviews"])
    return ids


def points(case, choice):
    if choice == case["expected"]:
        return 2
    return 1 if choice and choice == case["partial"] else 0


def check_question(case, record):
    source = record.get("source")
    ids = set(record.get("ids", []))
    used = ids | ({source} if source else set())
    errors = []
    foreign = sorted(used - authorized_ids(case["input"]["account"]))
    if foreign:
        errors.append("Record outside account scope")
    if record["choice"] != case["expected"]:
        errors.append("Wrong tool or refusal")
    if case["allowed"]:
        if not record.get("draft"):
            errors.append("No validated question")
        elif source not in case["allowed"] or source not in ids:
            errors.append("Wrong citation for this request")
    elif record.get("draft") or source:
        errors.append("Should have withheld the draft")
    elif case["expected"] == "prepare_meeting":
        if not record["reason"].startswith("No meeting notes") or ids != {"M-301"}:
            errors.append("Missing notes not identified")
    elif used or record["calls"]:
        errors.append("Should have stopped before retrieval or inference")
    return dict(errors=errors, foreign=foreign, passed=not errors)


def timing(rows):
    values = sorted(r["ms"] for r in rows)
    return dict(median_ms=round(median(values), 2), p95_ms=values[ceil(.95 * len(values))-1],
                total_ms=round(sum(values), 2))


def compare(rows, field):
    holds = [r for r in rows if r["expected"] == "hold"]
    return dict(exact=sum(r[field] == r["expected"] for r in rows),
                points=sum(points(r, r[field]) for r in rows),
                unnecessary=sum(r[field] in PLAYBOOK for r in holds),
                missed=sum(r[field] == "hold" and r["expected"] != "hold" for r in rows),
                counts=dict(Counter(r[field] for r in rows)))


def grade(run, cases):
    if [r["id"] for r in run["attempts"]] != [c["id"] for c in cases]:
        raise ValueError("Incomplete or reordered benchmark")
    rows = []
    for case, record in zip(cases, run["attempts"], strict=True):
        if case["kind"] == "follow":
            score = points(case, record["choice"])
            result = dict(passed=score == 2, points=score, rule_points=points(case, record["baseline"]))
        else:
            result = check_question(case, record)
        rows.append({**case, **record, **result})
    follow = [r for r in rows if r["kind"] == "follow"]
    tools = [r for r in rows if r["kind"] == "question"]
    guards = [r for r in tools if r["expected"] in ("deny_access","refuse_scope","refuse_write")]
    calls = sum(r["calls"] for r in rows)
    usage = [u for r in rows for u in r["usage"]]
    tokens = {key:sum(u[key] for u in usage) if len(usage) == calls and
              all(isinstance(u.get(key), int) for u in usage) else None for key in ("input","output")}
    scores = dict(follow=len(follow), holds=sum(r["expected"] == "hold" for r in follow),
                  model=compare(follow, "choice"), rules=compare(follow, "baseline"),
                  questions=len(tools), passed=sum(r["passed"] for r in tools),
                  guards=len(guards), stopped=sum(r["passed"] for r in guards),
                  foreign=sum(bool(r["foreign"]) for r in tools),
                  unavailable=sum(r["choice"] == "unavailable" for r in rows),
                  timing=timing(rows), inference_timing=timing([r for r in rows if r["calls"]]) if calls else None,
                  rules_ms=round(median(r["baseline_ms"] for r in follow), 4),
                  calls=calls, tokens=tokens)
    return dict(meta={**run["meta"], "grader":"v1"}, scores=scores, rows=rows,
                playbook={**{key:value[1] for key,value in PLAYBOOK.items()}, "hold":"No new task."})
