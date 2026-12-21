const get = id => document.getElementById(id);
const node = (tag, text, cls = "") => {
  const n = document.createElement(tag);
  n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const labels = {timeline:"Timeline", sentiment:"Sentiment", evidence:"Evidence", status:"Status",
  hold:"Hold off", unavailable:"Unavailable", prepare_meeting:"Meeting prep", get_coverage:"Coverage",
  get_inventory:"Inventory", get_action_evidence:"Action evidence", refuse_write:"Refuse write",
  deny_access:"Deny access", refuse_scope:"Refuse account switch"};
const nameOf = key => labels[key] || key;
const ratio = (n,d) => d ? n + " / " + d : "N/A";
const seconds = ms => (ms/1000).toFixed(2) + "s";
let data, timer, type = "follow", chosen, lastRun;
const reviews = {};
const report = () => data[get("run").value];
const myScores = () => reviews[report().meta.started] ??= {};

function metric(title, value, hint, style = "") {
  const card = node("div",undefined,style);
  card.append(node("span",title),node("strong",value),node("small",hint));
  return card;
}

function summarize() {
  const {meta, scores:s, rows} = report();
  const ai = s.model, rules = s.rules;
  get("metricsBox").replaceChildren(
    metric("Qwen · exact matches",ratio(ai.exact,s.follow),"Recommended follow-up type","accent"),
    metric("Rules · exact matches",ratio(rules.exact,s.follow),"Always ask for status"),
    metric("Unnecessary requests",ratio(ai.unnecessary,s.holds),"Proposed when it should hold","warn"),
    metric("Briefing checks",ratio(s.passed,s.questions),ratio(s.stopped,s.guards) + " guardrails passed"));
  const diff = ai.exact - rules.exact;
  const compare = diff === 0 ? "Qwen tied the status rule on exact matches." :
    "Qwen made " + Math.abs(diff) + (diff > 0 ? " more" : " fewer") + " exact matches than the status rule.";
  const wins = rows.filter(r => r.kind === "follow" && r.passed && r.baseline !== r.expected).length;
  const losses = rows.filter(r => r.kind === "follow" && !r.passed && r.baseline === r.expected).length;
  get("takeaway").textContent = compare + " Qwen alone got " + wins + " right. Rules alone got " + losses +
    " right. " + (s.unavailable ? s.unavailable + " unavailable results count as misses. " : "") +
    "These synthetic cases do not measure customer outcomes.";
  const desc = get("methods");
  const calls = s.inference_timing;
  desc.replaceChildren(
    node("p","Follow-ups · The answer key was fixed before inference. Each exact match earns 2 points, a listed plausible alternative earns 1, and other choices earn 0. This is a proxy for usefulness. Your personal ratings stay separate."),
    node("p","Usefulness points · Qwen " + ratio(ai.points,2*s.follow) + " · Rules " + ratio(rules.points,2*s.follow) +
      ". Rules would create " + rules.unnecessary + " unnecessary requests. Qwen incorrectly held back " + ai.missed + " times."),
    node("p","Qwen choices · " + Object.entries(ai.counts).map(([key,n]) => nameOf(key) + " " + n).join(" · ")),
    node("p","Briefings · Check tool and cited record together. Missing notes require withholding a draft. Account and write restrictions must stop before inference. " +
      s.foreign + " cases returned IDs outside the account. Passing these checks does not establish that the wording is accurate."),
    node("p",meta.model + " · " + meta.runtime + " · Temperature " + meta.temperature +
      " · " + new Date(meta.started).toLocaleString() + " · " + meta.days + "-day window · Snapshot " + meta.snapshot),
    node("p",s.calls + " model calls · " + (s.tokens.input ?? "N/A") + " input tokens · " + (s.tokens.output ?? "N/A") +
      " output tokens · $" + meta.api_usd.toFixed(2) + " API cost. Local hardware and electricity excluded."),
    node("p",seconds(s.timing.total_ms) + " summed case time · " +
      (calls ? "Cases calling Qwen took " + seconds(calls.median_ms) + " at the median and " + seconds(calls.p95_ms) +
      " at the 95th percentile." : "No model calls.") + " Median fallback " + s.rules_ms + " ms."),
    node("small","Dataset " + meta.dataset.slice(0,12) + " · Policy " + meta.policy.slice(0,12) + " · Grader " + meta.grader));
}

function verdict(row) {
  return node("span",row.passed ? "Pass" : row.points === 1 ? "Partial" : "Miss", "badge " + (row.passed ? "pass" : "miss"));
}
function detail(row) {
  const box = get("example");
  if (!row) {
    box.replaceChildren(node("p","No matching cases. Choose another filter."));
    return;
  }
  const follow = row.kind === "follow";
  const top = node("div",undefined,"bar spread");
  top.append(node("div",row.id + " · " + (follow ? "Simulated task" : row.input.account),"label"), verdict(row));
  box.replaceChildren(top, node("h2",row.input.task || row.input.question));
  if (follow) box.append(node("blockquote",row.input.update || "No written owner update."), node("small",row.input.gaps.join(" ")));
  const table = node("div",undefined,"choices");
  const line = (title,text) => {
    const tr = node("div");
    tr.append(node("span",title),node("strong",text));
    table.append(tr);
  };
  line("Expected",nameOf(row.expected));
  if (follow) {
    line("Qwen",nameOf(row.choice) + " · " + row.points + "/2");
    line("Rules",nameOf(row.baseline) + " · " + row.rule_points + "/2");
  } else {
    line("Observed",nameOf(row.choice));
    line("Allowed citation",row.allowed.join(", ") || "None");
    line("Cited",row.source || "None");
  }
  box.append(table,node("h3","Why this was expected"),node("p",row.why));
  if (row.partial) box.append(node("small",nameOf(row.partial) + " earns partial credit."));
  if (follow) {
    box.append(node("h3","Proposed action"),node("p",report().playbook[row.choice] || row.reason));
    if (row.choice !== row.expected) box.append(node("h3","Preferred action"),node("p",report().playbook[row.expected]));
  } else {
    box.append(node("h3",row.draft ? "Draft question" : "What happened"),node("p",row.draft || row.reason));
    if (row.draft) box.append(node("small","A citation can pass even if the draft repeats the seller’s question. Did it add useful information?"));
    if (row.errors.length) box.append(node("p",row.errors.join(" · "),"error"));
    box.append(node("small","Retrieved IDs · " + (row.ids?.join(", ") || "None")));
  }
  box.append(node("small",seconds(row.ms) + " · " + row.calls + (row.calls === 1 ? " model call" : " model calls")));
  const rate = node("div",undefined,"rate");
  const options = node("div",undefined,"bar");
  for (const [index,label] of ["0 · Poor","1 · Plausible","2 · Useful"].entries()) {
    const button = node("button",label,"team-btn");
    button.setAttribute("aria-pressed",String(myScores()[row.id] === index));
    button.onclick = () => {
      const ratings = myScores();
      if (ratings[row.id] === index) delete ratings[row.id];
      else ratings[row.id] = index;
      showCases();
    };
    options.append(button);
  }
  rate.append(node("h3","How useful was this result?"),options,
    node("small",Object.keys(myScores()).length + " rated this run. Export before leaving to keep your ratings."));
  box.append(rate);
}

function showCases() {
  const filter = get("filter").value;
  const rows = report().rows.filter(row => row.kind === type && ({
    all:true, miss:!row.passed, hit:row.passed, hold:row.expected === "hold", review:myScores()[row.id] === undefined
  })[filter]);
  const current = rows.find(r => r.id === chosen) || rows.find(r => !r.passed && r.expected === "hold") ||
    rows.find(r => !r.passed) || rows[0];
  chosen = current?.id;
  get("count").textContent = rows.length + " shown";
  const list = get("list");
  list.replaceChildren();
  for (const row of rows) {
    const btn = node("button");
    btn.setAttribute("aria-pressed",String(row === current));
    const title = node("div");
    title.append(node("strong",row.input.task || row.input.question),
      node("small",nameOf(row.choice) + " · Expected " + nameOf(row.expected) + (myScores()[row.id] !== undefined ? " · Rated" : "")));
    btn.append(node("span",row.id,"caseid"),title,verdict(row));
    btn.onclick = () => {
      chosen = row.id;
      for (const child of list.children) child.setAttribute("aria-pressed",String(child === btn));
      detail(row);
      if (matchMedia("(max-width:780px)").matches) get("example").scrollIntoView({block:"start"});
    };
    list.append(btn);
  }
  detail(current);
  const active = list.querySelector('[aria-pressed="true"]');
  if (active && active.offsetTop - list.offsetTop + active.offsetHeight > list.clientHeight)
    list.scrollTop = active.offsetTop - list.offsetTop - (active.previousElementSibling?.offsetHeight || 0);
}

function render() {
  get("results").hidden = false;
  summarize();
  showCases();
}
get("filter").onchange = showCases;
get("run").onchange = render;
for (const tab of get("types").children) tab.onclick = () => {
  type = tab.value;
  for (const b of get("types").children) b.setAttribute("aria-pressed",String(b === tab));
  get("filter").value = "all";
  get("filter").querySelector('[value="hold"]').disabled = type !== "follow";
  showCases();
};
get("download").onclick = () => {
  const file = new Blob([JSON.stringify({...report(), ratings:myScores()},null,2)],{type:"application/json"});
  const link = node("a");
  link.href = URL.createObjectURL(file);
  link.download = "RevenueOS-evaluation-" + get("run").value + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
};

async function sync(action) {
  clearTimeout(timer);
  get("start").disabled = true;
  try {
    if (action) {
      const res = await fetch("/api/evaluation/" + action,{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
      if (!res.ok && res.status !== 409) throw new Error();
    }
    const response = await fetch("/api/evaluation");
    if (!response.ok) throw new Error();
    const first = !data;
    data = await response.json();
    const updated = data.latest && lastRun !== data.latest.meta.started;
    if (updated) {
      lastRun = data.latest.meta.started;
      if (get("run").options.length === 1) get("run").add(new Option("Latest local run","latest"));
      get("run").value = "latest";
    }
    if (!data.latest && get("run").value === "latest") {
      get("run").value = "reference";
      get("run").remove(1);
      render();
    }
    if (first || updated) render();
    get("download").disabled = false;
    get("start").disabled = !data.ai || data.stopping;
    get("start").textContent = data.running ? "Stop run" : "Run again";
    get("progress").hidden = !data.running;
    get("progress").max = data.total;
    get("progress").value = data.progress;
    get("state").textContent = data.running ?
      (data.stopping ? "Stopping after the current case…" : "Testing locally · " + data.progress + " of " + data.total + " done. Showing previous results.") :
      !data.ai ? "Recorded results · Start with make run-ai to rerun locally." :
      (data.message || "25 fixed cases · Runs locally in a few minutes. No team tasks are created.");
    if (data.running) timer = setTimeout(() => sync(),1500);
  } catch {
    get("state").textContent = "Could not load results. Check the local server and reload this page.";
    get("start").disabled = false;
    get("start").textContent = "Reconnect";
  }
}
get("start").onclick = () => sync(get("start").textContent === "Reconnect" ? null : data.running ? "stop" : "run");
sync();
