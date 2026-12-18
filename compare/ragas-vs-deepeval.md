---
slug: ragas-vs-deepeval
type: comparison
group: concepts
title: "Ragas vs DeepEval for RAG Faithfulness Checks"
description: "Run two groundedness fixtures through Ragas and DeepEval. Compare judge settings, budgets and what needs recalibration before a switch."
updated: 2026-12-18
lessons:
  - phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks
  - phases/11-llm-engineering/10-evaluation
sources:
  - https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/
  - https://deepeval.com/docs/metrics-faithfulness
  - https://www.confident-ai.com/pricing
  - https://github.com/vibrantlabsai/ragas/releases
  - https://github.com/confident-ai/deepeval/releases
  - https://platform.openai.com/docs/pricing
  - https://developers.openai.com/api/docs/models/gpt-6-luna
faq:
  - q: "Will the same judge produce the same score in both tools?"
    a: "No. Claim extraction, instructions and aggregation can differ, so calibrate each against the same labeled dataset."
---

Choose Ragas if you need a faithfulness score as one column in a RAG analysis. Choose DeepEval if you want the same kind of check in a test-case workflow with a configured threshold and explanation. Switching probably isn’t worth it if your existing judge catches the errors you care about and your team would have to recalibrate every release gate.

## Do the same job: score a supported and an unsupported answer

Input: question `When do trials expire?`, retrieved text `Trials expire after 14 days.`, and two saved responses: `Trials expire after 14 days.` and `Trials expire after 30 days.` Use the same judge model with an API key drawn from the environment. The expected behavior is a higher score for the supported answer, not a guaranteed numeric result. Use separate virtual environments for the two SDKs, set `OPENAI_API_KEY`, and install `ragas openai` or `deepeval` as appropriate. Set `JUDGE_MODEL` to the same currently available, structured-output-capable OpenAI model in both shells.

**Ragas:**

```python
import asyncio
import os
from openai import AsyncOpenAI
from ragas.llms import llm_factory
from ragas.metrics.collections import Faithfulness

async def main():
    llm = llm_factory(os.environ["JUDGE_MODEL"], client=AsyncOpenAI())
    metric = Faithfulness(llm=llm)
    for days in (14, 30):
        result = await metric.ascore(user_input="When do trials expire?",
            response=f"Trials expire after {days} days.",
            retrieved_contexts=["Trials expire after 14 days."])
        print(days, result.value)

asyncio.run(main())
```

**DeepEval:**

```python
import os
from deepeval.metrics import FaithfulnessMetric
from deepeval.test_case import LLMTestCase

for days in (14, 30):
    metric = FaithfulnessMetric(model=os.environ["JUDGE_MODEL"], threshold=0.7)
    metric.measure(LLMTestCase(input="When do trials expire?",
        actual_output=f"Trials expire after {days} days.",
        retrieval_context=["Trials expire after 14 days."]))
    print(days, metric.score, metric.reason)
```

These are documented walkthroughs. Outputs are expectations, not firsthand results.

## What changes the decision?

| Decision | Ragas | DeepEval |
| --- | --- | --- |
| Fixture schema | [Response and retrieved contexts](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/) go into one score call. | [LLMTestCase](https://deepeval.com/docs/metrics-faithfulness) holds input, output and retrieval context. |
| Release gate | The faithfulness score is numeric; choose a threshold against labeled cases. | [FaithfulnessMetric](https://deepeval.com/docs/metrics-faithfulness) accepts a passing threshold and can include a reason. |
| External costs | The local library still calls the configured judge; no hosted results service required. | The local metric also calls its judge. [Confident AI plans](https://www.confident-ai.com/pricing) are separate. |

## Price for the same workload

**30 days, one engineer, 100 saved cases and a budget of 100,000 uncached input and 20,000 billable output tokens for each run.** Using the published [OpenAI Standard rate](https://platform.openai.com/docs/pricing) for GPT-6 Luna ($0.10/1M input, $0.50/1M output), each local library costs **$0.02** for that token allocation ($0 library + $0.01 input + $0.01 output). No dashboard plan or storage add-on in this scenario; API account funding terms are separate. This prices the same allocation, not the measured tokens of either framework. Verify the judge is enabled and compatible in both environments, then meter actual calls and retries.

## What switching involves

Keep example IDs, responses, ordered context and labels. Map field names, pin the judge and replace report ingestion or CI assertions. Run both on human-labeled errors, compare failure sets and score distributions, and retune thresholds before updating any gate.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. Revisit the linked releases and repeat the fixture after relevant API, coverage or pricing changes.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Score inputs and output | [Official source](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/) | Ragas collections API | 2026-12-18 | Documented only |
| Test case, threshold and explanation | [Official source](https://deepeval.com/docs/metrics-faithfulness) | DeepEval local API | 2026-12-18 | Documented only |
| Optional hosted plan is separate | [Official source](https://www.confident-ai.com/pricing) | Confident AI hosted | 2026-12-18 | Documented only |
| Judge token rate and structured-output availability | [API pricing](https://platform.openai.com/docs/pricing), [model docs](https://developers.openai.com/api/docs/models/gpt-6-luna) | GPT-6 Luna Standard | 2026-12-18 | Documented only; no judge calls measured |

{{faq}}
