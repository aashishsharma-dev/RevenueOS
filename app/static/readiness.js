// Assess one owner note at a time. A preview never replaces the saved board.
const meetingDates = new Map();

function readinessPanel(account, analyzeFirst) {
  const key = account.account.id;
  const url = "/api/accounts/" + encodeURIComponent(key) + "/readiness";
  const panel = el("section", "", "panel readiness");
  panel.id = "readiness";
  let current, saved, simulation, selected, revision = 0;
  const button = (label, fn, style = "link") => {
    const b = el("button", label, style);
    b.type = "button";
    b.onclick = fn;
    return b;
  };
  const goTeam = focus => {
    section = "Account team";
    renderSection(focus);
    byId("team").scrollIntoView({block:"start"});
  };
  const header = el("div", "", "bar spread");
  const date = el("input");
  date.type = "date";
  date.setAttribute("aria-label", "Meeting date");
  const when = el("label", "Meeting date");
  when.append(date);
  header.append(el("h2", "Meeting readiness"), when, button("Refresh", () => load(date.value)));
  const status = el("div", "", "r-status");
  status.setAttribute("role", "status");
  const content = el("div");
  panel.append(header, status, content);
  date.onchange = () => { if (date.value && date.validity.valid) load(date.value); else date.reportValidity(); };

  async function load(day) {
    const request = ++revision;
    status.textContent = "Checking account records and team updates…";
    content.replaceChildren();
    saved = simulation = null;
    try {
      const data = await getJSON(url + (day ? "?meeting=" + encodeURIComponent(day) : ""));
      if (!panel.isConnected || request !== revision) return;
      current = data;
      date.min = data.today;
      date.max = data.latest;
      date.value = data.meeting;
      meetingDates.set(key, date.value);
      const focus = data.rows.find(t => t.id === selected) || data.rows.find(t => t.note) || data.rows[0];
      selected = focus?.id;
      status.textContent = "";
      draw();
      if (analyzeFirst && focus?.note) analyze();
      analyzeFirst = false;
    } catch {
      if (request !== revision) return;
      status.replaceChildren(el("span", "Could not load readiness. "), button("Use default date", () => load()));
    }
  }

  async function analyze(preview = null) {
    const request = ++revision;
    const output = content.querySelector(".r-progress");
    output.textContent = "Qwen is reviewing one update on this Mac…";
    for (const b of content.querySelectorAll(".r-run")) b.disabled = true;
    try {
      const res = await fetch(url + "/analyze", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({task:selected, version:current.version, meeting:current.meeting, preview})
      });
      if (request !== revision || !panel.isConnected) return;
      if (res.status === 409) {
        await load(date.value);
        status.textContent = "Team updates changed. Loaded the latest records. Run the analysis again.";
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (request !== revision || !panel.isConnected || data.account !== key || data.version !== current.version) return;
      if (preview) simulation = data;
      else { saved = data; simulation = null; }
      draw();
      content.querySelector(preview ? ".r-what .r-answer" : ".r-answer")?.scrollIntoView({block:"nearest"});
    } catch {
      if (request !== revision) return;
      output.textContent = "Check the local server and retry. The rules check is still available.";
      for (const b of content.querySelectorAll(".r-run")) b.disabled = false;
    }
  }

  function summary(report) {
    const {result, cases, pending, missing_minutes, last} = report;
    const hero = el("div", "", result.status === "Ready for review" ? "r-hero clear" : "r-hero");
    const count = result.checked ? result.gaps + " of " + result.checked + " team actions need follow-up" :
      "No approved team actions yet";
    hero.append(el("div", "Meeting · " + dateLabel(report.meeting), "label"), el("h3", result.status),
      el("p", count + " · " + pending.length + " pending approval"));
    if (cases.length) hero.append(el("p", "Open support issues take priority over team completion."));
    if (missing_minutes) hero.append(el("p", "Previous meeting notes unavailable. Confirm commitments with the organizer."));
    const decision = el("div", "", "r-agenda");
    for (const [title, body] of [["Discuss", report.discuss], ["Hold back", report.hold]]) {
      const cell = el("div");
      cell.append(el("strong", title), el("p", body));
      if (title === "Hold back") {
        for (const c of cases) cell.append(sourceLink("cases", c));
      } else if (last) {
        if (last.follow_up) cell.append(el("small", "Last follow-up · " + last.follow_up));
        cell.append(sourceLink("meetings", last));
      }
      decision.append(cell);
    }
    content.append(hero, decision);
  }

  function answer(report, original) {
    const ai = report.analysis;
    const row = report.rows.find(t => t.id === ai.task);
    const box = el("div", "", "r-answer");
    const title = ai.preview ? "What if · Unsaved" : ai.mode === "ai" ? "Qwen · " + row.source : "Rules only";
    box.append(el("div", title, "label"));
    if (ai.preview) box.append(el("blockquote", row.note));
    if (ai.mode === "ai") {
      if (ai.warning) {
        box.append(el("h3", "Needs detail · Rules overrode Qwen", "r-reason"), el("p", ai.warning));
      } else {
        box.append(el("h3", ai.output.signal[0].toUpperCase() + ai.output.signal.slice(1) + " · " + ai.explanation));
      }
      box.append(el("p", "Suggested contact · " + ai.suggested +
        (ai.same_owner ? " (matches assignment)" : " (differs from the assigned owner, review first)")),
        el("p", ai.warning ? "Ask for an owner, a target date and a next step." : "Check · " + ai.need));
      if (ai.draft) box.append(el("small", "AI draft · Review before use"), el("blockquote", ai.draft.question));
    }
    if (ai.reason) box.append(el("p", ai.reason));
    const before = report.baseline.status;
    const assessment = report.result.status;
    box.append(el("p", (ai.preview ? "Simulated" : "Meeting") + " verdict · " + assessment +
      (before === assessment ? " (unchanged from rules)" : " (rules gave “" + before + "”)")));
    if (ai.preview) {
      box.append(el("p", "Actions needing follow-up · " + original.result.gaps + " saved → " +
        report.result.gaps + " in this preview. No records changed."));
    }
    const trace = el("details");
    trace.append(el("summary", "How this decision was made"));
    trace.append(el("p", "1. Python reads the latest written response from the assigned owner. " +
      "It checks status, prerequisites, dates and note length. A comment from a colleague cannot replace the owner’s response."));
    if (ai.input) {
      trace.append(el("p", "2. Python sends the owner note with labeled examples. The output format limits Qwen to known labels and roles on this account."),
        el("pre", JSON.stringify(ai.input, null, 2)));
      if (ai.output) trace.append(el("p", "3. Model response"), el("pre", JSON.stringify(ai.output, null, 2)),
        el("p", "A second request uses this action, note, suggested role and missing detail to draft a question. Python checks its source, wording and topic."));
    }
    trace.append(el("p", "An AI concern adds risk. Missing detail adds follow-up. Qwen cannot clear a rule, close a case or change an owner."));
    for (const reason of row.reasons) trace.append(el("p", "• " + reason));
    for (const c of report.cases) trace.append(el("p", c.id + " · " + c.severity + " · " + c.subject));
    box.append(trace);
    return box;
  }

  function lab() {
    const box = el("div", "", "r-lab");
    box.append(el("h3", "Review a team update"), el("small", "Rules check all actions. Local AI reviews one owner’s note. Switching actions clears the AI review."));
    const select = el("select");
    select.setAttribute("aria-label", "Action to review");
    for (const t of current.rows) select.add(new Option(t.name + " · " + t.title, t.id));
    select.value = String(selected);
    select.onchange = () => { revision++; selected = Number(select.value); saved = simulation = null; draw(); };
    const row = current.rows.find(t => t.id === selected);
    box.append(select, el("small", row.role + " · " + (row.blocked ? "Blocked" : row.status) + (row.source ?
      " · " + row.source + " · " + dateLabel(row.recorded.slice(0,10)) : "")));
    box.append(el("blockquote", row.note || "No written update from " + row.name + "."));
    for (const reason of row.reasons) box.append(el("p", reason, "r-reason"));
    const actions = el("div", "", "bar");
    if (row.note) actions.append(button(saved ? "Analyze again" : "Analyze with Qwen", () => analyze(), "team-btn primary r-run"));
    actions.append(button("Review follow-ups →", () => {
      section = "Workflows";
      renderSection({task:row.id, meeting:current.meeting});
      byId("workflows").scrollIntoView({block:"start"});
    }));
    actions.append(button("Open team action ↗", () => goTeam(row.id)));
    box.append(actions);
    if (saved) box.append(answer(saved, current));
    const what = el("details", "", "r-what");
    what.open = Boolean(simulation);
    what.append(el("summary", "Try a different update · No changes saved"));
    const input = el("textarea");
    input.maxLength = 600;
    input.setAttribute("aria-label", "Hypothetical owner update");
    input.value = simulation?.rows.find(t => t.id === selected)?.note || (row.title.toLowerCase().includes("recovery") ?
      "Support confirmed a recovery update for Friday at noon." : "The customer is unhappy and wants an escalation.");
    what.append(el("small", "Simulate a new owner note today. Task status and customer records stay unchanged."), input,
      button("Analyze preview", () => { if (input.value.trim()) analyze(input.value.trim()); }, "team-btn r-run"));
    if (simulation) what.append(answer(simulation, saved || current),
      button("Discard preview", () => {simulation = null; draw();}));
    box.append(what);
    const progress = el("div", "", "r-progress");
    progress.setAttribute("role", "status");
    box.append(progress);
    content.append(box);
  }

  function draw() {
    content.replaceChildren();
    summary(saved || current);
    if (selected) lab();
    content.append(el("h3", "Owners and dependencies"));
    const policy = "Checked " + dateLabel(current.today) + " UTC · Notes older than " + current.fresh_days +
      " days on the meeting date need a refresh. Open work must be due before the meeting.";
    content.append(el("small", policy));
    for (const t of (saved || current).rows) {
      const card = el("article");
      card.append(button(t.title + " ↗", () => goTeam(t.id)), el("small", t.name + " · " +
        (t.blocked ? "Blocked" : t.status) + " · Due " + dateLabel(t.due)));
      if (t.note) card.append(el("p", t.source + " · " + t.note));
      for (const reason of t.reasons) card.append(el("p", reason, "r-reason"));
      if (!t.reasons.length) card.append(el("p", "No outstanding checks for this action."));
      content.append(card);
    }
    for (const p of current.pending) {
      const card = el("article");
      card.append(button("Review assignments →", () => goTeam(p.id)),
        el("small", p.title + " · Suggested owner " + p.owner + " · Awaiting approval"),
        el("p", p.context), sourceLink(p.section, {id:p.source, title:p.title}));
      content.append(card);
    }
    if (!current.rows.length) content.append(el("p", "No team notes to analyze. Approve a suggestion or create an action to collect an owner update.", "note"),
      button("Open account team →", () => goTeam()));
  }
  load(meetingDates.get(key));
  return panel;
}
