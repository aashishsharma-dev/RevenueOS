// Browser-only portfolio adapter. No server requests, storage or accounts.
async function getJSON(url) {
  if (url === "/api/accounts") return portfolio.accounts;
  const path = new URL(url,location.origin);
  const key = path.pathname.split("/")[3];
  const item = portfolio[key];
  if (path.pathname.endsWith("/overview")) return item.overview;
  const days = Number(path.searchParams.get("days"));
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new Error("Invalid renewal window");
  const base = item.annual;
  const cutoff = new Date(base.as_of + "T00:00:00Z");
  cutoff.setUTCDate(cutoff.getUTCDate()+days);
  const through = cutoff.toISOString().slice(0,10);
  const contracts = base.contracts.filter(c => c.ends_on <= through);
  return {...base, days, through, contracts, total_annual_cents:contracts.reduce((sum,c)=>sum+c.annual_cents,0)};
}
function showRaw(data) {
  const link = byId("raw");
  if (link.href.startsWith("blob:")) URL.revokeObjectURL(link.href);
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  link.download = data.account.id + "-renewals.json";
  link.textContent = "Download JSON";
}
function setupIntro() {
  const key = overview.account.id;
  const stories = {
    "A-101":["Would you pitch a $250K upgrade during an outage?","Review the customer history, test a team handoff and see where the AI got it wrong."],
    "A-102":["Does $1,800 in unbilled work mean lost revenue?","Check the service record and ask Finance to verify credits or waivers."],
    "A-103":["What if the last meeting has no notes?","Check what you can verify and what needs a follow-up before the next call."]
  };
  [byId("story").textContent,byId("context").textContent] = stories[key];
  byId("tour").textContent = key === "A-101" ? "Start guided tour →" : "Review action plan →";
  byId("tour").onclick = () => {
    if (key === "A-101") demoStep(0);
    else {section = "Action plan"; renderSection(); byId("plan").scrollIntoView({block:"start"});}
  };
  byId("handoff").onclick = () => openHandoff();
}
function openHandoff(id) {
  section = "Team handoff";
  renderSection(id);
  byId("handoffView").scrollIntoView({block:"start"});
}

const simulated = new Map();
function handoff(account, id) {
  const key = account.account.id;
  const plans = portfolio[key].plans;
  const plan = plans.find(p => p.id === id) || plans[0];
  const first = plan.items[0];
  const owner = portfolio.names[first.owner];
  const service = plan.id === "task-service";
  const stateKey = key + "/" + plan.id;
  const log = simulated.get(stateKey) || ["Proposed"];
  const state = log.at(-1);
  const panel = el("section","","panel handoff");
  panel.id = "handoffView";
  const button = (label, click, cls="team-btn") => {
    const b = el("button",label,cls);
    b.onclick = click;
    return b;
  };
  function decide(next) {
    simulated.set(stateKey,next ? [...log,next] : ["Proposed"]);
    openHandoff(plan.id);
  }
  panel.append(el("div","Team handoff · Simulation","label"),el("h2","Is the account ready for a meeting?"),
    el("p",service ? "At risk · Two open escalations take priority. Sales needs a recovery update from Support before discussing expansion." :
      key === "A-102" ? "Needs review · Confirm billing and contract evidence before making commitments." :
      "Needs review · Ask the organizer for the missing meeting notes and verify installation."),
    el("p","Try approving or rejecting a proposed task. Nothing is sent or saved. Reload to reset the simulation.","note"));
  const pick = el("select");
  pick.setAttribute("aria-label","Proposed handoff");
  for (const p of plans) pick.add(new Option(p.name,p.id));
  pick.value = plan.id;
  pick.onchange = () => openHandoff(pick.value);
  panel.append(pick,el("h3","Account evidence"),el("p",plan.context),
    sourceLink(plan.section,{id:plan.source,title:plan.name}));
  const card = el("div","","team-task");
  const top = el("div","","bar spread");
  top.append(el("span",service ? "Recorded Qwen choice · F01" : "Rules · Suggested task","label"), el("strong",state));
  card.append(top,el("h3",first.title),el("small",owner + " · " + first.priority + " · Due " + dateLabel(first.due)));
  if (service) {
    const example = portfolio.example;
    card.append(el("p","Sample Support update"),el("blockquote",example.input.update),
      el("p","Qwen chose “" + example.choice + "”. The playbook supplies the question."),
      el("blockquote",portfolio.timeline));
  } else card.append(el("blockquote",first.request));
  const actions = el("div","","bar wf-actions");
  if (state === "Proposed") actions.append(button("Approve proposal",()=>decide("Approved"),"team-btn primary"));
  if (state === "Approved") {
    card.append(el("p","Approved. No task has been created yet."));
    actions.append(button("Simulate execution",()=>decide("Executed"),"team-btn primary"));
  }
  if (["Proposed","Approved"].includes(state)) actions.append(button("Reject",()=>decide("Rejected")));
  else {
    card.append(el("p", state === "Rejected" ? "Stopped. No assignment was created." :
      "One simulated task assigned to " + owner + ". Customer records are unchanged.","closed"));
    actions.append(button("Reset simulation",()=>decide(null)));
  }
  card.append(actions);
  panel.append(card,el("h3","Decision history"));
  log.forEach((step,i)=>panel.append(el("div",(i+1) + " · " + step,"step")));
  if (service) {
    panel.append(el("h3","What if the customer had already signed off?"),
      el("p","Qwen still asked for a timeline in test F05. Would you approve that follow-up?"));
  }
  const link = el("a","Explore all 25 evaluation cases →");
  link.href = "./evaluation.html";
  panel.append(link);
  return panel;
}

function resetCopilot() {
  const log = byId("messages");
  log.replaceChildren(el("div",localAI ? "Recorded examples" : "Suggested next steps","label"));
  const message = el("div","","reply");
  log.append(message);
  byId("query").value = "";
  if (!localAI) showReply(message,actionsFor(overview,report).slice(0,2));
  else showReply(message,[["Explore a saved Qwen response","Select a test question below to inspect the tool and cited evidence from the recorded 90-day run."]]);
  log.scrollTop = 0;
}
async function askModel(question,a,renewals,message) {
  const row = portfolio.replay.find(r => r.input.account === a.account.id && r.input.question === question);
  if (!row) { message.textContent = "Choose a recorded question for this account."; return; }
  const sectionKey = row.source?.startsWith("S-") ? "cases" : {prepare_meeting:"cases",get_inventory:"assets",get_coverage:"coverage",get_action_evidence:"plan"}[row.choice];
  const entries = [["Qwen replay · " + row.id, row.draft || row.reason, sectionKey, row.source ? [{id:row.source}]:[]],
    ["Tool selected",row.choice],["Review note",row.why]];
  showReply(message,entries);
  const link = el("a","View the evaluation →");
  link.href = "./evaluation.html";
  message.append(link);
}
function setMode(useAI) {
  localAI = useAI;
  byId("aiMode").setAttribute("aria-pressed", String(useAI));
  byId("rulesMode").setAttribute("aria-pressed", String(!useAI));
  byId("modeNote").textContent = useAI ? "Recorded Qwen 2.5 examples · No live generation" : "Rules run in your browser · Use sample data only";
  byId("ask").hidden = useAI;
  const examples = useAI ? portfolio.replay.filter(r=>r.input.account===picker.value).map(r=>r.input.question) :
    ["Brief me","Show my plan","What’s installed?","Why did coverage lapse?","Can I pitch expansion?","Last meeting","Who makes decisions?","Review follow-ups"];
  byId("questions").replaceChildren();
  for (const question of examples) {
    const b = el("button",question);
    b.onclick = () => ask(question);
    byId("questions").append(b);
  }
  if (overview) resetCopilot();
}
