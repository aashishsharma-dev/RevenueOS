// All statuses, explanations and next steps come from the same account response.
const coverageLabels = {
  Active: "Active", Expired: "Expired", Excluded: "Excluded by order",
  Expected: "Expected · No link", Unknown: "Unknown", Scheduled: "Scheduled"
};

function coverageSummary({rows, counts}) {
  if (!rows.length) return "No confirmed installations to assess. Verify the asset records first.";
  return (counts.Active || 0) + " of " + plural(rows.length, "installed device") + " have active coverage.";
}

function evidenceIds(row) {
  return [...row.terms.flatMap(t => [t.contract_id, t.note_id]), row.scope?.id].filter(Boolean);
}

function coverageExplanation(row) {
  if (row.status === "Expired") {
    const term = row.terms[0]; // Server returns latest ending term first.
    return term.service + " ended " + dateLabel(term.ends_on) + ". " + row.why;
  }
  if (row.status === "Active") {
    return row.terms.filter(t => t.in_force)
      .map(t => t.service + " through " + dateLabel(t.ends_on)).join(" · ");
  }
  return row.why;
}

function coverageAnswer(question, {coverage, inventory}) {
  if (!coverage) return [["Coverage unknown", "The service records are unavailable."]];
  const {rows} = coverage;
  const requested = question.match(/\bas-\d+\b/i)?.[0].toUpperCase();
  const serial = inventory.assets.find(a => question.includes(a.serial.toLowerCase()));
  const models = inventory.products.filter(p => question.includes(p.name.toLowerCase().split(" ").pop()));
  const matching = rows.filter(r => inventory.assets.some(a => a.id === r.id && models.some(p => p.sku === a.sku)));
  const id = requested || serial?.id || (matching.length === 1 ? matching[0].id : null);
  if (id && !rows.some(r => r.id === id)) {
    const asset = inventory.assets.find(a => a.id === id);
    return asset ? [["Outside coverage review", asset.status + ". Only confirmed installations are assessed.",
      "assets", [asset]]] : [["Asset unavailable", "Check the asset ID on this account."]];
  }
  const results = id ? [] : [["Service coverage", coverageSummary(coverage), "coverage",
    rows.filter(r => r.status === "Active")]];
  for (const row of rows) {
    if (id ? row.id !== id : row.status === "Active") continue;
    const label = coverageLabels[row.status];
    const references = evidenceIds(row);
    const source = references.length ? " (" + references.join(", ") + ")" : "";
    results.push([[row.id, label].join(" · "), coverageExplanation(row) + source + "\n" + row.action, "coverage", [row]]);
  }
  return results;
}

function coverageRow(row, asset, product, focusId) {
  const item = el("article", "", "service-row");
  item.id = row.id;
  item.tabIndex = -1;
  const heading = el("div", "", "bar spread");
  const name = el("h3", product.name);
  name.append(el("small", row.id + " · " + asset.serial));
  heading.append(name, el("span", coverageLabels[row.status], "state " + row.status));
  item.append(heading);

  item.append(el("p", coverageExplanation(row)));
  if (row.status !== "Active") item.append(el("p", row.action, "service-action"));

  const evidence = el("details", "", "service-evidence");
  const summary = el("summary");
  const sources = evidenceIds(row);
  summary.append(el("span", ["Evidence", ...sources].join(" · ")), icon("down"));
  evidence.append(summary);
  evidence.open = row.id === focusId;
  const facts = el("div", "", "evidence");
  for (const t of row.terms) {
    facts.append(el("strong", t.service + " · " + t.contract_id + " · " + t.status),
      el("div", "Entitlement " + t.id + " · " + dateLabel(t.starts_on) + " – " + dateLabel(t.ends_on)));
    if (t.note_id) facts.append(el("div", "Renewal note " + t.note_id + " · " + dateLabel(t.recorded_on) + " · " + t.reason));
  }
  if (!row.terms.length) facts.append(el("div", "No linked service agreement in this snapshot."));
  if (row.scope) facts.append(el("strong", "Signed order decision " + row.scope.id + " · " + dateLabel(row.scope.signed_on)),
    el("div", row.scope.expectation + " · " + row.scope.terms));
  facts.append(el("strong", "Product lifecycle · " + product.sku + " · " + row.stage));
  if (row.lifecycle) facts.append(el("div", "Last sale " + dateLabel(row.lifecycle.last_sale) +
      " · Last day of standard support " + dateLabel(row.lifecycle.last_support)));
  const links = el("div", "Asset ");
  links.append(sourceLink("assets", asset), " · Order ", sourceLink("purchases", {id:asset.purchase_id}));
  facts.append(links);
  evidence.append(facts);
  item.append(evidence);
  return item;
}

function coveragePanel({coverage, inventory, as_of}, focusId) {
  const panel = el("section", "", "panel coverage");
  panel.id = "coverage";
  panel.tabIndex = -1;
  const heading = el("div", "", "bar spread");
  heading.append(el("h2", "Service coverage"), el("small", dateLabel(as_of)));
  panel.append(heading, el("p", coverageSummary(coverage), "service-summary"));
  const {rows, counts} = coverage;
  const filters = el("div", "", "asset-filters");
  const list = el("div");
  const assets = new Map(inventory.assets.map(a => [a.id, a]));
  const products = new Map(inventory.products.map(p => [p.sku, p]));
  const priority = ["Expired", "Expected", "Unknown", "Scheduled", "Excluded", "Active"];
  function show(status, selectedId) {
    for (const button of filters.children) button.setAttribute("aria-pressed", String(button.value === status));
    const selected = rows.filter(r => status === "All" || r.status === status);
    selected.sort((a,b) => priority.indexOf(a.status) - priority.indexOf(b.status));
    list.replaceChildren(...selected.map(r => {
      const asset = assets.get(r.id);
      return coverageRow(r, asset, products.get(asset.sku), selectedId);
    }));
  }
  if (rows.length) {
    for (const [status, label] of Object.entries({All:"All", ...coverageLabels})) {
      const count = status === "All" ? rows.length : counts[status];
      if (!count) continue;
      const button = el("button", label + " " + count);
      button.value = status;
      button.onclick = () => show(status);
      filters.append(button);
    }
    panel.append(filters, list);
    show("All", focusId);
  }
  const pending = inventory.assets.filter(a => a.status === "Unverified");
  if (pending.length) {
    const note = el("div", "Verify installation before assessing coverage ", "service-pending");
    for (const a of pending) note.append(sourceLink("assets", a));
    panel.append(note);
  }
  return panel;
}
