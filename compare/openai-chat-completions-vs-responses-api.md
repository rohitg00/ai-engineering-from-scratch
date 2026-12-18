---
slug: openai-chat-completions-vs-responses-api
type: comparison
group: concepts
title: "OpenAI Chat Completions vs Responses API"
description: "Compare OpenAI Chat Completions and Responses API on the same job: run one stateless text classification. Review setup, costs, tradeoffs and switching."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/11-llm-engineering/03-structured-outputs
sources:
  - https://developers.openai.com/api/docs/guides/migrate-to-responses
  - https://developers.openai.com/api/docs/assistants/migration
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Is this an instruction to keep writing new Assistants API calls?"
    a: "No. Assistants is retired. Compare two supported APIs here and follow the Assistants migration guide for existing data."
---

Choose Chat Completions if you are maintaining a stable message-array integration and don't need Responses-only features. Choose Responses if you need its output items, supported hosted tools, or state options. Switching probably isn't worth it if a stateless request already meets your needs and no required feature is missing.

## Do the same job: run one stateless text classification

Prepend the shared input to either recipe:

```python
prompt = "Return only billing or technical: I was charged twice."
```

### OpenAI Chat Completions

Install `openai`; set `OPENAI_API_KEY`.

```python
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"],
                base_url="https://api.openai.com/v1")

result = client.chat.completions.create(
    model="gpt-5.4-mini", store=False,
    messages=[{"role": "user", "content": prompt}],
)
print(result.choices[0].message.content.strip())
```

### Responses API

Reuse the same package and key.

```python
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"],
                base_url="https://api.openai.com/v1")

result = client.responses.create(model="gpt-5.4-mini", input=prompt, store=False)
print(result.output_text.strip())
```

Expect `billing` from either endpoint. Both explicitly disable storing this response as an API object; that flag is not a data-retention agreement.

## What changes the decision?

| Decision | OpenAI Chat Completions | Responses API |
| --- | --- | --- |
| Input and result | An array of role-tagged messages yields choices with message content. | An input string or input items yield output items and an SDK output_text accessor. |
| Moving state | The caller resends the selected messages for this app pattern. | Responses supports caller-managed input and supported server-side state options; the example uses caller-managed input. |
| Tool surface | App-defined functions use Chat Completions tool-call messages. | Responses has different function-call items and supports separate hosted tools. |
| Assistants | Chat Completions is still supported; do not confuse it with retired Assistants. | The official [Assistants migration guide](https://developers.openai.com/api/docs/assistants/migration) points legacy integrations to Responses. |

## Price for the same monthly workload

One team, 10,000 jobs per month, 20 million uncached input and 5 million billed output tokens. At [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini), inference is **20 × $0.75 + 5 × $4.50 = $37.50** on each route. Framework overhead, retries or different instruction wrappers can change the measured volume. No paid hosting or tracing is included.

## What switching involves

Convert the message and tool parser before changing models. Replay histories, map streaming events, test function results and usage accounting, and review storage and privacy settings separately.

## Research and verification

Prepared by AI Engineering From Scratch. The examples use the documented interfaces; live performance was not measured.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Migration and feature differences | [Official reference](https://developers.openai.com/api/docs/guides/migrate-to-responses) | Chat Completions and Responses | 2026-12-18 | Documented only |
| Assistants retirement migration | [Official reference](https://developers.openai.com/api/docs/assistants/migration) | Assistants to Responses | 2026-12-18 | Documented only |
| GPT-5.4 mini endpoints and rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | Standard text inference | 2026-12-18 | Documented only |

{{faq}}
