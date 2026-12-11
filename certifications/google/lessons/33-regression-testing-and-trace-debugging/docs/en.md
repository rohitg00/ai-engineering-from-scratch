# Regression Testing, OpenTelemetry Traces, and CI Gates

> Instrument every prompt, tool call, and subagent span in Cloud Trace so production failures become permanent regression tests.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Agent Evaluation Datasets, Trajectories, and Rubrics](../../32-agent-evaluation-datasets-and-rubrics/docs/en.md)
**Time:** ~120 minutes

## Learning Objectives

- Instrument ADK agents, MCP servers, and A2A handoffs with OpenTelemetry spans exported to Cloud Trace and Cloud Logging
- Localize regressions accurately across four distinct layers: retrieval, prompt/model, tool/MCP contract, and runtime infrastructure
- Turn real production incidents into minimal, anonymized regression test cases gated in Cloud Build CI/CD
- Enforce trace redaction so prompts and tool payloads never leak raw PII or secrets into observability backends
- Validate an observability-and-regression pipeline spec for span correlation, PII redaction, root-cause tagging, and CI blocking gates

## The Problem

A production customer-service agent's resolution rate drops by 12% overnight. Support engineers see generic "Something went wrong" responses, but Cloud Logging only records raw HTTP 200 status codes from the gateway with no trace correlation across the ADK orchestrator, Agent Search retrieval call, and Cloud Run MCP tool. Without distributed traces, the team wastes two days blaming the Gemini model before discovering that a stale retrieval index silently returned empty chunks.

Production agent operations require **end-to-end OpenTelemetry tracing into Cloud Trace**, **layer-by-layer fault localization**, and **automated CI regression gates**.

## The Concept

### End-to-End Trace Correlation and Fault Localization

Section 4.1 and Section 4.2 of the Professional Agentic Architect exam guide emphasize **debugging with Cloud Trace and Cloud Logging**, **CI/CD evaluation gates**, and **continuous regression testing**:

```mermaid
flowchart LR
    U["Request<br/>(trace_id)"] --> A["ADK Agent Span<br/>(model + tokens)"]
    A --> R["Retrieval Span<br/>(chunks + freshness)"]
    A --> M["MCP Tool Span<br/>(latency + error_code)"]
    A --> P["A2A Peer Span<br/>(task_state)"]
    M --> L["Cloud Trace +<br/>Redacted Cloud Logging"]
    L --> T["Anonymized<br/>Regression Case"]
    T --> CI["Cloud Build<br/>CI Eval Gate"]
```

When a failure happens, traces pinpoint which of four layers broke:

1. **Retrieval layer**: Empty chunks, missing ACL matches, or stale `updated_at` timestamps.
2. **Model / prompt layer**: Valid context arrived, but the model violated instructions or selected the wrong tool.
3. **Tool / MCP layer**: Schema rejection, `rate_limited`, `permission_denied`, or `upstream_timeout`.
4. **Runtime infrastructure layer**: Cold starts, OOM kills, VPC egress timeouts, or IAM invoker denials.

### Closing the Loop With CI/CD Regression Gates

Every high-severity production incident follows a deterministic feedback loop:

- **Capture trace_id and span attributes** (latency, token counts, tool names, typed error codes) with **PII redacted before export**.
- **Synthesize an anonymized regression case** reproducing the exact failure mode without copying raw customer secrets.
- **Run unit tests, trajectory tests, and `adk eval` inside Cloud Build** on every PR, blocking merge if any regression case fails.

## Interactive Lab

```figure
google-33-trace-debug
```

Step through the distributed trace and incident-to-regression loop above to see how span correlation isolates faults and feeds CI gates.

## Practice Lab

Build an observability-and-regression specification for an ADK + MCP agent that enables OpenTelemetry correlation across all four layers, redacts PII before Cloud Trace/Logging export, and wires Cloud Build CI gates to block merges on regression failures.

## Shipped Artifact

The filled [`outputs/trace-regression-policy.json`](../outputs/trace-regression-policy.json) declares OpenTelemetry span coverage, trace-ID propagation across MCP and A2A, PII redaction rules, fault-layer taxonomy, and blocking Cloud Build CI gates.

## Verify It

Run the trace-and-regression policy validator and unit tests:

```bash
cd certifications/google/lessons/33-regression-testing-and-trace-debugging
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Disable `redact_pii_before_export` or turn `ci_gate.block_merge_on_regression` to `false` and confirm the validator flags the gap.

## Capstone Connection

The Lesson 38 capstone emits structured trace spans with correlated IDs and verifies regression cases before promoting changes.

## Exam Decision Patterns

- Propagate **W3C `traceparent` / OpenTelemetry `trace_id`** across ADK, Agent Search, Cloud Run MCP tools, and A2A peers into **Cloud Trace**.
- Use span attributes to separate **retrieval failures**, **model/prompt errors**, **tool errors**, and **infrastructure timeouts** before changing prompts.
- **Redact PII and secrets** in telemetry exporters before spans and logs reach Cloud Trace or Cloud Logging.
- Convert production incidents into **anonymized regression tests** enforced as blocking checks in **Cloud Build**.

## Common Traps

### Editing System Prompts Before Inspecting Traces

Tuning prompts when the root cause is an empty retrieval response or an MCP schema error wastes cycles and introduces new regressions.

### Logging Raw Prompts and Tool Payloads Unredacted

Exporting unredacted customer PII or OAuth headers to Cloud Logging creates a severe compliance violation.

### Treating CI Evaluation Gates as Advisory Only

Non-blocking evals get ignored under release deadlines; safety and regression checks must block merge or promotion.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| OpenTelemetry Span | Trace segment | Timed unit of work (model call, retrieval lookup, MCP tool call) correlated by a shared `trace_id` |
| Cloud Trace | Trace viewer | Managed Google Cloud distributed tracing service for inspecting end-to-end latency and span trees |
| Fault Localization | Root-cause split | Separating retrieval, model, tool, and infrastructure failures using span telemetry |
| Regression Test | Incident replay | Anonymized test case added from a production bug to ensure the failure never recurs |
| Cloud Build Gate | CI check | Automated build step that runs unit and agent eval tests and blocks promotion on failure |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Sections 4.1 and 4.2: Evaluating and operating agentic systems)
- [Cloud Trace documentation](https://cloud.google.com/trace/docs)
- Optional deep dive: `certifications/claude/lessons/23-regression-testing-and-trace-debugging`
