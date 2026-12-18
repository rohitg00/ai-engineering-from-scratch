---
slug: openai-structured-outputs-vs-anthropic-tool-use
type: comparison
group: concepts
title: "OpenAI Structured Outputs vs Anthropic Tool Use"
description: "Compare setup, costs and switching for this job: extract a validated JSON ticket without executing a function."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/03-structured-outputs
  - phases/11-llm-engineering/09-function-calling
sources:
  - https://developers.openai.com/api/docs/guides/structured-outputs
  - https://platform.claude.com/docs/en/build-with-claude/structured-outputs
  - https://platform.claude.com/cookbook/tool-use-tool-choice
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
  - https://platform.claude.com/docs/en/models/haiku-5-5/overview
faq:
  - q: "Should the Anthropic tool be executed?"
    a: "No. Here the tool-use payload is the extraction result itself."
---

Choose OpenAI Structured Outputs if your Responses consumer expects schema-constrained text. Choose Anthropic tool use if a Messages application already reads typed tool-use blocks and wants to reuse that interface. Switching probably isn't worth it if your existing structured extraction meets schema and semantic checks and you need no other API capability.

## Do the same job: extract a validated JSON ticket without executing a function

Prepend this input to either example:

```python
prompt = "Extract the order and route: I was charged twice for order A12."
schema = {"type": "object", "properties": {
    "order_id": {"type": "string"},
    "route": {"type": "string", "enum": ["billing", "technical"]},
}, "required": ["order_id", "route"], "additionalProperties": False}
```

### OpenAI Structured Outputs

Install `openai`; set `OPENAI_API_KEY`.

```python
import json
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"], base_url="https://api.openai.com/v1")
result = client.responses.create(model="gpt-5.4-mini", input=prompt, store=False,
    text={"format": {"type": "json_schema", "name": "ticket", "schema": schema, "strict": True}})
if result.status != "completed" or not result.output_text:
    raise RuntimeError("No complete structured answer")
print(json.loads(result.output_text))
```

### Anthropic Tool Use

Install `anthropic`; set `ANTHROPIC_API_KEY`. The extraction-only tool has no side effects.

```python
import os
from anthropic import Anthropic

client = Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"], base_url="https://api.anthropic.com")
result = client.messages.create(
    model="claude-haiku-5-5", max_tokens=512,
    messages=[{"role": "user", "content": prompt}],
    tools=[{"name": "emit_ticket", "description": "Return the extracted ticket",
            "input_schema": schema, "strict": True}],
    tool_choice={"type": "tool", "name": "emit_ticket"},
)
if result.stop_reason != "tool_use":
    raise RuntimeError(f"No complete tool call ({result.stop_reason})")
print(next(block.input for block in result.content if block.type == "tool_use" and block.name == "emit_ticket"))
```

Expect order `A12` and route `billing`. Neither schema proves the values are correct. An incomplete result, refusal or missing tool block must not write a record.

## What changes the decision?

| Decision | OpenAI Structured Outputs | Anthropic Tool Use |
| --- | --- | --- |
| Output carrier | Responses yields schema-constrained text on success. | Messages yields a tool-use input object; no tool execution is necessary. |
| Constraint enforcement | Set strict JSON schema in the response format; check the supported schema subset. | Set strict on the tool definition; check the supported schema subset and tool selection settings. |
| Alternative | Use function calling separately when tools need to perform work. | Anthropic also offers native JSON outputs. This comparison targets existing tool-based extraction, not a claim that Anthropic lacks JSON mode. |

## Price for the same monthly workload

10,000 tickets, 20 million uncached input and 5 million billed output tokens including schema/tool overhead. GPT-5.4 mini Standard: **$37.50**. Haiku 5.5, prompts at most 100,000 tokens: **$4.50**. Equal billed volumes are an assumption; measure actual token and retry totals.

## What switching involves

Keep the schema and fixture annotations. Change the result parser, error handling and stop conditions before writing to storage. Replay refusals, truncation and valid-but-wrong values.

## Research and verification

Prepared by AI Engineering From Scratch. The recipes follow documented interfaces; observed latency, quality and account-specific quotas are not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Responses JSON schema and refusal behavior | [Official reference](https://developers.openai.com/api/docs/guides/structured-outputs) | Responses | 2026-12-18 | Documented only |
| Strict tool inputs and native JSON options | [Official reference](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) | Messages | 2026-12-18 | Documented only |
| Forced tool choice | [Official reference](https://platform.claude.com/cookbook/tool-use-tool-choice) | Messages | 2026-12-18 | Documented only |
| OpenAI model pricing | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | Standard | 2026-12-18 | Documented only |
| Haiku pricing | [Official reference](https://platform.claude.com/docs/en/models/haiku-5-5/overview) | Claude API | 2026-12-18 | Documented only |

{{faq}}
