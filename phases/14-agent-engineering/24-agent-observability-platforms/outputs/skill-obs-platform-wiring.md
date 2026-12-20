---
name: obs-platform-wiring
description: Choose an observability platform and verify agent actions against service records.
version: 1.0.0
phase: 14
lesson: 24
tags: [observability, langfuse, phoenix, opik, datadog, tracing]
---

Given an agent runtime and a task, design a trace that lets a reviewer verify the result. Start with the existing observability platform if there is one.

## Define the decision

1. Identify the action, the resource and the permission required before dispatch.
2. Name the service record that proves the effect on that resource.
3. Write two synthetic examples with identical runtime status. Make only one action comply with the request.
4. Remove the evidence from one example. Specify which record the reviewer must check before retrying.

If the product requirements leave permission unclear, flag the open question and mark that outcome unknown.

## Compare platforms

Run the same examples through each candidate. Check whether a reviewer can recover the following information.

- The session, trace and parent span for each action.
- The prompt version and the permission for the affected resource.
- The service receipt and the first span that violated the request.
- The change in verdict for each case between two revisions.

For example, compare sessions in Langfuse, annotate tool spans in Phoenix or compare prompt experiments in Opik. Check deployment, licensing and retention requirements before you recommend a platform.

## Produce the implementation

- In `instrumentation.py`, record opaque IDs for the session, trace, span, parent and operation. Remove private content before export.
- In `judge.py`, compare permission and effect per trace. Return the span ID, reason and verdict. Reserve model judgments for criteria that need interpretation.
- In `dashboards.md`, separate runtime errors, failed tasks and unknown outcomes. Show the denominator and sampling rule for each rate.
- In `README.md`, document the platform choice, access controls and how to run the synthetic cases offline.

Keep writes disabled during replay. If tools retry, connect attempts by operation ID and verify the number of distinct effects.

Use Lesson 26 to classify failures and Lesson 30 to compare revisions.
