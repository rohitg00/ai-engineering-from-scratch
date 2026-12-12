# Latency, Cost, Context Caching, and Rollout Controls

> Keep production agent spend and tail latency predictable with context caching, model routing, token budgets, Cloud Monitoring SLOs, and automated rollback.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Regression Testing, OpenTelemetry Traces, and CI Gates](../../33-regression-testing-and-trace-debugging/docs/en.md)
**Time:** ~120 minutes

## Learning Objectives

- Reduce prompt latency and token spend using Gemini context caching and tiered model routing
- Enforce per-request token, turn, and tool-call budgets alongside circuit breakers for runaway loops
- Define Cloud Monitoring SLOs, burn-rate alerts, and per-tenant cost attribution labels
- Design progressive canary rollouts with automated rollback triggers on latency, error, or cost spikes
- Validate a production latency-cost-and-rollout policy against unbounded spend and unsafe traffic shifts

## The Problem

An enterprise procurement agent launches with a 40,000-token policy handbook resent uncached on every single turn, no maximum token or turn cap, and a single global billing label. Within 48 hours, a looping subagent burns through the monthly Gemini budget, p95 latency spikes past 12 seconds, and finance cannot tell which business unit drove the spend.

Operating agentic systems at scale (Section 4.2 of the exam guide) requires **context caching**, **hard token/turn budgets**, **Cloud Monitoring SLO alerts**, **cost attribution**, and **canary rollback controls**.

## The Concept

### Four Levers for Production Latency and Cost

```mermaid
flowchart LR
    R["Incoming Request<br/>(tenant_id label)"] --> C["Context Cache<br/>(shared policy prefix)"]
    C --> M["Tiered Model Router<br/>(Flash -> Pro fallback)"]
    M --> B["Token & Turn Budget<br/>+ Circuit Breaker"]
    B --> O["Cloud Monitoring SLO<br/>(p95, error %, $/req)"]
    O -->|breach| RB["Auto Rollback<br/>to Prior Revision"]
```

1. **Context caching**: Cache large, stable prefixes (policy manuals, long system rubrics, immutable reference catalogs) on Gemini Enterprise Agent Platform so repeated turns avoid re-paying full input token compute and time-to-first-token latency.
2. **Tiered model routing**: Route routine classification and extraction to fast Flash/SLM tiers and escalate only complex synthesis turns to frontier Gemini Pro models.
3. **Hard per-request budgets and circuit breakers**: Bound `max_turns`, `max_output_tokens`, and `max_cost_usd_per_request`, and open a circuit breaker when an upstream MCP tool fails repeatedly.
4. **Cloud Monitoring SLOs and cost attribution**: Tag every model and tool call with `tenant_id` and `agent_id` for billing attribution, monitor p95 latency and error rates, and trigger **automatic rollback** if a canary revision breaches SLOs.

## Interactive Lab

```figure
google-34-cost-rollout
```

Adjust context-cache hit rate and canary error spike above to see when rollout controls hold traffic or trigger automatic rollback.

## Practice Lab

Create a latency, cost, and rollout control policy for an enterprise procurement agent with context caching enabled for its static handbook, tiered model routing, per-request token and dollar caps, tenant cost attribution, Cloud Monitoring SLOs, and automated canary rollback.

## Shipped Artifact

The filled [`outputs/cost-rollout-policy.json`](../outputs/cost-rollout-policy.json) declares context-cache TTLs, model-routing tiers, per-request cost and turn caps, Cloud Monitoring SLO thresholds, cost-attribution labels, and canary rollback triggers.

## Verify It

Run the cost-and-rollout policy validator and unit tests:

```bash
cd certifications/google/lessons/34-latency-cost-and-rollout-controls
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Disable `context_caching.enabled` for a large static prefix or remove `auto_rollback` and verify the validator blocks the policy.

## Capstone Connection

The Lesson 38 capstone binds these exact token budgets, Cloud Monitoring SLOs, and canary rollback thresholds into its production readiness scorecard.

## Exam Decision Patterns

- Use **Gemini context caching** when agents repeatedly reference large, stable prefixes (policy handbooks, schemas, or reference corpora) to cut both TTFT latency and token cost.
- Enforce **hard per-request turn, token, and dollar budgets** in deterministic runtime middleware - never rely on prompts to stop loops.
- Emit **Cloud Monitoring SLO metrics** (p95 latency, error rate, cost per request) tagged by `tenant_id` and `agent_id` for showback/chargeback.
- Gate production changes with **canary rollouts** that **automatically roll back** when latency, error, or cost burn rates breach thresholds.

## Common Traps

### Resending Large Static Handbooks Uncached Every Turn

Re-tokenizing a 40K-token static prefix on every request multiplies both latency and input token cost unnecessarily.

### Monitoring Only HTTP 5xx Without Cost or Latency SLOs

An agent stuck in a retry loop can return HTTP 200 after 25 seconds while burning 10x normal tokens; monitor p95 latency and cost per request explicitly.

### Omitting Tenant Attribution Labels

Without `tenant_id` and `agent_id` telemetry labels, platform teams cannot identify which workload caused a quota or spend spike.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Context Caching | Prefix caching | Storing large immutable prompt prefixes on Gemini Enterprise Agent Platform to cut repeated token cost and TTFT |
| Circuit Breaker | Failure cutoff | Deterministic guard that trips open when a downstream tool fails repeatedly, preventing cascading retries |
| Cloud Monitoring SLO | Service target | Measurable reliability, latency, or error-budget objective with automated burn-rate alerting |
| Cost Attribution | Spend tagging | Attaching `tenant_id` and `agent_id` labels to model and tool calls for billing visibility and quotas |
| Auto Rollback | Instant revert | Shifting traffic back to the previous stable revision automatically when a canary breaches SLOs |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 4.2: Optimizing latency, cost, and operational resilience)
- [Cloud Monitoring SLOs](https://cloud.google.com/stackdriver/docs/solutions/slo-monitoring)
- Optional deep dive: `certifications/claude/lessons/26-latency-cost-and-caching`
