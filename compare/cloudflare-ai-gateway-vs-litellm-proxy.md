---
slug: cloudflare-ai-gateway-vs-litellm-proxy
type: comparison
group: concepts
title: "Cloudflare AI Gateway vs LiteLLM Proxy"
description: "Compare setup, costs and switching for this job: route one OpenAI chat request through your chosen gateway."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/19-ai-gateways
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://developers.cloudflare.com/ai-gateway/usage/providers/openai/
  - https://developers.cloudflare.com/ai-gateway/reference/pricing/
  - https://docs.litellm.ai/docs/proxy/quick_start
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Is the Cloudflare token the upstream provider key?"
    a: "No. The authenticated provider route carries credentials for both Cloudflare and the upstream API."
---

Choose Cloudflare if you want a managed gateway and already operate Cloudflare accounts and access policies. Choose LiteLLM Proxy if you want the gateway process and provider credentials inside infrastructure you operate. Switching probably isn't worth it if your existing gateway meets access, uptime and incident-response needs.

## Do the same job: route one OpenAI chat request through your chosen gateway

Prepend this input to either example:

```python
prompt = "Classify this ticket as billing or technical. Return one label: I was charged twice."
```

### Cloudflare AI Gateway

Install `openai`. Create an authenticated Cloudflare gateway. Set `CF_ACCOUNT_ID`, `CF_AI_GATEWAY_ID`, `CF_AIG_TOKEN` and a provider `OPENAI_API_KEY`.

```python
import os
from openai import OpenAI

host = "https://gateway.ai.cloudflare.com/v1"
url = f"{host}/{os.environ['CF_ACCOUNT_ID']}/{os.environ['CF_AI_GATEWAY_ID']}/openai"
client = OpenAI(api_key=os.environ["OPENAI_API_KEY"], base_url=url,
                default_headers={"cf-aig-authorization": f"Bearer {os.environ['CF_AIG_TOKEN']}"})
response = client.chat.completions.create(
    model="gpt-5.4-mini", messages=[{"role": "user", "content": prompt}],
)
print(response.choices[0].message.content.strip())
```

### LiteLLM Proxy

Install `litellm[proxy]` on the gateway and `openai` on the caller. Configure the proxy model alias `gpt-5.4-mini` for `openai/gpt-5.4-mini` with the direct provider key and base URL. Set `LITELLM_API_KEY` to a configured proxy key and `LITELLM_BASE_URL` to the proxy URL ending in `/v1`. Use HTTPS for remote proxies; plain HTTP is only for local loopback testing.

```python
import os
from urllib.parse import urlsplit
from openai import OpenAI

base_url = os.environ["LITELLM_BASE_URL"]
endpoint = urlsplit(base_url)
if endpoint.scheme != "https" and not (
    endpoint.scheme == "http" and endpoint.hostname in {"localhost", "127.0.0.1", "::1"}
):
    raise ValueError("Use HTTPS for a remote LiteLLM proxy.")
client = OpenAI(api_key=os.environ["LITELLM_API_KEY"], base_url=base_url)
response = client.chat.completions.create(
    model="gpt-5.4-mini", messages=[{"role": "user", "content": prompt}],
)
print(response.choices[0].message.content.strip())
```

Both should return `billing`. These recipes exercise one pass-through route with no fallback. Verify request and response logging against your retention policy.

## What changes the decision?

| Decision | Cloudflare AI Gateway | LiteLLM Proxy |
| --- | --- | --- |
| Operations | Cloudflare hosts the gateway; configure gateway authentication, provider keys and request policies. | You operate the proxy and own uptime, key storage, upgrades and any database for gateway features. |
| Credentials | Cloudflare gateway token is separate from the provider API key for this route. | Client presents a proxy key; provider credentials stay in the proxy configuration. |
| Billing | The example uses provider billing; Unified Billing is a separate funding path. | Self-hosted proxy and your provider have separate budgets; this recipe does not use an enterprise feature. |

## Price for the same monthly workload

One team, 10,000 requests, 20 million uncached input and 5 million billed output tokens. GPT-5.4 mini Standard inference is **20 × $0.75 + 5 × $4.50 = $37.50** at the direct provider rates. Cloudflare lists the core gateway features used here as free; provider inference is still **$37.50**. With LiteLLM OSS the same **$37.50** provider bill is separate from runtime, storage and operator time. For illustration, a single proxy host at an assumed $10/month would bring that route to $47.50 before storage and operations. No Unified Billing credits, overage or paid support are assumed.

## What switching involves

Move client endpoint and gateway credentials, then recreate alias mapping and replace IAM, redaction and retention policies. Replay throttles and outages; confirm you can export required records before shutting down the old path.

## Research and verification

Prepared by AI Engineering From Scratch. The recipes follow documented interfaces; observed latency, quality and account-specific quotas are not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Provider URL and authentication | [Official reference](https://developers.cloudflare.com/ai-gateway/usage/providers/openai/) | Cloudflare OpenAI provider route | 2026-12-18 | Documented only |
| Core features and Unified Billing | [Official reference](https://developers.cloudflare.com/ai-gateway/reference/pricing/) | Cloudflare AI Gateway | 2026-12-18 | Documented only |
| Proxy model and key setup | [Official reference](https://docs.litellm.ai/docs/proxy/quick_start) | LiteLLM OSS Proxy | 2026-12-18 | Documented only |
| Inference rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini Standard | 2026-12-18 | Documented only |

{{faq}}
