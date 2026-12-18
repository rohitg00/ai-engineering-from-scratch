---
slug: letta-vs-langgraph
type: comparison
group: concepts
title: "Letta vs LangGraph"
description: "Compare setup, costs and switching for this job: write and retrieve a support preference across turns."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/16-langgraph-state-machines
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
sources:
  - https://docs.letta.com/v1-sdk/memory/memory-blocks
  - https://docs.letta.com/api/python
  - https://docs.letta.com/pricing
  - https://docs.langchain.com/oss/python/langgraph/stores
  - https://docs.langchain.com/oss/python/langgraph/graph-api
faq:
  - q: "Is an in-memory LangGraph store durable across worker restarts?"
    a: "No. Choose a durable backing store and test restoration before migrating hosted records."
---

Choose Letta if the preference should be part of the agent's context as an explicit memory block. Choose LangGraph if your application should own the key, lookup and point in the graph where memory is injected. Switching probably isn't worth it if your application already handles memory scope, lifecycle and recovery correctly.

## Do the same job: write and retrieve a support preference across turns

Prepend this input to either example:

```python
preference = "Use email for support updates."
```

### Letta

This legacy example uses [`letta-client`](https://docs.letta.com/api/python), which is deprecated and unmaintained. Letta recommends its TypeScript-only Agent SDK for new development; Python users can use the [App Server WebSocket protocol](https://docs.letta.com/platform/app-server) instead.

To reproduce the legacy example, install `letta-client`. Set `LETTA_API_KEY` to your API key and `LETTA_PREFERENCE_BLOCK_ID` to the ID of an existing preference block attached to the intended agent. Use a disposable test block because this overwrites its value.

```python
import os
from letta_client import Letta

client = Letta(api_key=os.environ["LETTA_API_KEY"], base_url="https://api.letta.com")
block_id = os.environ["LETTA_PREFERENCE_BLOCK_ID"]
client.blocks.update(block_id, value=preference)
print(client.blocks.retrieve(block_id).value)
```

### LangGraph

Install `langgraph`. This isolated run uses an in-process store; pass the same store to both invocations.

```python
from typing import TypedDict
from langgraph.graph import END, START, StateGraph
from langgraph.store.memory import InMemoryStore

class State(TypedDict, total=False):
    operation: str
    write: str
    read: str

store = InMemoryStore()
namespace = ("test-customer", "support")
key = "contact_preference"

def profile(state: State):
    if state["operation"] == "write":
        store.put(namespace, key, {"value": state["write"]})
    return {"read": store.get(namespace, key).value["value"]}

graph = (StateGraph(State).add_node("profile", profile)
         .add_edge(START, "profile").add_edge("profile", END).compile())
graph.invoke({"operation": "write", "write": preference})
print(graph.invoke({"operation": "read"})["read"])
```

Both should print the saved preference on a separate read, with no model invocation. The Letta block is hosted; the LangGraph store only survives while the Python process is running.

## What changes the decision?

| Decision | Letta | LangGraph |
| --- | --- | --- |
| Injection into model context | Attached memory blocks are included in the agent context; avoid storing secrets as preferences. | Stored data enters a model prompt only when application logic looks it up and injects it. |
| Namespace | Track the agent-to-block relationship; check sharing before editing a block. | Pick per-user namespaces and keys, and enforce access in the application. |
| Durability | The hosted block is separate from the client's process. | In-memory storage is for the example; use a persistent backend if it must survive restarts. |

## Price for the same monthly workload

One team with one agent, 10,000 preference updates plus 10,000 reads per month and **$0 in model API fees** on either route (neither sends messages to a model). Letta Cloud lists a free plan for up to three stateful agents; a separate per-block-operation price and quota were not verified, so confirm capacity before budgeting. For LangGraph OSS, price your durable store and runtime; an assumed $10 monthly database plus $10 worker would be $20 before backups. The in-memory demo is not a durability-equivalent production alternative.

## What switching involves

Export preferences by agent and block ID, map them to application-owned user namespaces or attach imported blocks to each target agent. Re-test account isolation, updates, deletes, restart behavior and whether the preference actually reaches the model.

## Research and verification

Prepared by AI Engineering From Scratch. The recipes follow documented interfaces; observed latency, quality and account-specific quotas are not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Block update, retrieve and context behavior | [Official reference](https://docs.letta.com/v1-sdk/memory/memory-blocks) | Letta memory blocks | 2026-12-18 | Documented only |
| Legacy Python client status and migration options | [Official reference](https://docs.letta.com/api/python) | Deprecated `letta-client` | 2026-12-18 | Documented only |
| Agent plan limits | [Official reference](https://docs.letta.com/pricing) | Letta Cloud Free | 2026-12-18 | Documented only |
| Store namespaces, data and lifecycle | [Official reference](https://docs.langchain.com/oss/python/langgraph/stores) | LangGraph OSS | 2026-12-18 | Documented only |
| StateGraph invocation | [Official reference](https://docs.langchain.com/oss/python/langgraph/graph-api) | LangGraph OSS | 2026-12-18 | Documented only |

{{faq}}
