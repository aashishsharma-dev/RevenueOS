"""Read the service evidence for confirmed installations on one authorized account."""
from collections import Counter, defaultdict


def lifecycle_stage(dates, today):
    if not dates:
        return "Dates unknown"
    if today > dates["last_support"]:
        return "Standard support ended"
    if today > dates["last_sale"]:
        return "Sales ended · Support available"
    return "On sale"


def decide(terms, scope, today):
    """Like an ordered Flow Decision. A device gets one status, even with multiple terms."""
    if any(t["in_force"] for t in terms):
        return ("Active", "An active agreement covers this device.",
                "Confirm the service details before making a commitment.")
    # A future agreement cannot supply coverage today.
    future = [t for t in terms if t["status"] in ("scheduled", "active") and t["starts_on"] > today]
    if future:
        return ("Scheduled", "A future agreement is on file. No current term is confirmed.",
                "Check interim service arrangements before the new term begins.")
    if any(t["status"] == "cancelled" for t in terms):
        return ("Unknown", "A cancelled agreement is on file. Current scope needs review.",
                "Verify the cancellation and any replacement agreement.")

    expired = [t for t in terms if t["status"] in ("active", "expired") and t["ends_on"] < today]
    if expired:
        latest_end = max(t["ends_on"] for t in expired)
        latest = [t for t in expired if t["ends_on"] == latest_end]
        reason = latest[0]["reason"] if len(latest) == 1 else None
        return ("Expired", reason or "The term ended. The reason for nonrenewal is unconfirmed.",
                "Ask procurement about renewal status and check for a replacement agreement.")

    # Silence in the contracts table says nothing about the customer's original intent.
    if not terms and scope:
        if scope["expectation"] == "Excluded":
            return ("Excluded", scope["terms"], "Respect the original scope. Check for later amendments.")
        return ("Expected", scope["terms"], "Check fulfillment and locate the missing entitlement.")
    return ("Unknown", "These records do not establish current coverage or the original obligation.",
            "Request the signed order and service schedule before drawing a conclusion.")


def coverage_review(db, account_id, inventory, today):
    dates = {r["sku"]: dict(r) for r in db.execute("SELECT * FROM lifecycle")}
    terms = defaultdict(list)
    for row in db.execute(
        """SELECT e.id, e.asset_id, c.id AS contract_id, c.service, c.status,
                  c.starts_on, c.ends_on, n.id AS note_id, n.recorded_on, n.reason
           FROM entitlements e
           JOIN contracts c ON c.id = e.contract_id AND c.account_id = e.account_id
           LEFT JOIN renewal_notes n ON n.contract_id = c.id AND n.account_id = c.account_id
                                    AND n.recorded_on <= ?
           WHERE e.account_id = ? ORDER BY c.ends_on DESC, e.id""", (today, account_id)
    ):
        in_force = row["status"] == "active" and row["starts_on"] <= today <= row["ends_on"]
        terms[row["asset_id"]].append(dict(row, in_force=in_force))
    scopes = {r["asset_id"]: dict(r) for r in db.execute(
        "SELECT id, asset_id, signed_on, expectation, terms FROM order_scope "
        "WHERE account_id = ? AND signed_on <= ?", (account_id, today)
    )}

    rows = []
    for asset in inventory["assets"]:
        if asset["status"] != "Installed":
            continue
        asset_id = asset["id"]
        scope = scopes.get(asset_id)
        status, why, action = decide(terms[asset_id], scope, today)
        lifecycle = dates.get(asset["sku"])
        rows.append({
            "id": asset_id, "status": status, "why": why, "action": action,
            "scope": scope, "terms": terms[asset_id], "lifecycle": lifecycle,
            "stage": lifecycle_stage(lifecycle, today),
        })
    counts = Counter(row["status"] for row in rows)
    return {"rows": rows, "counts": dict(counts)}
