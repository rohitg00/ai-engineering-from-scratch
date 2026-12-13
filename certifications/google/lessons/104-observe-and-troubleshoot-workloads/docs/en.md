# Observe and Troubleshoot Workloads

> Use metrics to scope the symptom, logs to explain events, and traces to test causality.

**Type:** Build
**Languages:** Python
**Prerequisites:** [103](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F103-manage-service-reliability&track=google-devops)
**Time:** ~50 minutes

## Learning Objectives

- Select metrics, logs, traces and synthetic probes
- Correlate spans and structured logs safely
- Design actionable alerts scoped to an owner
- Distinguish instrumentation gaps from service failures

## Instrument the symptom and its context

Metrics answer how often, how slow, and for which populations. Logs describe individual events; structured fields such as revision, region and dependency make filtering more reliable than matching free text. A distributed trace captures the request path as spans; it helps determine where latency accumulated, whether calls ran in parallel, and whether time was spent in a dependency. Propagate trace context across boundaries and correlate structured logs with the same trace identifier. A missing span may mean sampling or an instrumentation gap, not that the step completed instantly.

For compatible workloads use OpenTelemetry to instrument requests, Cloud Trace for traces, and Cloud Monitoring or Managed Service for Prometheus for appropriate metrics. Ops Agent can collect supported guest telemetry from VMs. Cloud Audit Logs answer who did what on supported resources, while VPC Flow Logs summarize network flows rather than application payloads. Use synthetic monitors to exercise representative endpoints or workflows when passive measurements are sparse. Track model and tool errors for agents, but redact prompts or user identifiers where policy prohibits collecting them. Observe agent behavior using safe aggregates such as latency, token counts, sampled tool outcomes, and bounded quality signals.

## Control the data before it is copied

Pick the minimum dimensions needed for decisions. A label per request, user, or arbitrary tool input creates high cardinality and can make metrics expensive and hard to query. Keep short-lived request identifiers in structured logs or trace context rather than generating one time series per request. Consider filtering, sampling and exclusions, but preserve evidence needed for incident investigation and audit retention. A sink filters and routes logs to supported destinations; filtering a query later does not redact a downstream copy. Redact sensitive fields at source or in an appropriate approved pre-export processing step. Use BigQuery for supported analytical queries, Pub/Sub for distribution to consumers and Cloud Storage for an archive where those retention and access policies fit.

Design alerting from an objective or actionable saturation signal. Page the accountable team only when action cannot wait; use lower-urgency routing for cost trends. A dashboard should show the same time window, sample sizes and cohort breakdown used for a decision. Test integrations such as webhooks with a safe fixture; a webhook delivering an event is not proof that an engineer acknowledged it. Attach a playbook with symptom, relevant graph, first safe action, and escalation owner. AI-assisted queries can suggest where to look, but confirm filters, timestamps and sample scope before accepting a summary.

## Trace a RAG latency regression

At 13:00 the RAG endpoint's p95 latency rises. Trace retrieval, reranking and generation as separate stages; long retrieval time and slow token generation call for different mitigations. Group the signal by revision and region, and compare synthetic and real-user measurements. Pull an affected request by trace ID, then check whether a child span accounts for the extra time. Compare normal traces from the same route before blaming a dependency: a span may be slow because the caller retried or because queueing occurred upstream. If a service has no spans despite logs, check instrumentation and propagation before declaring it healthy. If the rollout stopped sending telemetry, fix the evidence gap before using the dashboard for promotion.

The fixture models one slow vector-retrieval span and one matching inference-gateway log. It checks evidence sufficiency, not root cause. A real report needs to distinguish the incident trigger from the bottleneck observed and show what would disprove each hypothesis. Verify that the chosen mitigation repaired the user-facing symptom and did not just remove a noisy alert from the dashboard.

## Interactive Lab

```figure
google-104-correlated-telemetry
```

Step through the review rail. Before advancing, name evidence for the current stage and a concrete observation that would make you stop rather than advance.

## Practice Lab

Change the span's trace ID so the inference-gateway log no longer correlates. Compare the hold with changing only its duration to just below the threshold. Add a forbidden field to a synthetic log and state where you would remove it before copying the record. Write one plausible competing explanation for the simulated vector-retrieval delay and the evidence needed to reject it.

## Shipped Artifact

Copy the [reference review packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/104-observe-and-troubleshoot-workloads/outputs/review.json) before editing. Pair your copy with a short decision record: evidence observed, decision taken, who owns the next action, and how you would verify the outcome. A simulation result does not replace operational evidence.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/104-observe-and-troubleshoot-workloads
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

The default packet returns `clear` and exits zero. Pass a path to your copy to test a different decision. A blocked packet returns `hold`, prints actionable findings, and exits with status 1. Syntax and missing-field errors exit with status 2. The evaluator uses local fixtures only.

## Capstone Connection

Carry your packet into the [DevOps release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F119-devops-release-capstone&track=google-devops). Preserve the evidence and the counterexample from your exercise so the final reviewer can distinguish an untested control from a verified one.

## Official Sources

- [November 23, 2026 English Professional Cloud DevOps Engineer exam guide](https://services.google.com/fh/files/misc/112326_professional_cloud_devops_engineer_exam_guide_english.pdf)
- [Google Cloud product documentation](https://cloud.google.com/trace/docs/trace-log-integration)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
