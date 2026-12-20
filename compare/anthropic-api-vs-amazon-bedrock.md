---
slug: anthropic-api-vs-amazon-bedrock
type: comparison
group: concepts
title: "Anthropic API vs Amazon Bedrock for Claude"
description: "Compare Claude Messages and Bedrock Converse with the same Haiku model and workload, including AWS identity and routing."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/21-llm-routing-layer
  - phases/11-llm-engineering/10-evaluation
  - phases/11-llm-engineering/11-caching-cost
sources:
  - https://platform.claude.com/docs/en/api/messages/create
  - https://platform.claude.com/docs/en/about-claude/pricing
  - https://platform.claude.com/docs/en/api/rate-limits
  - https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-haiku-4-5.html
  - https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html
  - https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html
  - https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.csv
  - https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage
  - https://platform.claude.com/docs/en/release-notes/overview
faq:
  - q: "Does calling the us-east-1 endpoint mean inference stays there?"
    a: "No. The global inference profile can route to other regions. Use an appropriate profile and verify the full destination policy."
---

Choose Anthropic API if you want Claude's native Messages interface without an AWS inference profile. Choose Amazon Bedrock if an AWS workload should use IAM for Claude calls and its data policy permits the selected inference profile. Switching probably isn't worth it if your existing Claude integration already meets the access and processing-location requirements.

## Do the same job: route a support ticket

Use the synthetic ticket “I was charged twice.” Install `anthropic` and set `ANTHROPIC_API_KEY`, or install `boto3` and use its standard AWS credential chain. For this example use `us-east-1` and allow `bedrock:InvokeModel` for the applicable inference profile and targets. Check model access before running the request. Save the shared input and append one of the two Python examples. The output contract is the label `billing` on stdout; treat any other output as a failed fixture. This is a reproduction recipe, not a measured accuracy result.

```python
prompt = "Classify this support ticket. Reply with only billing or other: I was charged twice."
```

### Anthropic Messages

```python
from anthropic import Anthropic

r = Anthropic().messages.create(
    model="claude-haiku-4-5-20251001", max_tokens=512,
    messages=[{"role": "user", "content": prompt}],
)
print("".join(part.text for part in r.content if part.type == "text"))
```

### Bedrock Converse

```python
import boto3

client = boto3.client("bedrock-runtime", region_name="us-east-1")
r = client.converse(
    modelId="global.anthropic.claude-haiku-4-5-20251001-v1:0",
    messages=[{"role": "user", "content": [{"text": prompt}]}],
    inferenceConfig={"maxTokens": 512},
)
print("".join(block["text"] for block in r["output"]["message"]["content"] if "text" in block))
```

## What changes the decision?

| Decision | Anthropic API | Amazon Bedrock |
| --- | --- | --- |
| Credential boundary | The [Messages API](https://platform.claude.com/docs/en/api/messages/create) uses the Claude account's API credentials and workspace controls. | [Converse](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html) uses AWS credentials and requires `bedrock:InvokeModel`; streaming needs its own permission. |
| Where inference runs | Direct Claude API; do not assume the data handling is equivalent to an AWS profile. | [Global cross-region inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html) routes to eligible regions; choose a geographic profile instead if the policy requires it and verify its rates. |
| Quota and integration | [Claude API limits](https://platform.claude.com/docs/en/api/rate-limits) vary by tier. Handle Messages content blocks. | [Model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-haiku-4-5.html) documents compatible APIs and profiles. Converse has its own content shape and AWS quota behavior; don't assume every native feature maps. |

## Price for the same monthly workload

One team processes 100,000 tickets over one month, with 200 uncached input and 50 billed output tokens per ticket (20M input, 5M output, including any billed reasoning). USD before tax, no cache, batch, retry, tools, free credits, or provisioned capacity. Identical billable volumes are a budgeting assumption, not a claim about tokenization.

**Claude Haiku 4.5 direct:** 20 × $1 + 5 × $5 = **$45** ([Anthropic rates](https://platform.claude.com/docs/en/about-claude/pricing)). Most organizations [buy credits first](https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage); that public guide does not list a minimum. **Bedrock Haiku 4.5, global on-demand from US East (N. Virginia):** 20 × $1 + 5 × $5 = **$45** ([AWS retail CSV](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.csv), SKUs DY4B4Q3TRTAY8V6G and XADKFYXVGBFBJSU7). No provisioned throughput, guardrails, AWS networking, or support contracts included; this is not an estimate for geographic or in-region inference.

## What switching involves

Keep text fixtures and usage budgets. Rebuild request and response adapters, reconnect IAM and AWS monitoring, and retest how blocked regions, denied roles and throttling surface. Compare stop reasons, timeout behavior and any tool schemas on both routes before changing the traffic split.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. The examples are based on the linked interfaces; no authenticated model calls or latency measurements were performed. If prices, model availability or API behavior changes, recheck the affected rows and rerun the labeled fixture before changing the verdict.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Claude model, request shape and direct rates | [Messages](https://platform.claude.com/docs/en/api/messages/create), [Pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Claude limits](https://platform.claude.com/docs/en/api/rate-limits) | Haiku 4.5 standard | 2026-12-18 | Documented only |
| AWS profile, request, and regional retail meters | [Model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-haiku-4-5.html), [Converse](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html), [Profile routing](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html), [AWS offer CSV](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/us-east-1/index.csv) | Haiku 4.5 global, us-east-1 | 2026-12-18 | Documented only |
| Direct API funding and release history | [Claude billing](https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage), [Claude release notes](https://platform.claude.com/docs/en/release-notes/overview) | Claude API | 2026-12-18 | Documented only |

Read the [LLM routing layer lesson](/learn/tools-and-protocols/llm-routing-layer) to separate endpoint choice from your app, or compare [OpenRouter vs calling providers directly](/compare/openrouter-vs-direct-provider-apis).

{{faq}}
