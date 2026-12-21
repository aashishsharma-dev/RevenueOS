"""Reconcile one authorized account's serialized purchases with field reports."""
from collections import Counter, defaultdict


def classify(asset, latest, product_names):
    """Like a Flow Decision. Only matching, unambiguous evidence confirms a status."""
    if not latest:
        return "Unverified", "No field report. Request an inventory check."
    if len({(r["reported_sku"], r["status"]) for r in latest}) > 1:
        return "Unverified", "Latest reports disagree. Confirm the model and status."
    report = latest[0]
    if report["reported_sku"] != asset["sku"]:
        ordered = asset["sku"]
        reported = report["reported_sku"]
        return "Unverified", (
            f"Order lists {product_names[ordered]} ({ordered}). "
            f"Field report lists {product_names[reported]} ({reported}). "
            "Confirm the serial and model with the installer."
        )
    if len(latest) > 1:
        return report["status"], "Matching reports for the same serial count once."
    return report["status"], "The reported model matches the order."


def inventory(db, account_id, today):
    catalog = [dict(row) for row in db.execute("SELECT sku, name, family FROM products ORDER BY name")]
    product_names = {p["sku"]: p["name"] for p in catalog}

    # Start with shipped units so a missing report never makes an asset disappear.
    assets = [dict(row) for row in db.execute(
        """SELECT a.id, a.serial, a.sku, a.purchase_id, p.fulfilled_on
           FROM assets a JOIN purchases p ON p.id = a.purchase_id AND p.account_id = a.account_id
           WHERE a.account_id = ? AND p.fulfilled_on <= ? ORDER BY a.id""",
        (account_id, today),
    )]
    reports = defaultdict(list)
    for row in db.execute(
        """SELECT id, serial, reported_sku, status, observed_on FROM asset_reports
           WHERE account_id = ? AND observed_on <= ? ORDER BY observed_on DESC, id""",
        (account_id, today),
    ):
        reports[row["serial"]].append(dict(row))

    # One pass per unique serial. Keep same-day ties visible, never sum report rows.
    counts = Counter()
    for asset in assets:
        latest = []
        for report in reports[asset["serial"]]:
            if report["observed_on"] < asset["fulfilled_on"]:
                break
            if latest and report["observed_on"] != latest[0]["observed_on"]:
                break
            latest.append(report)
        status, reason = classify(asset, latest, product_names)
        asset.update(status=status, reason=reason, reports=latest)
        counts[status] += 1

    return {
        "products": catalog,
        "assets": assets,
        "counts": {s: counts[s] for s in ("Installed", "Retired", "Returned", "Unverified")},
    }
