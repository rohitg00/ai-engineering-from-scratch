---
slug: crewai-vs-langgraph
type: comparison
group: concepts
title: "CrewAI vs LangGraph for ticket handoffs"
description: "Compare a role-based CrewAI task and a LangGraph node that produce the same validated handoff from one ticket."
updated: 2026-12-18
lessons:
  - phases/14-agent-engineering/15-crewai-role-based-crews
  - phases/14-agent-engineering/13-langgraph-stateful-graphs
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
sources:
  - https://docs.crewai.com/edge/en/concepts/agents
  - https://docs.crewai.com/edge/en/concepts/tasks
  - https://docs.crewai.com/edge/en/concepts/llms
  - https://docs.crewai.com/v1.15.24/en/changelog
  - https://github.com/crewAIInc/crewAI/blob/main/LICENSE
  - https://docs.langchain.com/oss/python/langgraph/graph-api
  - https://docs.langchain.com/oss/python/langgraph/persistence
  - https://docs.langchain.com/oss/python/releases/changelog
  - https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/LICENSE
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
  - https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing
faq:
  - q: "Does LangGraph resume this example after a process crash?"
    a: "Not as written. Configure a persistent checkpointer and test its recovery contract before depending on resume."
---

Choose CrewAI if the process is easiest to maintain as responsibilities, tasks and deliverables owned by named roles. Choose LangGraph if you need to inspect workflow state and own the routing edges, retries and resume behavior. Switching probably isn't worth it if a short sequential workflow is already readable and easy to debug.

## Do the same job: classify a ticket and produce a handoff destination

Set `OPENAI_API_KEY`. Install `crewai` for the first client or `langgraph` and `langchain-openai` for the second. Both use one model-driven classification and the same deterministic application-side handoff rule. Append either client below; the expected stdout line is `billing → payments`. CrewAI or SDK diagnostics, if enabled, are not part of the contract.

```python
from typing import Literal

from pydantic import BaseModel


class Route(BaseModel):
    label: Literal["billing", "other"]


prompt = "Classify as billing or other. Ticket: I was charged twice."


def report(route: Route) -> None:
    queue = {"billing": "payments", "other": "general"}[route.label]
    assert queue == "payments", queue
    print(f"{route.label} → {queue}")
```

### CrewAI: assign the classification task to a role

```python
from crewai import Agent, Crew, LLM, Task

agent = Agent(
    role="Ticket triager", goal="Assign the correct label", backstory="Support desk triager.",
    llm=LLM(model="openai/gpt-5.4-mini"), allow_delegation=False, verbose=False,
)
task = Task(
    description=prompt, expected_output="A Route with one valid label.",
    agent=agent, output_pydantic=Route,
)
result = Crew(agents=[agent], tasks=[task], verbose=False).kickoff()
if not isinstance(result.pydantic, Route):
    raise ValueError("Crew did not produce a validated route")
report(result.pydantic)
```

### LangGraph: make the classification a state update

```python
from typing import TypedDict

from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, StateGraph


class TicketState(TypedDict, total=False):
    ticket: str
    route: Route


model = ChatOpenAI(model="gpt-5.4-mini").with_structured_output(Route)


def classify(state: TicketState) -> TicketState:
    return {"route": model.invoke(state["ticket"])}


workflow = StateGraph(TicketState)
workflow.add_node("classify", classify)
workflow.add_edge(START, "classify")
workflow.add_edge("classify", END)
report(workflow.compile().invoke({"ticket": prompt})["route"])
```

## What changes the decision?

| Decision | CrewAI | LangGraph |
| --- | --- | --- |
| Who owns the work? | [Agents](https://docs.crewai.com/edge/en/concepts/agents) carry role and goal; [tasks](https://docs.crewai.com/edge/en/concepts/tasks) declare expected output and assignment. | [Nodes and edges](https://docs.langchain.com/oss/python/langgraph/graph-api) make state transitions explicit; the app supplies its own role or task metadata. |
| Validated handoff | [Task output](https://docs.crewai.com/edge/en/concepts/tasks) can carry a Pydantic object. Treat absent structured output as a failed handoff. | A node writes the validated object to [graph state](https://docs.langchain.com/oss/python/langgraph/graph-api); an edge determines where to go next. |
| Restart and operations | This [local task](https://docs.crewai.com/edge/en/concepts/tasks) doesn't assume a managed orchestrator or durable checkpoint. | [Persistence](https://docs.langchain.com/oss/python/langgraph/persistence) requires a checkpointer and thread ID; the local one-step trial does not configure persistence. |

## Price for the same monthly workload

One team handles 100,000 cases in one month. Budget 200 uncached input and 50 billed output tokens per case across all calls, or 20M input and 5M output including billed reasoning. This is a fixed-volume illustration before tax, not a measurement of the snippets or a claim that each framework uses the same tokens. No cache, batch, tools, or discounts.

CrewAI and LangGraph use their local Python packages for this recipe, with no paid framework plan or required platform seat. Each uses **20 × $0.75 + 5 × $4.50 = $37.50** of OpenAI GPT-5.4 mini inference ([model rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini)). [OpenAI prepaid billing](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) has a $5 initial credit purchase minimum where applicable; credits fund usage rather than adding a framework fee. No paid control plane, checkpoint database, tracing add-on or deployment fee is assumed. Multiple turns and structured-output retries can invalidate the fixed-token estimate.

## What switching involves

Keep label fixtures, schemas, and the handoff rule. Translate task/agent configuration into nodes and state (or back into roles and tasks), and reconnect model credentials, logs and any persistence. Test resume and duplicate handoffs before adding external writes; reuse your app-level idempotency keys when moving.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. The integration recipes were reviewed against the linked interfaces; no authenticated model calls, throughput tests or quality benchmarks were run. When an adapter, runtime, or rate changes, recheck the affected claim and rerun the fixture before updating the verdict.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Roles, tasks and typed output | [Agents](https://docs.crewai.com/edge/en/concepts/agents), [Tasks](https://docs.crewai.com/edge/en/concepts/tasks), [Model setup](https://docs.crewai.com/edge/en/concepts/llms), [Changelog](https://docs.crewai.com/v1.15.24/en/changelog), [License](https://github.com/crewAIInc/crewAI/blob/main/LICENSE) | CrewAI local Python | 2026-12-18 | Documented only |
| Graph state, transitions and persistence | [Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api), [Persistence](https://docs.langchain.com/oss/python/langgraph/persistence), [Changelog](https://docs.langchain.com/oss/python/releases/changelog), [License](https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/LICENSE) | LangGraph local Python | 2026-12-18 | Documented only |
| API usage rates and funding | [OpenAI model](https://developers.openai.com/api/docs/models/gpt-5.4-mini), [prepaid billing](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) | Standard API usage | 2026-12-18 | Documented only |

Read the [agent framework tradeoffs lesson](/learn/llm-engineering/agent-framework-tradeoffs) for an implementation-oriented comparison, or see [OpenAI Agents SDK vs Claude Agent SDK](/compare/openai-agents-sdk-vs-claude-agent-sdk).

{{faq}}
