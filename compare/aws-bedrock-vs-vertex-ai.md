---
slug: aws-bedrock-vs-vertex-ai
type: comparison
group: concepts
title: "Amazon Bedrock vs Vertex AI"
description: "Compare costs, access and migration for a cloud platform team deciding where application identity and model billing should live."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://docs.aws.amazon.com/nova/latest/nova2-userguide/using-converse-api.html
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.csv
  - https://docs.cloud.google.com/gemini/platform/models/gemini/3-5-flash-lite
  - https://cloud.google.com/model-garden/pricing
  - https://docs.cloud.google.com/gemini/platform/models/migrate/openai/migrate-code
faq:
  - q: "Does choosing us-east-1 pin the Bedrock example to that region?"
    a: "No. It is the source region for the US cross-region inference profile; check the profile's destinations and your IAM and organization policies."
---

Choose Amazon Bedrock if callers already run under AWS IAM roles and the approved inference profile fits your policy. Choose Vertex AI if callers already use Google Cloud service accounts and an allowed Gemini endpoint fits your policy. Switching probably isn't worth it if your cloud controls and model quality already meet the application's needs.

## Do the same job: classify a support ticket

Use the same synthetic ticket and prompt in each example. Prepend this block to either Python example:

```python
prompt = "Return only one label (billing or technical): I was charged twice."
```

### Amazon Bedrock

Install `boto3`. Configure AWS credentials for a role allowed to invoke the Nova 2 Lite inference profile from `us-east-1`.

```python
import boto3

client = boto3.client("bedrock-runtime", region_name="us-east-1")
response = client.converse(
    modelId="us.amazon.nova-2-lite-v1:0",
    messages=[{"role": "user", "content": [{"text": prompt}]}],
    inferenceConfig={"maxTokens": 512},
)
print(next(block["text"] for block in response["output"]["message"]["content"]
           if "text" in block).strip())
```

### Vertex AI

Install `google-genai`. Enable the Vertex AI API and billing, set `GOOGLE_CLOUD_PROJECT`, and configure Application Default Credentials with permission to invoke the model (for local development, `gcloud auth application-default login`).

```python
import os
from google import genai
from google.genai import types

client = genai.Client(vertexai=True, project=os.environ["GOOGLE_CLOUD_PROJECT"], location="global")
response = client.models.generate_content(
    model="gemini-3.5-flash-lite",
    contents=prompt,
    config=types.GenerateContentConfig(max_output_tokens=512),
)
print(response.text.strip())
```

The expected label is `billing`; neither example guarantees exact wording. The examples were checked against the documented API, not run with account credentials.

## What changes the decision?

| Decision | Amazon Bedrock | Vertex AI |
| --- | --- | --- |
| Production identity | [Converse permissions](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html) require `bedrock:InvokeModel` for this nonstreaming request. | [Cloud authentication](https://cloud.google.com/docs/authentication/provide-credentials-adc) uses ADC; grant the caller appropriate [Vertex AI access](https://cloud.google.com/vertex-ai/docs/general/access-control). |
| Request location | A [US cross-region inference profile](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html) is not pinned to N. Virginia. | The [Gemini global endpoint](https://docs.cloud.google.com/gemini/platform/models/gemini/3-5-flash-lite) is not a single-region processing commitment. |
| Capacity commitment | This example uses on-demand inference, not a [Provisioned Throughput](https://docs.aws.amazon.com/bedrock/latest/userguide/prov-throughput.html) purchase. | This example uses Standard PayGo, not [Provisioned Throughput](https://cloud.google.com/vertex-ai/generative-ai/docs/provisioned-throughput/overview). |

## Price for the same monthly workload

Assume one team processes 10,000 tickets per month with 20 million uncached input tokens and 5 million billable output tokens (including billable reasoning where applicable). Compare USD inference charges before taxes, with no paid tools, caching, or batch discounts. Real token counts may differ.

Bedrock Nova 2 Lite on the US geographic inference profile from `us-east-1`: **20 × $0.33 + 5 × $2.75 = $20.35**. Vertex AI Gemini 3.5 Flash-Lite at global Standard PayGo rates: **20 × $0.30 + 5 × $2.50 = $18.50**. No provisioned capacity is assumed. Non-global Gemini prices differ, and the models and routing boundaries are not interchangeable.

## What switching involves

Move the invocation adapter, credentials and policies rather than copying cloud access keys. Recreate budgets and monitoring, confirm processing locations with the policy owner, and replay ticket quality and quota behavior before cutting over.

## Research and verification

Prepared by AI Engineering From Scratch. The evidence below distinguishes documentation from live tests.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Bedrock Converse example and model ID | [Official reference](https://docs.aws.amazon.com/nova/latest/nova2-userguide/using-converse-api.html) | US Nova 2 Lite profile | 2026-12-18 | Documented only |
| Nova 2 Lite input and output rates (SKUs `FY8T82UUN7VZR55K` and `DY69Q8C3F88CHA2Q`) | [AWS Price List CSV](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.csv) | US geographic on-demand, N. Virginia | 2026-12-18 | Documented only |
| Gemini availability and version | [Official reference](https://docs.cloud.google.com/gemini/platform/models/gemini/3-5-flash-lite) | Global Standard PayGo | 2026-12-18 | Documented only |
| Gemini model prices | [Official reference](https://cloud.google.com/model-garden/pricing) | Global Standard PayGo | 2026-12-18 | Documented only |
| Vertex AI client construction | [Official reference](https://docs.cloud.google.com/gemini/platform/models/migrate/openai/migrate-code) | Google Gen AI SDK | 2026-12-18 | Documented only |

{{faq}}
