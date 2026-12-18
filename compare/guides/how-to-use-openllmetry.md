---
slug: how-to-use-openllmetry
type: guide
group: evaluation
title: "How to Use OpenLLMetry for OpenTelemetry LLM Tracing"
description: "Install traceloop-sdk, initialize OpenLLMetry with Traceloop.init(), decorate workflows and export OpenTelemetry LLM spans to any OTLP collector."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/20-opentelemetry-genai
  - phases/14-agent-engineering/23-otel-genai-conventions
  - phases/17-infrastructure-and-production/13-llm-observability
sources:
  - https://github.com/traceloop/openllmetry
  - https://traceloop.com/docs/openllmetry/getting-started-python
  - https://traceloop.com/docs/openllmetry/integrations/otel-collector
faq:
  - q: "Does OpenLLMetry lock me into Traceloop's hosted backend?"
    a: "No. OpenLLMetry emits standard OpenTelemetry spans and exports over OTLP to any compatible backend, including Datadog, Honeycomb, Grafana, SigNoz, Sentry, New Relic, and self-hosted OpenTelemetry Collectors."
  - q: "When should I set disable_batch=True in Traceloop.init()?"
    a: "Use disable_batch=True during local development or short CLI scripts so spans flush immediately. Keep batching enabled (the default) in production services."
  - q: "Can I use OpenLLMetry instrumentations without the Traceloop SDK wrapper?"
    a: "Yes. If your service already configures OpenTelemetry, you can install individual packages such as opentelemetry-instrumentation-openai directly."
  - q: "When should I choose OpenLLMetry over W&B Weave?"
    a: "Choose OpenLLMetry when your engineering team already runs an OpenTelemetry collector or APM platform and wants LLM spans inside the same distributed traces."
---

Use OpenLLMetry when you want open-source OpenTelemetry auto-instrumentation for LLM providers and vector databases that exports standard OTLP traces to your existing observability stack. If you want a hosted LLM workspace with built-in evaluation scorecards, compare [W&B Weave](/how-to/use-wandb-weave).

## 1. Install traceloop-sdk and point OTLP at your collector

Install `traceloop-sdk` in Python. Set `TRACELOOP_BASE_URL` (or pass `api_endpoint=...` to `Traceloop.init()`) so spans export to your OpenTelemetry Collector instead of the hosted Traceloop backend.

```bash
pip install traceloop-sdk
```

For a local OpenTelemetry Collector running on `http://127.0.0.1:4318`, export `TRACELOOP_BASE_URL="http://127.0.0.1:4318"` before starting your app. Setting only `OTEL_EXPORTER_OTLP_ENDPOINT` leaves `Traceloop.init()` pointed at the hosted endpoint, which returns early without `TRACELOOP_API_KEY`.

## 2. Initialize OpenLLMetry and trace workflows

Call `Traceloop.init()` once at startup to auto-instrument installed LLM and vector database clients (such as OpenAI, Anthropic, Qdrant, Chroma, and Weaviate). Add `@workflow` and `@task` decorators to group multi-step RAG or agent runs under one trace.

```python
from traceloop.sdk import Traceloop
from traceloop.sdk.decorators import task, workflow

Traceloop.init(app_name="policy-rag", disable_batch=True)

@task(name="retrieve_policy")
def retrieve_policy(question: str) -> str:
    return "Monthly plans allow refunds within 14 days."

@workflow(name="answer_policy_question")
def answer_question(question: str) -> str:
    context = retrieve_policy(question)
    return f"Policy: {context}"

print(answer_question("What is the monthly refund window?"))
```

Use `disable_batch=True` only in local testing or short scripts. Leave batching on in production servers so OTLP exports do not block request threads.

## 3. Control prompt content logging and privacy

By default, OpenLLMetry records prompts and completions on spans so you can debug model behavior. In environments with sensitive customer data, disable content capture before deploying to production.

```bash
export TRACELOOP_TRACE_CONTENT=false
```

Turning off content logging keeps token counts, model names, latencies, and error codes while stripping raw prompt and completion text from exported spans.

## 4. Pick between the full SDK and standalone instrumentors

| Approach | Package | Best for |
|---|---|---|
| All-in-one wrapper | `traceloop-sdk` (`Traceloop.init()`) | Fast setup on apps without an existing OTel config |
| Individual instrumentors | `opentelemetry-instrumentation-openai`, etc. | Services with an existing OpenTelemetry `TracerProvider` |
| OTLP collector routing | Export to local OTel Collector | Sends LLM spans to Datadog, Grafana, or Honeycomb |

Study OpenTelemetry GenAI semantic conventions in the [OpenTelemetry GenAI lesson](/learn/tools-and-protocols/opentelemetry-genai), the [OTel GenAI conventions lesson](/learn/agent-engineering/otel-genai-conventions), and the [LLM observability lesson](/learn/infrastructure-and-production/llm-observability).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install traceloop-sdk`, `Traceloop.init()`, `disable_batch=True` | `traceloop/openllmetry` README | Current docs | 2026-12-18 | Documented only |
| Supported OTLP destinations (Datadog, Honeycomb, Grafana, SigNoz, OTel Collector) | `traceloop/openllmetry` README | Current docs | 2026-12-18 | Documented only |
| Individual OTel instrumentors (`opentelemetry-instrumentation-openai`, etc.) | `traceloop/openllmetry` README | Current docs | 2026-12-18 | Documented only |
| `@workflow` / `@task` decorators and `TRACELOOP_TRACE_CONTENT=false` | OpenLLMetry Python Getting Started | Current docs | 2026-12-18 | Documented only |

{{faq}}
