---
slug: azure-ai-foundry-vs-amazon-bedrock
type: comparison
group: concepts
title: "Azure AI Foundry vs Amazon Bedrock"
description: "Compare the cloud identity and inference routing of two managed model deployments."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/chatgpt
  - https://prices.azure.com/api/retail/prices?%24filter=productName%20eq%20%27Azure%20OpenAI%20GPT5%27%20and%20armRegionName%20eq%20%27eastus2%27
  - https://docs.aws.amazon.com/nova/latest/nova2-userguide/using-converse-api.html
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.csv
faq:
  - q: "Do the endpoint region and the processing region always match?"
    a: "No. Check the deployment or inference profile routing contract, not just the endpoint location."
---

Choose Azure AI Foundry if your app authenticates through Microsoft Entra ID and your approved Foundry deployment fits the workload. Choose Amazon Bedrock if it already assumes AWS IAM roles and the US inference profile fits your policy. Switching probably isn't worth it if your approved cloud route, model quality, and capacity all meet your requirements.

## Do the same job: classify the same ticket under cloud identity

Prepend this shared input to either Python example:

```python
prompt = "Classify this ticket as billing or technical. Reply with one label: I was charged twice."
```

### Azure AI Foundry

Install `openai` and `azure-identity`. Set `AZURE_OPENAI_V1_URL` to the resource endpoint ending in `/openai/v1/` and `AZURE_OPENAI_DEPLOYMENT` to your GPT-5.4 mini Global Standard deployment name in East US 2. Give the caller an inference-capable Entra role.

```python
import os
from azure.identity import DefaultAzureCredential, get_bearer_token_provider
from openai import OpenAI

token = get_bearer_token_provider(DefaultAzureCredential(), "https://ai.azure.com/.default")
client = OpenAI(api_key=token, base_url=os.environ["AZURE_OPENAI_V1_URL"])
response = client.chat.completions.create(
    model=os.environ["AZURE_OPENAI_DEPLOYMENT"],
    messages=[{"role": "user", "content": prompt}],
)
print(response.choices[0].message.content.strip())
```

### Amazon Bedrock

Install `boto3`. Give the AWS credential chain a role allowed to invoke the US Nova 2 Lite profile with `us-east-1` as the source Region.

```python
import boto3

client = boto3.client("bedrock-runtime", region_name="us-east-1")
response = client.converse(
    modelId="us.amazon.nova-2-lite-v1:0",
    messages=[{"role": "user", "content": [{"text": prompt}]}],
    inferenceConfig={"maxTokens": 512},
)
print(next(part["text"] for part in response["output"]["message"]["content"]
           if "text" in part).strip())
```

The expected label is `billing`. These are different models; the comparison is about cloud access and operations, not model parity. The examples are documented recipes, not measurements from authenticated requests.

## What changes the decision?

| Decision | Azure AI Foundry | Amazon Bedrock |
| --- | --- | --- |
| Identity | [Foundry v1](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/chatgpt) accepts an Entra token scoped to `https://ai.azure.com/.default`. | [Converse](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html) signs requests with AWS credentials and requires `bedrock:InvokeModel`. |
| Routing | The deployment name selects an Azure model deployment; Global Standard is not single-region processing. | The `us.` geographic profile can route to multiple approved US Regions, despite a single source Region. |
| Capacity | Evaluate quota for the account, deployment and region; the example assumes pay-per-token Global Standard. | Check inference profile and model quotas; the example uses standard on-demand rather than provisioned capacity. |

## Price for the same monthly workload

10,000 tickets with 20 million uncached input and 5 million billed output tokens. Azure East US 2 GPT-5.4 mini Global Standard: **20 × $0.75 + 5 × $4.50 = $37.50**. Bedrock Nova 2 Lite US geographic on-demand from N. Virginia: **20 × $0.33 + 5 × $2.75 = $20.35**. No tool charges, reserved capacity or negotiated discounts are included.

## What switching involves

Replace the identity binding, model adapter, and capacity alerts; keep test tickets and expected labels. Review processing boundaries and permissions with your cloud administrator and compare actual token usage before routing production requests.

## Research and verification

Prepared by AI Engineering From Scratch. Pricing and capabilities are checked against the sources below; live performance is not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Azure endpoint, SDK and token scope | [Official reference](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/chatgpt) | Azure OpenAI v1 | 2026-12-18 | Documented only |
| Azure East US 2 rates: 5.4 mini Inp Gl and Opt Gl meters | [Official reference](https://prices.azure.com/api/retail/prices?%24filter=productName%20eq%20%27Azure%20OpenAI%20GPT5%27%20and%20armRegionName%20eq%20%27eastus2%27) | Global Standard | 2026-12-18 | Documented only |
| AWS request and US profile | [Official reference](https://docs.aws.amazon.com/nova/latest/nova2-userguide/using-converse-api.html) | Nova 2 Lite | 2026-12-18 | Documented only |
| AWS rates: SKUs FY8T82UUN7VZR55K and DY69Q8C3F88CHA2Q | [Official reference](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.csv) | US geographic on-demand | 2026-12-18 | Documented only |

{{faq}}
