PYTHON := .venv/bin/python

.PHONY: run test check test-policy
run:
	$(PYTHON) -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log

test:
	$(PYTHON) -m pytest -q

test-policy:
	node --test tests/*.test.cjs

check:
	$(PYTHON) -m pip check

.PHONY: ai-setup run-ai
ai-setup:
	bash scripts/setup_ai.sh

run-ai:
	REVENUEOS_LOCAL_AI=1 $(PYTHON) -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log

.PHONY: evaluate
evaluate:
	REVENUEOS_LOCAL_AI=1 $(PYTHON) -m app.evaluate

.PHONY: demo
demo:
	$(PYTHON) -m demo.build
