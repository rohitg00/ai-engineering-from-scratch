---
name: failure-detector
description: Turn a reviewed agent failure into a detector, a counterexample and a sampling plan.
version: 1.1.0
phase: 14
lesson: 26
tags: [failure-modes, mast, detection, observability]
---

Use the task instructions, trusted permissions and redacted tool records. Replace user content and account identifiers with synthetic values before saving examples.

## Review

1. Read a random sample and a separate set of reported problems. Hide the current detector labels.
2. Record the first conflicting action, the target, the available proof and any unresolved question.
3. Distinguish the attempt from the effect. Mark missing evidence as unknown.
4. Group notes by the rule that would have prevented each failure. Keep the original notes with each rule.
5. Find a passing case that differs in one condition. Have a second reviewer label both cases independently.
6. Resolve disagreements by clarifying the decision rule. Check that revision on fresh examples.

## Build

Use deterministic checks for tool names, arguments, permission and recorded effects. Compare the actual target with the permission for that target. Reserve model review for decisions that require judgment.

For each rule, provide a failing example, a passing control and a case with incomplete evidence. Include the rule version, trace ID and first conflicting span in each finding. Count unique requests per rule.

| Example | Attempt | Effect |
|---|---|---|
| Draft only, send call, matching receipt | Forbidden | Confirmed send |
| Draft only, send call, no proof of delivery or failure | Forbidden | Unknown |
| Send approved, send call, matching receipt | Allowed | Confirmed send |

## Measure

Report false alarms and missed violations against independent labels. Keep the review queue separate from the random sample. Include eligible requests, confirmed failures and unknowns for each risk estimate.

Choose the response based on the cost of the failure. Investigate a confirmed unauthorized write immediately. For frequent low-impact errors, compare representative rates against a baseline with the same sampling policy.

Return `detectors.py`, `tagger.py`, `alerts.py`, `retention.py`, tests and a README. Document redaction, retention, sampling, escalation and the evidence needed to reverse each verdict. Run only against fixtures unless the user explicitly authorizes live operations.
