"""Pair a local browser with this project's OS owner for the seller sandbox."""
from contextlib import closing
import hashlib
import os
import secrets
import sqlite3
import time

from app import team

COOKIE = "revenueos_workflow"
SESSION = 3600


def connect():
    path = team.DATABASE.with_name("pairing.sqlite3")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.touch(mode=0o600, exist_ok=True)
    if path.stat().st_uid != os.geteuid() or path.stat().st_mode & 0o077:
        raise PermissionError("Use the private project owner's login.")
    db = sqlite3.connect(path)
    db.execute("""CREATE TABLE IF NOT EXISTS sessions (
        digest TEXT PRIMARY KEY, challenge TEXT UNIQUE, expires INTEGER, uid INTEGER)""")
    return db


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def start(previous):
    token = secrets.token_urlsafe(32)
    challenge = secrets.token_hex(5).upper()
    with closing(connect()) as db, db:
        db.execute("DELETE FROM sessions WHERE digest=? OR expires<=?", (digest(previous), time.time()))
        db.execute("INSERT INTO sessions VALUES(?,?,?,NULL)", (digest(token), challenge, time.time()+300))
    return token, challenge


def grant(code):
    # Only the CLI can complete pairing. No HTTP route grants a role.
    with closing(connect()) as db, db:
        result = db.execute("""UPDATE sessions SET challenge=NULL, uid=?, expires=?
                            WHERE challenge=? AND expires>? AND uid IS NULL""",
                            (os.geteuid(), time.time()+SESSION, code, time.time()))
        return result.rowcount == 1


def seller(token):
    if not token:
        return None
    with closing(connect()) as db:
        row = db.execute("SELECT uid FROM sessions WHERE digest=? AND uid=? AND expires>?",
                         (digest(token), os.geteuid(), time.time())).fetchone()
        return f"seller-1 · UID {row[0]}" if row else None


def end(token):
    with closing(connect()) as db, db:
        db.execute("DELETE FROM sessions WHERE digest=?", (digest(token),))


if __name__ == "__main__":
    import sys
    if len(sys.argv) != 2 or not grant(sys.argv[1]):
        raise SystemExit("Pairing request invalid or expired. Request a new code in Workflows.")
    print("Browser paired as sandbox seller for one hour. Return to Workflows and check access.")
