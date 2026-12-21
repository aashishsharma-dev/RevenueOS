// The tour stays on Springfield even if someone explores a different account.
const city = portfolio["A-101"];
const servicePlan = city.plans.find(p => p.id === "task-service");
const serviceKey = "A-101/" + servicePlan.id;
const serviceHistory = () => simulated.get(serviceKey) || ["Proposed"];
const pending = () => ["Proposed", "Approved"].includes(serviceHistory().at(-1));
const tourSteps = [
  ["Last meeting", "Account brief", briefScene],
  ["Renewals & deals", "Commercial dashboard", commercialScene],
  ["Open cases", "Support risk", supportScene],
  ["Team updates", "Meeting readiness", teamScene],
  ["AI suggestion", "Recorded Qwen 2.5 · F01", aiScene],
  ["Your decision", "Approval simulation", decisionScene],
  ["Where AI missed", "Evaluation · Separate test F05", evaluationScene]
];

function block(cls, ...nodes) {
  const box = el("div", "", cls);
  box.append(...nodes);
  return box;
}
function control(label, action, cls = "quiet") {
  const button = el("button", label, cls);
  button.onclick = action;
  return button;
}
function title(text) {
  const heading = el("h2", text);
  heading.id = "sceneTitle";
  heading.tabIndex = -1;
  return heading;
}
function eyebrow(text) { return el("div", text, "eyebrow"); }
function note(symbol, label, text) {
  return block("callout", icon(symbol), block("", el("strong", label), el("p", text)));
}
function briefScene() {
  const a = city.overview;
  const m = a.meetings[0];
  return [
    block("cityscape", eyebrow("Customer account  /  " + a.account.id), title(a.account.name),
      el("p", a.account.location), block("risk-tag", icon("alert"), "Upgrade on hold")),
    block("memo", block("bar spread", eyebrow("Last meeting"), el("small", dateLabel(m.held_on))),
      el("h3", m.topic), el("p", m.notes)),
    note("file", "What you promised", m.follow_up)
  ];
}
function commercialScene() {
  const cutoff = new Date(city.annual.as_of + "T00:00:00Z");
  cutoff.setUTCDate(cutoff.getUTCDate() + 90);
  const contracts = city.annual.contracts.filter(c => c.ends_on <= cutoff.toISOString().slice(0,10));
  const deals = city.overview.pipeline;
  function ledger(label, rows, amount, description) {
    const total = rows.reduce((sum,r) => sum + r[amount], 0);
    const graph = block("segments");
    graph.setAttribute("aria-hidden","true");
    const panel = block("ledger", eyebrow(label), el("strong",money(total)), graph);
    for (const row of rows) {
      const segment = el("span");
      segment.style.flexGrow = row[amount] / total;
      graph.append(segment);
      panel.append(block("line-item",el("b",row.service || row.name),
        el("strong",money(row[amount])),el("small",description(row))));
    }
    return panel;
  }
  return [title("What’s on the table?"),
    block("pair",ledger("Renewals · Next 90 days",contracts,"annual_cents",c => "Expires " + dateLabel(c.ends_on)),
      ledger("Open pipeline · All dates",deals,"amount_cents",d => d.stage + " · " + dateLabel(d.expected_close))),
    note("trend","Keep the two conversations separate","Procurement wants a renewal quote. The fleet upgrade is still a proposal, and the open cases could change the agenda.")];
}
function supportScene() {
  return [title("An outage changes the agenda"),
    block("incidents",...city.overview.cases.map(c =>
      block("incident", block("bar", icon("alert"),el("strong", c.severity), el("code", c.id)),
        el("h3",c.subject),el("p",c.status + " · Opened " + dateLabel(c.opened_on))))),
    note("alert","Waiting on Support","The city asked for a recovery timeline. The case status alone doesn’t tell you when they’ll hear back.")];
}
function teamScene() {
  const roles = ["Support","Customer Success","Sales · You"];
  const updates = [portfolio.example.input.update,
    "Waiting for Support before checking whether the customer is satisfied.",
    "Keep the upgrade off the agenda until recovery and customer sentiment are clear."];
  const rows = servicePlan.items.map((item,i) => {
    const name = portfolio.names[item.owner];
    return block("teammate", el("span",name.split(" ").map(n=>n[0]).join(""),"initials"),
      block("",block("bar",el("strong", roles[i]),el("small",name)),
        el("p",updates[i])),el("b",["Update received","Waiting on Support","Pitch on hold"][i]));
  });
  return [title("Who’s waiting on whom?"),
    el("p","Sample Support update and team dependencies for this meeting.","sub"),
    block("team-chain",...rows),
    note("date","Ready for a service check-in","Ask for an update date before discussing the upgrade. You can still review the renewal quote.")];
}
function aiScene() {
  return [title("Ask when the city will hear back"),
    block("ai-card",block("bar",icon("spark"),eyebrow("Qwen chose a timeline check")),
      el("blockquote",portfolio.timeline),
      el("p","The model picked a follow-up type. The team’s playbook supplied the wording.")),
    block("evidence",eyebrow("Evidence behind the request"),
      el("p",portfolio.example.input.update),el("small","Support update · Recorded test F01")),
    note("file","Human review","Qwen can suggest a question. Only you can approve and assign the task to Support.")];
}
function decisionScene() {
  const history = serviceHistory();
  const state = history.at(-1);
  const first = servicePlan.items[0];
  const labels = {
    Proposed:["Your approval is needed","Approve this internal request?","Review the question and owner. Support won’t get this task until you approve and assign it."],
    Approved:["Approved · One step left","Ready to assign this task?","Approval alone doesn’t assign the task. Simulate sending it to Support or reject it."],
    Executed:["Assigned in this simulation","Support owns the next update","Your part is done. The outage is still open. No real task or message was sent."],
    Rejected:["Stopped by you","No task was assigned","The recovery question is still open. No message was sent."]
  };
  const [status,heading,explain] = labels[state];
  const controls = block("choices");
  function change(next) {
    simulated.set(serviceKey,next ? [...history,next] : ["Proposed"]);
    renderPrep(5, true);
  }
  if (pending()) {
    controls.append(state === "Proposed" ?
      control("Approve proposal",()=>change("Approved"),"go") :
      control("Simulate execution",()=>change("Executed"),"go"),
      control("Reject",()=>change("Rejected"),"decline"));
  } else controls.append(control("Reset simulation",()=>change(null)));
  return [block("decision-status" + (pending() ? "" : " finished"),icon(pending() ? "alert" : "file"),status),
    title(heading),el("p",explain,"sub"),
    block("task-preview",eyebrow("Internal task · " + first.priority),
      el("h3",first.title), el("p",portfolio.timeline),
      block("bar",el("strong",portfolio.names[first.owner] + " · Support"),el("small","Due " + dateLabel(first.due)))),
    controls,el("p","Decision history  ·  " + history.join(" → "),"history")];
}
function evaluationScene() {
  const row = portfolio.counterexample;
  const scores = portfolio.scores;
  const full = el("a","See all 25 tests ↗");
  full.href = "./evaluation.html";
  full.target = "_blank";
  full.rel = "noopener";
  return [title("Sometimes the right move is to stop"),
    block("evidence",eyebrow("Different situation · Customer signed off"),el("p",row.input.update)),
    block("pair",block("verdict miss",eyebrow("Qwen · Unnecessary follow-up"),el("h3","Ask for a timeline"),el("p",portfolio.timeline)),
      block("verdict hit",eyebrow("Expected · No new task"),el("h3","Hold off"),el("p",row.why))),
    el("p","Qwen suggested extra work in " + scores.model.unnecessary + " of " + scores.holds +
       " tests where I expected it to hold off. That’s why a person reviews each proposal.","takeaway"),
    block("bar spread",full, control("Restart tour",()=>{ simulated.delete(serviceKey); goPrep(0); }))];
}

function goPrep(index) { location.hash = "prep/" + (index+1); }
function renderPrep(index, keepPosition = false) {
  const here = tourSteps[index];
  const state = serviceHistory().at(-1);
  const inbox = byId("inbox");
  inbox.className = pending() ? "waiting" : "settled";
  inbox.textContent = {Proposed:"1 approval needed", Approved:"1 task ready to assign",
    Rejected:"Request rejected",Executed:"Assigned to Support"}[state] + " →";
  inbox.onclick = () => index === 5 ? byId("sceneTitle").focus() : goPrep(5);
  for (const [i,li] of Array.from(byId("steps").children).entries()) {
    const button = li.firstChild;
    button.setAttribute("aria-current",i === index ? "step" : "false");
    button.classList.toggle("needs-you",i === 5 && pending());
    if (i === 5) button.lastChild.textContent = pending() ? "Your decision" : "Your decision ✓";
  }
  byId("stepPicker").value = index;
  byId("progressBar").style.width = (index+1)*100/tourSteps.length + "%";
  byId("position").textContent = (index+1) + " / " + tourSteps.length;
  const stage = byId("scene");
  stage.dataset.step = index + 1;
  stage.replaceChildren(eyebrow(here[1]),...here[2]());
  const prev = byId("backStep");
  prev.disabled = !index;
  prev.onclick = () => goPrep(index-1);
  const next = byId("nextStep");
  next.hidden = index === 5 && pending();
  next.textContent = (index === 6 ? "Open Account 360" : tourSteps[index+1][0]) + " →";
  next.onclick = () => {
    if (index !== 6) return goPrep(index+1);
    picker.value = "A-101";
    section = "Overview";
    refresh();
    location.hash = "account";
  };
  if (!keepPosition) window.scrollTo(0,0);
  byId("sceneTitle").focus({preventScroll:true});
  if (keepPosition) stage.scrollIntoView({block:"nearest"});
}
function initPrep() {
  byId("asOf").textContent = dateLabel(city.annual.as_of);
  tourSteps.forEach(([name],i) => {
    const li = el("li");
    const b = control("",()=>goPrep(i),"");
    b.append(el("span",i+1),el("strong",name));
    li.append(b);
    byId("steps").append(li);
    byId("stepPicker").add(new Option((i+1) + " of 7 · " + name,i));
  });
  byId("stepPicker").onchange = e => goPrep(Number(e.target.value));
  let resume = 0;
  function route() {
    const match = /^#prep\/([1-7])$/.exec(location.hash);
    const desk = location.hash === "#account" || (!location.hash &&
      ["ai","readiness","workflows"].includes(new URLSearchParams(location.search).get("demo")));
    byId("desk").hidden = !desk;
    byId("prep").hidden = desk;
    byId("accountLink").setAttribute("aria-current",desk ? "page" : "false");
    byId("prepLink").setAttribute("aria-current",desk ? "false" : "page");
    document.title = (desk ? "Account 360" : "Meeting prep") + " · RevenueOS";
    if (!desk) {
      if (match) resume = Number(match[1])-1;
      else if (!location.hash) resume = 0;
      renderPrep(resume);
    } else {
      if (overview) {
        setupIntro();
        if (section === "Team handoff") renderSection(servicePlan.id);
      }
      window.scrollTo(0,0);
    }
  }
  window.addEventListener("hashchange",route);
  route();
}
