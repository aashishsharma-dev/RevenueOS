# RevenueOS

**What do I need to know before my next customer meeting?**

RevenueOS brings meeting notes, renewals and support updates together. Walk through a fictional sales call, decide whether to send an internal follow-up and see a case where the AI got it wrong.

[Explore the interactive demo](https://aashishsharma-dev.github.io/RevenueOS/) · [Review the AI results](https://aashishsharma-dev.github.io/RevenueOS/evaluation.html) · [Run it locally](SETUP.md)

RevenueOS is a portfolio project for sales and customer success teams. It brings purchase history, installed equipment, support cases, renewal terms, decision makers and meeting notes together so a seller can decide what to discuss and which teammate needs to follow up.

[![RevenueOS meeting prep demo with a pending Support request](demo/preview.png)](https://aashishsharma-dev.github.io/RevenueOS/)

## Try it in two minutes

1. Start in **Meeting prep**. Compare the last meeting with $120,000 in upcoming renewals and a $250,000 fleet upgrade opportunity.
2. Check the outage and the sample Support update. See why Customer Success is waiting and why Sales should hold the upgrade discussion.
3. Review the recorded Qwen suggestion. Reject it, or choose **Approve proposal** and then **Simulate execution**. Nothing is sent. Reload to start over.
4. Open **Where AI missed** for the signed-off repair in test F05. Compare it with the earlier open outage in F01.
5. Use **Account 360** to inspect product records, coverage and other accounts. The dashboard and tour share the Springfield decision while this page stays open.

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

## License

The RevenueOS code and documentation are available under the [MIT License](LICENSE).
You can use, modify and share them, including in commercial projects. Keep the copyright and license notice with copies or substantial portions of the software.

Third-party dependencies and the separately downloaded Qwen model and llama.cpp runtime retain their own licenses.
