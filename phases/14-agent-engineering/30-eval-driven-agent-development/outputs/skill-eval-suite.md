---
name: eval-suite
description: Compare agent versions on matched cases and decide which changes meet the release criteria.
version: 1.1.0
phase: 14
lesson: 30
tags: [evaluation, ci, regression, benchmarks, llm-judge]
---

Given an agent task and a proposed change, identify the user decision that needs evidence. State the behavior that must improve and the behavior that must remain intact.

## Select cases

1. Choose a relevant benchmark for comparing models. Record its version and limits.
2. Reproduce a reviewed incident offline. Keep the earlier turns that trigger it, with private content replaced by synthetic values.
3. Add the closest passing control and a case with missing evidence. Use a stable ID for each.
4. Specify required cases before running either version. Set any acceptable drop in percentage points.
5. Separate development examples, held-out checks and a representative production sample.

## Score each result

Use a trusted service record for the actual effect. Compare the action, resource and authorization. Report an unverified effect separately and block a required case until you can verify it.

Keep real writes disabled during replay. Limit retries to reversible work. Record the first attempt, the final result and the number of attempts. Never erase a completed action when a later response changes.

For qualitative decisions, write a rubric with passing and failing examples. Compare the judge with independent human labels on held-out cases. Report false acceptances and false rejections with their denominators. If either class is absent, mark its rate unavailable.

## Compare and decide

Save the inputs, starting state, tool fixtures, prompt, model settings and scorer version. Identify the one change under test. Repeat variable runs under the same conditions.

Reject empty suites, duplicate IDs and missing or unmatched cases. List improved, regressed and unchanged cases. Block any required failure regardless of the aggregate score. Return a nonzero CI status on a blocked change.

## Deliver

Return a case directory, an offline runner, automated tests and a report. Include the decision, the case IDs behind it and instructions to reproduce the result. Specify which production events to sample after release, how to remove private data and which outcome would trigger a rollback.
