---
slug: how-to-use-wandb-weave
type: guide
group: evaluation
title: "How to Use Weights & Biases Weave for LLM Tracing"
description: "Install W&B Weave, call weave.init(), trace Python functions with @weave.op(), and run structured LLM evaluations inside your W&B workspace."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/13-llm-observability
  - phases/14-agent-engineering/24-agent-observability-platforms
  - phases/11-llm-engineering/10-evaluation
sources:
  - https://weave-docs.wandb.ai/quickstart/
  - https://weave-docs.wandb.ai/guides/tracking/ops
  - https://weave-docs.wandb.ai/guides/core-types/evaluations
faq:
  - q: "What does @weave.op() record automatically?"
    a: "@weave.op() logs function inputs, outputs, latency, nested child calls, and exceptions to your Weights & Biases Weave project."
  - q: "Do I need a Weights & Biases account to use Weave?"
    a: "Weave logs traces to Weights & Biases Cloud by default (requiring WANDB_API_KEY) and also supports self-hosted W&B Server deployments."
  - q: "Does Weave automatically patch OpenAI or Anthropic clients?"
    a: "Yes. After weave.init('team/project'), Weave automatically traces supported LLM SDK calls even when they run inside your own @weave.op() functions."
  - q: "When should I pick W&B Weave over OpenLLMetry?"
    a: "Pick W&B Weave when your team already uses Weights & Biases and wants combined tracing, prompt versioning, and Evaluation scorecards. Pick OpenLLMetry when you want vendor-neutral OpenTelemetry export to Datadog, Grafana, or Honeycomb."
---

Use Weights & Biases Weave when you want lightweight Python tracing with `@weave.op()` plus built-in `weave.Evaluation` scorecards inside your W&B workspace. If you want vendor-neutral OpenTelemetry instrumentation that exports to existing APM stacks such as Datadog or Grafana, compare [OpenLLMetry](/how-to/use-openllmetry).

## 1. Install Weave and configure your W&B API key

Install `weave` in Python (alongside your LLM SDK if you want automatic client tracing). Export `WANDB_API_KEY` in your shell or run `wandb login` once on your machine.

```bash
pip install weave openai
```

Replace `TEAM_NAME/PROJECT_NAME` below with your actual W&B entity and project name.

## 2. Initialize Weave and decorate functions with @weave.op()

Call `weave.init()` once at startup and decorate each pipeline stage with `@weave.op()` so Weave captures the full parent-child call tree.

```python
import weave

weave.init("your-team/policy-rag")

@weave.op()
def retrieve_policy(question: str) -> str:
    return "Monthly plans allow refunds within 14 days."

@weave.op()
def answer_question(question: str) -> str:
    context = retrieve_policy(question)
    return f"Policy: {context}"

print(answer_question("What is the monthly refund window?"))
```

When you run the script, Weave prints a direct trace URL in your terminal. Open it to inspect inputs, outputs, and nested latencies immediately.

## 3. Run a structured Evaluation with scorers

Group a dataset and Python scorer functions into `weave.Evaluation` to track quality across prompt or model revisions in the same project.

```python
import asyncio
import weave

weave.init("your-team/policy-rag")

examples = [
    {"question": "What is the monthly refund window?", "expected": "14 days"},
    {"question": "What is the annual refund window?", "expected": "30 days"},
]

@weave.op()
def contains_expected(expected: str, output: str) -> dict:
    return {"match": expected in output}

@weave.op()
def model_fn(question: str) -> str:
    return "Monthly plans allow refunds within 14 days."

evaluation = weave.Evaluation(dataset=examples, scorers=[contains_expected])
asyncio.run(evaluation.evaluate(model_fn))
```

Calling `evaluation.evaluate()` logs every row's output and scorer result so you can compare runs side by side in the Weave UI.

## 4. Keep traces clean in production

| Practice | Why it matters |
|---|---|
| Call `weave.init()` once at app startup | Avoids duplicate client setup per request |
| Decorate retrieval and tool helpers with `@weave.op()` | Shows whether latency came from retrieval or the LLM |
| Redact PII from traced inputs and outputs (`postprocess_inputs`, `postprocess_output`, or client PII redaction) | Prevents customer data in prompts or replies from reaching hosted logs |
| Pair traces with `weave.Evaluation` | Turns production bug traces into regression datasets |

Study tracing architecture in the [LLM observability lesson](/learn/infrastructure-and-production/llm-observability) and the [agent observability platforms lesson](/learn/agent-engineering/agent-observability-platforms).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install weave openai`, `weave.init('TEAM_NAME/PROJECT_NAME')`, `@weave.op()` | W&B Weave Quickstart | Current docs | 2026-12-18 | Documented only |
| Automatic tracing of supported LLM libraries after `weave.init()` | W&B Weave Quickstart & Ops docs | Current docs | 2026-12-18 | Documented only |
| `weave.Evaluation(dataset=..., scorers=...)` and `asyncio.run(evaluation.evaluate(...))` | W&B Weave Evaluations docs | Current docs | 2026-12-18 | Documented only |
| `WANDB_API_KEY` authentication for W&B Cloud | W&B Weave Quickstart | Current docs | 2026-12-18 | Documented only |

{{faq}}
