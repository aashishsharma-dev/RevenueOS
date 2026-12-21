# RevenueOS

**Would you pitch a $250,000 upgrade while the customer is dealing with a critical outage?**

[Explore the interactive demo](https://aashishsukhmeet-lab.github.io/RevenueOS/) · [Review the AI results](https://aashishsukhmeet-lab.github.io/RevenueOS/evaluation.html) · [Run it locally](SETUP.md)

RevenueOS is a portfolio project for sales and customer success teams. It brings purchase history, installed equipment, support cases, renewal terms, decision makers and meeting notes together so a seller can decide what to discuss and which teammate needs to follow up.

[![RevenueOS demo showing an upgrade on hold during a critical outage](demo/preview.png)](https://aashishsukhmeet-lab.github.io/RevenueOS/)

## Try it in two minutes

1. Choose **Start guided tour**. Follow the Springfield upgrade from the last meeting to the service escalation, original order and open opportunity.
2. Choose **Try an approval**. Review a Support follow-up, approve it and simulate execution. Try rejecting it instead.
3. Switch to **Springfield Transit Authority**. Check why an unbilled $1,800 service line needs verification before Sales can call it lost revenue.
4. Open **AI evaluation** and inspect F05. The customer signed off, yet the model asked for another timeline. Would you approve that task?

## What the tests revealed

I froze a small set of synthetic scenarios before running local Qwen. For 15 follow-up decisions, Qwen and the existing rule each matched **3 of 15** preferred actions. They got different examples right. Both proposed more work in all three cases where the answer key called for holding off.

The separate briefing checks passed **9 of 10**, including three deterministic safeguards. A correct citation can still accompany an unhelpful question. These examples explain why the prototype keeps approval in the workflow. They measure behavior on a specific set of fictional inputs and make no claim about commercial results.

[Answer key](app/bench/v1.json) · [Recorded outputs](app/bench/reference.json) · [Grading logic](app/grading.py)

## How it works

| Component | Public demo | Full local project |
|---|---|---|
| Account 360 | Three fictional accounts and browser calculations | Python, FastAPI and SQLite fixtures |
| Copilot | Rules plus selected recorded Qwen responses | Optional Qwen 2.5 running through llama.cpp |
| Handoff | Browser simulation that resets on reload | Reviewed assignments, dependencies, approval, execution and an audit trail |
| Evaluation | Recorded run, case inspection and personal ratings | Repeatable local benchmark and JSON export |

The public demo is a static GitHub Pages site. It uses no live model service, API key or shared database. All records are synthetic. It sends no customer messages and connects to no CRM. The local server is a learning sandbox for fictional records, with simulated team roles. Keep it on loopback.

## Explore the code

- [app/overview.py](app/overview.py) assembles account facts. [app/coverage.py](app/coverage.py) checks whether each device was meant to have support.
- [app/brief.py](app/brief.py) limits tool calls and validates evidence. [app/workflow.py](app/workflow.py) separates suggestions from permission to create a task.
- [app/evaluate.py](app/evaluate.py) runs the benchmark. [tests](tests) covers policy decisions, account boundaries, failures and duplicate execution.
- [demo/build.py](demo/build.py) builds the static [docs](docs) site from a fixed list of assets and fictional records. The full project remains runnable without the optional AI download.

See [SETUP.md](SETUP.md) for installation, tests and reproduction steps.
