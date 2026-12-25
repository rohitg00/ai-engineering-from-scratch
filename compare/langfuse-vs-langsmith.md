---
slug: langfuse-vs-langsmith
type: comparison
group: concepts
title: "Langfuse vs LangSmith for One Tracing Project"
description: "Send the same test trace to Langfuse and LangSmith, compare plan limits for a solo project, and plan an OpenTelemetry cutover."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/13-llm-observability
  - phases/14-agent-engineering/24-agent-observability-platforms
  - phases/19-capstone-projects/28-observability-otel-traces
sources:
  - https://langfuse.com/docs/opentelemetry/get-started
  - https://langfuse.com/pricing
  - https://docs.langchain.com/langsmith/trace-with-opentelemetry
  - https://www.langchain.com/pricing
  - https://langfuse.com/self-hosting
  - https://docs.langchain.com/langsmith/self-hosted
  - https://langfuse.com/changelog
  - https://changelog.langchain.com/
faq:
  - q: "Does OpenTelemetry transfer saved evaluations?"
    a: "No. It transports telemetry; plan separate exports and imports for datasets, evaluation labels and dashboards."
---

Choose Langfuse if you want a cloud project for OpenTelemetry now with an open-source self-hosted deployment path later. Choose LangSmith if the project already lives in LangSmith’s trace and evaluation workflow and you want to keep that context together. Switching probably isn’t worth it if your existing tool answers incident questions and a move would strand annotations without solving a real gap.

## Do the same job: trace one retrieval inside one request

Use the same synthetic request, with parent span `answer`, child span `retrieve` and `pilot.docs=2`. No prompts or customer attributes are sent. Save the script as `pilot.py` and install `opentelemetry-sdk` and `opentelemetry-exporter-otlp-proto-http` in a virtual environment.

**Langfuse:** Create a project and [OTLP credentials](https://langfuse.com/docs/opentelemetry/get-started). Set `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` to the project's regional endpoint (EU cloud example: `https://cloud.langfuse.com/api/public/otel/v1/traces`), and set `OTEL_EXPORTER_OTLP_HEADERS` to the documented Basic authorization value derived from the project's public and secret keys. Follow the docs' header encoding for environment variables. Clear any per-signal header override.

```bash
unset OTEL_EXPORTER_OTLP_TRACES_HEADERS
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://cloud.langfuse.com/api/public/otel/v1/traces python pilot.py
```

**LangSmith:** Create a project and API key. For US cloud set `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://api.smith.langchain.com/otel/v1/traces` and configure the [documented headers](https://docs.langchain.com/langsmith/trace-with-opentelemetry) with `x-api-key` and `Langsmith-Project` for the intended project; do not add agent-routing headers for this setup.

```bash
unset OTEL_EXPORTER_OTLP_TRACES_HEADERS
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://api.smith.langchain.com/otel/v1/traces python pilot.py
```

**Shared script (`pilot.py`):**

```python
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor

provider = TracerProvider(resource=Resource.create({
    "service.name": "compare-pilot",
    "openinference.project.name": "compare-pilot",
}))
provider.add_span_processor(SimpleSpanProcessor(OTLPSpanExporter()))
trace.set_tracer_provider(provider)

tracer = trace.get_tracer("compare-pilot")
with tracer.start_as_current_span("answer"):
    with tracer.start_as_current_span("retrieve") as child:
        child.set_attribute("openinference.span.kind", "RETRIEVER")
        child.set_attribute("langsmith.span.kind", "retriever")
        child.set_attribute("pilot.docs", 2)
provider.shutdown()
```

Run `python pilot.py` once per destination in separately configured shells. Open the destination's trace view and confirm that `retrieve` is nested under `answer` and that its attributes include a document count of two. Do not use this ingestion check to infer token metering, attribute mapping or export parity.

These are documented walkthroughs. Outputs are expectations, not firsthand results.

## What changes the decision?

| Decision | Langfuse | LangSmith |
| --- | --- | --- |
| OTLP endpoint | [Regional OTLP HTTP](https://langfuse.com/docs/opentelemetry/get-started); project Basic credentials. | [Regional OTLP HTTP](https://docs.langchain.com/langsmith/trace-with-opentelemetry); API key plus project routing. |
| Staying on cloud free plan | [Hobby](https://langfuse.com/pricing): 50k units per month; count observations and verify current meters. | [Developer](https://www.langchain.com/pricing): one free seat and 5k base traces per month, then pay as you go. |
| Self-hosting | [Self-hosted Langfuse](https://langfuse.com/self-hosting) requires operating its backing services. | [Self-hosted LangSmith docs](https://docs.langchain.com/langsmith/self-hosted) describe Kubernetes/Helm; confirm licensing and deployment entitlement rather than assuming Developer includes it. |

## Price for the same workload

**One person, one project, 1,000 two-span traces in 30 days, default retention, no evals or other use.** Langfuse Hobby: **$0**, even budgeting one unit per span plus one per trace (3,000 of 50,000 included). LangSmith Developer: **$0**, using its free seat and budgeting conservatively for 2,000 of 5,000 included base traces. There is no paid seat, add-on, or overage in this scenario; extended retention, other usage or a second user can change the bill. No model calls.

## What switching involves

Keep trace IDs where feasible and retain your canonical dataset/feedback exports; do not assume two vendor export formats or retention windows match. Rebuild dashboards, alert hooks and trace-to-eval links. Replace endpoint and credentials, verify project routing, redaction, search and cost metering, then dual-export a small sample before changing the default.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. Revisit the linked releases and repeat the fixture after relevant API, coverage or pricing changes.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Project OTLP authentication | [Official source](https://langfuse.com/docs/opentelemetry/get-started) | Langfuse Cloud | 2026-12-18 | Documented only |
| Project routing and trace ingest | [Official source](https://docs.langchain.com/langsmith/trace-with-opentelemetry) | LangSmith Cloud | 2026-12-18 | Documented only |
| Free ingest budget | [Official source](https://langfuse.com/pricing) | Langfuse Hobby | 2026-12-18 | Documented only |
| Single-seat base trace allowance | [Official source](https://www.langchain.com/pricing) | LangSmith Developer | 2026-12-18 | Documented only |

{{faq}}
