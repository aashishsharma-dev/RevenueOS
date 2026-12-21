const byId = id => document.getElementById(id);
const picker = byId("account");
const buttons = document.querySelectorAll("#windows button");
const dateLabel = iso => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
  month: "short", year: "numeric", day: "numeric", timeZone: "UTC"
});
const money = cents => (cents / 100).toLocaleString("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: cents % 100 ? 2 : 0
});
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
let days = 90;
let revision = 0;
let overview, report;
let section = "Overview";

async function getJSON(url) {
  const result = await fetch(url);
  if (!result.ok) throw new Error("Request failed");
  return result.json();
}

// Use text nodes for all record fields and questions.
function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#" + name);
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.append(use);
  return svg;
}

function contractRow(row) {
  const details = el("details");
  const summary = el("summary");
  for (const [label, value] of [[row.id, row.service], ["Expires", dateLabel(row.ends_on)],
                                ["Annual fee", money(row.annual_cents)]]) {
    const field = el("span");
    field.append(el("em", label), value);
    summary.append(field);
  }
  summary.append(icon("down"));
  details.append(summary, el("p", "Meridian contracts · " + row.status + " · Started " +
    dateLabel(row.starts_on) + " · Updated " + dateLabel(row.updated_on)));
  return details;
}

function renderRenewals(data, url) {
  const rows = data.contracts;
  byId("total").textContent = money(data.total_annual_cents);
  byId("range").textContent = dateLabel(data.as_of) + " – " + dateLabel(data.through);
  byId("next").textContent = rows.length ? dateLabel(rows[0].ends_on) : "None in range";
  byId("service").textContent = rows.length ? rows[0].service : "Try a longer window";
  byId("count").textContent = plural(rows.length, "contract");
  byId("rows").replaceChildren(...rows.map(contractRow));
  byId("raw").href = url;
}

const labels = {
  plan: "Action plan", assets: "Assets", coverage: "Coverage", purchases: "Purchase history", active: "Active contracts", pipeline: "Open opportunities",
  cases: "Open escalations", people: "Key stakeholders", meetings: "Meeting history"
};
const sections = {
  Overview: ["meetings"], "Action plan": ["plan"], "Account team": [], Readiness: [], Workflows: [], Assets: ["assets"], Coverage: ["coverage"], Expansion: [], Commercial: ["pipeline", "active", "purchases"],
  Support: ["cases"], People: ["people"], Meetings: ["meetings"]
};

function openSource(key, id) {
  section = Object.keys(sections).find(tab => tab !== "Overview" && sections[tab].includes(key));
  renderSection(id);
  const target = byId(id || key);
  target.classList.add("highlight");
  (target.matches("details") ? target.querySelector("summary") : target).focus({preventScroll:true});
  target.scrollIntoView({block:"nearest"});
}

function sourceLink(key, row) {
  const link = el("button", (key === "plan" ? "View action" : row.id) + " ↗", "source");
  link.title = key === "plan" ? row.title : "Show " + labels[key].toLowerCase() + " record " + row.id;
  link.onclick = () => openSource(key, row.id);
  return link;
}

function renderMetrics(a) {
  const critical = a.cases.filter(c => c.severity === "Critical").length;
  const items = [
    ["purchases", "box", "Past purchases", money(a.purchased_cents), plural(a.purchases.length, "fulfilled order")],
    ["active", "file", "Active annual fees", money(a.active_cents), plural(a.active.length, "active contract")],
    ["pipeline", "trend", "Open pipeline", money(a.pipeline_cents), plural(a.pipeline.length, "open deal")],
    ["cases", "alert", "Open escalations", a.cases.length, critical ? critical + " critical" : "No critical cases"]
  ];
  byId("metrics").replaceChildren(...items.map(([key, symbol, label, value, detail]) => {
    const button = el("button", "", "metric " + key);
    const top = el("span", "", "bar");
    top.append(icon(symbol), label, icon("right"));
    button.append(top, el("b", value), el("small", detail, key === "cases" && critical ? "danger" : ""));
    button.onclick = () => openSource(key);
    return button;
  }));
}

function record(key, r) {
  const item = el("article");
  item.id = r.id;
  item.tabIndex = -1;
  const name = r.topic || r.service || r.name || r.product || r.subject;
  const header = el("div", "", "bar spread");
  header.append(el("h3", name), el("b", key === "meetings" ? dateLabel(r.held_on) :
    key === "cases" ? r.severity : key === "people" ? r.buying_role : money(r.amount_cents ?? r.annual_cents),
    r.severity === "Critical" ? "danger" : ""));
  const meta = {
    active: () => "Annual fee · Expires " + dateLabel(r.ends_on),
    purchases: () => "Fulfilled " + dateLabel(r.fulfilled_on),
    pipeline: () => r.stage + " · Expected close " + dateLabel(r.expected_close),
    cases: () => r.status + " · Opened " + dateLabel(r.opened_on),
    people: () => r.title, meetings: () => "Meeting"
  };
  item.append(header, el("small", r.id + " · " + meta[key]()));
  if (key === "purchases") {
    const units = overview.inventory.assets.filter(a => a.purchase_id === r.id);
    for (const a of units) item.append(sourceLink("assets", a));
  }
  if (key === "meetings") {
    item.append(el("p", r.notes || "Meeting notes are unavailable."));
    if (r.follow_up) {
      const follow = el("p", "", "follow");
      follow.append(el("strong", "Follow-up  "), r.follow_up);
      item.append(follow);
    }
  }
  return item;
}

function recordList(key) {
  const box = el("section", "", "panel list");
  box.id = key;
  box.tabIndex = -1;
  const heading = el("div", "", "bar spread");
  const latest = section === "Overview";
  heading.append(el("h2", latest ? "Last meeting" : labels[key]));
  if (latest) {
    const link = el("button", "All meetings →", "link");
    link.onclick = () => openSource("meetings");
    heading.append(link);
  }
  box.append(heading);
  const rows = latest ? overview[key].slice(0, 1) : overview[key];
  if (!rows.length) box.append(el("p", "No matching records in this snapshot.", "note"));
  for (const row of rows) box.append(record(key, row));
  return box;
}

function renderSection(focusId) {
  byId("demo").replaceChildren();
  byId("demo").classList.remove("playing");
  byId("reviewEntry").classList.remove("demo-focus");
  for (const tab of byId("tabs").children)
    tab.setAttribute("aria-pressed", String(tab.textContent === section));
  byId("renewal").hidden = section !== "Overview";
  byId("reviewEntry").replaceChildren(...(section === "Overview" ? [reviewEntry()] : []));
  if (section === "Action plan") {
    byId("content").replaceChildren(planPanel(overview, report));
  } else if (section === "Account team") {
    byId("content").replaceChildren(teamPanel(overview, focusId));
  } else if (section === "Readiness") {
    byId("content").replaceChildren(readinessPanel(overview, focusId === "analyze"));
  } else if (section === "Workflows") {
    byId("content").replaceChildren(workflowPanel(overview, focusId));
  } else if (section === "Assets") {
    byId("content").replaceChildren(assetPanel(overview.inventory, focusId));
  } else if (section === "Coverage") {
    byId("content").replaceChildren(coveragePanel(overview, focusId));
  } else if (section === "Expansion") {
    byId("content").replaceChildren(reviewPanel(overview, report));
  } else {
    byId("content").replaceChildren(...sections[section].map(recordList));
  }
}

async function refresh() {
  const current = ++revision;
  const base = "/api/accounts/" + encodeURIComponent(picker.value);
  const url = base + "/renewals?days=" + days;
  byId("report").hidden = true;
  byId("retry").hidden = true;
  byId("identity").textContent = "";
  byId("name").textContent = picker.selectedOptions[0].text;
  byId("status").textContent = "Checking account records…";
  byId("messages").replaceChildren();
  byId("query").value = "";
  try {
    const [accountData, data] = await Promise.all([getJSON(base + "/overview"), getJSON(url)]);
    if (current !== revision) return;
    overview = accountData;
    report = data;
    byId("identity").textContent = data.account.location + " · " + data.account.id;
    byId("snapshot").replaceChildren(icon("date"), "As of " + dateLabel(data.as_of));
    renderMetrics(overview);
    renderRenewals(data, url);
    renderSection();
    byId("status").textContent = "";
    byId("report").hidden = false;
    resetCopilot();
  } catch {
    if (current === revision) {
      byId("report").hidden = true;
      byId("status").textContent = "Could not load this account. Check the local server and retry.";
      byId("retry").hidden = false;
    }
  }
}

async function init() {
  byId("retry").onclick = () => location.reload();
  try {
    const accounts = await getJSON("/api/accounts");
    if (!accounts.length) {
      byId("status").textContent = "No accounts assigned.";
      return;
    }
    for (const account of accounts) picker.add(new Option(account.name, account.id));
    picker.disabled = false;
    picker.onchange = () => { section = "Overview"; refresh(); };
    for (const button of buttons) button.onclick = () => {
      if (days === Number(button.value)) return;
      days = Number(button.value);
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
      refresh();
    };
    for (const name of Object.keys(sections)) {
      const tab = el("button", name);
      tab.onclick = () => { section = name; renderSection(); };
      byId("tabs").append(tab);
    }
    byId("retry").onclick = refresh;
    byId("jump").onclick = () => byId("query").focus();
    initCopilot();
    const tour = new URLSearchParams(location.search).get("demo") === "springfield" &&
      accounts.some(a => a.id === "A-101");
    if (new URLSearchParams(location.search).get("demo") === "team") section = "Account team";
    if (new URLSearchParams(location.search).get("demo") === "readiness") section = "Readiness";
    if (new URLSearchParams(location.search).get("demo") === "workflows") section = "Workflows";
    if (tour) picker.value = "A-101";
    await refresh();
    if (tour && !byId("report").hidden && picker.value === "A-101") demoStep(0);
  } catch {
    byId("status").textContent = "Could not load accounts. Check the server and retry.";
    byId("retry").hidden = false;
  }
}
init();
