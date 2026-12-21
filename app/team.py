"""Internal team simulation. The customer snapshot and the model have no write path."""
from contextlib import closing
from datetime import date, timedelta
from http.client import HTTPException as ModelHTTPError
from pathlib import Path
import sqlite3
from typing import Annotated, Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.brief import BUSY, compose
from app.renewals import AS_OF

DATABASE = Path(__file__).resolve().parents[1] / ".runtime" / "team.sqlite3"
MEMBERS = {
    "sales": ("Alex Rivera", "Account executive"),
    "support": ("Daniel Brooks", "Support manager"),
    "success": ("Sarah Mitchell", "Customer success"),
    "renewals": ("Jessica Lee", "Renewals manager"),
    "solutions": ("Michael Chen", "Solutions engineer"),
    "billing": ("Maya Patel", "Billing operations"),
}
TEAM_IDS = {
    "A-101": ("sales", "support", "success", "renewals", "solutions"),
    "A-102": ("sales", "success", "billing", "renewals", "support"),
    "A-103": ("sales", "success", "solutions", "renewals"),
}
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Priority = Literal["Critical", "High", "Normal", "Low"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Assignment(Input):
    title: Title
    request: Note
    owner: str
    due: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    priority: Priority


class Change(Input):
    actor: str
    version: int = Field(ge=0)


class Approval(Change):
    approve: bool
    proposal: str | None = None
    after: int | None = Field(default=None, gt=0)
    items: list[Assignment] = Field(min_length=1, max_length=3)


class Update(Change):
    action: Literal["accept", "start", "complete", "comment"]
    note: Note | None = None


def proposals(account):
    """Use the same evidence IDs as the action plan. Sequence implies prerequisite."""
    plans = []

    def step(title, request, owner, offset, priority="High"):
        return dict(title=title, request=request, owner=owner,
                    due=(AS_OF + timedelta(days=offset)).isoformat(), priority=priority)

    def add(key, name, context, section, source, *items):
        plans.append(dict(id=key, name=name, context=context, section=section, source=source, items=items))

    issues = [c for c in account["cases"] if c["severity"] in ("High", "Critical")]
    if issues:
        first = issues[0]
        ids = " and ".join(c["id"] for c in issues)
        add("task-service", "Coordinate service recovery",
            first["subject"] + ". Review " + ids + " before discussing expansion.", "cases", first["id"],
            step("Confirm the recovery timeline", f"Check {ids}. Share the recovery owner, target date and what we can tell the customer.",
                 "support", 1, "Critical"),
            step("Verify customer sentiment", "Review the support update. Confirm what the customer has acknowledged and any concerns still open.",
                 "success", 2),
            step("Review the meeting agenda", "Review both updates. Keep the pitch on hold while the underlying cases remain open.",
                 "sales", 3))
    for review in account["renewal_reviews"]:
        key = "task-renew-" + review["id"]
        add(key, "Follow the existing renewal", review["id"] + " · " + review["stage"], "plan", key,
            step("Check budget approval", "Confirm approval for " + review["contract_id"] +
                 " with procurement and report back on the existing renewal.", "renewals", 2))
    for charge in account["billing_exceptions"]:
        key = "task-" + charge["id"]
        add(key, "Verify unbilled work", charge["id"] + " · " + charge["description"], "plan", key,
            step("Check invoices and waivers", "Reconcile the charge with invoices, credits and waivers before reporting a loss.",
                 "billing", 1))
    unknown = [a for a in account["inventory"]["assets"] if a["status"] == "Unverified"]
    if unknown:
        add("task-verify", "Verify the installed base", "Installation unverified for " +
            ", ".join(a["id"] for a in unknown) + ".", "assets", unknown[0]["id"],
            step("Reconcile field reports", "Check the serial numbers against orders and field observations before proposing coverage.",
                 "solutions", 4, "Normal"))
    return plans


def proposal_for(account, key):
    for plan in proposals(account):
        if plan["id"] == key:
            return plan
    raise HTTPException(404, "Suggestion unavailable")


def connect():
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DATABASE)
    db.row_factory = sqlite3.Row
    db.executescript("""
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY, account TEXT NOT NULL, proposal TEXT, position INTEGER NOT NULL,
            title TEXT NOT NULL, request TEXT NOT NULL, owner TEXT NOT NULL, due TEXT NOT NULL,
            priority TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Assigned', prerequisite INTEGER,
            UNIQUE(account, proposal, position), UNIQUE(account, id),
            FOREIGN KEY(account, prerequisite) REFERENCES tasks(account, id)
        );
        CREATE TABLE IF NOT EXISTS activity (
            id INTEGER PRIMARY KEY, account TEXT NOT NULL, task INTEGER NOT NULL,
            actor TEXT NOT NULL, event TEXT NOT NULL, note TEXT,
            recorded TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(account, task) REFERENCES tasks(account, id)
        );
    """)
    return db


def check(condition, message, status=422):
    if not condition:
        raise HTTPException(status, message)


def record(db, key, task, actor, event, note=None):
    db.execute("INSERT INTO activity(account,task,actor,event,note) VALUES(?,?,?,?,?)",
               (key, task, actor, event, note))


def assign(db, account, tasks, change):
    key = account["account"]["id"]
    check(change.actor == "sales", "Only the account executive can assign work.", 403)
    check(change.approve, "Review and approve the assignment first.")
    parent = change.after
    if change.proposal is not None:
        plan = proposal_for(account, change.proposal)
        check(not parent and len(plan["items"]) == len(change.items), "Review the complete sequence.")
        check(not any(t["proposal"] == change.proposal for t in tasks), "Already assigned.", 409)
    else:
        check(len(change.items) == 1, "Assign one custom action at a time.")
    by_id = {t["id"]: t for t in tasks}
    check(parent is None or parent in by_id, "Prerequisite unavailable.")
    earliest = by_id[parent]["due"] if parent else AS_OF.isoformat()
    for i, item in enumerate(change.items):
        check(item.owner in TEAM_IDS[key], "Choose an account team member.")
        try:
            date.fromisoformat(item.due)
        except ValueError:
            raise HTTPException(422, "Invalid due date.")
        check(item.due >= earliest, "Due dates must follow the snapshot and prerequisite dates.")
        cur = db.execute("""INSERT INTO tasks(account,proposal,position,title,request,owner,due,priority,prerequisite)
                         VALUES(?,?,?,?,?,?,?,?,?)""", (key, change.proposal, i, item.title, item.request,
                                                        item.owner, item.due, item.priority, parent))
        parent, earliest = cur.lastrowid, item.due
        record(db, key, parent, change.actor, "Assigned to " + MEMBERS[item.owner][0])

    return parent


def advance(db, key, tasks, task_id, change):
    task = next((t for t in tasks if t["id"] == task_id), None)
    check(task is not None, "Action unavailable.", 404)
    if change.action == "comment":
        check(change.note, "Add an update first.")
        record(db, key, task_id, change.actor, "Commented", change.note)
        return
    check(change.actor == task["owner"], "Only the assignee can change progress.", 403)
    check(not task["blocked"], "Finish the prerequisite first.", 409)
    before, after = {"accept": ("Assigned", "Accepted"), "start": ("Accepted", "In progress"),
                     "complete": ("In progress", "Completed")}[change.action]
    check(task["status"] == before, "Invalid action for the current status.", 409)
    check(after != "Completed" or change.note, "Record an outcome before completing.")
    db.execute("UPDATE tasks SET status=? WHERE account=? AND id=?", (after, key, task_id))
    record(db, key, task_id, change.actor, after, change.note)
    if after == "Completed":
        for child in tasks:
            if child["prerequisite"] == task_id:
                record(db, key, child["id"], change.actor, "Unblocked by completing " + task["title"])


def read_rows(db, key):
    tasks = [dict(row) for row in db.execute("""
        SELECT t.*, COALESCE(p.status != 'Completed', 0) AS blocked
        FROM tasks t LEFT JOIN tasks p ON t.prerequisite=p.id AND p.account=t.account
        WHERE t.account=? ORDER BY t.id""", (key,))]
    events = [dict(row) for row in db.execute(
        "SELECT * FROM activity WHERE account=? ORDER BY id DESC", (key,))]
    return tasks, events


def board(account, change=None, task_id=None):
    key = account["account"]["id"]
    members = {m: dict(name=MEMBERS[m][0], role=MEMBERS[m][1]) for m in TEAM_IDS[key]}
    with closing(connect()) as db, db:
        # Check the version and update history in one transaction, including all linked steps.
        db.execute("BEGIN IMMEDIATE" if change else "BEGIN")
        tasks, events = read_rows(db, key)
        if change:
            check(change.actor in members, "Teammate unavailable.", 403)
            check(change.version == (events[0]["id"] if events else 0),
                  "Someone updated this account. Refresh the team and review again.", 409)
            if isinstance(change, Approval):
                assign(db, account, tasks, change)
            else:
                advance(db, key, tasks, task_id, change)
            tasks, events = read_rows(db, key)
    return dict(account=key, members=members, tasks=tasks, events=events, proposals=proposals(account),
                version=events[0]["id"] if events else 0)


def draft(plan, generate):
    """Optional wording for review. Never send comments, edited inputs or names to Qwen."""
    if not generate or not BUSY.acquire(blocking=False):
        return {"reason": "Local AI is offline or busy. The editable request is still available."}
    try:
        first = plan["items"][0]
        sources = {plan["source"]: plan["context"] + " " + first["request"]}
        return compose(generate, first["title"], {"name": "read_team_proposal"}, sources,
                       audience="your internal " + MEMBERS[first["owner"]][1])
    except (OSError, ModelHTTPError, KeyError, TypeError, ValueError):
        return {"reason": "Draft unavailable or failed checks. Review the editable request instead."}
    finally:
        BUSY.release()
