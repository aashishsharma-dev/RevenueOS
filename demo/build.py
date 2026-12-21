"""Build the GitHub Pages site from a fixed allowlist. Never copy a working directory."""
from pathlib import Path
import json
import shutil

from app.evaluate import reference
from app.overview import account_overview
from app.renewals import renewal_report, visible_accounts
from app.team import MEMBERS, proposals

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "app" / "static"
SITE = ROOT / "docs"
HERE = ROOT / "demo"
URL = "https://aashishsharma-dev.github.io/RevenueOS/"
REPO = "https://github.com/aashishsharma-dev/RevenueOS"


def replace(text, before, after):
    if text.count(before) != 1:
        raise ValueError("Review this changed template before publishing: " + before)
    return text.replace(before, after)


def section(text, left, right, value):
    start = text.index(left)
    end = text.index(right, start)
    return text[:start] + value + text[end:]


def save(name, text):
    (SITE / name).write_text(text, encoding="utf-8")


def fixtures():
    accounts = visible_accounts("seller-1")
    if [a["id"] for a in accounts] != ["A-101", "A-102", "A-103"]:
        raise ValueError("Unexpected demo account list")
    bundle = {"accounts":accounts, "names":{k:v[0] for k,v in MEMBERS.items()}}
    for account in accounts:
        key = account["id"]
        view = account_overview("seller-1", key)
        bundle[key] = dict(overview=view, plans=proposals(view),
                           annual=renewal_report("seller-1", key, 365))
    report = reference()
    bundle["replay"] = [row for row in report["rows"] if row["kind"] == "question"
                        and row["input"]["account"] in [a["id"] for a in accounts]
                        and row["calls"] and row["passed"]]
    follow = {r["id"]: r for r in report["rows"] if r["kind"] == "follow"}
    bundle["example"] = follow["F01"]
    bundle["counterexample"] = follow["F05"]
    bundle["scores"] = report["scores"]
    bundle["timeline"] = report["playbook"]["timeline"]
    save("fixtures.js","const portfolio = " + json.dumps(bundle,indent=2) + ";\n")
    save("recording.js","const recording = " + json.dumps(report,indent=2) + ";\n")


def build():
    SITE.mkdir(exist_ok=True)
    save(".nojekyll","")
    fixtures()
    for f in ("style.css","expansion.js","assets.js","coverage.js","actions.js","evaluation.css"):
        shutil.copyfile(ASSETS / f, SITE / f)
    for f in ("public.js","public.css","preview.png","prep.js","prep.css","springfield.svg"):
        shutil.copyfile(HERE / f, SITE / f)
    page = (ASSETS / "index.html").read_text().replace("/static/","./")
    page = section(page,"  <title>",'  <link rel="stylesheet"',f'''  <title>RevenueOS · Meeting prep</title>
  <meta name="description" content="Explore a customer account, review an AI recommendation and decide whether to approve a follow-up. Interactive portfolio project with fictional records.">
  <meta property="og:title" content="RevenueOS · Prepare for a customer meeting with AI">
  <meta property="og:type" content="website">
  <meta property="og:url" content="{URL}">
  <meta property="og:description" content="Review the last meeting, spot an outage and decide whether to approve an AI follow-up. See where Qwen got it wrong.">
  <meta property="og:image" content="{URL}preview.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="{URL}">
  <link rel="icon" href="data:,">
''')
    page = section(page,'  <script defer src="./workflows.js"', '  <script defer src="./actions.js"', '''  <link rel="stylesheet" href="./public.css">
  <link rel="stylesheet" href="./prep.css">
  <script defer src="./fixtures.js"></script>
  <script defer src="./public.js"></script>
  <script defer src="./prep.js"></script>
''')
    page = replace(page,'<span class="company">Meridian Systems</span>', f'<a class="company" href="{REPO}">GitHub ↗</a>')
    page = replace(page,'href="/evaluation"', 'href="./evaluation.html"')
    page = replace(page, '  <div class="bar heading">', (HERE / "intro.html").read_text() + '  <div class="bar heading">')
    page = replace(page, '>Local AI</button>', '>Qwen replay</button>')
    page = replace(page, 'placeholder="Ask about this account…"', 'placeholder="Ask about the sample account…"')
    page = replace(page, '<span class="product">Account 360</span>', """<div class="switcher"><a href="#prep" id="prepLink">Meeting prep</a>
  <a href="#account" id="accountLink">Account 360</a></div>""")
    page = replace(page, '<main class="wrap">', (HERE / "prep.html").read_text() +
                   '<main class="wrap" id="desk" hidden>')
    page = replace(page,'<div id="demo"></div>', '<div id="sectionHeading"></div>')
    save("index.html",page)

    report = (ASSETS / "report.js").read_text()
    report = section(report,"async function getJSON", "// Use text nodes", "")
    report = replace(report,'  byId("raw").href = url;', '  showRaw(data);')
    report = replace(report,'"Account team": [], Readiness: [], Workflows: [],', '"Team handoff": [],')
    report = section(report, '  } else if (section === "Account team")', '  } else if (section === "Assets")',
                     '''  } else if (section === "Team handoff" || section === "Account team") {
    byId("content").replaceChildren(handoff(overview, focusId));
''')
    report = replace(report,'    resetCopilot();', '    setMode(localAI);\n    setupIntro();')
    report = section(report,'  byId("demo").replaceChildren();', '  for (const tab of byId("tabs")', '  sectionHeading();\n')
    report = replace(report, '    if (!accounts.length) {', '    if (!accounts.length) {\n      byId("desk").hidden = false;')
    report = section(report,'    const tour = new URLSearchParams', '  } catch {', """    await refresh();
    initPrep();
""")
    report = replace(report,'    byId("jump").onclick = () => byId("query").focus();',
                     '    byId("jump").onclick = () => byId(localAI ? "aiMode" : "query").focus();')
    report = replace(report,'Could not load accounts. Check the server and retry.', 'Could not load accounts. Reload the page to retry.')
    report = replace(report,'    byId("status").textContent = "Could not load accounts.', '    byId("desk").hidden = false; byId("status").textContent = "Could not load accounts.')
    save("report.js", report.replace("Check the local server and retry.", "Reload the page to retry."))
    actions = (ASSETS / "actions.js").read_text()
    actions = actions[:actions.index("// The walkthrough opens")].replace('demoStep(0)', 'goPrep(0)').replace(
        "Walk through the Springfield demo", "Prepare for my meeting")
    save("actions.js",actions.rstrip().replace('section = "Account team"; renderSection(task.id);',
                                      'openHandoff(task.id);') + '\n')
    copilot = (ASSETS / "copilot.js").read_text()
    copilot = section(copilot, "async function askModel", "async function ask(question)", "")
    copilot = section(copilot,'      section = "Workflows";', "    } else if (localAI)", '''      openHandoff();
      message.textContent = "Opened the team simulation. No real tasks or messages are sent.";
    } else if (/meeting readiness|ready for .*meeting/i.test(question)) {
      openHandoff();
      message.textContent = "See the readiness check and proposed handoff.";
''')
    copilot = section(copilot, "function resetCopilot()", "function initCopilot()", "")
    copilot = replace(copilot,'    ask(byId("query").value.trim());','    if (!localAI) ask(byId("query").value.trim());')
    save("copilot.js",copilot.replace("running the local model…","replaying the saved response…").replace(
        "Check the local server or try Rules.", "Try a suggested question in Rules."))
    page = (ASSETS / "evaluation.html").read_text().replace("/static/","./").replace('href="/"','href="./"')
    page = section(page, '      <select id="run"', '      <button id="download"', '      <span>Recorded run · Qwen 2.5</span>\n')
    page = section(page, '      <button id="start"', '    </div>', '')
    page = replace(page, '<script defer src="./evaluation.js">','<script defer src="./recording.js"></script>\n  <script defer src="./evaluation.js">')
    page = replace(page, 'href="./"', 'href="./#account"')
    save("evaluation.html", page)
    score = (ASSETS / "evaluation.js").read_text()
    score = section(score, "let data, timer", "function metric", '''let type = "follow", chosen;
const reviews = {};
const report = () => recording;
const myScores = () => reviews;

''')
    score = score[:score.index("async function sync(")].replace('get("run").onchange = render;', '').replace(
        'get("run").value', '"recorded"')
    save("evaluation.js", score + '''
get("state").textContent = "Recorded local run · Synthetic data · Ratings stay in this page until you leave.";
get("download").disabled = false;
render();
''')


if __name__ == "__main__":
    build()
