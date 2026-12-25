---
slug: gemini-api-vs-vertex-ai
type: comparison
group: concepts
title: "Gemini API vs Vertex AI for Gemini calls"
description: "Use the Google Gen AI SDK against both Gemini backends and compare authentication, quota handling, and global pricing."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/21-llm-routing-layer
  - phases/11-llm-engineering/10-evaluation
  - phases/11-llm-engineering/11-caching-cost
sources:
  - https://docs.cloud.google.com/gemini/platform/models/sdks
  - https://aistudio.google.com/docs/models/gemini-3.5-flash-lite
  - https://aistudio.google.com/docs/rate-limits
  - https://cloud.google.com/model-garden/pricing
  - https://docs.cloud.google.com/gemini/platform/models/consumption-options/paygo/standard
  - https://aistudio.google.com/docs/billing
  - https://aistudio.google.com/docs/changelog
  - https://docs.cloud.google.com/gemini/platform/models/gemini/3-5-flash-lite
faq:
  - q: "Does moving to Vertex require rewriting the generation call?"
    a: "Not for this request. The Google Gen AI SDK generation method stays the same, but identity, project, location, quotas and service-specific resources still need review."
---

Choose Gemini Developer API if a small team needs an AI Studio key and a straightforward prototype. Choose Vertex AI if production access needs to inherit Google Cloud IAM and billing. Switching probably isn't worth it if the existing backend's permissions, quota, and processing locations already fit.

## Do the same job: route a support ticket

Use the synthetic ticket “I was charged twice.” Install `google-genai` on both routes. For the Developer API create an API key and set `GEMINI_API_KEY`. For Vertex enable the API on a billed project, grant the calling principal access, set `GOOGLE_CLOUD_PROJECT`, and set up Application Default Credentials (`gcloud auth application-default login` for local development). Save the shared input and append one of the two Python examples. The output contract is the label `billing` on stdout; treat any other output as a failed fixture. This is a reproduction recipe, not a measured accuracy result.

```python
prompt = "Classify this support ticket. Reply with only billing or other: I was charged twice."
```

### Developer API

```python
import os

from google import genai
from google.genai import types

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
r = client.models.generate_content(
    model="gemini-3.5-flash-lite", contents=prompt,
    config=types.GenerateContentConfig(max_output_tokens=512),
)
print(r.text)
```

### Vertex AI

```python
import os

from google import genai
from google.genai import types

client = genai.Client(vertexai=True, project=os.environ["GOOGLE_CLOUD_PROJECT"], location="global")
r = client.models.generate_content(
    model="gemini-3.5-flash-lite", contents=prompt,
    config=types.GenerateContentConfig(max_output_tokens=512),
)
print(r.text)
```

## What changes the decision?

| Decision | Gemini Developer API | Vertex AI |
| --- | --- | --- |
| Project access | The [Gemini Developer API model page](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) is for the AI Studio backend; use its API key. | Use the SDK's [Cloud backend](https://docs.cloud.google.com/gemini/platform/models/sdks) with ADC and project-scoped IAM. |
| Quota | [Developer API limits](https://aistudio.google.com/docs/rate-limits) depend on the project's tier and model; free-tier use is not equivalent to paid quota. | [Standard PayGo](https://docs.cloud.google.com/gemini/platform/models/consumption-options/paygo/standard) capacity is shared; a global endpoint still needs backoff when capacity is constrained. |
| Location and unit rate | Use the [Developer API price sheet](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) for your billing tier. | The [Cloud pricing table](https://cloud.google.com/model-garden/pricing) separates global and non-global rates; this example uses global, not regional residency. |

## Price for the same monthly workload

One team processes 100,000 tickets over one month, with 200 uncached input and 50 billed output tokens per ticket (20M input, 5M output, including any billed reasoning). USD before tax, no cache, batch, retry, tools, free credits, or provisioned capacity. Identical billable volumes are a budgeting assumption, not a claim about tokenization.

**Gemini Developer API paid tier:** 20 × $0.30 + 5 × $2.50 = **$18.50** ([Flash-Lite standard rates](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite)); the [prepay plan](https://aistudio.google.com/docs/billing) requires at least $5 to set up Tier 1, not a $5 surcharge. **Vertex AI global pay-as-you-go:** 20 × $0.30 + 5 × $2.50 = **$18.50** ([Cloud global rates](https://cloud.google.com/model-garden/pricing)). Output includes billed reasoning. Neither estimate assumes a free quota, search grounding, reserved capacity, or storage.

## What switching involves

Carry over prompts, fixtures and integration tests. Switch SDK backend, reconnect IAM, billing, metrics and quota alerts, and verify model availability in the chosen location. Test safety-blocked/empty responses and capacity errors as well as happy-path labels. If you use uploaded assets or cached content, plan to recreate backend-specific resources.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. The examples are based on the linked interfaces; no authenticated model calls or latency measurements were performed. If prices, model availability or API behavior changes, recheck the affected rows and rerun the labeled fixture before changing the verdict.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Client setup, model and Developer API limits | [Google Gen AI SDK](https://docs.cloud.google.com/gemini/platform/models/sdks), [Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite), [Rate limits](https://aistudio.google.com/docs/rate-limits) | Gemini 3.5 Flash-Lite paid | 2026-12-18 | Documented only |
| Cloud prices and usage class | [Google Cloud pricing](https://cloud.google.com/model-garden/pricing), [Standard PayGo](https://docs.cloud.google.com/gemini/platform/models/consumption-options/paygo/standard) | Gemini 3.5 Flash-Lite global | 2026-12-18 | Documented only |
| Billing, releases and global availability | [Developer API billing](https://aistudio.google.com/docs/billing), [API release notes](https://aistudio.google.com/docs/changelog), [Cloud model card](https://docs.cloud.google.com/gemini/platform/models/gemini/3-5-flash-lite) | Gemini 3.5 Flash-Lite | 2026-12-18 | Documented only |

Read the [LLM routing layer lesson](/learn/tools-and-protocols/llm-routing-layer) to separate endpoint choice from your app, or compare [OpenAI direct vs Azure OpenAI](/compare/openai-api-vs-azure-openai).

{{faq}}
