---
slug: dspy-vs-langchain
type: comparison
group: concepts
title: "DSPy vs LangChain for evaluated classifiers"
description: "Compare a DSPy signature with a LangChain prompt and schema, and decide whether optimizing against labeled examples fits."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/10-evaluation
  - phases/11-llm-engineering/01-prompt-engineering
  - phases/11-llm-engineering/03-structured-outputs
sources:
  - https://dspy.ai/current/getting-started/class-based-signatures/
  - https://dspy.ai/current/api/modules/Predict/
  - https://dspy.ai/current/api/optimizers/MIPROv2/
  - https://dspy.ai/current/community/upgrading-to-3-5/
  - https://github.com/stanfordnlp/dspy/blob/main/LICENSE
  - https://docs.langchain.com/oss/python/langchain/models
  - https://docs.langchain.com/oss/python/releases/changelog
  - https://github.com/langchain-ai/langchain/blob/master/LICENSE
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
  - https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing
faq:
  - q: "Does using DSPy automatically improve accuracy?"
    a: "No. A Predict baseline is not an optimized model, and a compiled pipeline still needs a held-out test."
---

Choose DSPy if you have labeled examples and a metric, and want to optimize a modular classifier against that metric. Choose LangChain if you need a transparent application pipeline with a prompt and schema you maintain directly. Switching probably isn't worth it if the baseline already clears the quality bar or you have no trustworthy held-out data.

## Do the same job: establish a baseline for routing a labeled ticket

Install `dspy` for the first script or `langchain-openai` for the second. Set `OPENAI_API_KEY` in either case. Append one client to the shared fixture. Both should print `{"label":"billing"}`. This one fixture checks the interface; it is not a training set or evidence of quality.

```python
from typing import Literal

from pydantic import BaseModel


class Route(BaseModel):
    label: Literal["billing", "other"]


prompt = "Classify as billing or other. Ticket: I was charged twice."
```

### DSPy: declare what the program predicts

```python
import dspy


class Classify(dspy.Signature):
    """Classify the customer ticket as billing or other."""

    ticket: str = dspy.InputField()
    label: Literal["billing", "other"] = dspy.OutputField()


dspy.configure(lm=dspy.LM("openai/gpt-5.4-mini"))
prediction = dspy.Predict(Classify)(ticket="I was charged twice.")
result = Route(label=prediction.label)
assert result.label == "billing", result
print(result.model_dump_json())
```

### LangChain: own the prompt and the model wrapper

```python
from langchain_openai import ChatOpenAI

classifier = ChatOpenAI(model="gpt-5.4-mini").with_structured_output(Route)
result = classifier.invoke(prompt)
assert result.label == "billing", result
print(result.model_dump_json())
```

## What changes the decision?

| Decision | DSPy | LangChain |
| --- | --- | --- |
| What the caller specifies | [Signature](https://dspy.ai/current/getting-started/class-based-signatures/) declares typed input/output; [Predict](https://dspy.ai/current/api/modules/Predict/) invokes the LM through DSPy's adapter. | [Model wrapper](https://docs.langchain.com/oss/python/langchain/models) binds the output type; the app supplies prompt text or explicit message templates. |
| How to improve it | [MIPROv2](https://dspy.ai/current/api/optimizers/MIPROv2/) can search instructions and demonstrations with a metric; reserve unseen data for the final comparison. | Change the prompt or few-shot examples and use the same held-out metric. This [model call](https://docs.langchain.com/oss/python/langchain/models) does not perform optimizer search. |
| Local budget | [Local DSPy](https://github.com/stanfordnlp/dspy/blob/main/LICENSE) requires a model backend and separately bills any optimizer trials through that backend. | [Local LangChain](https://github.com/langchain-ai/langchain/blob/master/LICENSE) also uses backend quotas; no hosted evaluation or tracing is configured here. |

## Price for the same monthly workload

One team handles 100,000 cases in one month. Budget 200 uncached input and 50 billed output tokens per case across all calls, or 20M input and 5M output including billed reasoning. This is a fixed-volume illustration before tax, not a measurement of the snippets or a claim that each framework uses the same tokens. No cache, batch, tools, or discounts.

The unoptimized DSPy and LangChain baselines use their local Python packages for this recipe, with no paid framework plan or required platform seat. Each uses **20 × $0.75 + 5 × $4.50 = $37.50** of OpenAI GPT-5.4 mini inference ([model rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini)). [OpenAI prepaid billing](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) has a $5 initial credit purchase minimum where applicable; credits fund usage rather than adding a framework fee. Optimizer experiments are an additional workload: count their trial, evaluator, and generation calls separately. Do not compare compiled DSPy against a hand-tuned baseline without counting both preparation costs.

## What switching involves

Preserve labeled fixtures, metric code, class labels and independent train/validation/test splits. Translate the prompt/template into a DSPy signature or export the effective instructions and examples into the application without assuming a compiled artifact transfers. Compare both at the same threshold on the untouched set, including malformed labels and per-label error rates.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. The integration recipes were reviewed against the linked interfaces; no authenticated model calls, throughput tests or quality benchmarks were run. When an adapter, runtime, or rate changes, recheck the affected claim and rerun the fixture before updating the verdict.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Signature, baseline and optimizer | [Typed signatures](https://dspy.ai/current/getting-started/class-based-signatures/), [Predict](https://dspy.ai/current/api/modules/Predict/), [MIPROv2](https://dspy.ai/current/api/optimizers/MIPROv2/), [DSPy 3.5 upgrade](https://dspy.ai/current/community/upgrading-to-3-5/), [License](https://github.com/stanfordnlp/dspy/blob/main/LICENSE) | DSPy Python | 2026-12-18 | Documented only |
| Manual prompt and model wrapper | [Models](https://docs.langchain.com/oss/python/langchain/models), [Changelog](https://docs.langchain.com/oss/python/releases/changelog), [License](https://github.com/langchain-ai/langchain/blob/master/LICENSE) | LangChain v1 / langchain-openai | 2026-12-18 | Documented only |
| API usage rates and funding | [OpenAI model](https://developers.openai.com/api/docs/models/gpt-5.4-mini), [prepaid billing](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) | Standard API usage | 2026-12-18 | Documented only |

Read the [agent framework tradeoffs lesson](/learn/llm-engineering/agent-framework-tradeoffs) for an implementation-oriented comparison, or see [Pydantic AI vs LangChain](/compare/pydantic-ai-vs-langchain).

{{faq}}
