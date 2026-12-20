---
slug: agno-vs-crewai
type: comparison
group: concepts
title: "Agno vs CrewAI"
description: "Compare Agno and CrewAI on the same job: classify a ticket with one agent. Review setup, costs, tradeoffs and switching."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/11-llm-engineering/03-structured-outputs
sources:
  - https://docs.agno.com/reference/models/openai
  - https://docs.agno.com/reference/agents/run-response
  - https://docs.crewai.com/en/concepts/llms
  - https://docs.crewai.com/en/concepts/tasks
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Do both snippets exercise team coordination?"
    a: "No. That would add different costs and failure modes; the first smoke test deliberately has one agent."
---

Choose Agno if the app starts from a single agent with explicit model and optional sessions. Choose CrewAI if you want work organized as tasks assigned to roles. Switching probably isn't worth it if your existing integration is a single stateless model call and has no need for either orchestration model.

## Do the same job: classify a ticket with one agent

Prepend the shared input to either recipe:

```python
prompt = "Return only billing or technical: I was charged twice."
```

### Agno

Install `agno` and `openai`; set `OPENAI_API_KEY`.

```python
import os
from agno.agent import Agent
from agno.models.openai import OpenAIChat

agent = Agent(model=OpenAIChat(id="gpt-5.4-mini",
                               api_key=os.environ["OPENAI_API_KEY"],
                               base_url="https://api.openai.com/v1"),
              telemetry=False)
print(agent.run(prompt).content)
```

### CrewAI

Install `crewai`; use the same key. Set `CREWAI_DISABLE_TELEMETRY=true` before launching if you do not want CrewAI telemetry.

```python
import os
from crewai import Agent, Crew, LLM, Task

model = LLM(model="openai/gpt-5.4-mini",
            api_key=os.environ["OPENAI_API_KEY"], base_url="https://api.openai.com/v1")
agent = Agent(role="Ticket triage", goal="Classify the ticket",
              backstory="A support triage specialist", llm=model, allow_delegation=False)
task = Task(description=prompt, expected_output="One label", agent=agent)
print(Crew(agents=[agent], tasks=[task]).kickoff().raw)
```

Expect `billing`. Both examples are one agent and no application tools. They do not show team delegation or durable state.

## What changes the decision?

| Decision | Agno | CrewAI |
| --- | --- | --- |
| Execution object | An agent returns a run response containing content. | A crew schedules a task and returns a CrewOutput. |
| Multi-step shape | Agno also offers Teams and Workflows; migrate to those only when the execution needs them. | CrewAI separates Crews that execute tasks from Flows that coordinate application state. |
| Persistence and operations | Configure sessions and storage explicitly if using persistent state. | Configure Flow persistence rather than assuming a Crew result is a recoverable checkpoint. |

## Price for the same monthly workload

One team, 10,000 jobs per month, 20 million uncached input and 5 million billed output tokens. At [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini), inference is **20 × $0.75 + 5 × $4.50 = $37.50** on each route. Framework overhead, retries or different instruction wrappers can change the measured volume. No paid hosting or tracing is included.

## What switching involves

Reuse labels and tools but map instructions, termination behavior, error responses and session IDs. Test a single run before migrating any agent team, persisted session, or telemetry integration.

## Research and verification

Prepared by AI Engineering From Scratch. The examples use the documented interfaces; live performance was not measured.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| OpenAIChat constructor | [Official reference](https://docs.agno.com/reference/models/openai) | Agno OSS | 2026-12-18 | Documented only |
| Agent result | [Official reference](https://docs.agno.com/reference/agents/run-response) | Agno OSS | 2026-12-18 | Documented only |
| LLM wiring | [Official reference](https://docs.crewai.com/en/concepts/llms) | CrewAI OSS | 2026-12-18 | Documented only |
| Tasks and outputs | [Official reference](https://docs.crewai.com/en/concepts/tasks) | CrewAI OSS | 2026-12-18 | Documented only |
| Model and rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini | 2026-12-18 | Documented only |

{{faq}}
