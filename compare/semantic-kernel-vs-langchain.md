---
slug: semantic-kernel-vs-langchain
type: comparison
group: concepts
title: "Semantic Kernel vs LangChain"
description: "Compare Semantic Kernel and LangChain for the same job: classify a synthetic ticket. See the code, deployment tradeoffs and switching costs."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/13-tools-and-protocols/01-the-tool-interface
sources:
  - https://learn.microsoft.com/en-us/semantic-kernel/frameworks/agent/agent-types/chat-completion-agent
  - https://learn.microsoft.com/en-us/python/api/semantic-kernel/semantic_kernel.connectors.ai.open_ai.openaichatcompletion
  - https://docs.langchain.com/oss/python/integrations/chat/openai
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Is LangChain the official Semantic Kernel upgrade?"
    a: "No. Microsoft publishes its own Agent Framework migration path. LangChain is a separate alternative, not a drop-in upgrade."
---

Choose Semantic Kernel if you are maintaining an existing kernel and plugins and changing the connector would break production contracts. Choose LangChain if you are building a Python app around its model and message integrations without that compatibility requirement. Switching probably isn't worth it if your current plugins meet the workload and you have no migration deadline.

## Do the same job: classify a synthetic ticket

Set `OPENAI_API_KEY`. Use this input at the top of either example:

```python
prompt = "Return only billing or technical: I was charged twice."
```

### Semantic Kernel

Install `semantic-kernel`.

```python
import asyncio
from semantic_kernel.agents import ChatCompletionAgent
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion

async def main():
    agent = ChatCompletionAgent(
        service=OpenAIChatCompletion(ai_model_id="gpt-5.4-mini"),
        name="triage",
    )
    response = await agent.get_response(messages=prompt)
    print(response.message.content)

asyncio.run(main())
```

### LangChain

Install `langchain-openai`.

```python
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model="gpt-5.4-mini")
print(llm.invoke(prompt).content)
```

Expect `billing`. The Semantic Kernel side exercises its chat agent wrapper; the LangChain side uses a model directly because the job does not require a tool loop. The examples were checked against documentation, not run with account credentials.

## What changes the decision?

| Decision | Semantic Kernel | LangChain |
| --- | --- | --- |
| Integration unit | [Kernel plugins](https://learn.microsoft.com/en-us/semantic-kernel/concepts/plugins/) expose functions to the kernel. | [LangChain tools](https://docs.langchain.com/oss/python/langchain/tools) define schemas for callable functions. |
| Response and state | ChatCompletionAgent returns a response item; reuse its thread explicitly if you need history. | ChatOpenAI returns an AIMessage; this one-shot example does not persist history. |
| Migration direction | Microsoft provides a [migration guide to Agent Framework](https://learn.microsoft.com/en-us/agent-framework/migration-guide/from-semantic-kernel/). | LangChain [agents](https://docs.langchain.com/oss/python/langchain/agents) build on LangGraph when you need agent execution. |

## Price for the same monthly workload

Assume one team runs 10,000 jobs a month and each implementation generates 20 million uncached input tokens and 5 million billed output tokens across all model calls. At [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini), both are **20 × $0.75 + 5 × $4.50 = $37.50** in USD inference. Neither local example requires a paid framework seat or hosted orchestration plan. Hosting and any optional tracing, persistence or tools are outside this estimate. Compare actual tokens after replay; prompt wrappers, tool loops and retrieval can change volume.

## What switching involves

Inventory plugin arguments, output formats, and any stored history before moving. Reuse underlying business functions where possible, but recreate tool schemas and test how each framework serializes errors and tool results. Compare Microsoft’s migration path as well if you already depend on that ecosystem.

## Research and verification

Prepared by AI Engineering From Scratch. The evidence below distinguishes documentation from live tests.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| ChatCompletionAgent response and thread | [Official reference](https://learn.microsoft.com/en-us/semantic-kernel/frameworks/agent/agent-types/chat-completion-agent) | Semantic Kernel Python | 2026-12-18 | Documented only |
| OpenAIChatCompletion constructor | [Official reference](https://learn.microsoft.com/en-us/python/api/semantic-kernel/semantic_kernel.connectors.ai.open_ai.openaichatcompletion) | Semantic Kernel Python | 2026-12-18 | Documented only |
| ChatOpenAI invocation | [Official reference](https://docs.langchain.com/oss/python/integrations/chat/openai) | LangChain Python | 2026-12-18 | Documented only |
| OpenAI model and standard inference rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini | 2026-12-18 | Documented only |

{{faq}}
