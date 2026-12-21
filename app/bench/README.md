# Frozen synthetic suite v1

Authored before running the model. No model supplied the answer key. The suite uses familiar products and accounts with new phrasing. It tests existing behavior without changing prompts. Keep this version fixed for regression and reserve new examples before tuning.

- F01–F15 test Phase 7C intent selection on eligible-looking gaps. Three each for timeline, sentiment, evidence, status and hold. Both paths use the same task, update and rule finding. The baseline is the shipped generic status fallback. Exact choice earns 2 points, the listed plausible alternative earns 1 and everything else earns 0. This usefulness proxy is an author judgment. Report extra work on hold cases separately.
- Q01–Q10 test the Phase 7 briefing backend. Require the named tool and a draft citing one allowed ID. Empty allowed IDs require the specified refusal or missing-notes behavior without a draft. Check returned IDs independently for account scope. No points for timeouts or invalid output. These checks do not grade prose quality or financial calculations.
- Count all attempts. Keep denial and deterministic refusal checks separate from model choices. No overall blended grade. Report failures, median and nearest-rank p95 elapsed time, local inference usage where available and API spend. No live records, messages, approval or work creation.
