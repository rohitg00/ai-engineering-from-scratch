---
slug: haystack-vs-llamaindex
type: comparison
group: concepts
title: "Haystack vs LlamaIndex"
description: "Compare Haystack and LlamaIndex for the same job: answer from the top BM25 document. See the code, deployment tradeoffs and switching costs."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/11-llm-engineering/06-rag
sources:
  - https://docs.haystack.deepset.ai/docs/inmemorybm25retriever
  - https://docs.haystack.deepset.ai/docs/openaichatgenerator
  - https://developers.llamaindex.ai/python/framework/integrations/retrievers/bm25_retriever/
  - https://developers.llamaindex.ai/python/framework-api-reference/llms/openai/
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Do I need an embedding budget for this recipe?"
    a: "No. It uses BM25 and pays only for the OpenAI generation call; production indexing still has infrastructure costs."
---

Choose Haystack if you want document stores, retrieval and generation to be explicit components of a Python pipeline. Choose LlamaIndex if you already build on nodes and retrievers and want to keep that interface. Switching probably isn't worth it if both retrieve your approved document on replay and your current pipeline is easy to operate.

## Do the same job: answer from the top BM25 document

Set `OPENAI_API_KEY`. Use this input at the top of either example:

```python
docs = ["Refund window: 30 days.", "Express shipping takes two days."]
question = "What is the refund window?"
```

### Haystack

Install `haystack-ai`.

```python
from haystack import Document
from haystack.components.generators.chat import OpenAIChatGenerator
from haystack.components.retrievers.in_memory import InMemoryBM25Retriever
from haystack.document_stores.in_memory import InMemoryDocumentStore

store = InMemoryDocumentStore()
store.write_documents([Document(content=text) for text in docs])
hit = InMemoryBM25Retriever(document_store=store).run(query=question, top_k=1)
context = hit["documents"][0].content
prompt = f"{context}\n{question}\nAnswer using only the context."
result = OpenAIChatGenerator(model="gpt-5.4-mini").run(messages=prompt)
print(result["replies"][0].text)
```

### LlamaIndex

Install `llama-index-core`, `llama-index-retrievers-bm25`, and `llama-index-llms-openai`.

```python
from llama_index.core.schema import TextNode
from llama_index.llms.openai import OpenAI
from llama_index.retrievers.bm25 import BM25Retriever

nodes = [TextNode(text=text) for text in docs]
hit = BM25Retriever.from_defaults(nodes=nodes, similarity_top_k=1).retrieve(question)
context = hit[0].node.get_content()
prompt = f"{context}\n{question}\nAnswer using only the context."
print(OpenAI(model="gpt-5.4-mini").complete(prompt).text)
```

Expect an answer of 30 days. Both use lexical retrieval; there is no embedding API, vector store or external document source in this test. The examples were checked against documentation, not run with account credentials.

## What changes the decision?

| Decision | Haystack | LlamaIndex |
| --- | --- | --- |
| Retrieval object | InMemoryBM25Retriever queries an InMemoryDocumentStore and returns documents. | BM25Retriever can be built directly from a list of nodes. |
| Generation output | OpenAIChatGenerator returns a list of reply messages. | The LlamaIndex OpenAI integration returns a completion response. |
| Production indexing | Set an explicit persistent store and verify metadata and filters before promoting this example. | Choose a persistent storage story for your index and preserve node identifiers; the examples do not prove storage interoperability. |

## Price for the same monthly workload

Assume one team runs 10,000 jobs a month and each implementation generates 20 million uncached input tokens and 5 million billed output tokens across all model calls. At [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini), both are **20 × $0.75 + 5 × $4.50 = $37.50** in USD inference. Neither local example requires a paid framework seat or hosted orchestration plan. Hosting and any optional tracing, persistence or tools are outside this estimate. Compare actual tokens after replay; prompt wrappers, tool loops and retrieval can change volume.

## What switching involves

Export raw text, metadata, access labels and stable document IDs. Rebuild the index rather than copying library internals. Compare top-k hits and refusal on unanswered questions before changing the generation code.

## Research and verification

Prepared by AI Engineering From Scratch. The evidence below distinguishes documentation from live tests.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Haystack document store and retrieval | [Official reference](https://docs.haystack.deepset.ai/docs/inmemorybm25retriever) | Haystack OSS | 2026-12-18 | Documented only |
| Haystack generation API | [Official reference](https://docs.haystack.deepset.ai/docs/openaichatgenerator) | OpenAIChatGenerator | 2026-12-18 | Documented only |
| LlamaIndex BM25 setup | [Official reference](https://developers.llamaindex.ai/python/framework/integrations/retrievers/bm25_retriever/) | LlamaIndex BM25 | 2026-12-18 | Documented only |
| LlamaIndex OpenAI integration | [Official reference](https://developers.llamaindex.ai/python/framework-api-reference/llms/openai/) | LlamaIndex OpenAI | 2026-12-18 | Documented only |
| OpenAI model and standard inference rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini | 2026-12-18 | Documented only |

{{faq}}
