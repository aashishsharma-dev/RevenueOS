# Running RevenueOS

For a quick look, use the [browser demo](https://aashishsukhmeet-lab.github.io/RevenueOS/). No installation or account is needed.

## Full local app

Tested on Intel macOS with Python 3.13 and Make. Node.js 24 runs the JavaScript tests. The Python app and recorded results work without Node or model weights.

```bash
git clone https://github.com/aashishsukhmeet-lab/RevenueOS.git
cd RevenueOS
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
make check
make test
make test-policy
make run
```

Open [Account 360](http://127.0.0.1:8000/) or the [evaluation dashboard](http://127.0.0.1:8000/evaluation). Stop the server with Control+C. Use synthetic data only. The SQL fixtures use a fixed reporting date. The task simulator writes to the ignored local folder `.runtime`.

## Optional local AI

On an Intel Mac, stop the existing server and run the following from the project folder. Review [the setup script](scripts/setup_ai.sh) before downloading. It checks the platform and verifies pinned checksums for the llama.cpp engine and Qwen 2.5 1.5B Instruct Q4_K_M, approximately 1.15 GB combined. The model and runtime are separate downloads under their respective publishers’ terms.

```bash
make ai-setup
make run-ai
```

Choose **Local AI** and try **Prepare my meeting**. Open **AI evaluation → Run again** to repeat the 25 cases. Alternatively run `make evaluate` after stopping the server. This uses a separate local model process and writes `.runtime/evaluation.json`. Scores can vary with runtime and model configuration. No hosted AI subscription is required.

## Rehearse an approval

1. In **City of Springfield → Account team**, approve the service recovery plan. Switch the simulated role to Daniel, accept and start the action, then record a short fictional outcome such as “done”.
2. Choose **Workflows → Connect seller**. In a second terminal in this repository, run the temporary pairing command shown by your own local browser. Choose **Check access**. The challenge expires after five minutes and the session lasts one hour. **Lock** ends it early.
3. Preview the internal task, approve it, then execute. Retrying should return the same task. Try rejecting a second proposal. A new team event or planning day expires outstanding approvals.

The role picker is a simulation. Local pairing only protects the workflow commands. This app has no enterprise identity provider or multi-tenant security. Do not expose the local server to the internet or use private customer data.

## Preview or rebuild the public site

To serve the committed public files with Python alone, run `python3 -m http.server 8128 --bind 127.0.0.1 --directory docs` and visit [the static preview](http://127.0.0.1:8128/). It works without the Python API running.

To regenerate the files, install the project dependencies and run `make demo` at the repository root. The adapter reads the fixed sample fixtures and recorded benchmark. Review the changes in `docs/` before publishing. GitHub Pages serves that folder on the main branch. For a fork, update the canonical URL and repository link in [demo/build.py](demo/build.py).
