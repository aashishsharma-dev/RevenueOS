"""Read one seller's account without multiplying amounts across related tables."""
from contextlib import closing

from app.assets import inventory
from app.coverage import coverage_review
from app.renewals import AS_OF, demo_database


def account_overview(seller_id: str, account_id: str):
    today = AS_OF.isoformat()
    with closing(demo_database()) as db:
        account = db.execute(
            "SELECT id, name, location FROM accounts WHERE id = ? AND owner_id = ?",
            (account_id, seller_id),
        ).fetchone()
        if account is None:
            return None

        # Every child read uses the authorized primary key. Separate lists avoid
        # counting a contract once for every contact, order, or opportunity.
        def related(query, *parameters):
            rows = db.execute(query, (account["id"], *parameters))
            return [dict(row) for row in rows]

        equipment = inventory(db, account["id"], today)
        coverage = coverage_review(db, account["id"], equipment, today)
        purchases = related(
            """SELECT id, product, amount_cents, fulfilled_on FROM purchases
               WHERE account_id = ? AND fulfilled_on <= ? ORDER BY fulfilled_on DESC, id""", today)
        active = related(
            """SELECT id, service, annual_cents, starts_on, ends_on, updated_on FROM contracts
               WHERE account_id = ? AND status = 'active' AND ? BETWEEN starts_on AND ends_on
               ORDER BY ends_on, id""", today)
        pipeline = related(
            """SELECT id, name, amount_cents, stage, expected_close FROM opportunities
               WHERE account_id = ? AND closed = 0 ORDER BY expected_close, id""")
        # Only explicit links to open opportunities are eligible for matching.
        links = related(
            """SELECT d.asset_id, d.opportunity_id, d.purpose FROM deal_assets d
               JOIN opportunities o ON o.id = d.opportunity_id AND o.account_id = d.account_id
               WHERE d.account_id = ? AND o.closed = 0 ORDER BY d.opportunity_id, d.asset_id""")
        reviews = related(
            """SELECT id, contract_id, stage, opened_on FROM renewal_reviews
               WHERE account_id = ? AND opened_on <= ? ORDER BY id""", today)
        # A missing invoice link or an expired contract alone proves nothing.
        exceptions = related(
            """SELECT id, asset_id, description, approved_cents, completed_on, due_on, checked_on
               FROM service_charges WHERE account_id = ? AND billing_state = 'Unbilled'
               AND approved_cents IS NOT NULL AND due_on < ? AND checked_on BETWEEN due_on AND ?
               ORDER BY due_on, id""", today, today)
        cases = related(
            """SELECT id, subject, severity, status, opened_on FROM escalations
               WHERE account_id = ? AND status != 'Resolved' AND opened_on <= ?
               ORDER BY CASE severity WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 ELSE 3 END,
                        opened_on, id""", today)
        people = related(
            """SELECT id, name, title, buying_role FROM contacts
               WHERE account_id = ? ORDER BY id""")
        meetings = related(
            """SELECT id, topic, held_on, notes, follow_up FROM meetings
               WHERE account_id = ? AND held_on <= ? ORDER BY held_on DESC, id""", today)

    return {
        "account": dict(account), "as_of": today, "currency": "USD",
        "inventory": equipment, "coverage": coverage,
        "purchases": purchases, "active": active, "pipeline": pipeline,
        "deal_links": links, "renewal_reviews": reviews, "billing_exceptions": exceptions,
        "cases": cases, "people": people, "meetings": meetings,
        "purchased_cents": sum(row["amount_cents"] for row in purchases),
        "active_cents": sum(row["annual_cents"] for row in active),
        "pipeline_cents": sum(row["amount_cents"] for row in pipeline),
    }
