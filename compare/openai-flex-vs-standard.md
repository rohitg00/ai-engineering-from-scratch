---
slug: openai-flex-vs-standard
type: comparison
group: concepts
title: "OpenAI Flex vs Standard"
description: "Choose a service tier for a delay-tolerant inference worker."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://developers.openai.com/api/docs/guides/flex-processing
  - https://developers.openai.com/api/docs/pricing
faq:
  - q: "Does omitting service_tier force Standard?"
    a: "No. Omitting it uses project configuration. Set default when you specifically want Standard."
---

Choose Flex if you already use a supported model and a background worker can wait or retry capacity errors without affecting customers. Choose Standard if you need an interactive path or cannot build around a beta that [OpenAI is winding down](https://developers.openai.com/api/docs/guides/flex-processing). Switching probably isn't worth it if you do not yet measure completion deadlines, error rates and per-tier token spend.

## Do the same job: classify one ticket at two service tiers

Prepend this shared input to either Python example:

```python
prompt = "Classify this ticket as billing or technical. Reply with one label: I was charged twice."
```

### OpenAI Flex

Install `openai` and set `OPENAI_API_KEY`. The Flex example uses a longer client timeout.

```python
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"],
                base_url="https://api.openai.com/v1")

response = client.with_options(timeout=900.0).responses.create(
    model="gpt-5.4-mini", input=prompt, service_tier="flex", store=False,
)
print(response.output_text.strip(), response.service_tier)
```

### Standard

Use the same package and key. Pin Standard instead of letting the project choose.

```python
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"],
                base_url="https://api.openai.com/v1")

response = client.responses.create(
    model="gpt-5.4-mini", input=prompt, service_tier="default", store=False,
)
print(response.output_text.strip(), response.service_tier)
```

Expect `billing` on success. Log the returned service tier and latency; a Flex capacity error is not a completed classification. The examples are documented recipes, not measurements from authenticated requests.

## What changes the decision?

| Decision | OpenAI Flex | Standard |
| --- | --- | --- |
| Tier selection | Set `service_tier="flex"` explicitly. | Set `service_tier="default"`, not `auto`, for the documented Standard fallback. |
| Availability | [Flex](https://developers.openai.com/api/docs/guides/flex-processing) can return a resource-unavailable error; use an explicit retry and deadline policy. | The same client can submit a new request at Standard rates if the application's deadline and budget permit it. |
| Workload fit | Background workers with retry slack. | User-facing or deadline-sensitive paths; Standard pricing alone does not establish an application SLA. |

## Price for the same monthly workload

10,000 successes using 20 million uncached input and 5 million billed output tokens, with no tools or caching. GPT-5.4 mini Flex: **20 × $0.375 + 5 × $2.25 = $18.75**. Standard: **20 × $0.75 + 5 × $4.50 = $37.50**. If a portion falls back, price each tier from its actual successful token volume.

## What switching involves

Keep the endpoint contract; add a worker deadline, retry policy, idempotency at your application layer, and per-tier usage counters. Let a budget owner approve any fallback before enabling it.

## Research and verification

Prepared by AI Engineering From Scratch. Pricing and capabilities are checked against the sources below; live performance is not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Flex beta wind-down, eligibility, timeout and fallback behavior | [Official reference](https://developers.openai.com/api/docs/guides/flex-processing) | Flex and Standard | 2026-12-18 | Documented only |
| Token prices by service tier | [Official reference](https://developers.openai.com/api/docs/pricing) | GPT-5.4 mini | 2026-12-18 | Documented only |

{{faq}}
