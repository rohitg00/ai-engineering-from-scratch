---
slug: google-adk-vs-openai-agents-sdk
type: comparison
group: concepts
title: "Google ADK vs OpenAI Agents SDK"
description: "Compare Google ADK and OpenAI Agents SDK for the same job: classify a synthetic ticket. See the code, deployment tradeoffs and switching costs."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/13-tools-and-protocols/01-the-tool-interface
sources:
  - https://github.com/google/adk-docs/blob/main/docs/agents/models/litellm.md
  - https://github.com/google/adk-python/blob/main/src/google/adk/runners.py
  - https://openai.github.io/openai-agents-python/running_agents/
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Does ADK require Gemini for this recipe?"
    a: "No. This recipe uses the documented LiteLLM adapter with an OpenAI model and OpenAI credentials."
---

Choose Google ADK if you want its explicit app, runner and session model or already operate Google’s agent tooling. Choose OpenAI Agents SDK if your team wants a small Python runner and plans to use its handoffs or tracing. Switching probably isn't worth it if you are only wrapping one model call and your existing observability meets the need.

## Do the same job: classify a synthetic ticket

Set `OPENAI_API_KEY`. Use this input at the top of either example:

```python
prompt = "Return only billing or technical: I was charged twice."
```

### Google ADK

Install `google-adk` and `litellm`. Use ADK Python 1.18 or later for this runner method.

```python
import asyncio
from google.adk.agents import Agent
from google.adk.models.lite_llm import LiteLlm
from google.adk.runners import InMemoryRunner

async def main():
    agent = Agent(
        name="triage", model=LiteLlm(model="openai/gpt-5.4-mini"),
    )
    runner = InMemoryRunner(agent=agent, app_name="ticket_demo")
    events = await runner.run_debug(prompt, quiet=True)
    final = next(event for event in reversed(events)
                 if event.is_final_response() and event.content)
    print("".join(part.text or "" for part in final.content.parts))

asyncio.run(main())
```

### OpenAI Agents SDK

Install `openai-agents`.

```python
from agents import Agent, Runner, set_tracing_disabled

set_tracing_disabled(True)
agent = Agent(name="triage", model="gpt-5.4-mini")
print(Runner.run_sync(agent, prompt).final_output)
```

Expect `billing`. Google ADK deliberately calls the same OpenAI model through LiteLLM to isolate framework behavior. The default OpenAI Agents SDK path can use Responses; this example does not claim wire-level equivalence. The examples were checked against documentation, not run with account credentials.

## What changes the decision?

| Decision | Google ADK | OpenAI Agents SDK |
| --- | --- | --- |
| Runtime and output | InMemoryRunner emits events, including a final response; the example is local and ephemeral. | Runner returns a run result with final_output; the example passes no persistent session. |
| State after restart | Configure a [session service](https://google.github.io/adk-docs/sessions/session/) for durable state if needed. | Configure a [session](https://openai.github.io/openai-agents-python/sessions/) for run-to-run history instead of relying on this one-shot example. |
| Telemetry | Review Google ADK's [observability guidance](https://google.github.io/adk-docs/observability/) for the deployment. | [Tracing](https://openai.github.io/openai-agents-python/tracing/) is disabled in this recipe so the example makes no trace-export claim. |

## Price for the same monthly workload

Assume one team runs 10,000 jobs a month and each implementation generates 20 million uncached input tokens and 5 million billed output tokens across all model calls. At [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini), both are **20 × $0.75 + 5 × $4.50 = $37.50** in USD inference. Neither local example requires a paid framework seat or hosted orchestration plan. Hosting and any optional tracing, persistence or tools are outside this estimate. Compare actual tokens after replay; prompt wrappers, tool loops and retrieval can change volume.

## What switching involves

Inventory event consumers, tool responses and persisted session state. Export approved conversation data with your own schema, recreate tools and handoffs, and test a resumed session before migrating live traffic.

## Research and verification

Prepared by AI Engineering From Scratch. The evidence below distinguishes documentation from live tests.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| ADK OpenAI adapter | [Official reference](https://github.com/google/adk-docs/blob/main/docs/agents/models/litellm.md) | ADK Python and LiteLLM | 2026-12-18 | Documented only |
| InMemoryRunner and run_debug | [Official reference](https://github.com/google/adk-python/blob/main/src/google/adk/runners.py) | ADK Python | 2026-12-18 | Documented only |
| Runner and final output | [Official reference](https://openai.github.io/openai-agents-python/running_agents/) | OpenAI Agents SDK | 2026-12-18 | Documented only |
| OpenAI model and standard inference rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini | 2026-12-18 | Documented only |

{{faq}}
