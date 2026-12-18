---
slug: langchain-vs-llamaindex
type: comparison
group: concepts
title: "LangChain vs LlamaIndex for document extraction"
description: "Compare a LangChain structured model call with LlamaIndex structured prediction on the same short document and schema."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/03-structured-outputs
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
sources:
  - https://docs.langchain.com/oss/python/langchain/models
  - https://docs.langchain.com/oss/python/langchain/structured-output
  - https://docs.langchain.com/oss/python/releases/changelog
  - https://github.com/langchain-ai/langchain/blob/master/LICENSE
  - https://developers.llamaindex.ai/python/framework/understanding/extraction/structured_prediction/
  - https://developers.llamaindex.ai/python/framework/integrations/llm/openai/
  - https://developers.llamaindex.ai/python/framework/changelog/
  - https://github.com/run-llama/llama_index/blob/main/LICENSE
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
  - https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing
faq:
  - q: "Does either route have to use a vector database?"
    a: "No. The example passes the same excerpt directly. Add retrieval only if your application needs it."
---

Choose LangChain if extraction is one stage in an existing composition of model calls, tools, and application logic. Choose LlamaIndex if the inputs already arrive through a LlamaIndex document pipeline and you want to keep extraction close to that pipeline. Switching probably isn't worth it if the only change would be wrapping the same model and schema in a different library.

## Do the same job: extract a renewal term from a contract excerpt

Install `langchain-openai` for the first route, or `llama-index-core` and `llama-index-llms-openai` for the second. Set `OPENAI_API_KEY` in either case. The synthetic excerpt contains no protected data. Pass the schema and excerpt below unchanged, and append one client. Both should print `{"notice_days":60}`; treat invalid types or the wrong number as a failed test.

```python
from pydantic import BaseModel


class Renewal(BaseModel):
    notice_days: int


excerpt = "This agreement renews annually. Send cancellation notice at least 60 days before renewal."
prompt = f"Extract the minimum cancellation notice in days. Contract: {excerpt}"
```

### LangChain model wrapper

```python
from langchain_openai import ChatOpenAI

model = ChatOpenAI(model="gpt-5.4-mini").with_structured_output(Renewal)
result = model.invoke(prompt)
assert result.notice_days == 60, result
print(result.model_dump_json())
```

### LlamaIndex structured prediction

```python
from llama_index.core import PromptTemplate
from llama_index.llms.openai import OpenAI

model = OpenAI(model="gpt-5.4-mini")
result = model.structured_predict(Renewal, PromptTemplate("{request}"), request=prompt)
assert result.notice_days == 60, result
print(result.model_dump_json())
```

## What changes the decision?

| Decision | LangChain | LlamaIndex |
| --- | --- | --- |
| Where the schema is attached | [Model wrapper](https://docs.langchain.com/oss/python/langchain/models) binds `Renewal` before invocation; [agent structured output](https://docs.langchain.com/oss/python/langchain/structured-output) is a separate abstraction. | [Structured prediction](https://developers.llamaindex.ai/python/framework/understanding/extraction/structured_prediction/) takes the Pydantic class and prompt template at call time. |
| Integration boundary | Use [LangChain's model integration](https://docs.langchain.com/oss/python/langchain/models) where extraction is a callable step in the app. | Use [LlamaIndex's OpenAI integration](https://developers.llamaindex.ai/python/framework/integrations/llm/openai/) where the existing ingestion/query code already produces the text passed to extraction. |
| Local versus paid deployment | [Local framework source](https://github.com/langchain-ai/langchain/blob/master/LICENSE); the model provider limits the request. No managed tracing is needed here. | [Local framework source](https://github.com/run-llama/llama_index/blob/main/LICENSE); the model provider limits the request. No hosted parsing or index service is needed here. |

## Price for the same monthly workload

One team handles 100,000 cases in one month. Budget 200 uncached input and 50 billed output tokens per case across all calls, or 20M input and 5M output including billed reasoning. This is a fixed-volume illustration before tax, not a measurement of the snippets or a claim that each framework uses the same tokens. No cache, batch, tools, or discounts.

Both routes use their local Python packages for this recipe, with no paid framework plan or required platform seat. Each uses **20 × $0.75 + 5 × $4.50 = $37.50** of OpenAI GPT-5.4 mini inference ([model rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini)). [OpenAI prepaid billing](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) has a $5 initial credit purchase minimum where applicable; credits fund usage rather than adding a framework fee. Hosted parsing, storage and tracing are out of scope. Run your own invoice comparison if extraction takes multiple calls.

## What switching involves

Keep original excerpts, schema/tests and provenance such as document IDs. Rewrite prompt-template variables and response unwrap logic. If extraction sits inside a document workflow, reconnect the ingestion and retrieval steps explicitly; do not assume one wrapper migrates indexes or chunk metadata. Test no-answer excerpts and tricky clauses before moving production traffic.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. The integration recipes were reviewed against the linked interfaces; no authenticated model calls, throughput tests or quality benchmarks were run. When an adapter, runtime, or rate changes, recheck the affected claim and rerun the fixture before updating the verdict.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| LangChain model wrapper and local package | [Model docs](https://docs.langchain.com/oss/python/langchain/models), [Agent output](https://docs.langchain.com/oss/python/langchain/structured-output), [Changelog](https://docs.langchain.com/oss/python/releases/changelog), [License](https://github.com/langchain-ai/langchain/blob/master/LICENSE) | LangChain v1 / langchain-openai | 2026-12-18 | Documented only |
| LlamaIndex prediction and local package | [Structured prediction](https://developers.llamaindex.ai/python/framework/understanding/extraction/structured_prediction/), [OpenAI adapter](https://developers.llamaindex.ai/python/framework/integrations/llm/openai/), [Changelog](https://developers.llamaindex.ai/python/framework/changelog/), [License](https://github.com/run-llama/llama_index/blob/main/LICENSE) | LlamaIndex Python / OpenAI adapter | 2026-12-18 | Documented only |
| API usage rates and funding | [OpenAI model](https://developers.openai.com/api/docs/models/gpt-5.4-mini), [prepaid billing](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) | Standard API usage | 2026-12-18 | Documented only |

Read the [agent framework tradeoffs lesson](/learn/llm-engineering/agent-framework-tradeoffs) for an implementation-oriented comparison, or see [Pydantic AI vs LangChain](/compare/pydantic-ai-vs-langchain).

{{faq}}
