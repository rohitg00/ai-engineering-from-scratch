---
slug: openai-api-vs-azure-openai
type: comparison
group: concepts
title: "OpenAI API vs Azure OpenAI for an Azure app"
description: "Run the same GPT-5.4 mini chat request directly or on Azure and compare identity, deployment quotas, and usage pricing."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/21-llm-routing-layer
  - phases/11-llm-engineering/10-evaluation
  - phases/11-llm-engineering/11-caching-cost
sources:
  - https://learn.microsoft.com/en-us/azure/foundry/openai/api-version-lifecycle
  - https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/chatgpt
  - https://learn.microsoft.com/en-us/azure/foundry/openai/quotas-limits
  - https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create/
  - https://prices.azure.com/api/retail/prices?%24filter=productName%20eq%20%27Azure%20OpenAI%20GPT5%27%20and%20armRegionName%20eq%20%27eastus2%27
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
  - https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/model-retirement-schedule
  - https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing
faq:
  - q: "Is the Azure deployment name always the model ID?"
    a: "No. Pass the name assigned when you deployed the model, even if the underlying model is GPT-5.4 mini."
---

Choose OpenAI API if your service needs direct OpenAI project credentials and no Azure model deployment. Choose Azure OpenAI if the workload already runs on Azure and needs Microsoft Entra identity and subscription-managed capacity. Switching probably isn't worth it if the existing endpoint already meets your identity, routing and quota requirements.

## Do the same job: route a support ticket

Use the synthetic ticket “I was charged twice.” Install `openai` on both routes and `azure-identity` for Azure. Set `OPENAI_API_KEY` on the direct route. On Azure, deploy GPT-5.4 mini as Global Standard in an eligible resource, set `AZURE_OPENAI_V1_URL` to the resource URL ending in `/openai/v1/`, set `AZURE_OPENAI_DEPLOYMENT` to the deployment name and give the calling identity the required resource role. For local development, sign in with the Azure CLI. Save the shared input and append one of the two Python examples. The output contract is the label `billing` on stdout; treat any other output as a failed fixture. This is a reproduction recipe, not a measured accuracy result.

```python
prompt = "Classify this support ticket. Reply with only billing or other: I was charged twice."
```

### OpenAI API

```python
from openai import OpenAI

r = OpenAI().chat.completions.create(
    model="gpt-5.4-mini", messages=[{"role": "user", "content": prompt}],
    max_completion_tokens=512,
)
print(r.choices[0].message.content)
```

### Azure OpenAI

```python
import os

from azure.identity import DefaultAzureCredential, get_bearer_token_provider
from openai import OpenAI

token = get_bearer_token_provider(
    DefaultAzureCredential(), "https://ai.azure.com/.default"
)
client = OpenAI(base_url=os.environ["AZURE_OPENAI_V1_URL"], api_key=token)
r = client.chat.completions.create(
    model=os.environ["AZURE_OPENAI_DEPLOYMENT"],
    messages=[{"role": "user", "content": prompt}], max_completion_tokens=512,
)
print(r.choices[0].message.content)
```

## What changes the decision?

| Decision | OpenAI API | Azure OpenAI |
| --- | --- | --- |
| Identity and permissions | Use an OpenAI API key for your project and inspect its [usage tier](https://developers.openai.com/api/docs/guides/rate-limits). | [Azure v1 auth](https://learn.microsoft.com/en-us/azure/foundry/openai/api-version-lifecycle) supports Entra token authentication; grant the resource role to the calling identity. |
| Model routing | Send the [GPT-5.4 mini model ID](https://developers.openai.com/api/docs/models/gpt-5.4-mini). | Send the Azure deployment name. [Global Standard](https://learn.microsoft.com/en-us/azure/foundry/openai/quotas-limits) allocations are not a regional processing commitment. |
| Request ceilings | [Rate limits](https://developers.openai.com/api/docs/guides/rate-limits) vary by model and tier. | [Quota](https://learn.microsoft.com/en-us/azure/foundry/openai/quotas-limits) depends on subscription, model and deployment type; Global Standard uses a shared pool for the same model and version. |

## Price for the same monthly workload

One team processes 100,000 tickets over one month, with 200 uncached input and 50 billed output tokens per ticket (20M input, 5M output, including any billed reasoning). USD before tax, no cache, batch, retry, tools, free credits, or provisioned capacity. Identical billable volumes are a budgeting assumption, not a claim about tokenization.

**OpenAI GPT-5.4 mini:** 20 × $0.75 + 5 × $4.50 = **$37.50** ([rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini)); [prepaid accounts](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) have a $5 initial credit purchase minimum. **Azure GPT-5.4 Mini, East US 2 Global Standard:** 20 × $0.75 + 5 × $4.50 = **$37.50** at USD retail ([meter results](https://prices.azure.com/api/retail/prices?%24filter=productName%20eq%20%27Azure%20OpenAI%20GPT5%27%20and%20armRegionName%20eq%20%27eastus2%27); use “5.4 mini Inp Gl 1M Tokens” and “5.4 mini Opt Gl 1M Tokens”, not priority or batch). No reserved capacity, private network components, or support contracts included.

## What switching involves

Keep prompts and labeled data. Reconnect the SDK to the Azure endpoint, replace project-key rotation with resource identity and RBAC, and retune throttling against the actual deployment allocation. Check the deployment's model version, response and retry behavior; the same SDK is not a guarantee of feature parity. Retain the old endpoint for rollback.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. The examples are based on the linked interfaces; no authenticated model calls or latency measurements were performed. If prices, model availability or API behavior changes, recheck the affected rows and rerun the labeled fixture before changing the verdict.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| SDK endpoint and Entra token scope (`https://ai.azure.com/.default`) | [Azure v1 Chat Completions](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/chatgpt), [Azure v1 lifecycle](https://learn.microsoft.com/en-us/azure/foundry/openai/api-version-lifecycle), [Direct Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create/) | Azure v1 / direct v1 | 2026-12-18 | Documented only |
| Global Standard compared with direct rates | [Azure retail meters](https://prices.azure.com/api/retail/prices?%24filter=productName%20eq%20%27Azure%20OpenAI%20GPT5%27%20and%20armRegionName%20eq%20%27eastus2%27), [OpenAI GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | East US 2 retail / OpenAI standard | 2026-12-18 | Documented only |
| Model lifecycle and funding | [Azure retirement schedule](https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/model-retirement-schedule), [OpenAI prepaid billing](https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing) | GPT-5.4 mini / direct prepaid | 2026-12-18 | Documented only |

Read the [LLM routing layer lesson](/learn/tools-and-protocols/llm-routing-layer) to separate endpoint choice from your app, or compare [OpenAI API vs Anthropic API](/compare/openai-api-vs-anthropic-api).

{{faq}}
