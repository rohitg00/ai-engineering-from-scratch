---
slug: microsoft-agent-framework-vs-langgraph
type: comparison
group: concepts
title: "Microsoft Agent Framework vs LangGraph"
description: "Compare setup, costs and switching for this job: route a ticket through two deterministic workflow stages."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/16-langgraph-state-machines
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
sources:
  - https://learn.microsoft.com/en-us/agent-framework/get-started/workflows
  - https://learn.microsoft.com/en-us/agent-framework/workflows/checkpoints
  - https://docs.langchain.com/oss/python/langgraph/graph-api
  - https://docs.langchain.com/oss/python/langgraph/persistence
faq:
  - q: "Does either Python workflow require an LLM?"
    a: "No. These two stages are local Python functions."
---

Choose Microsoft Agent Framework if your team wants typed executor messages and already builds with the Microsoft agent stack. Choose LangGraph if explicit state updates and graph edges match how your Python team reviews orchestration. Switching probably isn't worth it if your current graph already handles replay, recovery and operational ownership.

## Do the same job: route a ticket through two deterministic workflow stages

Prepend this input to either example:

```python
ticket = "I was charged twice."

def classify(text):
    return "billing" if "charged" in text.lower() else "technical"
```

### Microsoft Agent Framework

Install `agent-framework`. No model account is required for these executors.

```python
import asyncio
from typing import Never
from agent_framework import WorkflowBuilder, WorkflowContext, executor

@executor(id="route")
async def route(text: str, ctx: WorkflowContext[str]) -> None:
    await ctx.send_message(classify(text))

@executor(id="assign")
async def assign(label: str, ctx: WorkflowContext[Never, str]) -> None:
    await ctx.yield_output("support-" + label)

async def main():
    workflow = WorkflowBuilder(start_executor=route).add_edge(route, assign).build()
    result = await workflow.run(ticket)
    print(result.get_outputs()[0])

asyncio.run(main())
```

### LangGraph

Install `langgraph`. The functions run without any model or hosted service.

```python
from typing import TypedDict
from langgraph.graph import START, END, StateGraph

class State(TypedDict, total=False):
    ticket: str
    route: str
    queue: str

def route(state: State):
    return {"route": classify(state["ticket"])}

def assign(state: State):
    return {"queue": "support-" + state["route"]}

graph = (StateGraph(State).add_node("route", route).add_node("assign", assign)
         .add_edge(START, "route").add_edge("route", "assign")
         .add_edge("assign", END).compile())
print(graph.invoke({"ticket": ticket})["queue"])
```

Both should print `support-billing`. The fixed routing rule isolates the workflow contract; the examples do not demonstrate model behavior or recovery.

## What changes the decision?

| Decision | Microsoft Agent Framework | LangGraph |
| --- | --- | --- |
| State contract | An executor sends a typed message to a downstream executor, which yields workflow output. | A node reads shared graph state and returns updates to the declared state. |
| Recovery | Add checkpointing with workload-appropriate storage when resumption matters. | Compile with an appropriate checkpointer and assign thread IDs when persistence matters. |
| Deployment | The shown Python workflow can run without a hosted Microsoft agent service. | The shown OSS graph can run without hosted LangGraph deployment. |

## Price for the same monthly workload

One team, 10,000 local runs per month, no model calls or hosted plan. Both incur **$0 in model API fees**. At an assumed $0.10 per host-hour, 10 measured hours would cost $1 on either stack; measure runtime and durable checkpoint storage separately before buying capacity.

## What switching involves

Keep the routing rule, workflow fixtures and external integrations. Convert message boundaries to state keys or vice versa, then test replay after a stage fails. Reconstitute recovery state from application records rather than copying checkpoint internals.

## Research and verification

Prepared by AI Engineering From Scratch. The recipes follow documented interfaces; observed latency, quality and account-specific quotas are not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Executor types, edges and final outputs | [Official reference](https://learn.microsoft.com/en-us/agent-framework/get-started/workflows) | Microsoft Agent Framework Python | 2026-12-18 | Documented only |
| Workflow checkpointing | [Official reference](https://learn.microsoft.com/en-us/agent-framework/workflows/checkpoints) | Microsoft Agent Framework | 2026-12-18 | Documented only |
| StateGraph construction | [Official reference](https://docs.langchain.com/oss/python/langgraph/graph-api) | LangGraph Python OSS | 2026-12-18 | Documented only |
| Checkpointer and threads | [Official reference](https://docs.langchain.com/oss/python/langgraph/persistence) | LangGraph Python OSS | 2026-12-18 | Documented only |

{{faq}}
