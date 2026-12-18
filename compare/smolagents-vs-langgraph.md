---
slug: smolagents-vs-langgraph
type: comparison
group: concepts
title: "smolagents vs LangGraph"
description: "Compare smolagents and LangGraph for the same job: look up a synthetic order status. See the code, deployment tradeoffs and switching costs."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/13-tools-and-protocols/01-the-tool-interface
sources:
  - https://huggingface.co/docs/smolagents/reference/agents
  - https://huggingface.co/docs/smolagents/reference/models
  - https://docs.langchain.com/oss/python/langgraph/graph-api
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Do I need a code-executing agent to use smolagents?"
    a: "No. This example uses ToolCallingAgent and a registered Python function, not CodeAgent."
---

Choose smolagents if the model should decide when to call a small tool set and you want to configure an agent loop. Choose LangGraph if the app should enforce tool order or needs explicit graph state. Switching probably isn't worth it if the tool selection policy is stable and you have no checkpoint or replay requirement.

## Do the same job: look up a synthetic order status

Set `OPENAI_API_KEY`. Use this input at the top of either example:

```python
def order_status(order_id: str) -> str:
    return {"A12": "shipped"}.get(order_id, "unknown")

prompt = "Use the order lookup to check A12. Return only the recorded status."
```

### smolagents

Install `smolagents[openai]`.

```python
from smolagents import OpenAIModel, ToolCallingAgent, tool

@tool
def lookup(order_id: str) -> str:
    """Look up a synthetic order by ID.

    Args:
        order_id: The ID of the order.
    """
    return order_status(order_id)

agent = ToolCallingAgent(
    tools=[lookup], model=OpenAIModel(model_id="gpt-5.4-mini"), max_steps=3,
)
print(agent.run(prompt))
```

### LangGraph

Install `langgraph` and `langchain-openai`.

```python
from typing import TypedDict
from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, StateGraph

class State(TypedDict, total=False):
    order_id: str
    status: str
    answer: str

llm = ChatOpenAI(model="gpt-5.4-mini")

def lookup(state: State) -> dict:
    return {"status": order_status(state["order_id"])}

def answer(state: State) -> dict:
    result = llm.invoke(f"Return only this order status: {state['status']}")
    return {"answer": result.content}

builder = StateGraph(State)
builder.add_node("lookup", lookup)
builder.add_node("answer", answer)
builder.add_edge(START, "lookup")
builder.add_edge("lookup", "answer")
builder.add_edge("answer", END)
print(builder.compile().invoke({"order_id": "A12"})["answer"])
```

Expect `shipped`. The smolagents example asks the model to select the tool; the graph guarantees lookup happens before answer generation. The examples were checked against documentation, not run with account credentials.

## What changes the decision?

| Decision | smolagents | LangGraph |
| --- | --- | --- |
| Who runs the tool? | The ToolCallingAgent lets the model choose from the supplied tools. | Nodes and edges enforce order in this graph. |
| Execution limits | The example sets `max_steps=3`; a tool call is not guaranteed. | The graph has two application-defined nodes and no loop. |
| Resuming work | This example uses the local agent loop and no durable store. | [Persistence](https://docs.langchain.com/oss/python/langgraph/persistence) requires a checkpointer for saved graph state; this example does not configure one. |

## Price for the same monthly workload

Assume one team runs 10,000 jobs a month and each implementation generates 20 million uncached input tokens and 5 million billed output tokens across all model calls. At [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini), both are **20 × $0.75 + 5 × $4.50 = $37.50** in USD inference. Neither local example requires a paid framework seat or hosted orchestration plan. Hosting and any optional tracing, persistence or tools are outside this estimate. Compare actual tokens after replay; prompt wrappers, tool loops and retrieval can change volume.

## What switching involves

Keep the lookup function, fixtures and read permissions. Replace the model-controlled decision with graph nodes only where order must be guaranteed. If adding a checkpointer, decide what state can be stored and test resuming without repeating side effects.

## Research and verification

Prepared by AI Engineering From Scratch. The evidence below distinguishes documentation from live tests.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| ToolCallingAgent configuration | [Official reference](https://huggingface.co/docs/smolagents/reference/agents) | smolagents | 2026-12-18 | Documented only |
| OpenAIModel configuration | [Official reference](https://huggingface.co/docs/smolagents/reference/models) | smolagents | 2026-12-18 | Documented only |
| StateGraph API | [Official reference](https://docs.langchain.com/oss/python/langgraph/graph-api) | LangGraph OSS | 2026-12-18 | Documented only |
| OpenAI model and standard inference rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini | 2026-12-18 | Documented only |

{{faq}}
