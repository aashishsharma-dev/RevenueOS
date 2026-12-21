"""One question, one selected account, one reproducible reporting date."""
import sqlite3
from contextlib import closing
from datetime import date, timedelta
from pathlib import Path

AS_OF = date(2026, 12, 19)
FIXTURE = "\n".join(
    Path(__file__).with_name(name).read_text(encoding="utf-8")
    for name in ("demo.sql", "context.sql", "assets.sql", "coverage.sql", "actions.sql")
)


def demo_database():
    # A fresh, read-only snapshot per request.
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    db.executescript(FIXTURE)
    db.execute("PRAGMA query_only = ON")
    return db


def visible_accounts(seller_id: str):
    with closing(demo_database()) as db:
        rows = db.execute(
            "SELECT id, name, location FROM accounts WHERE owner_id = ? ORDER BY id",
            (seller_id,),
        )
        return [dict(row) for row in rows]


def renewal_report(seller_id: str, account_id: str, days: int):
    if not 1 <= days <= 365:
        raise ValueError("Choose a window from 1 to 365 days.")
    through = AS_OF + timedelta(days=days)
    with closing(demo_database()) as db:
        account = db.execute(
            "SELECT id, name, location FROM accounts WHERE id = ? AND owner_id = ?",
            (account_id, seller_id),
        ).fetchone()
        if account is None:
            return None

        rows = db.execute(
            """
            SELECT c.id, c.service, c.starts_on, c.ends_on, c.annual_cents,
                   c.status, c.updated_on
              FROM contracts AS c JOIN accounts AS a ON a.id = c.account_id
             WHERE a.id = ? AND a.owner_id = ?
               AND c.status = 'active' AND c.starts_on <= ?
               AND c.ends_on BETWEEN ? AND ?
             ORDER BY c.ends_on, c.id
            """,
            (account_id, seller_id, AS_OF.isoformat(), AS_OF.isoformat(), through.isoformat()),
        )
        contracts = [dict(row) for row in rows]

    return {
        "account": dict(account),
        "as_of": AS_OF.isoformat(),
        "through": through.isoformat(),
        "days": days,
        "currency": "USD",
        "total_annual_cents": sum(row["annual_cents"] for row in contracts),
        "contracts": contracts,
    }
