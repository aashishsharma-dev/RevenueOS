// One advisory policy for the dashboard, meeting handoff and local copilot.
// Scenarios only override known case IDs for this calculation.
function expansionCheck(account, changes = new Map()) {
  const blockers = [];
  const monitor = [];
  const unknown = [];
  for (const issue of account.cases) {
    if (issue.status === "Resolved") continue;
    const severity = changes.get(issue.id) ?? issue.severity;
    if (severity === "Resolved") continue;
    if (severity === "Critical" || severity === "High") blockers.push(issue);
    else if (severity === "Medium") monitor.push(issue);
    else unknown.push(issue);
  }

  // SQL sorts the pipeline by expected close date.
  const deal = account.pipeline[0];
  const last = account.meetings[0];
  const newCases = last ? account.cases.filter(row =>
    row.status !== "Resolved" && row.opened_on > last.held_on) : [];
  let state, title, reason;
  if (!deal) {
    state = "none";
    title = "No open opportunity";
    reason = "Confirm the customer's priorities before proposing an expansion.";
  } else if (blockers.length) {
    state = "hold";
    title = "Defer the expansion pitch";
    reason = "Agree on a recovery plan first. " + blockers.map(row => row.id).join(" and ") +
      (blockers.length === 1 ? " still needs" : " still need") + " attention.";
  } else if (unknown.length) {
    state = "check";
    title = "Verify case severity";
    reason = "Check unclassified service issues before discussing a new purchase.";
  } else {
    state = "review";
    title = "Explore expansion";
    reason = "Ask whether “" + deal.name + "” is still a priority." +
      (monitor.length ? " Keep monitoring " + monitor.map(r => r.id).join(", ") + "." : "");
  }
  return {state, title, reason, deal, blockers, monitor, unknown, last, newCases};
}

// This text is always derived from the actual account, never a simulation.
function handoffLines(a, renewals) {
  const check = expansionCheck(a);
  const lines = [a.account.name + " (" + a.account.id + ") · " + dateLabel(a.as_of) + " · Synthetic data",
    check.title + ". " + check.reason];
  for (const issue of a.cases) {
    lines.push(issue.id + " · " + issue.subject + " · " + issue.severity + " · " + issue.status);
  }
  if (check.last) {
    const last = check.last;
    lines.push("Last meeting · " + last.id + " · " + dateLabel(last.held_on) + " · " +
      (last.notes || "Notes unavailable."));
    for (const issue of check.newCases) {
      lines.push("Since that meeting · " + issue.id + " opened " + dateLabel(issue.opened_on) + ".");
    }
    if (last.follow_up) lines.push("Verify completion of this commitment — " + last.follow_up);
  } else lines.push("No meeting recorded.");
  lines.push("Annual fees expiring in " + renewals.days + " days · " + money(renewals.total_annual_cents) +
    (renewals.contracts.length ? " · " + renewals.contracts.map(c => c.id).join(", ") : "") +
    ". Renewal intent is unknown.");
  if (a.pipeline.length) lines.push("Open pipeline · " + money(a.pipeline_cents) + " · Renewal fees counted separately.");
  for (const deal of a.pipeline) lines.push(deal.id + " · " + deal.name + " · " +
    money(deal.amount_cents) + " · " + deal.stage + " · Expected close " + dateLabel(deal.expected_close));
  return lines;
}

function reviewEntry() {
  const decision = expansionCheck(overview);
  const button = el("button", "", "review-entry " + decision.state);
  button.append(icon("trend"), el("strong", decision.title), el("span", "Expansion check →"));
  button.onclick = () => {
    section = "Expansion";
    renderSection();
    byId("reviewTitle").focus();
  };
  return button;
}

function simulation(a) {
  const panel = el("section", "", "panel simulator");
  const heading = el("div", "", "bar spread");
  const reset = el("button", "Reset", "link");
  heading.append(el("h2", "What would change the decision?"), reset);
  panel.append(heading, el("p", "Try a different case outcome. Only the preview below changes.", "hint"));
  const changes = new Map();
  const inputs = [];
  const preview = el("div");
  preview.setAttribute("role", "status");
  function update() {
    const after = expansionCheck(a, changes);
    const count = changes.size;
    reset.disabled = !count;
    preview.className = "scenario " + after.state;
    preview.replaceChildren(el("span", count ? "Simulation · " + plural(count, "change") :
      "Preview · No changes", "label"), el("h3", after.title), el("p", after.reason));
  }
  for (const issue of a.cases) {
    const row = el("div", "", "outcome");
    const text = el("div");
    text.append(el("strong", issue.subject), el("small", issue.id + " · " + issue.severity +
      " · Opened " + dateLabel(issue.opened_on)));
    const select = el("select");
    select.setAttribute("aria-label", "Simulate " + issue.id);
    select.add(new Option("Keep " + issue.severity, ""));
    for (const option of ["Resolved", "Medium", "High", "Critical"]) {
      if (option !== issue.severity) select.add(new Option(option, option));
    }
    select.onchange = () => {
      if (select.value) changes.set(issue.id, select.value);
      else changes.delete(issue.id);
      update();
    };
    inputs.push(select);
    row.append(text, select);
    panel.append(row);
  }
  reset.onclick = () => {
    for (const select of inputs) select.value = "";
    changes.clear();
    update();
  };
  update();
  panel.append(preview);
  return panel;
}

function reviewPanel(a, renewals) {
  const check = expansionCheck(a);
  const view = el("div", "", "review");
  const card = el("section", "", "panel review-card");
  const caption = el("div", "", "bar spread");
  caption.append(el("span", "Expansion check", "label"), el("small", "As of " + dateLabel(a.as_of)));
  const title = el("h2", check.title);
  title.id = "reviewTitle";
  title.tabIndex = -1;
  card.append(caption, title, el("p", check.reason));
  const facts = el("div", "", "facts");
  function fact(label, body, key, rows) {
    const item = el("div", "", "fact");
    item.append(el("h3", label), el("p", body));
    for (const r of rows) item.append(sourceLink(key, r));
    facts.append(item);
  }
  if (check.deal) {
    fact("Open pipeline", money(a.pipeline_cents) + " across " + plural(a.pipeline.length, "deal") +
      ". The next expected close is " + dateLabel(check.deal.expected_close) + " for " +
      check.deal.name + ".", "pipeline", a.pipeline);
  }
  const last = check.last;
  if (last && check.newCases.length) {
    fact("Since the last meeting", check.newCases.map(r => r.subject + " opened " +
      dateLabel(r.opened_on) + ", after the " + dateLabel(last.held_on) + " meeting.").join(" "),
      "cases", check.newCases);
  }
  if (last) {
    const commitment = last.follow_up ? "Confirm whether the team completed this follow-up — “" + last.follow_up + "”" :
      last.notes || "Meeting notes are missing. Ask the organizer about any outstanding commitments.";
    fact(last.follow_up ? "Prior commitment" : "Last meeting", commitment, "meetings", [last]);
  }
  if (renewals.contracts.length) {
    const next = renewals.contracts[0];
    fact("Keep renewals moving", money(renewals.total_annual_cents) + " in annual fees come up for renewal within " +
      renewals.days + " days. Confirm the approval plan for " + next.service + " by " +
      dateLabel(next.ends_on) + ".", "active", renewals.contracts);
  }
  card.append(el("p", "Any open Critical or High case pauses expansion across the account. Medium cases stay on the watchlist. This rule does not predict whether a deal will close.", "policy"));
  if (a.cases.length) {
    const links = el("div");
    for (const r of a.cases) links.append(sourceLink("cases", r));
    card.append(links);
  }
  view.append(card);
  if (check.deal && a.cases.length) view.append(simulation(a));
  const agenda = el("section", "", "panel agenda");
  agenda.append(el("h2", "Meeting handoff"), el("p", "Based on saved records only. Simulated changes are excluded.", "hint"), facts);
  const download = el("button", "Download handoff (.txt)", "download");
  download.onclick = () => {
    const body = handoffLines(a, renewals).join("\n\n") + "\n";
    const url = URL.createObjectURL(new Blob([body], {type: "text/plain;charset=utf-8"}));
    const link = el("a");
    link.href = url;
    link.download = "RevenueOS-" + a.account.id + "-" + a.as_of + "-handoff.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  agenda.append(download);
  view.append(agenda);
  return view;
}
