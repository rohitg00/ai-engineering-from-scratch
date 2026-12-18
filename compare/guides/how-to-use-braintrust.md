---
slug: how-to-use-braintrust
type: guide
group: evaluation
title: "How to Use Braintrust for LLM Evals and Tracing"
description: "Install the Braintrust Python SDK and autoevals, write an Eval() script with datasets and scorers, run bt eval, and compare experiments."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/10-evaluation
  - phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks
  - phases/14-agent-engineering/30-eval-driven-agent-development
sources:
  - https://github.com/braintrustdata/braintrust-sdk-python
  - https://docs.braintrust.dev
faq:
  - q: "What three components does a Braintrust Eval() call require?"
    a: "Every Eval() call takes a data function returning input and expected pairs, a task function running your prompt or pipeline, and a scores list of scoring functions."
  - q: "Can Braintrust score outputs without calling an LLM judge?"
    a: "Yes. You can use deterministic scorers from autoevals such as LevenshteinScorer, ExactMatch, or custom Python functions returning a float between 0 and 1."
  - q: "Which CLI runs Braintrust Python eval files?"
    a: "The Braintrust Python SDK quickstart installs the standalone bt CLI and runs eval scripts with bt eval <file.py>."
  - q: "When should I choose Braintrust over DeepEval?"
    a: "Choose Braintrust when you want hosted experiment comparison, dataset versioning, and production trace logging in one UI. Choose DeepEval when you want pytest-native unit tests running directly inside CI."
---

Use Braintrust when you want structured `Eval()` experiments, versioned datasets, side-by-side diff tables, and production trace logging across your team. If you prefer pytest-style LLM unit tests in local CI with minimal external platform setup, compare [DeepEval](/how-to/use-deepeval).

## 1. Install the Braintrust SDK, autoevals, and bt CLI

Install `braintrust` and `autoevals` in Python, then install the standalone `bt` CLI from the Braintrust CLI instructions. Export `BRAINTRUST_API_KEY` in your shell before running evaluations.

```bash
pip install braintrust autoevals
```

The `braintrust` package also includes built-in auto-instrumentation for OpenAI, Anthropic, LiteLLM, MCP, Mistral, and Cohere SDKs.

## 2. Write a repeatable Eval() script

Save the following evaluation as `eval_refund.py`. Keep `data`, `task`, and `scores` cleanly separated so you can swap prompts or models while keeping the test cases fixed.

```python
from autoevals import LevenshteinScorer
from braintrust import Eval

def answer_refund(question: str) -> str:
    if "monthly" in question.lower():
        return "Monthly plans allow refunds within 14 days."
    return "Not specified in policy."

Eval(
    "Policy Support Eval",
    data=lambda: [
        {
            "input": "What is the refund window for monthly plans?",
            "expected": "Monthly plans allow refunds within 14 days.",
        },
        {
            "input": "Can I pause a monthly plan?",
            "expected": "Not specified in policy.",
        },
    ],
    task=answer_refund,
    scores=[LevenshteinScorer],
)
```

Start with deterministic scorers or custom Python functions before adding LLM-as-a-judge scorers so your baseline stays fast and cheap to run on every change.

## 3. Run the evaluation and inspect experiment diffs

Run `bt eval` with `BRAINTRUST_API_KEY` set in your environment. Braintrust executes every test case, prints aggregate score summaries in the terminal, and uploads the experiment for side-by-side comparison against the previous run.

```bash
bt eval eval_refund.py
```

Inspect individual regressions in the experiment view rather than trusting the mean score alone. One broken edge case can hide behind a high average.

## 4. Structure datasets and scorers for continuous improvement

| Layer | Practice | Why it matters |
|---|---|---|
| Dataset | Promote real production failures into versioned eval rows | Keeps tests grounded in real user errors |
| Deterministic scorers | Check exact format, refusals, and required facts first | Fast, zero-cost, and zero judge drift |
| LLM judges | Add rubric-based graders only for open-ended quality | Captures nuance after deterministic checks pass |
| Experiment diffs | Compare every prompt edit against the main baseline | Finds regressions before release |

Pair Braintrust runs with [how to evaluate RAG](/how-to/evaluate-rag) and [how to test an AI agent](/how-to/test-an-ai-agent). Study evaluation methodology in the [LLM evaluation lesson](/learn/llm-engineering/evaluation) and the [eval-driven agent development lesson](/learn/agent-engineering/eval-driven-agent-development).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install braintrust autoevals` and `Eval(name, data, task, scores)` | `braintrustdata/braintrust-sdk-python` README | Current docs | 2026-12-18 | Documented only |
| `LevenshteinScorer` from `autoevals` and `bt eval` CLI command | `braintrustdata/braintrust-sdk-python` README | Current docs | 2026-12-18 | Documented only |
| Built-in auto-instrumentation list (OpenAI, Anthropic, LiteLLM, MCP) | `braintrustdata/braintrust-sdk-python` README | Current docs | 2026-12-18 | Documented only |
| `BRAINTRUST_API_KEY` environment variable requirement | `braintrustdata/braintrust-sdk-python` README | Current docs | 2026-12-18 | Documented only |

{{faq}}
