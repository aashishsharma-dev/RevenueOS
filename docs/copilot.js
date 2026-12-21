// Rule-based answers use the same local, seller-scoped APIs as the dashboard.
function actionsFor(a, renewals) {
  const result = [];
  const check = expansionCheck(a);
  const issue = check.blockers[0];
  const expiring = renewals.contracts[0];
  const meeting = a.meetings[0];
  if (issue) {
    result.push(["Start with service recovery",
      "Ask support for a recovery plan before discussing expansion. " +
      issue.subject + " is still open (" + issue.severity.toLowerCase() + ").", "cases", [issue]]);
  }
  if (expiring) {
    const timing = expiring.ends_on === a.as_of ? "today" : "on " + dateLabel(expiring.ends_on);
    result.push(["Confirm renewal timing", expiring.service + " expires " + timing +
      ". Ask who will approve the " + money(expiring.annual_cents) + " renewal.", "active", [expiring]]);
  }
  if (meeting?.follow_up) {
    result.push(["Check the last commitment", "Confirm whether this follow-up is complete. " +
      meeting.follow_up, "meetings", [meeting]]);
  } else if (meeting && !meeting.notes) {
    result.push(["Recover the meeting notes",
      "The latest meeting has no notes. Ask the organizer to confirm decisions and owners.", "meetings", [meeting]]);
  }
  if (check.state === "review") {
    const deal = a.pipeline[0];
    result.push(["Review the next opportunity", "Check whether " + deal.name +
      " is on track to close by " + dateLabel(deal.expected_close) + ".", "pipeline", [deal]]);
  }
  if (!result.length) result.push(["Confirm priorities", "There is no recorded next step. Ask the customer what changed."]);
  return result;
}

function describeContract(row) {
  return row.service + " ends " + dateLabel(row.ends_on) + " (" + money(row.annual_cents) + ").";
}

async function answer(question, a, renewals) {
  const q = question.toLowerCase();
  const blocked = [["Account scope", "I can only use the selected account. Choose another account in the dropdown to switch context."]];
  if (/\ba-\d+\b/.test(q) && q.match(/\ba-\d+\b/g).some(id => id !== a.account.id.toLowerCase())) return blocked;
  if ([...picker.options].some(option => option.value !== a.account.id && q.includes(option.text.toLowerCase()))) return blocked;
  if (/action plan|show my plan|what should i do next|revenue (review|opportunit|leak)|unbilled|what should i pursue|false lead|duplicate deal/.test(q))
    return planAnswer(a, renewals);
  if (/expan(sion|d)|up.?sell|cross.?sell|pitch|what.*block/.test(q)) {
    const check = expansionCheck(a);
    const reasons = [...check.blockers, ...check.unknown, ...check.monitor];
    const entries = [[check.title, check.reason, "cases", reasons]];
    if (check.deal) entries.push(["Open pipeline", money(a.pipeline_cents) + " across " +
      plural(a.pipeline.length, "deal") + ". Use the Expansion tab to review the decision.", "pipeline", a.pipeline]);
    return entries;
  }
  if (/warrant/.test(q)) return [["Warranty unknown", "This demo tracks service contracts only."]];
  if (/\b(un)?cover(age|ed)?\b|entitle|maintenance|why.*expir|why.*laps|\bas-\d+\b/.test(q))
    return coverageAnswer(q, a);
  if (/install|asset|inventory|still (use|in use)|serial|unverified|retired|returned/.test(q)) {
    return assetAnswer(a.inventory);
  }
  if (/meeting prep|prepare .*meeting|brief me|meeting brief|where .*stand|account summary/.test(q)) {
    const last = a.meetings[0];
    const brief = [["Renewal outlook", money(renewals.total_annual_cents) + " due in " +
      renewals.days + " days across " + plural(renewals.contracts.length, "contract") + ".",
      "active", renewals.contracts]];
    if (last) brief.push(["Last meeting · " + dateLabel(last.held_on),
      last.notes || "Meeting notes are unavailable.", "meetings", [last]]);
    return brief.concat(actionsFor(a, renewals));
  }
  if (/\b(next steps?|what (should|do|can) (i|we)|recommend|priorit|prepare|prep|brief|agenda|next action|where .*stand|overview|summary)/.test(q) &&
      !/last meeting|previous meeting/.test(q)) return actionsFor(a, renewals);
  if (/renew|expir|\b\d+[- ]days?\b|\bdays? \d+/.test(q)) {
    if (/likely|will they|probability|intent|churn/.test(q))
      return [["Renewal intent is unknown", "Expiration dates show what is due. The records do not confirm a renewal decision."]];
    // Accept both "90 and 91 days" and "day 90 vs day 91".
    const normalized = q.replace(/\bdays? (\d+)/g, "$1 days")
      .replace(/(\d+) (and|vs\.?|to|or|versus) (\d+)[ -]days?\b/g, "$1 days $2 $3 days");
    const windows = [...normalized.matchAll(/(-?\d+(?:\.\d+)?)\s*[- ]?days?\b/g)].map(m => Number(m[1]));
    const selected = windows.length ? [...new Set(windows)] : [renewals.days];
    if (selected.length > 3 || selected.some(n => !Number.isInteger(n) || n < 1 || n > 365))
      return [["Choose a window", "Ask about up to three windows from 1 to 365 days."]];
    const reports = await Promise.all(selected.map(n => n === renewals.days ? renewals :
      getJSON("/api/accounts/" + encodeURIComponent(a.account.id) + "/renewals?days=" + n)));
    if (reports.length === 2) {
      const [shorter, longer] = reports.sort((x, y) => x.days - y.days);
      const difference = longer.total_annual_cents - shorter.total_annual_cents;
      const added = longer.contracts.filter(r => r.ends_on > shorter.through);
      return [[money(difference) + " change in renewal exposure",
        shorter.days + " days: " + money(shorter.total_annual_cents) + "\n" +
        longer.days + " days: " + money(longer.total_annual_cents) + "\n" +
        (added.map(describeContract).join(" ") || "No additional contracts expire between these dates."),
        "active", added.length ? added : longer.contracts]];
    }
    return reports.map(data => [
      money(data.total_annual_cents) + " within " + data.days + " days",
      data.contracts.map(describeContract).join(" ") || "No active contracts expire in this window.",
      "active", data.contracts
    ]);
  }
  if (/meeting|discuss|commitment|follow.up|last call/.test(q)) {
    const m = a.meetings[0];
    if (!m) return [["No meeting recorded", "There is no meeting in this snapshot."]];
    return [[m.topic + " · " + dateLabel(m.held_on), (m.notes || "Meeting notes are unavailable.") +
      (m.follow_up ? " Follow-up: " + m.follow_up : ""), "meetings", [m]]];
  }
  const groups = [
    [/decision|stakeholder|contact|approv|who|people|buyer|\bcio\b/, "people", r => r.name + " · " + r.title + " (" + r.buying_role + ")"],
    [/risk|support|escalat|case|issue|outage|problem/, "cases", r => r.subject + " · " + r.severity + " · " + r.status],
    [/purchas|bought|buy|order|history|how .*get here/, "purchases", r => dateLabel(r.fulfilled_on) + " · " + r.product + " · " + money(r.amount_cents)],
    [/opportunit|pipeline|deal/, "pipeline", r => r.name + " · " + r.stage + " · " + money(r.amount_cents)],
    [/contract|agreement|annual fee/, "active", r => r.service + " · " + money(r.annual_cents)]
  ];
  const replies = [];
  for (const [pattern, key, describe] of groups) {
    if (!pattern.test(q)) continue;
    const rows = a[key];
    const total = {purchases:a.purchased_cents, pipeline:a.pipeline_cents, active:a.active_cents}[key];
    replies.push([labels[key] + (total == null ? "" : " · " + money(total)),
      rows.map(describe).join("\n") || "No matching records in this snapshot.", key, rows]);
  }
  return replies.length ? replies : [["Outside this demo", "Try asking about assets, purchases, contracts, renewals, opportunities, escalations, people, the last meeting or next steps."]];
}

function showReply(message, entries) {
  message.replaceChildren();
  for (const [title, body, key, rows] of entries) {
    const block = el("div", "", "response");
    block.append(el("h3", title), el("p", body));
    for (const row of rows || []) block.append(sourceLink(key, row));
    message.append(block);
  }
}

let localAI = false;

async function ask(question) {
  if (!question || byId("report").hidden) return;
  const log = byId("messages");
  const user = el("p", question, "user");
  const message = el("div", localAI ? "Checking this account and replaying the saved response…" : "Checking records…", "reply");
  log.append(user, message);
  log.scrollTop = user.offsetTop;
  byId("query").value = "";
  try {
    if (/^(?:review follow-ups|workflows|show approvals)\??$/i.test(question)) {
      openHandoff();
      message.textContent = "Opened the team simulation. No real tasks or messages are sent.";
    } else if (/meeting readiness|ready for .*meeting/i.test(question)) {
      openHandoff();
      message.textContent = "See the readiness check and proposed handoff.";
    } else if (localAI) {
      await askModel(question, overview, report, message);
    } else {
      const entries = await answer(question, overview, report);
      if (!message.isConnected) return;
      showReply(message, entries);
    }
  } catch {
    message.textContent = "Could not retrieve these records. Try a suggested question in Rules.";
  }
  if (log.lastElementChild === message) log.scrollTop = user.offsetTop;
}

function initCopilot() {
  byId("resetChat").onclick = resetCopilot;
  byId("rulesMode").onclick = () => setMode(false);
  byId("aiMode").onclick = () => setMode(true);
  setMode(["ai","readiness","workflows"].includes(new URLSearchParams(location.search).get("demo")));
  byId("ask").onsubmit = event => {
    event.preventDefault();
    if (!localAI) ask(byId("query").value.trim());
  };
}
