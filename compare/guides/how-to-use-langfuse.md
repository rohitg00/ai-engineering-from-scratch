---
slug: how-to-use-langfuse
type: guide
group: evaluation
title: "How to Use Langfuse to Trace LLM Apps"
description: "Install the Langfuse Python SDK, configure environment keys, trace spans and generations with observe() or context managers and check self-hosting rules."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/13-llm-observability
  - phases/14-agent-engineering/24-agent-observability-platforms
  - phases/14-agent-engineering/23-otel-genai-conventions
sources:
  - https://langfuse.com/docs/observability/sdk/overview
  - https://langfuse.com/docs/observability/sdk/instrumentation
faq:
  - q: "Does the same Langfuse SDK code work for Cloud and self-hosted?"
    a: "Yes. Langfuse docs state that the Python and JS/TS SDKs use the same code for Langfuse Cloud and self-hosted servers; only the credentials and LANGFUSE_BASE_URL change."
  - q: "Which self-hosted Langfuse server version does Python SDK v5 require?"
    a: "The Langfuse SDK overview states that Python SDK v5 requires self-hosted Langfuse v4.59.0 or newer. Self-hosted Langfuse v3 users should use Python SDK v4."
  - q: "How do I avoid logging huge payloads with the observe decorator?"
    a: "Pass capture_input=False or capture_output=False on @observe(), or set LANGFUSE_OBSERVE_DECORATOR_IO_CAPTURE_ENABLED in the environment."
  - q: "When should I pick Langfuse over Arize Phoenix?"
    a: "Pick Langfuse when you want tracing combined with hosted or self-hosted prompt management and team workflows. Pick Arize Phoenix when you want a lightweight local OpenTelemetry collector first."
---

Use Langfuse when you need structured traces of multi-step RAG or agent runs, token counts, latency breakdowns, and prompt versioning. It runs in Langfuse Cloud or a self-hosted stack. If you want a minimal local OpenTelemetry collector with zero account setup, compare [Arize Phoenix](/how-to/use-arize-phoenix).

## 1. Install the SDK and set credentials

Install `langfuse` in Python and export your project keys and base URL. The SDK reads environment variables directly rather than parsing a `.env` file on its own.

```bash
pip install langfuse

export LANGFUSE_SECRET_KEY="sk-lf-..."
export LANGFUSE_PUBLIC_KEY="pk-lf-..."
export LANGFUSE_BASE_URL="https://cloud.langfuse.com"
```

If you run self-hosted Langfuse v3 (`>= 3.63.0`), pin Python SDK v4 with `pip install 'langfuse>=4,<5'` instead of installing SDK v5. For US or self-hosted deployments, set `LANGFUSE_BASE_URL` to `https://us.cloud.langfuse.com` or your own server URL.

## 2. Trace functions with @observe()

Add `@observe()` to capture function inputs, outputs, timings, and errors automatically. Mark model calls with `as_type="generation"` so Langfuse tracks them as LLM generations.

```python
from langfuse import get_client, observe

@observe()
def retrieve_policy(question: str) -> str:
    return "Monthly plans allow refunds within 14 days."

@observe(name="answer-generation", as_type="generation")
def draft_answer(question: str, context: str) -> str:
    return f"Based on policy: {context}"

@observe(name="support-rag")
def handle_question(question: str) -> str:
    context = retrieve_policy(question)
    return draft_answer(question, context)

print(handle_question("What is the monthly refund window?"))
get_client().flush()
```

Nested `@observe()` calls attach to the active parent trace automatically through OpenTelemetry context propagation.

## 3. Attach user and session attributes with context managers

When you need explicit span control, model metadata, or user-level filtering, use `start_as_current_observation()` with `propagate_attributes()`.

```python
from langfuse import get_client, propagate_attributes

langfuse = get_client()

with langfuse.start_as_current_observation(
    as_type="span",
    name="support-request",
    input={"question": "What is the monthly refund window?"},
) as root_span:
    with propagate_attributes(user_id="user_123", session_id="session_abc"):
        with langfuse.start_as_current_observation(
            as_type="generation",
            name="refund-reply",
            model="gpt-4o-mini",
        ) as generation:
            generation.update(output="Monthly plans allow refunds within 14 days.")

    root_span.update(output={"status": "answered"})
```

Grouping traces by `session_id` and `user_id` lets you inspect full multi-turn conversations and isolate which user flow drove cost spikes.

## 4. Check SDK compatibility and payload overhead

| Check | Documented rule | Why it matters |
|---|---|---|
| Python SDK v5 server minimum | Langfuse server `>= v4.59.0` (or Cloud v4) | Uses v4 Public API only |
| Self-hosted Langfuse v3 | Pin Python SDK v4 (requires server `>= 3.63.0`) | Prevents API version mismatch errors |
| Large document payloads | Set `capture_input=False` or `capture_output=False` | Avoids latency and storage bloat |
| Short-lived scripts | Flush client before exit | Ensures buffered spans reach the server |

Learn the underlying span model in the [LLM observability lesson](/learn/infrastructure-and-production/llm-observability), the [agent observability platforms lesson](/learn/agent-engineering/agent-observability-platforms), and the [OpenTelemetry GenAI conventions lesson](/learn/agent-engineering/otel-genai-conventions).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install langfuse` and `LANGFUSE_SECRET_KEY`, `PUBLIC_KEY`, `BASE_URL` | Langfuse SDK Overview | Python SDK v5 docs | 2026-12-18 | Documented only |
| Compatibility matrix: Python SDK v5 requires server `>= v4.59.0` | Langfuse SDK Overview | Python SDK v5 docs | 2026-12-18 | Documented only |
| `start_as_current_observation`, `propagate_attributes`, `get_client` | Langfuse Instrumentation docs | Current docs | 2026-12-18 | Documented only |
| `@observe()` decorator and `capture_input`/`capture_output` flags | Langfuse Instrumentation docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
