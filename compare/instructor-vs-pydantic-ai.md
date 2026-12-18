---
slug: instructor-vs-pydantic-ai
type: comparison
group: concepts
title: "Instructor vs Pydantic AI"
description: "Compare Instructor and Pydantic AI on the same job: extract a typed order ticket. Review setup, costs, tradeoffs and switching."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/11-llm-engineering/03-structured-outputs
sources:
  - https://python.useinstructor.com/integrations/openai/
  - https://pydantic.dev/docs/ai/models/openai/
  - https://pydantic.dev/docs/ai/core-concepts/output/
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Does a Pydantic model guarantee that the order ID is correct?"
    a: "No. It checks shape and constraints. Compare the ID and route against an independent fixture or source of truth."
---

Choose Instructor if you already have a model client and only need typed extraction and validation. Choose Pydantic AI if extraction is part of an agent that needs application dependencies or tools. Switching probably isn't worth it if existing schema validation and failure handling already meet your needs.

## Do the same job: extract a typed order ticket

Prepend the shared input to either recipe:

```python
from typing import Literal
from pydantic import BaseModel

class Ticket(BaseModel):
    order_id: str
    route: Literal["billing", "technical"]

prompt = "Extract the ticket: I was charged twice for order A12."
```

### Instructor

Install `instructor` and `openai`; set `OPENAI_API_KEY`.

```python
import instructor
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"],
                base_url="https://api.openai.com/v1")

typed = instructor.from_openai(client, mode=instructor.Mode.JSON_SCHEMA)
ticket = typed.chat.completions.create(
    model="gpt-5.4-mini", response_model=Ticket,
    messages=[{"role": "user", "content": prompt}],
    max_retries=1,
)
print(ticket.model_dump_json())
```

### Pydantic AI

Install `pydantic-ai`; set `OPENAI_API_KEY`.

```python
import os
from pydantic_ai import Agent, NativeOutput
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai import OpenAIProvider

provider = OpenAIProvider(api_key=os.environ["OPENAI_API_KEY"],
                          base_url="https://api.openai.com/v1")
model = OpenAIResponsesModel("gpt-5.4-mini", provider=provider)
agent = Agent(model, output_type=NativeOutput(Ticket))
print(agent.run_sync(prompt).output.model_dump_json())
```

Expect a typed result with order ID `A12` and route `billing`. Instructor wraps Chat Completions here; Pydantic AI uses Responses. Both target schema-constrained text output, not semantic proof that the classification is correct.

## What changes the decision?

| Decision | Instructor | Pydantic AI |
| --- | --- | --- |
| Integration point | Wrap a client and attach a response model to a request. | Pass output types and a model into an agent. |
| Validation and retries | Instructor returns a parsed object and has configurable retries. | Pydantic AI returns a run result with `.output`; tune output retries and error handling. |
| Beyond extraction | Keep tool execution and state orchestration in the surrounding app. | Add typed dependencies and tools when a run needs them. |

## Price for the same monthly workload

One team, 10,000 jobs per month, 20 million uncached input and 5 million billed output tokens. At [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini), inference is **20 × $0.75 + 5 × $4.50 = $37.50** on each route. Framework overhead, retries or different instruction wrappers can change the measured volume. No paid hosting or tracing is included.

## What switching involves

Keep the Pydantic model and labeled fixtures. Map retry limits, output-access and exception handling, then test malformed responses and semantic misclassifications. Recalculate the total including any repair calls.

## Research and verification

Prepared by AI Engineering From Scratch. The examples use the documented interfaces; live performance was not measured.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Instructor client and JSON schema modes | [Official reference](https://python.useinstructor.com/integrations/openai/) | Instructor | 2026-12-18 | Documented only |
| OpenAI provider setup | [Official reference](https://pydantic.dev/docs/ai/models/openai/) | Pydantic AI | 2026-12-18 | Documented only |
| Native structured output | [Official reference](https://pydantic.dev/docs/ai/core-concepts/output/) | Pydantic AI NativeOutput | 2026-12-18 | Documented only |
| Model coverage and rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini | 2026-12-18 | Documented only |

{{faq}}
