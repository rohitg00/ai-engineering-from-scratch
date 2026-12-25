---
slug: portkey-vs-openrouter
type: comparison
group: concepts
title: "Portkey vs OpenRouter"
description: "Compare setup, costs and switching for this job: choose a route for an application already using OpenAI-compatible chat."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/19-ai-gateways
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://docs.portkey.ai/docs/api-reference/inference-api/authentication
  - https://portkey.ai/docs/product/product-feature-comparison
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
  - https://openrouter.ai/openai/gpt-5.4-mini
  - https://openrouter.ai/docs/guides/routing/provider-selection
  - https://openrouter.ai/docs/faq
faq:
  - q: "Does using OpenRouter credits use my existing OpenAI key?"
    a: "No. The funded route uses OpenRouter credits; configuring your own provider key is a different route."
---

Choose Portkey if you need a managed gateway in front of provider credentials you control. Choose OpenRouter if you want one funded account with access to multiple inference providers. Switching probably isn't worth it if the current route already meets key ownership, routing and cost requirements.

## Do the same job: choose a route for an application already using OpenAI-compatible chat

Prepend this input to either example:

```python
prompt = "Classify this ticket as billing or technical. Return one label: I was charged twice."
```

### Portkey

Install `openai`; configure an OpenAI provider in Portkey. Set `PORTKEY_API_KEY` and `PORTKEY_OPENAI_PROVIDER` to its provider reference such as `@openai-prod`.

```python
import os
from openai import OpenAI

key = os.environ["PORTKEY_API_KEY"]
client = OpenAI(api_key=key, base_url="https://api.portkey.ai/v1",
                default_headers={"x-portkey-api-key": key,
                                 "x-portkey-provider": os.environ["PORTKEY_OPENAI_PROVIDER"]})
response = client.chat.completions.create(
    model="gpt-5.4-mini", messages=[{"role": "user", "content": prompt}],
)
print(response.choices[0].message.content.strip())
```

### OpenRouter

Install `openai`; set `OPENROUTER_API_KEY` and fund the account. Limit the example to the standard OpenAI route, not Flex or Fast.

```python
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENROUTER_API_KEY"], base_url="https://openrouter.ai/api/v1")
response = client.chat.completions.create(
    model="openai/gpt-5.4-mini", messages=[{"role": "user", "content": prompt}],
    extra_body={"provider": {"only": ["openai"], "allow_fallbacks": False,
                             "max_price": {"prompt": 0.75, "completion": 4.50}}},
)
print(response.choices[0].message.content.strip())
```

Expect `billing`. If the selected route is not available, treat that as a route error rather than silently rewriting the workload.

## What changes the decision?

| Decision | Portkey | OpenRouter |
| --- | --- | --- |
| Key ownership | Configure the provider in Portkey; the app sends the Portkey key and provider reference. | OpenRouter credits use its access path; bring-your-own-key is a separate option. |
| Meter | Gateway requests are counted for the managed plan; the provider bills inference separately for this route. | Usage consumes credits at the selected provider's rate, with a fee on credit purchases. |
| Routing | Choose an explicit provider reference for this single-provider baseline. | Use a namespaced model and route controls; don't assume every listed provider is interchangeable. |

## Price for the same monthly workload

One team, 10,000 requests, 20 million uncached input and 5 million billed output tokens. GPT-5.4 mini Standard inference is **20 × $0.75 + 5 × $4.50 = $37.50** at the direct provider rates. With Portkey Dev this fits the documented 10,000-request monthly allowance, so assume **$37.50** provider spend and no gateway plan fee; the Dev plan allows no overage. OpenRouter: **$37.50** inference and a 5.5% PayGo Standard card fee (minimum $0.80): a $37.50 credit purchase totals **$39.56** after rounding, excluding taxes. Retry volume and funding timing can change the bill.

## What switching involves

Move provider references, team access and API credentials separately. Replay retries and routing restrictions, and check who owns usage records and invoices before disabling the old gateway.

## Research and verification

Prepared by AI Engineering From Scratch. The recipes follow documented interfaces; observed latency, quality and account-specific quotas are not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Portkey auth and provider references | [Official reference](https://docs.portkey.ai/docs/api-reference/inference-api/authentication) | Managed gateway | 2026-12-18 | Documented only |
| Portkey request allowance and overages | [Official reference](https://portkey.ai/docs/product/product-feature-comparison) | Dev | 2026-12-18 | Documented only |
| Direct model prices | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | Standard | 2026-12-18 | Documented only |
| OpenRouter endpoint provider rates | [Official reference](https://openrouter.ai/openai/gpt-5.4-mini) | Standard OpenAI route | 2026-12-18 | Documented only |
| OpenRouter route controls | [Official reference](https://openrouter.ai/docs/guides/routing/provider-selection) | Provider routing | 2026-12-18 | Documented only |
| Funding fees | [Official reference](https://openrouter.ai/docs/faq) | OpenRouter credits | 2026-12-18 | Documented only |

{{faq}}
