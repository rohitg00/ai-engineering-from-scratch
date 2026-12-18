---
slug: weave-vs-langfuse
type: comparison
group: concepts
title: "W&B Weave vs Langfuse for Tracing Python Functions"
description: "Compare a versioned Python operation in W&B Weave with a manually recorded span in Langfuse."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/13-llm-observability
  - phases/11-llm-engineering/10-evaluation
  - phases/11-llm-engineering/13-production-app
sources:
  - https://weave-docs.wandb.ai/guides/tracking/tracing/
  - https://weave-docs.wandb.ai/guides/tracking/querying-calls/
  - https://wandb.ai/site/pricing/
  - https://docs.coreweave.com/release-notes/weave-sdk-releases
  - https://langfuse.com/docs/observability/sdk/instrumentation
  - https://langfuse.com/docs/administration/billable-units
  - https://langfuse.com/pricing
  - https://langfuse.com/changelog/2026-10-14-python-sdk-v5-js-sdk-v6
faq:
  - q: "Can I transfer a Weave operation version directly into Langfuse?"
    a: "Do not assume that version links carry over. Keep your own code revision and attach it to new traces if it matters for comparison."
---

Choose W&B Weave if your team works in W&B projects and wants records linked to versioned Python operations. Choose Langfuse if your team needs explicit application spans and wants to control what each observation records. Switching probably is not worth it if both your trace checks and retention requirements are already met.

## Do the same job: trace one call to a Python function

Create a scratch project for each tool. Run a function with input `{"query":"blue"}` and output `{"answer":"blue"}`. Check for one entry named `pilot` containing those values.

**W&B Weave:** Install `weave`, then authenticate with your W&B account or `WANDB_API_KEY`.

```python
import weave

weave.init("compare-pilot")

@weave.op()
def pilot(query: str) -> dict:
    return {"answer": query}

pilot(query="blue")
weave.finish()
```

Find the call in the project's Traces tab.

**Langfuse:** Install `langfuse` and set `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` and `LANGFUSE_BASE_URL` for your project. Run the same function inside the span and record the input and output.

```python
from langfuse import get_client

def pilot(query: str) -> dict:
    return {"answer": query}

client = get_client()
with client.start_as_current_observation(name="pilot", as_type="span") as obs:
    obs.update(input={"query": "blue"}, output=pilot("blue"))
client.flush()
```

Both are documented walkthroughs. No hosted trace was submitted firsthand.

## What changes the decision?

| Decision | W&B Weave | Langfuse |
| --- | --- | --- |
| Trace definition | [Decorated Op](https://weave-docs.wandb.ai/guides/tracking/tracing/) logs the call. It links to a versioned function. | [Manual span](https://langfuse.com/docs/observability/sdk/instrumentation) records fields you supply and can contain nested observations. |
| Programmatic read | [get_calls](https://weave-docs.wandb.ai/guides/tracking/querying-calls/) queries Weave calls and filters results. | Use the public API against project observations. The SDK can also send manual tracing data. |
| Free metering | The [Forge Free plan](https://wandb.ai/site/pricing/) lists 1 GB of monthly Weave ingestion. Eligibility depends on the workspace. | [Hobby](https://langfuse.com/pricing) includes 50,000 units and 30 days of data access. |

## Price for the same workload

**30 days, one developer, 1,000 traces with one call each and at most 5 MB ingested.**

Use eligible free plans and exclude models, evaluation and paid data retention. W&B Weave costs **$0** within its 1 GB allowance. Langfuse costs **$0** for 1,000 traces plus 1,000 observations. Check prices and workspace eligibility before higher volume or team use.

## What switching involves

Export the trace values you can retain and record code revisions outside the old project. Recreate instrumentation, project access and dashboards. Reconnect trace links in incident tooling. Check missing and nested calls, sensitive fields and export access before switching the default destination.

## Research and verification

Prepared by the AI Engineering from Scratch team. Facts checked December 18, 2026. Recheck plan limits and repeat the logging fixture after SDK or workspace changes.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Decorated operations and call queries | [W&B Weave](https://weave-docs.wandb.ai/guides/tracking/tracing/), [query guide](https://weave-docs.wandb.ai/guides/tracking/querying-calls/) | Python SDK | 2026-12-18 | Documented only |
| Manual span and unit counting | [Langfuse](https://langfuse.com/docs/observability/sdk/instrumentation), [billable units](https://langfuse.com/docs/administration/billable-units) | Python v5, Hobby | 2026-12-18 | Documented only |
| Free allowances | [Forge](https://wandb.ai/site/pricing/), [Langfuse](https://langfuse.com/pricing) | Free, Hobby | 2026-12-18 | Documented only |

{{faq}}
