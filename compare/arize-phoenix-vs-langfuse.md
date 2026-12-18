---
slug: arize-phoenix-vs-langfuse
type: comparison
group: concepts
title: "Arize Phoenix vs Langfuse for Self-Hosted Tracing"
description: "Send the same retrieval trace to local Phoenix and Langfuse. Compare backing services and what actually moves when you switch."
updated: 2026-12-18
lessons:
  - phases/14-agent-engineering/24-agent-observability-platforms
  - phases/17-infrastructure-and-production/13-llm-observability
  - phases/19-capstone-projects/28-observability-otel-traces
sources:
  - https://arize.com/docs/phoenix/self-hosting/deployment-options/docker
  - https://arize.com/docs/phoenix/tracing/how-to-tracing/setup-tracing
  - https://langfuse.com/docs/opentelemetry/get-started
  - https://langfuse.com/self-hosting
  - https://langfuse.com/pricing
  - https://github.com/Arize-ai/phoenix/releases
  - https://langfuse.com/changelog
faq:
  - q: "Can I migrate by changing one OTLP URL?"
    a: "That switches new telemetry only. Trace history, evaluation artifacts, permissions and integrations require their own migration plan."
---

Choose Arize Phoenix if a developer wants a disposable self-hosted trace viewer for a retrieval experiment. Choose Langfuse if a team already operates its supporting services and also wants to keep its Langfuse project workflows. Switching probably isn’t worth it if the current tool meets trace retention and operational needs; OTLP portability alone doesn’t move past traces or annotations.

## Do the same job: trace one retrieval inside one request

Use the same synthetic request, with parent span `answer`, child span `retrieve` and `pilot.docs=2`. No prompts or customer attributes are sent. Save the script as `pilot.py` and install `opentelemetry-sdk` and `opentelemetry-exporter-otlp-proto-http` in a virtual environment.

**Phoenix:** From the [Docker instructions](https://arize.com/docs/phoenix/self-hosting/deployment-options/docker), run a pinned Phoenix image on loopback, mapping port 6006. Set `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://localhost:6006/v1/traces`. For a fresh, local disposable instance without authentication, unset `OTEL_EXPORTER_OTLP_HEADERS` and `OTEL_EXPORTER_OTLP_TRACES_HEADERS`; do not expose that instance to the network.

```bash
unset OTEL_EXPORTER_OTLP_HEADERS OTEL_EXPORTER_OTLP_TRACES_HEADERS
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://localhost:6006/v1/traces python pilot.py
```

**Langfuse:** Start a fresh [self-hosted deployment](https://langfuse.com/self-hosting), create a project and keys, and set `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://localhost:3000/api/public/otel/v1/traces`. Use the [OTLP docs](https://langfuse.com/docs/opentelemetry/get-started) to set `OTEL_EXPORTER_OTLP_HEADERS` to the encoded Basic value for those project credentials. Clear any per-signal header override.

```bash
unset OTEL_EXPORTER_OTLP_TRACES_HEADERS
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://localhost:3000/api/public/otel/v1/traces python pilot.py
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

| Decision | Arize Phoenix | Langfuse |
| --- | --- | --- |
| Small local deployment | [One Phoenix container](https://arize.com/docs/phoenix/self-hosting/deployment-options/docker) can expose the local UI and OTLP HTTP collector. | [Langfuse self-host architecture](https://langfuse.com/self-hosting) includes backing services for relational, analytical and blob storage. |
| Trace integration | [OpenTelemetry tracing](https://arize.com/docs/phoenix/tracing/how-to-tracing/setup-tracing) with OpenInference attributes for specialized views. | [OpenTelemetry HTTP ingest](https://langfuse.com/docs/opentelemetry/get-started) uses project keys; check how generic spans render. |
| Paid service boundary | Local test uses Phoenix, not the separate Arize AX managed product. | Local test does not use Langfuse Cloud; paid edition and hosted plans are outside the budget. |

## Price for the same workload

**30 days, one developer, 1,000 two-span local traces**, on an owned workstation with spare disk and CPU: **Phoenix $0, Langfuse $0** ($0 for the self-hosted OSS use in this pilot and $0 incremental infrastructure). No paid retention service, model calls or enterprise features. Excludes electricity, maintenance and backup storage; a production quote must size each backing service rather than assuming identical infrastructure.

## What switching involves

Preserve request IDs, instrumentation and owner-approved trace exports; use a fresh endpoint and credentials. Rebuild project mapping, evaluator connections and dashboards. Test parent-child linkage, semantic attribute mapping and text redaction on a dual-export sample, then verify retention and restore with the new deployment before discarding the old one.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. Revisit the linked releases and repeat the fixture after relevant API, coverage or pricing changes.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Local collector and container | [Official source](https://arize.com/docs/phoenix/self-hosting/deployment-options/docker) | Phoenix self-hosted | 2026-12-18 | Documented only |
| Local OTLP path and credentials | [Official source](https://langfuse.com/docs/opentelemetry/get-started) | Langfuse self-hosted ≥3.22.0 | 2026-12-18 | Documented only |
| Backing services | [Official source](https://langfuse.com/self-hosting) | Langfuse self-hosted | 2026-12-18 | Documented only |

{{faq}}
