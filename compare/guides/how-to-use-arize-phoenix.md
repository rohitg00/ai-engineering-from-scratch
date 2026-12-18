---
slug: how-to-use-arize-phoenix
type: guide
group: evaluation
title: "How to Use Arize Phoenix for LLM Tracing"
description: "Install arize-phoenix-otel, call phoenix.otel.register(), choose gRPC or HTTP OTLP transport and inspect OpenTelemetry LLM traces locally."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/13-llm-observability
  - phases/13-tools-and-protocols/20-opentelemetry-genai
  - phases/14-agent-engineering/23-otel-genai-conventions
sources:
  - https://arize.com/docs/phoenix/sdk-api-reference/python/arize-phoenix-otel
faq:
  - q: "What endpoint does phoenix.otel.register() use by default?"
    a: "When PHOENIX_COLLECTOR_ENDPOINT is unset, register() targets http://localhost:6006 and exports OTLP spans over gRPC to localhost:4317."
  - q: "How do I send spans over HTTP instead of gRPC?"
    a: "Pass endpoint='http://localhost:6006/v1/traces' or pass protocol='http/protobuf' to register(). Use HTTP when gRPC port 4317 is blocked by a reverse proxy or managed host."
  - q: "Does arize-phoenix-otel need to match the Phoenix server version?"
    a: "No. The official docs state that arize-phoenix-otel is versioned independently of the Phoenix server, with no version pairing to track."
  - q: "Should I set batch=True in production?"
    a: "Yes. register() uses SimpleSpanProcessor (batch=False) by default for immediate local visibility. Pass batch=True in production so span exports do not block request threads."
---

Use Arize Phoenix when you want OpenTelemetry-native LLM tracing with OpenInference semantic conventions that starts locally on your machine with minimal dependencies. If you want a hosted platform centered on prompt management alongside tracing, also compare [Langfuse](/how-to/use-langfuse).

## 1. Install the Phoenix OpenTelemetry wrapper

Install `arize-phoenix-otel` and an OpenInference instrumentor for your LLM client, plus `arize-phoenix` if you plan to run the collector locally.

```bash
pip install arize-phoenix-otel openinference-instrumentation-openai
pip install arize-phoenix
phoenix serve
```

`phoenix serve` starts a local collector with the UI on port `6006` and OTLP gRPC on port `4317`. For a hosted collector, skip `arize-phoenix` and set `PHOENIX_COLLECTOR_ENDPOINT` and `PHOENIX_API_KEY`.

## 2. Register the tracer provider at startup

Call `register()` once when your application starts. It reads `PHOENIX_COLLECTOR_ENDPOINT`, `PHOENIX_PROJECT`, and `PHOENIX_API_KEY` from the environment or a `.env.phoenix` file.

```python
from phoenix.otel import register

tracer_provider = register(
    project_name="rag-service",
    protocol="http/protobuf",
    batch=True,
    auto_instrument=True,
)
```

Leaving `endpoint` unset lets `PHOENIX_COLLECTOR_ENDPOINT` take effect for hosted deployments while defaulting to `http://localhost:6006/v1/traces` locally with `protocol="http/protobuf"`. Passing `auto_instrument=True` attaches installed OpenInference instrumentors such as `openinference-instrumentation-openai`. Set `batch=False` during local debugging when you want each span exported right away.

## 3. Add manual spans around custom retrieval steps

Use the returned `tracer_provider` to wrap custom retrieval, reranking, or tool-execution code so every step appears in the same trace tree as your model calls.

```python
tracer = tracer_provider.get_tracer(__name__)

def answer_question(question: str) -> str:
    with tracer.start_as_current_span("retrieve-policy") as span:
        span.set_attribute("input.value", question)
        passage = "Monthly plans allow refunds within 14 days."
        span.set_attribute("output.value", passage)
    return passage

print(answer_question("What is the monthly refund deadline?"))
```

Open `http://localhost:6006` in your browser to inspect the span tree, latency breakdown, and attributes for each request.

## 4. Understand OTLP transport selection rules

| Configuration | Transport selected | Target address |
|---|---|---|
| Default (no env vars) | gRPC | `http://localhost:4317` |
| `endpoint="http://localhost:6006/v1/traces"` | HTTP (`http/protobuf`) | Exact URL as given |
| `PHOENIX_COLLECTOR_ENDPOINT="http://localhost:6006"` + `protocol="http/protobuf"` | HTTP (`http/protobuf`) | `http://localhost:6006/v1/traces` |
| Phoenix Cloud URL | HTTP (`http/protobuf`) | Cloud collector endpoint |

Passing an explicit `protocol` removes guesswork when deploying behind an ingress controller or proxy that blocks gRPC. Study OpenTelemetry tracing internals in the [OpenTelemetry GenAI lesson](/learn/tools-and-protocols/opentelemetry-genai) and the [LLM observability lesson](/learn/infrastructure-and-production/llm-observability).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install arize-phoenix-otel` and independent server versioning | Arize Phoenix `arize-phoenix-otel` docs | Current docs | 2026-12-18 | Documented only |
| `register()` defaults: `localhost:6006`, gRPC `4317`, `batch=False` | Arize Phoenix `arize-phoenix-otel` docs | Current docs | 2026-12-18 | Documented only |
| Environment variables (`PHOENIX_COLLECTOR_ENDPOINT`, `PHOENIX_PROJECT`, `.env.phoenix`) | Arize Phoenix `arize-phoenix-otel` docs | Current docs | 2026-12-18 | Documented only |
| Protocol selection rules for gRPC vs `http/protobuf` and `/v1/traces` | Arize Phoenix `arize-phoenix-otel` docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
