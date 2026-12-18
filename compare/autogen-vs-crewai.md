---
slug: autogen-vs-crewai
type: comparison
group: concepts
title: "AutoGen vs CrewAI"
description: "Compare AutoGen and CrewAI for the same job: classify a synthetic ticket. See the code, deployment tradeoffs and switching costs."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/13-tools-and-protocols/01-the-tool-interface
sources:
  - https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/agents.html
  - https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/models.html
  - https://learn.microsoft.com/en-us/agent-framework/migration-guide/from-autogen/
  - https://docs.crewai.com/en/concepts/tasks
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Should a new Microsoft-stack project choose AutoGen?"
    a: "Check Microsoft Agent Framework first. This comparison shows what maintaining an existing AutoGen app versus adopting CrewAI entails."
---

Choose AutoGen if you must maintain an existing AgentChat deployment without changing its message contracts. Choose CrewAI if an existing Python operations team wants work expressed as roles and tasks and has no AutoGen compatibility requirement. Switching probably isn't worth it if the existing project is stable and the move would only rename agent roles.

## Do the same job: classify a synthetic ticket

Set `OPENAI_API_KEY`. Use this input at the top of either example:

```python
prompt = "Return only billing or technical: I was charged twice."
```

### AutoGen

Install `autogen-agentchat` and `autogen-ext[openai]`.

```python
import asyncio
from autogen_agentchat.agents import AssistantAgent
from autogen_ext.models.openai import OpenAIChatCompletionClient

async def main():
    client = OpenAIChatCompletionClient(
        model="gpt-5.4-mini",
        model_info={
            "family": "gpt-5", "vision": True, "function_calling": True,
            "json_output": True, "structured_output": True,
        },
    )
    try:
        agent = AssistantAgent("triage", model_client=client, tools=[])
        result = await agent.run(task=prompt)
        print(result.messages[-1].content)
    finally:
        await client.close()

asyncio.run(main())
```

### CrewAI

Install `crewai`.

```python
from crewai import Agent, Crew, LLM, Task

agent = Agent(
    role="Support triage", goal="Label tickets", backstory="A support operator",
    llm=LLM(model="openai/gpt-5.4-mini"), allow_delegation=False,
)
task = Task(description=prompt, expected_output="A single label", agent=agent)
print(Crew(agents=[agent], tasks=[task]).kickoff().raw)
```

Expect `billing`. Each example uses a single agent so you can compare the invocation and outputs before porting a team. The examples were checked against documentation, not run with account credentials.

## What changes the decision?

| Decision | AutoGen | CrewAI |
| --- | --- | --- |
| Execution unit | An AssistantAgent returns a result with messages; team orchestration is a separate layer. | A Crew runs tasks assigned to agents and returns a Crew output. |
| Support direction | [Microsoft directs new investments to Agent Framework](https://learn.microsoft.com/en-us/agent-framework/migration-guide/from-autogen/). Treat AutoGen as an installed-base choice. | [Crews and Flows](https://docs.crewai.com/en/concepts/flows) separate task teams from application orchestration. |
| What to preserve | Message types, termination conditions and model-client behavior. | Task outputs, delegation rules and flow state. |

## Price for the same monthly workload

Assume one team runs 10,000 jobs a month and each implementation generates 20 million uncached input tokens and 5 million billed output tokens across all model calls. At [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini), both are **20 × $0.75 + 5 × $4.50 = $37.50** in USD inference. Neither local example requires a paid framework seat or hosted orchestration plan. Hosting and any optional tracing, persistence or tools are outside this estimate. Compare actual tokens after replay; prompt wrappers, tool loops and retrieval can change volume.

## What switching involves

Port the synthetic replay first. Map AutoGen messages and termination rules to Crew tasks and Flow transitions; do not assume a persisted conversation is a Crew state snapshot. Compare the migration cost against Microsoft’s own Agent Framework route before committing.

## Research and verification

Prepared by AI Engineering From Scratch. The evidence below distinguishes documentation from live tests.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| AssistantAgent construction and results | [Official reference](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/agents.html) | AutoGen AgentChat | 2026-12-18 | Documented only |
| Explicit capabilities for a model absent from the built-in registry | [AutoGen model client](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/models.html) | AutoGen AgentChat | 2026-12-18 | Documented only |
| Microsoft migration path | [Official reference](https://learn.microsoft.com/en-us/agent-framework/migration-guide/from-autogen/) | Agent Framework | 2026-12-18 | Documented only |
| Task definition and Crew output | [Official reference](https://docs.crewai.com/en/concepts/tasks) | CrewAI OSS | 2026-12-18 | Documented only |
| OpenAI model and standard inference rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini | 2026-12-18 | Documented only |

{{faq}}
