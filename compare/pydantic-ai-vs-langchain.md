---
slug: pydantic-ai-vs-langchain
type: comparison
group: concepts
title: "Pydantic AI vs LangChain for typed outputs"
description: "Compare a Pydantic AI agent and a LangChain model wrapper for the same schema-validated support ticket response."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/03-structured-outputs
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/11-llm-engineering/10-evaluation
sources:
  - https://pydantic.dev/docs/ai/core-concepts/output/
  - https://pydantic.dev/docs/ai/project/changelog/
  - https://github.com/pydantic/pydantic-ai/blob/main/LICENSE
  - https://docs.langchain.com/oss/python/langchain/models
  - https://docs.langchain.com/oss/python/langchain/structured-output
  - https://docs.langchain.com/oss/python/releases/changelog
  - https://github.com/langchain-ai/langchain/blob/master/LICENSE
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
  - https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing
faq:
  - q: "Can both return the same Pydantic model?"
    a: "Yes. The examples use the same Route schema, but the libraries expose it through different result objects."
---

Choose Pydantic AI if a Python service already defines its response contracts with Pydantic and wants the agent boundary to return that type. Choose LangChain if the model call is part of a pipeline that already uses LangChain model and tool adapters. Switching probably isn't worth it solely to validate this output: both can enforce the same schema.

## Do the same job: hand a validated classification back to a Python service

Install `pydantic-ai` for the first client or `langchain-openai` for the second. Set `OPENAI_API_KEY`. Append either route to the shared script and run it. Both must hand back the same Pydantic object and print `{"label":"billing"}`; schema validation alone does not guarantee the label is correct.

```python
from typing import Literal

from pydantic import BaseModel


class Route(BaseModel):
    label: Literal["billing", "other"]


prompt = "Classify as billing or other. Ticket: I was charged twice."
```

### Pydantic AI: type the agent result

```python
from pydantic_ai import Agent

agent = Agent("openai:gpt-5.4-mini", output_type=Route)
result = agent.run_sync(prompt).output
assert result.label == "billing", result
print(result.model_dump_json())
```

### LangChain: type the model result

```python
from langchain_openai import ChatOpenAI

classifier = ChatOpenAI(model="gpt-5.4-mini").with_structured_output(Route)
result = classifier.invoke(prompt)
assert result.label == "billing", result
print(result.model_dump_json())
```

## What changes the decision?

| Decision | Pydantic AI | LangChain |
| --- | --- | --- |
| Where validation lives | [Agent output type](https://pydantic.dev/docs/ai/core-concepts/output/) defines the typed result returned by `run_sync`. | [Model structured output](https://docs.langchain.com/oss/python/langchain/models) binds the schema to the model; [agent-level output](https://docs.langchain.com/oss/python/langchain/structured-output) has a separate result contract. |
| When existing code matters | Use the [typed output boundary](https://pydantic.dev/docs/ai/core-concepts/output/) where the caller already passes Pydantic models across service boundaries. | Use the [model integration](https://docs.langchain.com/oss/python/langchain/models) where upstream steps already produce LangChain messages and model settings. |
| Quota and add-ons | [Local package](https://github.com/pydantic/pydantic-ai/blob/main/LICENSE); upstream API limits apply. Hosted observability is not required here. | [Local package](https://github.com/langchain-ai/langchain/blob/master/LICENSE); upstream API limits apply. Hosted tracing or deployment is not required here. |

## Price for the same monthly workload

One team handles 100,000 cases in one month. Budget 200 uncached input and 50 billed output tokens per case across all calls, or 20M input and 5M output including billed reasoning. This is a fixed-volume illustration before tax, not a measurement of the snippets or a claim that each framework uses the same tokens. No cache, batch, tools, or discounts.

Pydantic AI and LangChain use their local Python packages for this recipe, with no paid framework plan or required platform seat. Each uses **20 × $0.75 + 5 × $4.50 = $37.50** of OpenAI GPT-5.4 mini inference ([model rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini)). [OpenAI prepaid billing](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) has a $5 initial credit purchase minimum where applicable; credits fund usage rather than adding a framework fee. If an adapter adds validation retries or changes reasoning-token use, include those differences in measured costs. No managed trace storage or cloud deployment is assumed.

## What switching involves

Keep the schema, prompt fixtures and downstream service contract. Adapt invocation, extraction of the typed result, validation failures, and retry policy. Reconnect tool callbacks and tracing only if you use them. Replay the same tickets and confirm missing or extra fields are handled as your service expects before replacing the endpoint.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. The integration recipes were reviewed against the linked interfaces; no authenticated model calls, throughput tests or quality benchmarks were run. When an adapter, runtime, or rate changes, recheck the affected claim and rerun the fixture before updating the verdict.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Typed agent output and local library | [Pydantic AI output](https://pydantic.dev/docs/ai/core-concepts/output/), [Upgrade guide](https://pydantic.dev/docs/ai/project/changelog/), [License](https://github.com/pydantic/pydantic-ai/blob/main/LICENSE) | Pydantic AI Python | 2026-12-18 | Documented only |
| Model and agent structured output | [Models](https://docs.langchain.com/oss/python/langchain/models), [Agent structured output](https://docs.langchain.com/oss/python/langchain/structured-output), [Changelog](https://docs.langchain.com/oss/python/releases/changelog), [License](https://github.com/langchain-ai/langchain/blob/master/LICENSE) | LangChain v1 / langchain-openai | 2026-12-18 | Documented only |
| API usage rates and funding | [OpenAI model](https://developers.openai.com/api/docs/models/gpt-5.4-mini), [prepaid billing](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) | Standard API usage | 2026-12-18 | Documented only |

Read the [agent framework tradeoffs lesson](/learn/llm-engineering/agent-framework-tradeoffs) for an implementation-oriented comparison, or see [DSPy vs LangChain](/compare/dspy-vs-langchain).

{{faq}}
