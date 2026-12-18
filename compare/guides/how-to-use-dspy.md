---
slug: how-to-use-dspy
type: guide
group: start
title: "How to Use DSPy to Program and Optimize Prompts"
description: "Install DSPy in Python, configure dspy.LM, define typed Signatures and ChainOfThought modules, and optimize prompts against an explicit metric."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/01-prompt-engineering
  - phases/11-llm-engineering/02-few-shot-cot
  - phases/11-llm-engineering/10-evaluation
sources:
  - https://github.com/stanfordnlp/dspy
  - https://dspy.ai/current/
faq:
  - q: "What problem does DSPy solve compared to hand-writing prompt strings?"
    a: "DSPy separates program structure (typed Signatures and Modules) from prompt wording. When you change models or add training examples, DSPy optimizers recompile few-shot demos and instructions against your metric."
  - q: "Do I need a large labeled dataset to use DSPy optimizers?"
    a: "No. BootstrapFewShot works with as few as 10 to 20 labeled examples, while MIPROv2 benefits from 50 to 200 examples plus an explicit Python scoring metric."
  - q: "Can DSPy call local models and multiple hosted providers?"
    a: "Yes. dspy.LM uses provider/model strings (for example openai/gpt-4o-mini or ollama_chat/llama3.2) so you can swap models without rewriting module signatures."
  - q: "When should I use DSPy instead of a simple prompt template?"
    a: "Use DSPy when you have a measurable task metric, multi-step pipelines, or frequent model switches where manual prompt tuning drifts. Stick to a plain prompt template for one-off prototypes with no metric yet."
---

Use DSPy when you have a measurable metric and want typed Python `Signature` and `Module` classes compiled into prompts automatically. If you do not yet have a metric or small dev set, build an evaluation baseline first using [how to evaluate RAG](/how-to/evaluate-rag).

## 1. Install DSPy and configure a language model

Install `dspy` in Python and export the API key for your provider (such as `OPENAI_API_KEY`) before running your script.

```bash
pip install dspy
```

Configure the active model once with `dspy.configure(lm=dspy.LM(...))`.

## 2. Define a typed Signature and ChainOfThought module

Declare input and output fields as a `dspy.Signature` subclass instead of concatenating brittle prompt strings. Wrap it in `dspy.ChainOfThought` to add explicit reasoning before the structured answer.

```python
from typing import Literal
import dspy

dspy.configure(lm=dspy.LM("openai/gpt-4o-mini"))

class ClassifyTicket(dspy.Signature):
    """Classify a customer support message by category and urgency."""

    message: str = dspy.InputField()
    category: Literal["billing", "bug", "account"] = dspy.OutputField()
    urgent: bool = dspy.OutputField()

classifier = dspy.ChainOfThought(ClassifyTicket)
result = classifier(message="Invoice 4021 charged my company card twice today.")

print(result.category, result.urgent, result.reasoning)
```

Because inputs and outputs are typed fields, DSPy handles output formatting and parsing while keeping your application code clean.

## 3. Optimize the module against a real metric

Create a small labeled training set of `dspy.Example(...).with_inputs("message")` objects, write a Python metric function, and compile an optimized program with `dspy.BootstrapFewShot` (or `dspy.MIPROv2` for larger sets).

```python
trainset = [
    dspy.Example(
        message="My card was billed twice for March.",
        category="billing",
        urgent=True,
    ).with_inputs("message"),
    dspy.Example(
        message="How do I update my profile avatar?",
        category="account",
        urgent=False,
    ).with_inputs("message"),
]

def exact_match(example, pred, trace=None) -> bool:
    return example.category == pred.category and example.urgent == pred.urgent

optimizer = dspy.BootstrapFewShot(metric=exact_match, max_bootstrapped_demos=2)
compiled = optimizer.compile(classifier, trainset=trainset)
compiled.save("compiled_classifier.json")
```

Inspect the exact compiled prompt sent to the model at any time by calling `dspy.inspect_history(n=1)`.

## 4. Follow DSPy best practices before deploying

| Practice | Recommendation | Why it matters |
|---|---|---|
| Hold out a dev set | Never evaluate an optimizer on its own `trainset` | Prevents overfitting few-shot examples |
| Save compiled state | Call `compiled.save(...)` and commit JSON artifacts | Makes production prompts versioned and reproducible |
| Inspect prompts | Run `dspy.inspect_history()` after compiling | Confirms no prompt bloat or unintended wording |
| Budget optimizer runs | Start with `BootstrapFewShot` before `MIPROv2` | Keeps optimization API spend predictable |

Study prompt structure and reasoning in the [prompt engineering lesson](/learn/llm-engineering/prompt-engineering), the [few-shot CoT lesson](/learn/llm-engineering/few-shot-cot), and the [LLM evaluation lesson](/learn/llm-engineering/evaluation).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install dspy`, `dspy.LM`, `dspy.configure()` | `stanfordnlp/dspy` README & DSPy docs | Current docs | 2026-12-18 | Documented only |
| `dspy.Signature`, `InputField`, `OutputField`, `dspy.ChainOfThought` | DSPy official docs | Current docs | 2026-12-18 | Documented only |
| `dspy.Example(...).with_inputs()`, `BootstrapFewShot`, `MIPROv2`, `.save()` | DSPy official docs | Current docs | 2026-12-18 | Documented only |
| `dspy.inspect_history()` prompt inspection helper | DSPy official docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
