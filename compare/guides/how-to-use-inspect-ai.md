---
slug: how-to-use-inspect-ai
type: guide
group: evaluation
title: "How to Use Inspect AI for LLM and Agent Evaluations"
description: "Install Inspect AI, define an @task evaluation with datasets, solvers, and scorers, run inspect eval from the CLI, and review logs in inspect view."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/10-evaluation
  - phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks
  - phases/14-agent-engineering/30-eval-driven-agent-development
sources:
  - https://inspect.aisi.org.uk/
  - https://github.com/UKGovernmentBEIS/inspect_ai
faq:
  - q: "Who maintains Inspect AI?"
    a: "Inspect AI is an open-source (MIT-licensed) evaluation framework created and maintained by the UK AI Security Institute (AISI)."
  - q: "What are the three core building blocks of an Inspect AI task?"
    a: "Every @task returns a Task combining a dataset of Sample objects, a solver pipeline (such as system_message and generate), and a scorer (such as match, includes, or model_graded_fact)."
  - q: "Can Inspect AI evaluate tool-using and sandboxed coding agents?"
    a: "Yes. Inspect AI includes built-in tool calling, ReAct-style agent loops, and Docker or Kubernetes sandbox environments to isolate untrusted agent commands. Avoid the local sandbox for untrusted code because it executes directly on your host."
  - q: "When should I pick Inspect AI over pytest-style eval libraries?"
    a: "Pick Inspect AI when you want reproducible benchmark suites, rich transcript logs via inspect view, multi-turn tool/sandbox evaluations, and 200+ ready-made community benchmarks."
---

Use Inspect AI for open-source, MIT-licensed LLM benchmarks, sandboxed multi-turn agent evaluations, and interactive transcript logs (`inspect view`) without vendor lock-in.

## 1. Install Inspect AI and your model SDK

Install `inspect-ai` along with the SDK for the model provider you plan to evaluate (such as `openai` or `anthropic`). Export your provider API key (for example `OPENAI_API_KEY`) before running evaluations.

```bash
pip install inspect-ai openai
```

Inspect AI writes structured `.eval` log files locally to `./logs/` on every run so you can diff transcripts across models and prompts.

## 2. Write a reproducible @task evaluation

Save the following evaluation as `refund_eval.py`. Combine a list of `Sample` records, a solver chain, and an exact deterministic scorer (`exact()`).

```python
from inspect_ai import Task, task
from inspect_ai.dataset import Sample
from inspect_ai.scorer import exact
from inspect_ai.solver import generate, system_message

@task
def refund_policy_eval() -> Task:
    return Task(
        dataset=[
            Sample(
                input="What is the refund window for monthly plans?",
                target="14 days",
            ),
            Sample(
                input="What is the refund window for annual plans?",
                target="30 days",
            ),
        ],
        solver=[
            system_message(
                "Monthly plans allow refunds within 14 days. "
                "Annual plans allow refunds within 30 days. "
                "Reply with only the refund window, such as '14 days' or '30 days'."
            ),
            generate(),
        ],
        scorer=exact(),
    )
```

Start with deterministic scorers (`exact()`, `match()`, `includes()`) before adding LLM-graded scorers (`model_graded_fact()`) so your core checks stay cheap and reproducible. Use `exact()` or `match(location="exact")` instead of substring `includes()` or default `match()` for numbers so wrong answers like `130 days` never match `30 days`.

## 3. Run the evaluation and inspect transcripts

Run the task from the CLI with `inspect eval`, passing the target `--model`. Then open the interactive log viewer with `inspect view` bound to localhost (`127.0.0.1`).

```bash
inspect eval refund_eval.py --model openai/gpt-4o-mini
inspect view --host 127.0.0.1 --port 7575
```

Open `http://127.0.0.1:7575` in your browser to inspect per-sample prompts, model responses, token usage, and scorer explanations.

## 4. Scale evaluations across models and agent sandboxes

| Feature | How Inspect AI handles it | Why it matters |
|---|---|---|
| Cross-model sweeps | Pass `--model` with OpenAI, Anthropic, Gemini, vLLM, or Ollama | Benchmarks multiple models on the exact same task file |
| Agent sandboxes | Declare `sandbox="docker"` on a `Task` | Isolates untrusted agent bash and Python tool calls |
| Sample caps | Pass `--limit 10` during rapid iteration | Tests new solvers cheaply before running full suites |
| Log replay | Store `.eval` logs as CI artifacts | Lets teammates audit exact failure transcripts |

Pair Inspect AI with [how to test an AI agent](/how-to/test-an-ai-agent) and [how to evaluate RAG](/how-to/evaluate-rag). Study evaluation design in the [LLM evaluation lesson](/learn/llm-engineering/evaluation) and the [eval-driven agent development lesson](/learn/agent-engineering/eval-driven-agent-development).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| UK AI Security Institute maintenance and 200+ pre-built evaluations | `UKGovernmentBEIS/inspect_ai` README | Current docs | 2026-12-18 | Documented only |
| `@task`, `Task`, `Sample`, `system_message`, `generate`, `includes` | Inspect AI official docs | Current docs | 2026-12-18 | Documented only |
| `inspect eval <file> --model <provider/model>` and `inspect view` CLI | Inspect AI official docs | Current docs | 2026-12-18 | Documented only |
| Built-in tool usage, model-graded scorers, and sandboxed agent evals | Inspect AI official docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
