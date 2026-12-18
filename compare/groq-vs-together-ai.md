---
slug: groq-vs-together-ai
type: comparison
group: concepts
title: "Groq vs Together AI for ticket classification"
description: "Compare two hosted open-weight inference APIs, their current model catalogs and comparable monthly bills for one job."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/21-llm-routing-layer
  - phases/17-infrastructure-and-production/16-model-routing
  - phases/11-llm-engineering/10-evaluation
sources:
  - https://console.groq.com/docs/models
  - https://console.groq.com/docs/openai
  - https://console.groq.com/docs/billing-faqs
  - https://console.groq.com/docs/deprecations
  - https://docs.together.ai/docs/serverless/models
  - https://docs.together.ai/docs/inference/openai-compatibility
  - https://docs.together.ai/docs/administration/billing
  - https://docs.together.ai/docs/serverless/rate-limits
  - https://docs.together.ai/docs/deprecations
faq:
  - q: "Is the lower token estimate evidence that Together is faster or better?"
    a: "No. The models are different and neither was benchmarked here. Compare correct labels, tail latency and actual billed tokens on your own traffic."
---

Choose Groq if your classifier is already validated on a currently supported Groq model and fits its published developer quotas. Choose Together AI if a current Together serverless model meets your quality target and you want a path to a dedicated endpoint. Switching probably isn't worth it based on a price table alone: these examples use different models, and an error on an important ticket can outweigh the token savings.

## Do the same job: route a support ticket

Install `openai`. Set `GROQ_API_KEY` on a Developer account or `TOGETHER_API_KEY` in a funded Together organization. The Groq example uses GPT-OSS 20B; the Together example uses Qwen3.5 9B because Together's [deprecation list](https://docs.together.ai/docs/deprecations) identifies its GPT-OSS 20B serverless route as removed. Compare the same task, not models assumed to be interchangeable.

Save this fixture and append one of the two Python clients. The expected output is `billing` on stdout. A different label, extra words, an empty response, or a route error fails the fixture. No claim is made that either route passed a measured accuracy test.

```python
prompt = "Classify this support ticket. Reply with only billing or other: I was charged twice."
```

### Groq Developer

```python
import os

from openai import OpenAI

client = OpenAI(base_url="https://api.groq.com/openai/v1", api_key=os.environ["GROQ_API_KEY"])
result = client.chat.completions.create(
    model="openai/gpt-oss-20b",
    messages=[{"role": "user", "content": prompt}],
    max_completion_tokens=512,
)
print(result.choices[0].message.content)
```

### Together Serverless

```python
import os

from openai import OpenAI

client = OpenAI(base_url="https://api.together.xyz/v1", api_key=os.environ["TOGETHER_API_KEY"])
result = client.chat.completions.create(
    model="Qwen/Qwen3.5-9B",
    messages=[{"role": "user", "content": prompt}],
    max_tokens=512,
)
print(result.choices[0].message.content)
```

## What changes the decision?

| Decision | Groq | Together AI |
| --- | --- | --- |
| Model availability | [Groq's production catalog](https://console.groq.com/docs/models) lists GPT-OSS 20B. Check the [deprecation schedule](https://console.groq.com/docs/deprecations) before pinning it. | [Together's serverless catalog](https://docs.together.ai/docs/serverless/models) lists Qwen3.5 9B; the [lifecycle policy](https://docs.together.ai/docs/deprecations) distinguishes serverless removals from possible dedicated endpoints. |
| Capacity | [Developer catalog](https://console.groq.com/docs/models) lists GPT-OSS 20B at 250,000 tokens/minute and 1,000 requests/minute. | [Serverless limits](https://docs.together.ai/docs/serverless/rate-limits) are dynamic; inspect rate-limit headers rather than assuming the Groq ceilings carry over. |
| OpenAI client | [Change the base URL](https://console.groq.com/docs/openai) and check supported parameters; OpenAI compatibility is not complete parity. | [Change the base URL](https://docs.together.ai/docs/inference/openai-compatibility) and model slug; retest supported fields and output parsing. |

## Price for the same monthly workload

One team processes 100,000 tickets over one month, with 200 uncached input and 50 billed output tokens per ticket (20M input, 5M output including any billed reasoning). USD before tax, with no cache, batch discounts, retries, or tool calls. Token counts are a comparison assumption, not a tokenization or accuracy claim.

**Groq Developer GPT-OSS 20B:** 20 × $0.17 + 5 × $0.36 = **$5.20** ([catalog](https://console.groq.com/docs/models)); the [billing FAQ](https://console.groq.com/docs/billing-faqs) describes interim charge thresholds, not a subscription fee. **Together Serverless Qwen3.5 9B:** 20 × $0.17 + 5 × $0.25 = **$4.65** of usage ([catalog](https://docs.together.ai/docs/serverless/models)); a new organization must first buy **$15** in credits to unlock usage ([billing](https://docs.together.ai/docs/administration/billing)), leaving $10.35 if this is its only usage. This is not a matched-model benchmark or a dedicated GPU estimate.

## What switching involves

Keep labeled tickets, the acceptance harness and output schema. Change the endpoint and keys, map output-cap and reasoning fields, and recalibrate retry and request pacing. Replay the same tickets including edge cases; compare cost per correct label, token usage, and failure rate rather than claiming identical quality or timing.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. The examples are reproducible from the documented APIs; no authenticated inference or latency tests were run. When a vendor changes a route, fee, model or rate limit, recheck that row and rerun the labeled fixture.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Current Groq model, compatibility and billing | [Model catalog](https://console.groq.com/docs/models), [OpenAI compatibility](https://console.groq.com/docs/openai), [Billing FAQ](https://console.groq.com/docs/billing-faqs), [Deprecations](https://console.groq.com/docs/deprecations) | Groq Developer GPT-OSS 20B | 2026-12-18 | Documented only |
| Together model, credit gate and lifecycle | [Serverless catalog](https://docs.together.ai/docs/serverless/models), [OpenAI compatibility](https://docs.together.ai/docs/inference/openai-compatibility), [Billing](https://docs.together.ai/docs/administration/billing), [Rate limits](https://docs.together.ai/docs/serverless/rate-limits), [Deprecations](https://docs.together.ai/docs/deprecations) | Together Serverless Qwen3.5 9B | 2026-12-18 | Documented only |

Practice keeping these adapters separate from application logic in the [model routing lesson](/learn/infrastructure-and-production/model-routing). See also [OpenRouter vs direct provider APIs](/compare/openrouter-vs-direct-provider-apis).

{{faq}}
