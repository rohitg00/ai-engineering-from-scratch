---
slug: llamaindex-workflows-vs-langgraph
type: comparison
group: concepts
title: "LlamaIndex Workflows vs LangGraph"
description: "Compare LlamaIndex Workflows and LangGraph on the same job: route a ticket through two local stages. Review setup, costs, tradeoffs and switching."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/11-llm-engineering/03-structured-outputs
sources:
  - https://developers.llamaindex.ai/python/llamaagents/workflows/
  - https://developers.llamaindex.ai/python/workflows-api-reference/
  - https://docs.langchain.com/oss/python/langgraph/graph-api
  - https://docs.langchain.com/oss/python/langgraph/persistence
faq:
  - q: "Does LlamaIndex Workflows require a retrieval index?"
    a: "No. The workflows package can run an event-driven program independently of retrieval."
---

Choose LlamaIndex Workflows if your pipeline naturally passes typed events between async workers. Choose LangGraph if explicit graph edges and shared state are better for reviewing control flow. Switching probably isn't worth it if the current workflow is small, reliable and has no new recovery requirements.

## Do the same job: route a ticket through two local stages

Prepend the shared input to either recipe:

```python
ticket = "I was charged twice."

def classify(text):
    return "billing" if "charged" in text.lower() else "technical"
```

### LlamaIndex Workflows

Install `llama-index-workflows`.

```python
import asyncio
from workflows import Workflow, step
from workflows.events import Event, StartEvent, StopEvent

class Routed(Event):
    label: str

class Triage(Workflow):
    @step
    async def route(self, event: StartEvent) -> Routed:
        return Routed(label=classify(event.ticket))

    @step
    async def assign(self, event: Routed) -> StopEvent:
        return StopEvent(result="support-" + event.label)

async def main():
    print(await Triage(timeout=10).run(ticket=ticket))

asyncio.run(main())
```

### LangGraph

Install `langgraph`.

```python
from typing import TypedDict
from langgraph.graph import END, START, StateGraph

class State(TypedDict, total=False):
    ticket: str
    label: str
    queue: str

def route(state: State):
    return {"label": classify(state["ticket"])}

def assign(state: State):
    return {"queue": "support-" + state["label"]}

builder = StateGraph(State)
builder.add_node("route", route)
builder.add_node("assign", assign)
builder.add_edge(START, "route")
builder.add_edge("route", "assign")
builder.add_edge("assign", END)
print(builder.compile().invoke({"ticket": ticket})["queue"])
```

Both should print `support-billing`. No authentication, inference or checkpoint store is required.

## What changes the decision?

| Decision | LlamaIndex Workflows | LangGraph |
| --- | --- | --- |
| Controller | Event types connect producers to steps that accept those events. | Edges explicitly connect graph nodes. |
| Data | The route label travels in a typed event. | The route label is an update to graph state. |
| Recovery | Test context serialization and restart semantics before choosing persistence. | [Persistence](https://docs.langchain.com/oss/python/langgraph/persistence) requires a checkpointer and an appropriate store for production durability. |

## Price for the same monthly workload

One team, 10,000 executions a month, on the same existing host. Both examples make **$0 in paid inference API calls** because they run locally. Compare compute separately: for example, at an assumed $0.10 per host-hour, 10 measured host-hours would cost $1 for either path. Measure each independently before pricing a rollout; the hours and rate are scenario inputs, not vendor quotes.

## What switching involves

Keep the pure classification rule. Map events to state keys or vice versa. Verify branch ordering, repeated events, cancellation and restart behavior; assume stored snapshots need rehydration through a migration, not copying.

## Research and verification

Prepared by AI Engineering From Scratch. The examples use the documented interfaces; live performance was not measured.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Standalone Workflows installation and examples | [Official reference](https://developers.llamaindex.ai/python/llamaagents/workflows/) | LlamaIndex Workflows | 2026-12-18 | Documented only |
| Typed events and step execution | [Official reference](https://developers.llamaindex.ai/python/workflows-api-reference/) | LlamaIndex Workflows | 2026-12-18 | Documented only |
| StateGraph control flow | [Official reference](https://docs.langchain.com/oss/python/langgraph/graph-api) | LangGraph OSS | 2026-12-18 | Documented only |
| Checkpoint contract | [Official reference](https://docs.langchain.com/oss/python/langgraph/persistence) | LangGraph OSS | 2026-12-18 | Documented only |

{{faq}}
