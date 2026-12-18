---
slug: litellm-vs-openrouter
type: comparison
group: concepts
title: "LiteLLM vs OpenRouter for a model gateway"
description: "Compare self-hosted LiteLLM and managed OpenRouter on one GPT-5.4 mini workload, including gateway ownership and fees."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/21-llm-routing-layer
  - phases/17-infrastructure-and-production/16-model-routing
  - phases/11-llm-engineering/10-evaluation
sources:
  - https://docs.litellm.ai/docs/proxy/quick_start
  - https://docs.litellm.ai/docs/proxy/configs
  - https://github.com/BerriAI/litellm/blob/main/LICENSE
  - https://docs.litellm.ai/docs/enterprise
  - https://docs.litellm.ai/release_notes/v1.113.0/v1-113-0
  - https://openrouter.ai/docs/guides/routing/provider-selection
  - https://openrouter.ai/openai/gpt-5.4-mini
  - https://openrouter.ai/pricing
  - https://openrouter.ai/docs/faq
  - https://openrouter.ai/docs/api_reference/limits
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Is the self-hosted route free?"
    a: "The core proxy has no per-token license fee for this example, but the model provider, hosting, and operating the service still cost money."
---

Choose LiteLLM if you need to run the gateway yourself and already operate provider credentials and service monitoring. Choose OpenRouter if you want a hosted endpoint and one credit balance without running a proxy. Switching probably isn't worth it if your current gateway already enforces approved routes and the operational work is acceptable.

## Do the same job: route a support ticket

Install `openai` on both routes. For LiteLLM install the `litellm[proxy]` extra in a dedicated environment, set `OPENAI_API_KEY` and `LITELLM_MASTER_KEY`, and save the YAML below as `litellm.yaml`. Run `litellm --config litellm.yaml --host 127.0.0.1 --port 4000`. For OpenRouter, set `OPENROUTER_API_KEY` and fund Standard credits. The managed example excludes alternate endpoints above the stated price.

Save this fixture and append one of the two Python clients. The expected output is `billing` on stdout. A different label, extra words, an empty response, or a route error fails the fixture. No claim is made that either route passed a measured accuracy test.

```python
prompt = "Classify this support ticket. Reply with only billing or other: I was charged twice."
```

### LiteLLM configuration

```yaml
model_list:
  - model_name: ticket-classifier
    litellm_params:
      model: openai/gpt-5.4-mini
      api_key: os.environ/OPENAI_API_KEY
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### Call the local LiteLLM proxy

```python
import os

from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:4000", api_key=os.environ["LITELLM_MASTER_KEY"])
result = client.chat.completions.create(
    model="ticket-classifier",
    messages=[{"role": "user", "content": prompt}],
    max_completion_tokens=512,
)
print(result.choices[0].message.content)
```

### Call the managed OpenRouter endpoint

```python
from openai import OpenAI
import os

client = OpenAI(base_url="https://openrouter.ai/api/v1", api_key=os.environ["OPENROUTER_API_KEY"])
result = client.chat.completions.create(
    model="openai/gpt-5.4-mini",
    messages=[{"role": "user", "content": prompt}],
    max_completion_tokens=512,
    extra_body={"provider": {"only": ["azure"], "allow_fallbacks": False,
                             "max_price": {"prompt": 0.75, "completion": 4.50}}},
)
print(result.choices[0].message.content)
```

## What changes the decision?

| Decision | LiteLLM OSS Proxy | OpenRouter Standard |
| --- | --- | --- |
| Hosting and paging | You run the [proxy](https://docs.litellm.ai/docs/proxy/quick_start), and own upgrades, TLS, availability, and log retention. Loopback is for the local pilot. | OpenRouter [hosts the endpoint](https://openrouter.ai/docs/api/api-reference/chat/create-a-chat-completion); you own the client, keys and provider policy. |
| Routing and credentials | [Configure aliases](https://docs.litellm.ai/docs/proxy/configs) and supply the corresponding upstream keys. Your provider accounts bill the calls. | [Provider filters](https://openrouter.ai/docs/guides/routing/provider-selection) constrain eligible upstreams. Standard credits fund usage unless you configure BYOK. |
| Plan limits and support | [Enterprise](https://docs.litellm.ai/docs/enterprise) adds commercial features/support; do not assume every governance control is in OSS. Upstream quotas still apply. | [Standard pricing](https://openrouter.ai/pricing) charges a credit purchase fee. Business and Enterprise have different terms; [credit limits](https://openrouter.ai/docs/api_reference/limits) still apply. |

## Price for the same monthly workload

One team processes 100,000 tickets over one month, with 200 uncached input and 50 billed output tokens per ticket (20M input, 5M output including any billed reasoning). USD before tax, with no cache, batch discounts, retries, or tool calls. Token counts are a comparison assumption, not a tokenization or accuracy claim.

**LiteLLM OSS, direct OpenAI upstream:** 20 × $0.75 + 5 × $4.50 = **$37.50** ([OpenAI rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini)) plus your proxy operations. For the existing-host case, explicitly assume $0 of incremental hosting this month: **$37.50** in incremental charges, excluding staff time. A new host, database, redundant replica, or commercial license requires its own quote. **OpenRouter Standard, eligible Azure GPT-5.4 mini endpoint:** the same **$37.50** of [model credits](https://openrouter.ai/openai/gpt-5.4-mini) plus roughly $2.06 for one [card top-up](https://openrouter.ai/docs/faq), or **about $39.56**. Both estimates exclude provider discounts, BYOK and premium support.

## What switching involves

Preserve prompts, tests, routing rules and dashboard definitions. Remap the model alias and API URL; replace master or virtual keys with workspace credentials and per-key spend policy. Export required logs before retiring your old gateway. Test timeouts, fallback denial, and behavior when either the account runs out of credits or the upstream throttles.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. The examples are reproducible from the documented APIs; no authenticated inference or latency tests were run. When a vendor changes a route, fee, model or rate limit, recheck that row and rerun the labeled fixture.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Proxy config and OSS versus Enterprise | [Quick start](https://docs.litellm.ai/docs/proxy/quick_start), [YAML config](https://docs.litellm.ai/docs/proxy/configs), [License](https://github.com/BerriAI/litellm/blob/main/LICENSE), [Enterprise](https://docs.litellm.ai/docs/enterprise), [Release notes](https://docs.litellm.ai/release_notes/v1.113.0/v1-113-0) | LiteLLM OSS Proxy | 2026-12-18 | Documented only |
| Hosted routes, metered rates, and credit terms | [Provider filters](https://openrouter.ai/docs/guides/routing/provider-selection), [OpenRouter model](https://openrouter.ai/openai/gpt-5.4-mini), [OpenRouter plans](https://openrouter.ai/pricing), [Card fees](https://openrouter.ai/docs/faq), [Credit limits](https://openrouter.ai/docs/api_reference/limits), [OpenAI model](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | Standard / GPT-5.4 mini | 2026-12-18 | Documented only |

Practice keeping these adapters separate from application logic in the [model routing lesson](/learn/infrastructure-and-production/model-routing). See also [OpenRouter vs direct provider APIs](/compare/openrouter-vs-direct-provider-apis).

{{faq}}
