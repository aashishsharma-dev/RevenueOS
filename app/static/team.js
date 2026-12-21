// One local simulation per account. The server owns status, membership and dependencies.
function teamPanel(account, focusPlan) {
  const key = account.account.id;
  const url = "/api/accounts/" + encodeURIComponent(key) + "/team";
  const panel = el("section", "Loading account team…", "panel team");
  panel.id = "team";
  let data, actor = "sales", filter = "All", busy = false;
  const member = id => data.members[id];
  const taskById = id => data.tasks.find(t => t.id === id);
  const isOpen = task => task.status !== "Completed";
  const button = (label, run, style = "team-btn") => {
    const b = el("button", label, style);
    b.type = "button";
    b.onclick = run;
    return b;
  };
  function select(label, values, current) {
    const menu = el("select");
    menu.setAttribute("aria-label", label);
    for (const [id, text] of values) menu.add(new Option(text, id));
    menu.value = String(current);
    return menu;
  }
  const options = () => Object.entries(data.members).map(([id, m]) => [id, m.name + " · " + m.role]);
  const thread = task => data.events.filter(e => e.task === task.id);
  function sources(plan) {
    const ref = sourceLink(plan.section, {id:plan.source, title:plan.name});
    if (plan.section === "plan") ref.textContent = "View evidence ↗";
    return ref;
  }

  async function load() {
    if (busy) return;
    busy = true;
    try {
      data = await getJSON(url);
      if (panel.isConnected) render();
    } catch {
      panel.replaceChildren(el("p", "Could not load this team. "), button("Retry", load));
    } finally { busy = false; }
  }

  async function save(path, change, error, focus) {
    if (busy) return;
    busy = true;
    error.textContent = "Saving…";
    try {
      const response = await fetch(url + path, {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({actor, version:data.version, ...change})
      });
      const result = await response.json();
      if (!panel.isConnected) return;
      if (!response.ok) {
        error.textContent = typeof result.detail === "string" ? result.detail : "Check all fields and dates.";
        return;
      }
      data = result;
      filter = "All";
      panel.querySelector("dialog")?.close();
      render(focus ?? data.tasks[data.tasks.length - change.items.length].id);
    } catch {
      error.textContent = "Could not confirm the change. Refresh the team to check.";
    } finally { busy = false; }
  }

  function dialog(title, submitLabel) {
    const box = el("dialog", "", "team-dialog");
    const form = el("form"), header = el("div", "", "bar spread"), fields = el("div");
    box.setAttribute("aria-label", title);
    const cancel = () => box.close();
    header.append(el("h2", title), button("Cancel", cancel, "link"));
    const error = el("p", "", "team-error");
    error.setAttribute("role", "alert");
    const submit = el("button", submitLabel, "team-btn primary");
    submit.type = "submit";
    form.append(header, fields, error, submit);
    box.append(form);
    box.onclose = () => box.remove();
    panel.append(box);
    return {box, form, fields, error};
  }

  function field(parent, label, control) {
    const wrap = el("label", label);
    wrap.append(control);
    parent.append(wrap);
    return control;
  }

  function input(text, type = "text") {
    const control = el(type === "note" ? "textarea" : "input");
    if (type !== "note") control.type = type;
    control.required = true;
    control.maxLength = type === "note" ? 600 : 100;
    control.value = text;
    return control;
  }

  function review(plan) {
    const steps = plan?.items || [{title:"", request:"", priority:"Normal", owner:"sales", due:account.as_of}];
    const {box, form, fields, error} = dialog(plan ? "Review assignments" : "New team action",
      steps.length > 1 ? "Approve & assign " + steps.length + " actions" : "Approve & assign");
    fields.append(el("p", "Local simulation · No messages will be sent. Dates start at " +
      dateLabel(account.as_of) + ". Later steps adjust to follow their prerequisites.", "note"));
    if (plan) fields.append(el("p", plan.context, "team-context"));
    const controls = steps.map((s, i) => {
      const group = el("fieldset");
      group.append(el("legend", !plan ? "Assignment" : i ? "Step " + (i+1) + " · Waits for step " + i : "Step 1 · Ready on approval"));
      const title = field(group, "Action", input(s.title));
      if (!plan) title.placeholder = "e.g. Confirm the renewal approver";
      const request = field(group, "Request", input(s.request, "note"));
      if (i === 0 && plan) {
        const preview = el("div", "", "team-ai");
        preview.setAttribute("aria-live", "polite");
        const generate = button("Draft a question with local AI", async () => {
          generate.disabled = true;
          preview.textContent = "Drafting from the account evidence…";
          try {
            const res = await fetch(url + "/draft/" + encodeURIComponent(plan.id),
              {method:"POST", headers:{"Content-Type":"application/json"}, body:"{}"});
            if (!res.ok) throw new Error();
            const draft = await res.json();
            if (draft.reason) preview.textContent = draft.reason;
            else {
              const use = button("Add to request", () => {
                const combined = request.value.trim() + " " + draft.question;
                if (combined.length > 600) { preview.textContent = "Shorten the request first."; return; }
                request.value = combined.trim();
                preview.textContent = "Added. Edit the wording before approval.";
              }, "link");
              preview.replaceChildren(el("small", "Qwen · " + draft.source + " · Review before use"),
                el("p", draft.question), use);
            }
          } catch { preview.textContent = "AI unavailable. You can still edit the request."; }
          finally { generate.disabled = false; }
        }, "link");
        group.append(generate, preview);
      }
      const row = el("div", "", "team-fields");
      const owner = field(row, "Owner", select("Owner " + (i+1), options(), s.owner));
      const priority = field(row, "Priority", select("Priority " + (i+1),
        ["Critical","High","Normal","Low"].map(v => [v,v]), s.priority));
      const due = field(row, "Due date", input(s.due, "date"));
      due.min = account.as_of;
      group.append(row);
      fields.append(group);
      return {title, request, owner, priority, due};
    });
    let after;
    if (!plan) {
      after = field(fields, "Wait for", select("Wait for", [["","No prerequisite"],
        ...data.tasks.filter(isOpen).map(t => [t.id,t.title])], ""));
    }
    function alignDates() {
      let earliest = taskById(Number(after?.value))?.due || account.as_of;
      for (const {due} of controls) {
        due.min = earliest;
        if (due.value && due.value < earliest) due.value = earliest;
        earliest = due.value || earliest;
      }
    }
    if (after) after.onchange = alignDates;
    for (const {due} of controls) due.onchange = alignDates;
    alignDates();
    form.onsubmit = e => {
      e.preventDefault();
      const items = controls.map(row => Object.fromEntries(Object.entries(row).map(([k,v]) => [k, v.value.trim()])));
      save("", {approve:true, items, proposal:plan?.id || null, after:Number(after?.value) || null}, error);
    };
    box.showModal();
  }

  function update(task, action) {
    const finish = action === "complete";
    const {box, form, fields, error} = dialog(finish ? "Record the outcome" : "Post an internal update",
      finish ? "Complete action" : "Post update");
    fields.append(el("p", task.title, "team-context"));
    if (finish) fields.append(el("p", "This completes only the team action. Source records stay unchanged.", "note"));
    const note = field(fields, finish ? "What changed? Include the next step." : "Comment", input("", "note"));
    form.onsubmit = e => {
      e.preventDefault();
      save("/tasks/" + task.id, {action, note:note.value.trim()}, error, task.id);
    };
    box.showModal();
    note.focus();
  }

  function proposalCard(plan) {
    const card = el("div", "", "team-proposal");
    const head = el("div", "", "bar spread");
    head.append(el("h3", plan.name), sources(plan));
    card.append(head, el("p", plan.context));
    const steps = el("ol", "", "team-steps");
    for (const [i, step] of plan.items.entries()) {
      const li = el("li");
      li.append(el("span", (i+1) + " · " + member(step.owner).role), el("strong", step.title),
        el("small", member(step.owner).name + " · " + dateLabel(step.due)));
      steps.append(li);
    }
    card.append(steps, button("Review assignments", () => review(plan), "team-btn primary"));
    return card;
  }

  function taskCard(task) {
    const card = el("div", "", "team-task");
    card.tabIndex = -1;
    card.id = "work-" + task.id;
    const who = member(task.owner);
    const head = el("div", "", "bar spread");
    const status = task.blocked ? "Blocked" : task.status;
    head.append(el("span", task.priority + " · Due " + dateLabel(task.due), "team-priority " + task.priority),
      el("span", status, "badge " + status.split(" ")[0]));
    card.append(head, el("h3", task.title), el("small", who.name + " · " + who.role), el("p", task.request));
    const plan = data.proposals.find(p => p.id === task.proposal);
    if (plan) card.append(sources(plan));
    if (task.prerequisite) {
      const parent = taskById(task.prerequisite);
      const result = thread(parent).find(e => e.event === "Completed");
      card.append(el("div", (task.blocked ? "Waiting for " : "Completed by ") +
        member(parent.owner).name + " · " + parent.title + (result ? " — " + result.note : ""),
        task.blocked ? "team-wait" : "team-result"));
    }
    const updates = thread(task).filter(e => e.note);
    if (updates.length) {
      const discussion = el("details");
      discussion.append(el("summary", "Updates (" + updates.length + ") · " + member(updates[0].actor).name));
      for (const e of updates) discussion.append(el("p", member(e.actor).name + " · " + e.note));
      discussion.open = true;
      card.append(discussion);
    }
    const actions = el("div", "", "bar");
    const error = el("small", "", "team-error");
    error.setAttribute("role", "alert");
    if (isOpen(task) && !task.blocked) {
      if (task.owner === actor) {
        const next = {Assigned:["Accept action","accept"], Accepted:["Start work","start"],
          "In progress":["Complete…","complete"]}[task.status];
        actions.append(button(next[0], () => next[1] === "complete" ? update(task, "complete") :
          save("/tasks/" + task.id, {action:next[1]}, error, task.id), "team-btn primary"));
      } else {
        actions.append(button("View as " + who.name.split(" ")[0], () => switchActor(task.owner, task.id)));
      }
    }
    actions.append(button("Add update", () => update(task, "comment"), "link"));
    card.append(actions, error);
    return card;
  }

  function switchActor(id, focus) {
    actor = id;
    filter = "All";
    render(focus);
  }

  function render(focus) {
    const top = el("div", "", "bar spread");
    top.append(el("h2", "Account team"), button("Refresh team", load, "link"));
    if (actor === "sales") top.append(button("+ New action", () => review(null)));
    top.append(button("Check readiness →", () => { section = "Readiness"; renderSection(); }, "link"));
    top.append(button("Workflows →", () => { section = "Workflows"; renderSection(); }, "link"));
    const lens = el("div", "", "team-lens");
    const picker = select("View as", options(), actor);
    picker.onchange = () => switchActor(picker.value);
    field(lens, "View as", picker);
    lens.append(el("small", "Simulated roles · Local only"));
    const roster = el("details", "", "team-roster");
    roster.append(el("summary", "Team members (" + options().length + ")"));
    for (const [id, m] of Object.entries(data.members)) {
      const row = el("div", "", "bar spread");
      row.append(button(m.name, () => switchActor(id), "link"), el("small", m.role),
        el("small", data.tasks.filter(t => t.owner === id && isOpen(t)).length + " open"));
      roster.append(row);
    }
    panel.replaceChildren(top, lens, roster);
    const assigned = data.tasks;
    const suggestions = data.proposals.filter(p => !assigned.some(t => t.proposal === p.id));
    if (assigned.length) {
      const remaining = assigned.filter(isOpen);
      const summary = el("div", "", "team-summary");
      summary.append(el("strong", remaining.length + " open"), el("span", remaining.filter(t => t.blocked).length + " blocked"),
        el("span", assigned.length - remaining.length + " completed"));
      panel.append(summary, el("p", "Your role · " + member(actor).name + " · " + member(actor).role +
        ". Only the assignee can advance their work.", "note"));
      const filters = el("div", "", "asset-filters");
      const sets = {All:assigned, "My actions":assigned.filter(t => t.owner === actor),
        Blocked:remaining.filter(t => t.blocked), Completed:assigned.filter(t => !isOpen(t))};
      for (const [label, rows] of Object.entries(sets)) {
        const b = button(label + " " + rows.length, () => {filter = label; render();});
        b.setAttribute("aria-pressed", String(label === filter));
        filters.append(b);
      }
      panel.append(filters);
      if (!sets[filter].length) panel.append(el("p", "No matching actions.", "note"));
      for (const t of sets[filter]) panel.append(taskCard(t));
      const log = el("details", "", "team-log");
      log.append(el("summary", "Account activity (" + data.events.length + ")"));
      for (const e of data.events) {
        const entry = el("div");
        entry.append(el("strong", member(e.actor).name + " · " + e.event), el("div", taskById(e.task).title),
          el("small", new Date(e.recorded.replace(" ","T") + "Z").toLocaleString()));
        if (e.note) entry.append(el("p", e.note));
        log.append(entry);
      }
      panel.append(log);
    } else if (actor !== "sales") {
      panel.append(el("p", "No assigned actions yet. Switch to the account executive to review suggestions.", "note"));
    }
    if (actor === "sales" && suggestions.length) {
      panel.append(el("div", "Suggested work · Awaiting your approval", "label"),
        el("p", "Rules suggest owners and sequence. Review each request before assigning.", "note"));
      for (const p of suggestions) panel.append(proposalCard(p));
    }
    if (focusPlan) {
      const suggested = suggestions.find(p => p.id === focusPlan);
      focus = assigned.find(t => t.id === focusPlan || t.proposal === focusPlan)?.id;
      focusPlan = null;
      if (suggested) review(suggested);
    }
    if (focus) {
      const row = byId("work-" + focus);
      row?.focus({preventScroll:true});
      row?.scrollIntoView({block:"nearest"});
    }
  }
  load();
  return panel;
}
