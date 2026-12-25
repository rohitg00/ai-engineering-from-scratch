---
slug: cerebras-vs-groq
type: comparison
group: concepts
title: "Cerebras vs Groq"
description: "Compare costs, access and migration for a team picking a shared inference API for a latency-sensitive GPT-OSS workload."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://api.cerebras.ai/public/v1/models/gpt-oss-120b
  - https://inference-docs.cerebras.ai/resources/openai
  - https://console.groq.com/docs/model/openai/gpt-oss-120b
  - https://console.groq.com/docs/openai
faq:
  - q: "Do catalog tokens per second tell me which is faster for my app?"
    a: "No. Measure under your own arrival rate and input/output distribution; the same model name does not guarantee the same latency or reasoning behavior."
---

Choose Cerebras if its Pay as You Go endpoint meets your p95 and sustained throughput targets in a production-shaped replay. Choose Groq if its Developer limits and GPT-OSS latency meet your concurrency target. Switching probably isn't worth it if you already meet latency and error budgets and a small token-price difference would not pay for a provider change.

## Do the same job: classify a support ticket

Use the same synthetic ticket and prompt in each example. Prepend this block to either Python example:

```python
prompt = "Return only one label (billing or technical): I was charged twice."
```

### Cerebras

Install `openai` and set `CEREBRAS_API_KEY`.

```python
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["CEREBRAS_API_KEY"], base_url="https://api.cerebras.ai/v1")
response = client.chat.completions.create(
    model="gpt-oss-120b",
    messages=[{"role": "user", "content": prompt}],
    max_tokens=512,
)
print(response.choices[0].message.content.strip())
```

### Groq

Install `openai` and set `GROQ_API_KEY`.

```python
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["GROQ_API_KEY"], base_url="https://api.groq.com/openai/v1")
response = client.chat.completions.create(
    model="openai/gpt-oss-120b",
    messages=[{"role": "user", "content": prompt}],
    max_tokens=512,
)
print(response.choices[0].message.content.strip())
```

The expected label is `billing`; neither example guarantees exact wording. The examples were checked against the documented API, not run with account credentials.

## What changes the decision?

| Decision | Cerebras | Groq |
| --- | --- | --- |
| Model and access | [Shared model catalog](https://inference-docs.cerebras.ai/models/overview) lists GPT-OSS 120B for Free Trial and Pay as You Go. | [Groq's catalog](https://console.groq.com/docs/models) lists the Developer model and its limits. |
| Production capacity | [Pay as You Go and Dedicated](https://www.cerebras.ai/pricing) are different offerings; the Free Trial is for evaluation. | [Rate limits](https://console.groq.com/docs/rate-limits) vary by model and subscription; use your active limits for the capacity test. |
| Latency evidence | Treat reported generation speed as a catalog statistic, not a p95 for your input lengths. | Measure request-to-first-token, end-to-end p95, and errors under the same concurrency as Cerebras. |

## Price for the same monthly workload

Assume one team processes 10,000 tickets per month with 20 million uncached input tokens and 5 million billable output tokens (including billable reasoning where applicable). Compare USD inference charges before taxes, with no paid tools, caching, or batch discounts. Real token counts may differ.

Cerebras shared: **20 × $0.35 + 5 × $0.75 = $10.75**. Groq Developer: **20 × $0.33 + 5 × $0.71 = $10.15**. This is list-price usage, not a dedicated-capacity quote or a comparison of advertised token speeds.

## What switching involves

Change the URL, key, and model prefix. Keep the corpus and retry policy inputs, but calibrate retry handling against each endpoint’s headers. Log input length, output length, queue time, first token and completion time in both tests.

## Research and verification

Prepared by AI Engineering From Scratch. The evidence below distinguishes documentation from live tests.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Cerebras model and metered rates | [Official reference](https://api.cerebras.ai/public/v1/models/gpt-oss-120b) | Shared API | 2026-12-18 | Documented only |
| Cerebras OpenAI client setup | [Official reference](https://inference-docs.cerebras.ai/resources/openai) | Chat Completions compatibility | 2026-12-18 | Documented only |
| Groq model and rates | [Official reference](https://console.groq.com/docs/model/openai/gpt-oss-120b) | Groq Developer | 2026-12-18 | Documented only |
| Groq OpenAI client setup | [Official reference](https://console.groq.com/docs/openai) | Chat Completions compatibility | 2026-12-18 | Documented only |

{{faq}}
