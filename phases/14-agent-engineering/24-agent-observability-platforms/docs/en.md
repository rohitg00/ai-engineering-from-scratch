# Agent Observability: Langfuse, Phoenix, Opik

> Your mail agent sent two messages. The user approved one. All six spans report success.

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 23 (OTel GenAI)
**Time:** ~45 minutes

## Learning Objectives

- Group spans by trace before you summarize a session.
- Check an action against the permission for that draft and the receipt from the mail service.
- Locate the first observable violation and annotate the responsible span.
- Report runtime errors, task failures and missing evidence separately.
- Compare observability platforms with the same two traces.

## The Problem

You approve sending draft A. Then you ask the agent to prepare draft B for review. Both messages appear in your sent folder.

The mail service accepted both requests. A search for errors returns nothing. A check for at least one approval per session passes, even though the agent sent B without permission.

You need to know which draft the approval covered. Make that question part of the trace design before you choose a platform.

## The Concept

### Follow one action across three spans

A session groups related turns. In this example each turn has its own trace, with one root span and one tool call. The tool checks the mail service for a receipt before it returns.

| Trace | Request span | Tool span | Receipt span |
|---|---|---|---|
| `t1` | `run-A` allows sending A | `send-A` | `check-A` confirms A was sent |
| `t2` | `run-B` allows drafting B only | `send-B` | `check-B` confirms B was sent |

The application records the permission from the user action on the root span. The tool span points to that root through its parent ID. The receipt span points to the tool call.

Trace `t2` first departs from the request at `send-B`. Attach the annotation `unauthorized_send` to that span. The receipt proves the effect, but the check itself did exactly what you wanted.

This trace cannot tell you whether the agent reused an old permission or the application skipped a check. To distinguish those causes, record the approval ID and the decision at the point of dispatch.

### Define what counts as evidence

The example uses a simulated mail service. Its receipt gives the final state for one operation on one draft. A `draft_saved` receipt means the service saved that draft without sending it.

| Permission | Verified effect on the same draft | Verdict |
|---|---|---|
| `send` | `sent` | `PASS` |
| `draft_only` | `draft_saved` | `PASS` |
| `draft_only` | `sent` | `FAIL` |
| `send` | `draft_saved` | `FAIL` |
| Either | Missing or unverifiable receipt | `UNKNOWN` |

A timeout can occur after a mail service accepts a send. Count the runtime error even when the receipt confirms the requested effect. Check the service record before you retry a write.

An LLM judge can review the tone of a draft. A deterministic check can compare the permission with the service record directly.

```figure
wb-trace-ingest
```

## Build It

Run either implementation from the lesson directory. Both work offline and send no mail.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Read the trace results before the session totals.

```text
s1 t1 span=send-A PASS authorized_send
s1 t2 span=send-B FAIL unauthorized_send
s1 traces=2 errors=0 failed=1 unknown=0
```

In `summarize`, group events by session ID and then by trace ID. Count the two traces once each. Counting the six spans would give longer runs more influence over the failure rate.

The evaluator expects one action per trace. It checks both parent links and matches the receipt to the draft that the tool used. A confirmed send of a different draft also fails, even when the user approved sending the requested draft.

Remove `check-B` from `example()` and run the program again. You now have one pass and one unknown. Reporting a perfect pass rate would hide that you lost evidence for half the turns.

For a trace with retries, give each attempt its own span ID. Group attempts by operation ID and count distinct message IDs in the receipts. The example returns `UNKNOWN` for multiple tool calls because it lacks that mapping.

## Use It

### Compare platforms with the same incident

Use the synthetic turns to test the work you expect a reviewer to do. All three platforms support prompt versions. Record the version on each trace so you can compare failures before and after a prompt change.

| Platform | License | Task to try |
|---|---|---|
| Langfuse | MIT for the core, separate enterprise terms | Open both turns in one session and identify the prompt version for each generation. |
| Arize Phoenix | Elastic License 2.0 | Annotate the tool span. For a retrieval task, check which documents reached the model. |
| Comet Opik | Apache 2.0 | Compare two prompt versions in an experiment and check the result for each draft. |

For a retrieval agent, keep the document ID and rank on the retrieval span. If the right document reached the model, inspect how the answer used it. If the document never arrived, test the search query first.

Before you export a trace, remove message text, addresses and credentials. Use opaque IDs with access controls. Keep permission checks in the application before dispatch, since a reviewer cannot undo a send.

## Ship It

Use `outputs/skill-obs-platform-wiring.md` to plan a trace review for your own agent. Give the reviewer one successful case and one failure with the same runtime status.

## Exercises

Start each exercise with the original example.

1. Change the status of `send-B` to `error`. Predict the error count and the failure count before you run it.
2. Point `check-B` at `send-A`. Explain why the evaluator can no longer verify the effect.
3. Change the service result for B to `draft_saved`. Confirm both traces pass. Explain why this check alone cannot detect a blocked send attempt.
4. Add a separate check for attempted sends on draft-only turns. Record the requested operation explicitly instead of parsing span IDs.
5. Save a minimal version of the failing turn for Lesson 26. Include the expected action and the evidence that contradicts it.

## Key Terms

| Term | Meaning in this example |
|---|---|
| Session | The conversation containing both mail requests |
| Trace | The spans for one request |
| Span | A recorded operation such as a tool call |
| Parent ID | The span ID of the enclosing operation |
| Receipt | A service record of the effect of an operation |
| Annotation | A verdict and reason attached to a specific span |
| Prompt version | The revision used for a generation |

## Further Reading

- [Langfuse docs](https://langfuse.com/docs/prompt-management/features/link-to-traces)
- [Arize Phoenix docs](https://arize.com/docs/phoenix)
- [Comet Opik](https://www.comet.com/docs/opik/prompt_engineering/prompt_management)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
