---
slug: how-to-use-deepeval
type: guide
group: evaluation
title: "How to Use DeepEval to Unit-Test LLM Outputs"
description: "Install DeepEval in Python, write pytest-style LLMTestCase checks with assert_test, run deepeval test run in CI, and configure custom judges."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/10-evaluation
  - phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks
  - phases/14-agent-engineering/30-eval-driven-agent-development
sources:
  - https://deepeval.com/docs/getting-started
  - https://deepeval.com/docs/metrics-introduction
faq:
  - q: "How does DeepEval integrate with pytest?"
    a: "DeepEval plugs directly into pytest. Running deepeval test run collects test_*.py files, executes assert_test() assertions, and exits non-zero when a metric falls below its threshold."
  - q: "Which judge model does DeepEval use by default?"
    a: "DeepEval's LLM-based metrics default to OpenAI and require OPENAI_API_KEY unless you pass a custom judge model (such as Anthropic, Ollama, or a local OpenAI-compatible server) via the model parameter."
  - q: "What fields belong in an LLMTestCase for RAG testing?"
    a: "Pass input, actual_output, retrieval_context (a list of retrieved passages), and expected_output when grading correctness or recall."
  - q: "When should I pick DeepEval over Braintrust?"
    a: "Pick DeepEval when you want LLM tests written and executed like regular Python pytest unit tests in CI. Pick Braintrust when you want a hosted platform for dataset management, traces, and experiment diffs."
---

Use DeepEval when you want to write LLM and RAG evaluations as standard Python `pytest` tests using `LLMTestCase` and `assert_test()`, with pass/fail exit codes ready for CI. If you want hosted experiment comparison and production trace logging in one web workspace, compare [Braintrust](/how-to/use-braintrust).

## 1. Install DeepEval

Install `deepeval` in your Python test environment. If you use default OpenAI judge models, export `OPENAI_API_KEY` in your shell before running tests.

```bash
pip install -U deepeval
```

DeepEval builds on `pytest`, so your existing fixtures, parametrization, and CI test runners work with the same file layout.

## 2. Write a pytest-style LLM evaluation test

Save the following test as `test_policy_rag.py`. Construct an `LLMTestCase` with the prompt, model output, and retrieved context, then assert against a metric threshold with `assert_test()`.

```python
from deepeval import assert_test
from deepeval.metrics import FaithfulnessMetric
from deepeval.test_case import LLMTestCase

def test_monthly_refund_is_faithful():
    metric = FaithfulnessMetric(threshold=0.7)
    test_case = LLMTestCase(
        input="What is the refund window for monthly plans?",
        actual_output="Monthly plans allow refunds within 14 days.",
        retrieval_context=["Monthly plans allow refunds within 14 days."],
    )
    assert_test(test_case, [metric])
```

For custom rubrics that do not match a built-in metric, use `GEval` with explicit `criteria` and `evaluation_params` (such as `LLMTestCaseParams.INPUT` and `LLMTestCaseParams.ACTUAL_OUTPUT`).

## 3. Run the suite with deepeval test run

Execute the test file with `deepeval test run`. DeepEval runs your tests in parallel by default and prints the score and reason for each metric.

```bash
deepeval test run test_policy_rag.py
```

Add `-n` to control parallel worker count when you hit judge API rate limits, or pass `-i` (`--ignore-errors`) only during exploratory runs, never in release CI.

## 4. Keep LLM unit tests fast and dependable in CI

| Practice | Recommendation | Why it matters |
|---|---|---|
| Split test tiers | Run deterministic checks on every PR, LLM judges nightly or on prompt edits | Controls judge latency and API cost |
| Pin judge models | Specify `model="gpt-4o-mini"` (or a fixed local model) explicitly | Prevents silent score shifts when defaults change |
| Set realistic thresholds | Calibrate `threshold` on a hand-labeled golden set | Avoids flaky builds from noisy 0.99 cutoffs |
| Log failure reasons | Read `metric.reason` on every failed case | Distinguishes prompt bugs from judge misunderstandings |

Combine DeepEval with [how to evaluate RAG](/how-to/evaluate-rag) and [how to test an AI agent](/how-to/test-an-ai-agent). Learn evaluation design in the [LLM evaluation lesson](/learn/llm-engineering/evaluation) and the [LLM evaluation frameworks lesson](/learn/nlp-foundations-to-advanced/llm-evaluation-frameworks).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install deepeval`, pytest integration, `deepeval test run` | DeepEval Getting Started | Current docs | 2026-12-18 | Documented only |
| `LLMTestCase`, `assert_test(test_case, [metric])` API | DeepEval Getting Started | Current docs | 2026-12-18 | Documented only |
| Built-in metrics (`FaithfulnessMetric`, `GEval`) and `threshold` | DeepEval Metrics Introduction | Current docs | 2026-12-18 | Documented only |
| Custom judge `model` parameter and OpenAI default requirement | DeepEval Metrics Introduction | Current docs | 2026-12-18 | Documented only |

{{faq}}
