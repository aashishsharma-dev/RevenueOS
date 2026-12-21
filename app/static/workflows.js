// The browser can request a proposal or send one decision. It never supplies the approved task.
function workflowPanel(account, focus) {
  const key = account.account.id;
  const url = "/api/accounts/" + encodeURIComponent(key) + "/workflows";
  const panel = el("section", "", "panel readiness wf");
  panel.id = "workflows";
  const head = el("div", "", "bar spread");
  const notice = el("p", "", "wf-notice");
  notice.setAttribute("role", "status");
  const body = el("div");
  panel.append(head, notice, body);
  let data, busy = false, code, selected = focus?.task, highlight;
  let day = focus?.meeting;
  const button = (label, fn, style = "team-btn") => {
    const b = el("button", label, style);
    b.type = "button";
    b.onclick = () => { if (!busy) fn(); };
    return b;
  };
  const openTask = id => {
    section = "Account team";
    renderSection(id);
    byId("team").scrollIntoView({block:"start"});
  };
  async function request(path, payload) {
    const res = await fetch(path, payload ? {method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify(payload)} : {});
    const reply = await res.json();
    if (!res.ok) throw new Error(typeof reply.detail === "string" ? reply.detail : "Check the input and try again.");
    return reply;
  }
  async function refresh(path, payload, message = "") {
    if (busy) return;
    busy = true;
    panel.setAttribute("aria-busy","true");
    notice.textContent = payload?.task ? "Checking the saved evidence and preparing a proposal…" : "Checking workflow…";
    let feedback = message;
    try {
      if (path) {
        try {
          const reply = await request(path, payload);
          if (reply.code) code = reply.code;
          if (reply.id) highlight = reply.id;
          feedback = reply.message || "";
        } catch (error) { feedback = error.message; }
      }
      data = await request(url + (day ? "?meeting=" + encodeURIComponent(day) : ""));
      if (!panel.isConnected) return;
      if (data.seller) code = null;
      day = data.meeting;
      if (focus?.task) {
        const linked = data.history.find(w => w.source === focus.task);
        if (linked) highlight = linked.id;
        if (!data.candidates.some(t => t.id === focus.task)) {
          feedback = "Task #" + focus.task + " is ineligible for a new proposal. Check existing follow-ups or prerequisites. Other gaps appear below.";
        }
        focus = null;
      }
      draw();
      notice.textContent = feedback;
      if (payload?.action || payload?.task) panel.scrollIntoView({block:"start"});
    } catch (error) {
      notice.textContent = feedback + " " + error.message;
      head.replaceChildren(el("h2","Workflows"),button("Reload", () => {day = null; refresh();}));
    } finally {
      busy = false;
      panel.removeAttribute("aria-busy");
    }
  }

  function access() {
    const box = el("div", "", "wf-access");
    const line = el("div", "", "bar spread");
    if (data.seller) {
      line.append(el("strong","Seller connected · " + data.seller),
        button("Lock", () => {code = null; refresh("/api/workflows/lock", {});}, "link"));
    } else {
      line.append(el("strong","Read-only · Seller access required"),
        button(code ? "New code" : "Connect seller", () => refresh("/api/workflows/pair", {})));
    }
    box.append(line);
    if (code) {
      box.append(el("p","In the RevenueOS folder, run this command in the VS Code terminal within five minutes."),
        el("code",".venv/bin/python -m app.pair " + code),
        el("small","Only pair your own browser. This gives the local project owner seller access for one hour."),
        button("Check access", () => refresh(), "team-btn primary"));
    } else if (!data.seller) box.append(el("small","Pair this browser with the local project owner. “View as” cannot authorize workflows."));
    return box;
  }

  function steps(state) {
    const list = el("ol","","wf-steps");
    const n = {Pending:1, Approved:2, Executed:3}[state] ?? 0;
    ["Propose","Approve","Execute"].forEach((s,i) => {
      const step = el("li", (i < n ? "✓ " : (i+1) + "  ") + s, i < n ? "done" : i === n ? "now" : "");
      if (i === n) step.setAttribute("aria-current","step");
      list.append(step);
    });
    return list;
  }
  function observer(text) {
    const box = el("div","","wf-watch");
    box.append(el("strong","Escalation policy · Observe only"),el("p",text + " No notification sent."));
    return box;
  }
  function proposal() {
    const box = el("div","","wf-card");
    const rows = data.candidates;
    box.append(el("h3","Choose a readiness gap"));
    if (!rows.length) {
      box.append(el("p", data.count ? "No other eligible gaps. Check current proposals, blocked work and open follow-ups." :
        "Approve a team plan first. For Springfield, try Coordinate service recovery."),
        button("Open account team →", () => openTask()));
      return box;
    }
    const row = rows.find(t => t.id === selected) || rows[0];
    selected = row.id;
    const menu = el("select");
    menu.setAttribute("aria-label","Source action");
    for (const t of rows) menu.add(new Option(t.name + " · " + t.title, t.id));
    menu.value = String(row.id);
    menu.onchange = () => {selected = Number(menu.value); box.replaceWith(proposal());};
    const date = el("input");
    date.type = "date";
    date.min = data.today;
    date.max = data.latest;
    date.value = day;
    date.onchange = () => {
      if (date.value && date.validity.valid) {day = date.value; refresh();}
      else date.reportValidity();
    };
    const when = el("label","Meeting date");
    when.append(date);
    box.append(menu,when,el("small","Saved evidence · Task #" + row.id + (row.source ? " · " + row.source : "")),
      el("blockquote",row.note || "No written owner response."));
    row.reasons.forEach(reason => box.append(el("p",reason,"r-reason")));
    const b = button(data.ai ? "Propose with Qwen" : "Propose with rules", () =>
      refresh(url,{task:row.id, version:data.version, meeting:data.meeting}),"team-btn primary");
    b.disabled = !data.seller || day <= data.today;
    box.append(observer(row.observation), b, el("small", day <= data.today ? "Choose a future meeting." :
      "Saves a proposal only. The current owner stays responsible."));
    return box;
  }

  function review(w) {
    const box = el("article","","wf-card");
    const top = el("div","","bar spread");
    top.append(el("span","Proposal #" + w.id + " · " + w.origin,"label"),el("strong",w.state,"wf-state " + w.state));
    box.append(top, el("h3",w.item.title),el("p",w.name + "  ·  " + w.item.priority + "  ·  Due " + dateLabel(w.item.due)),
      el("blockquote", w.item.request), el("small", "Meeting " + dateLabel(w.meeting) + " · One internal task · No external delivery"));
    const trace = el("details");
    trace.append(el("summary","How this action was proposed"),
      el("p","1. Saved task #" + w.source + (w.citation ? " · " + w.citation : "") + " supplied this evidence."),
      el("pre",JSON.stringify(w.evidence,null,2)),
      el("p", w.origin === "Qwen" ? "2. Qwen chose one intent from timeline, sentiment, evidence, status or hold." :
        "2. The fallback policy selected a status check. No model decision was used."),
      el("pre",JSON.stringify({intent:w.intent})),
      el("p","3. Python used the matching question, kept the owner and priority, and set the due date one day before the meeting."),
      observer(w.observation));
    box.append(trace);
    const decide = (action, reason) => {
      highlight = w.id;
      refresh(url + "/" + w.id, {action,reason});
    };
    const actions = el("div","","bar wf-actions");
    if (w.state === "Pending" || w.state === "Approved") {
      const approve = w.state === "Pending";
      box.append(el("p",approve ? "Approval records permission. You can still reject before execution." :
        "Execution creates the task above in Account team. Changes to the team or UTC day expire this approval."));
      if (data.seller) {
        const reject = el("div");
        reject.hidden = true;
        const reason = el("textarea");
        reason.placeholder = "Why should this follow-up stop?";
        reason.setAttribute("aria-label","Rejection reason");
        reason.maxLength = 600;
        const confirm = button("Confirm rejection",() => decide("reject",reason.value.trim()));
        confirm.disabled = true;
        reason.oninput = () => {confirm.disabled = !reason.value.trim();};
        reject.append(reason,confirm,button("Cancel",() => {reject.hidden = true; actions.hidden = false;},"link"));
        actions.append(button(approve ? "Approve proposal" : "Execute · Create task", () => decide(approve ? "approve" : "execute"),"team-btn primary"),
          button("Reject",() => {reject.hidden = false; actions.hidden = true; reason.focus();}));
        box.append(reject);
      }
    }
    if (w.result) {
      actions.append(button("Open task #" + w.result + " ↗",() => openTask(w.result),"team-btn primary"));
      if (data.seller) actions.append(button("Retry execution",() => decide("execute")));
      box.append(el("small","A retry returns the same task. It cannot create another copy."));
    }
    const log = el("details","","wf-log");
    log.open = true;
    log.append(el("summary","Audit trail · " + w.trail.length));
    for (const e of w.trail) {
      const entry = el("div");
      entry.append(el("strong",e.event), el("small", e.actor + " · " + e.recorded + " UTC"));
      if (e.reason) entry.append(el("p",e.reason));
      log.append(entry);
    }
    box.append(actions, log);
    return box;
  }

  function draw() {
    head.replaceChildren(el("h2","Follow-up approvals"),button("Refresh",() => refresh(),"link"));
    const current = data.history.find(w => w.id === highlight) ||
      data.history.find(w => w.state === "Pending" || w.state === "Approved") || data.history[0];
    const hero = el("div","","wf-hero");
    hero.append(el("div","Internal tasks · Local sandbox","label"),
      el("h3",current ? "Proposal #" + current.id + " · " + current.state : "From team update to task"),
      steps(current?.state));
    if (["Rejected","Expired"].includes(current?.state))
      hero.replaceChildren(el("div","Internal tasks · Local sandbox","label"),el("h3","Proposal #" + current.id + " · " + current.state),
        el("p","Closed without creating a task."));
    body.replaceChildren(hero,access());
    if (current) body.append(review(current));
    const rest = data.history.filter(w => w !== current);
    if (rest.length) {
      const list = el("div","","bar wf-list");
      list.append(el("strong","Other proposals"));
      for (const w of rest) list.append(button("#" + w.id + " · " + w.state, () => {
        highlight = w.id; draw(); panel.scrollIntoView({block:"start"});
      }));
      body.append(list);
    }
    body.append(proposal());
  }
  refresh();
  return panel;
}
