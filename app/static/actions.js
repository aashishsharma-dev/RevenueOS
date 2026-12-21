// Read-only recommendations. Use the same actual cases as the expansion check.
function actionPlan(account, renewals) {
  const items = [];
  function add(id, rank, category, owner, title, why, next, sources, state = "Now") {
    items.push({id: "task-" + id, rank, category, owner, title, why, next, sources, state});
  }
  const refs = (key, rows) => rows.map(row => [key, row.id]);
  const check = expansionCheck(account);
  const blockers = [...check.blockers, ...check.unknown];
  if (blockers.length) {
    const meeting = check.last;
    add("service", 1, "Service recovery", "Support lead", "Resolve the escalation first",
      blockers.map(c => c.subject + " (" + c.severity + ")").join(" · "),
      "Confirm a recovery owner and timeline before pitching expansion." +
        (meeting?.follow_up ? " Check the last commitment — " + meeting.follow_up : ""),
      [...refs("cases", blockers), ...(meeting?.follow_up ? [["meetings", meeting.id]] : [])]);
  }

  // A separately approved, overdue service charge is the only source of a dollar flag.
  for (const line of account.billing_exceptions) {
    add(line.id, 2, "Possible leakage", "Billing operations", "Verify " + money(line.approved_cents) + " in unbilled service",
      line.id + " · " + line.description + ". Due " + dateLabel(line.due_on) +
        " and still marked unbilled on " + dateLabel(line.checked_on) + ".",
      "Check invoices, credits and waivers with finance before reporting lost revenue.",
      [["assets", line.asset_id]]);
  }

  const installed = new Map(account.coverage.rows.map(row => [row.id, row]));
  const open = new Map(account.pipeline.map(deal => [deal.id, deal]));
  const links = account.deal_links.filter(link => open.has(link.opportunity_id) && installed.has(link.asset_id));
  const reviewFor = new Map(account.renewal_reviews.map(r => [r.contract_id, r]));
  const grouped = new Map();
  function group(key, item) {
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  }

  // The same serial can have separate upgrade and support work. Match by purpose.
  for (const row of installed.values()) {
    const source = [["coverage", row.id]];
    const renewalsForAsset = links.filter(l => l.asset_id === row.id && l.purpose === "Renewal");
    const existing = renewalsForAsset.map(l => ["pipeline", l.opportunity_id]);
    const scope = row.scope ? row.scope.id + " · " : "";
    if (row.status === "Expired") {
      const contract = row.terms[0].contract_id;
      const review = reviewFor.get(contract);
      const key = review?.id || contract;
      group("renew-" + key, {row, review, existing});
    } else if (row.status === "Excluded") {
      add(row.id, 9, "Excluded by order", "Account executive", "Leave " + row.id + " out of the renewal forecast",
        scope + row.why, existing.length ? "Check the linked deal for an amendment before changing scope." :
          "Respect the original order unless an amendment changes coverage.", [...source, ...existing], "Ruled out");
    } else if (row.status === "Expected") {
      add(row.id, 3, "Service fulfillment", "Service operations", "Locate the entitlement for " + row.id,
        scope + row.why, "Reconcile the signed order with provisioning. Verify delivery before offering more service.",
        [...source, ...existing]);
    } else if (row.status === "Unknown" || row.status === "Scheduled") {
      add(row.id, 5, "Scope check", "Contracts team", "Verify service rights for " + row.id,
        row.why, row.action, [...source, ...existing]);
    }

    const upgrades = links.filter(l => l.asset_id === row.id && l.purpose === "Upgrade");
    for (const link of upgrades) group("upgrade-" + link.opportunity_id, {row, deal: open.get(link.opportunity_id)});
    if (!upgrades.length && row.lifecycle && row.lifecycle.last_sale < account.as_of) {
      group("upgrade-" + row.lifecycle.sku, {row});
    }
  }

  for (const [key, matches] of grouped) {
    const {row, review, deal} = matches[0];
    const sources = refs("coverage", matches.map(m => m.row));
    if (key.startsWith("renew-")) {
      const ids = new Set(matches.flatMap(m => m.existing.map(pair => pair[1])));
      const inProgress = review || ids.size;
      const context = review ? " " + review.id + " · " + review.stage + "." : "";
      const approver = account.people.find(p => p.buying_role === "Commercial approver");
      const contact = approver ? approver.name : "procurement";
      add(key, 4, "Renewal", "Renewal manager",
        inProgress ? "Follow the existing renewal" : "Investigate a lapsed renewal",
        row.terms[0].contract_id + " · " + row.why + context,
        "Check approval with " + contact + ". " + (inProgress ?
          "Update the existing work item. Avoid a duplicate deal." : "Verify replacement coverage and pipeline before opening a deal."),
        [...sources, ...Array.from(ids, id => ["pipeline", id]), ...(approver ? [["people", approver.id]] : [])]);
    } else {
      const signal = row.lifecycle && row.lifecycle.last_sale < account.as_of ?
        row.lifecycle.sku + " reached end of sale. " : "";
      const reason = deal ? deal.name + " is already in pipeline at " + money(deal.amount_cents) + "." :
        "No matching open upgrade is linked. Confirm compatibility and demand.";
      const instruction = deal ? "Work from " + deal.id + " and avoid a duplicate." :
        "Check for an unlinked deal and confirm replacement needs.";
      add(key, blockers.length ? 8 : 6, "Upgrade", "Account executive",
        blockers.length ? "Hold the upgrade pitch" : deal ? "Review the existing upgrade" : "Qualify a replacement",
        signal + reason, (blockers.length ? "Wait for service recovery. " : "") + instruction,
        [...sources, ...(deal ? [["pipeline", deal.id]] : []), ...refs("cases", blockers)],
        blockers.length ? "On hold" : "Now");
    }
  }

  if (renewals.contracts.length) {
    const first = renewals.contracts[0];
    const tracked = renewals.contracts.map(c => reviewFor.get(c.id)).filter(Boolean);
    const dueAssets = new Set(account.coverage.rows.filter(row =>
      row.terms?.some(t => t.in_force && renewals.contracts.some(c => c.id === t.contract_id))).map(row => row.id));
    const dueDeals = new Set(links.filter(l => l.purpose === "Renewal" && dueAssets.has(l.asset_id))
      .map(l => l.opportunity_id));
    add("due", first.ends_on === account.as_of ? 2 : 4, "Upcoming renewals", "Renewal manager",
      "Confirm " + first.service.toLowerCase() + " by " + dateLabel(first.ends_on),
      money(renewals.total_annual_cents) + " in annual fees expire within " + renewals.days + " days.",
      (tracked.length ? "Continue " + tracked.map(r => r.id).join(", ") + ". " : "") +
      (dueDeals.size ? "Review linked renewal work before creating a quote." :
        "Check for existing quotes and verify the approval timeline."),
      [...refs("active", renewals.contracts), ...Array.from(dueDeals, id => ["pipeline", id])]);
  }
  const uncertain = account.inventory.assets.filter(a => a.status === "Unverified");
  if (uncertain.length) add("verify", 7, "Inventory", "Field operations", "Verify the installed base",
    plural(uncertain.length, "device") + " awaiting verification.",
    "Reconcile serial numbers and field reports before assessing service or upgrades.", refs("assets", uncertain));

  items.sort((a,b) => a.rank - b.rank);
  const flagged = account.billing_exceptions.reduce((sum, line) => sum + line.approved_cents, 0);
  return {items, flagged};
}

function planAnswer(account, renewals) {
  const {items, flagged} = actionPlan(account, renewals);
  const result = [["Revenue review", flagged ? money(flagged) + " in possible billing exceptions. Finance must verify." :
    "No documented billing exception. Lost revenue is unknown."]];
  for (const task of items) {
    result.push([task.state + " · " + task.title, task.owner + " — " + task.next, "plan", [task]]);
  }
  return result;
}

function planText(account, renewals) {
  const {items, flagged} = actionPlan(account, renewals);
  return [account.account.name + " · " + account.account.id + " · " + account.as_of + " · Synthetic data",
    flagged ? "Billing exceptions to verify · " + money(flagged) : "No documented billing exception.",
    "No confirmed loss calculated. Recommendations only.",
    ...items.map((item, index) => [index + 1 + ". " + item.state + " · " + item.owner + " · " + item.title,
      item.why, item.next, "Sources · " + item.sources.map(pair => pair[1]).join(", ")].join("\n"))].join("\n\n");
}

function planPanel(account, renewals) {
  const {items, flagged} = actionPlan(account, renewals);
  const panel = el("section", "", "panel plan");
  panel.id = "plan";
  panel.tabIndex = -1;
  const heading = el("div", "", "bar spread");
  const download = el("button", "Download plan ↓", "link");
  download.onclick = () => {
    const url = URL.createObjectURL(new Blob([planText(account, renewals)], {type:"text/plain;charset=utf-8"}));
    const a = el("a");
    a.href = url;
    a.download = "RevenueOS-" + account.account.id + "-action-plan.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  heading.append(el("h2", "Account action plan"), download);
  panel.append(heading);
  const summary = el("div", "", "plan-summary");
  summary.append(el("span", "Billing review", "label"), el("h3", flagged ?
    money(flagged) + " to verify with finance" : "No documented billing exception"),
    el("p", "Coverage gaps and pipeline are separate. No confirmed loss calculated."));
  panel.append(summary);
  const filters = el("div", "", "asset-filters");
  const list = el("div");
  list.setAttribute("aria-live", "polite");
  function show(state) {
    for (const b of filters.children) b.setAttribute("aria-pressed", String(b.value === state));
    list.replaceChildren();
    for (const [i, task] of items.entries()) {
      if (state !== "All" && task.state !== state) continue;
      const row = el("article", "", "plan-task");
      row.id = task.id;
      row.tabIndex = -1;
      const top = el("div", "", "bar spread");
      top.append(el("small", task.category + " · " + task.owner),
        el("span", task.state, "state " + (task.state === "Now" ? "ready" : task.state === "On hold" ? "hold" : "skip")));
      row.append(top, el("h3", (i+1) + ". " + task.title), el("p", task.why), el("p", task.next, "service-action"));
      for (const [key, id] of task.sources) row.append(sourceLink(key, {id}));
      if (/^task-(service$|renew-|W-|verify$)/.test(task.id)) {
        const team = el("button", "Coordinate with team →", "link team-link");
        team.onclick = () => { section = "Account team"; renderSection(task.id); };
        row.append(team);
      }
      list.append(row);
    }
    if (!items.length) list.append(el("p", "No follow-ups surfaced in the available records.", "hint"));
  }
  for (const state of ["All", "Now", "On hold", "Ruled out"]) {
    const count = items.filter(t => state === "All" || t.state === state).length;
    if (!count) continue;
    const b = el("button", state + " " + count);
    b.value = state;
    b.onclick = () => show(state);
    filters.append(b);
  }
  panel.append(filters, list);
  show("All");
  if (account.account.id === "A-101") {
    const demo = el("button", "Walk through the Springfield demo →", "link demo-start");
    demo.onclick = () => demoStep(0);
    heading.after(demo);
  }
  return panel;
}

// The walkthrough opens real tabs and evidence. It never changes customer records.
function demoStep(index) {
  const steps = [
    ["Overview", "Why pause a $250,000 pitch?", "Check the critical outage and the recovery promise in the last meeting.", "reviewEntry"],
    ["Assets", "Start with what is installed", "Ten serialized units. Only six installations are confirmed.", "assets"],
    ["Coverage", "Why did radio support lapse?", "Procurement is waiting for budget approval. Inspect the renewal note.", "AS-103"],
    ["Coverage", "Was maintenance included?", "The original order specifies in-house maintenance. Exclude it from the forecast.", "AS-110"],
    ["Commercial", "Check the pipeline", "The fleet upgrade already exists. Its deal value cannot be counted again.", "O-101"],
    ["Action plan", "Follow the existing renewal", "Start with service recovery and check budget approval on R-105.", "task-renew-R-105"],
    ["Action plan", "Hold the pitch and dismiss the false lead", "Review the upgrade and recorder decisions. Download the plan for the meeting.", "task-upgrade-O-101"]
  ];
  const [tab, title, caption, targetId] = steps[index];
  section = tab;
  renderSection(targetId);
  const banner = el("div", "", "demo-banner");
  const controls = el("div", "", "bar");
  const exit = el("button", "Exit", "demo-exit");
  exit.onclick = () => { section = "Action plan"; renderSection(); byId("plan").focus(); byId("plan").scrollIntoView({block:"start"}); };
  const next = el("button", index === steps.length-1 ? "Finish" : "Next →");
  next.onclick = index === steps.length-1 ? exit.onclick : () => demoStep(index + 1);
  controls.append(el("span", "Springfield demo · " + (index+1) + " / " + steps.length, "label"), exit);
  if (index) {
    const back = el("button", "Back");
    back.onclick = () => demoStep(index - 1);
    controls.append(back);
  }
  controls.append(next);
  banner.append(controls, el("h3", title), el("p", caption));
  byId("demo").append(banner);
  const target = byId(targetId);
  if (target) {
    target.classList.add("demo-focus");
    byId("demo").classList.add("playing");
    target.scrollIntoView({block:"start"});
  }
  next.focus({preventScroll:true});
}
