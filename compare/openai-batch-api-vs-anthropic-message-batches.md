---
slug: openai-batch-api-vs-anthropic-message-batches
type: comparison
group: concepts
title: "OpenAI Batch API vs Anthropic Message Batches"
description: "Compare two asynchronous ways to classify a nightly backlog."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/15-batch-apis
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://developers.openai.com/api/docs/guides/batch
  - https://developers.openai.com/api/docs/pricing
  - https://platform.claude.com/docs/en/build-with-claude/batch-processing
faq:
  - q: "Can either batch API return the label in the submit response?"
    a: "No. The submit response identifies the batch; retrieve the result artifacts after processing."
---

Choose OpenAI Batch API if you need a file-based JSONL workflow that can feed your existing OpenAI endpoints. Choose Anthropic Message Batches if your pipeline already emits Messages requests and can consume streamed batch records. Switching probably isn't worth it if your workload needs an immediate result or standard requests already meet your budget.

## Do the same job: submit one record for offline classification

Prepend this shared input to either Python example:

```python
prompt = "Classify this ticket as billing or technical. Reply with one label: I was charged twice."
```

### OpenAI Batch API

Install `openai` and set `OPENAI_API_KEY`.

```python
import io
import json
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"],
                base_url="https://api.openai.com/v1")

record = {"custom_id": "ticket-1", "method": "POST", "url": "/v1/chat/completions",
          "body": {"model": "gpt-5.4-mini",
                   "messages": [{"role": "user", "content": prompt}]}}
payload = io.BytesIO((json.dumps(record) + "\n").encode())
uploaded = client.files.create(file=("tickets.jsonl", payload), purpose="batch")
job = client.batches.create(input_file_id=uploaded.id, endpoint="/v1/chat/completions",
                            completion_window="24h")
print(job.id, job.status)
```

### Anthropic Message Batches

Install `anthropic` and set `ANTHROPIC_API_KEY`.

```python
import os
from anthropic import Anthropic

client = Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"],
                   base_url="https://api.anthropic.com")
job = client.messages.batches.create(requests=[{
    "custom_id": "ticket-1",
    "params": {"model": "claude-haiku-5-5", "max_tokens": 512,
               "messages": [{"role": "user", "content": prompt}]},
}])
print(job.id, job.processing_status)
```

Both commands print a job ID and status, not the finished label. On OpenAI, retrieve the job and download its output/error files when available; on Anthropic, retrieve the batch and read `client.messages.batches.results(job.id)` once it has ended. Join by `ticket-1` and look for `billing` on a successful record. The examples are documented recipes, not measurements from authenticated requests.

## What changes the decision?

| Decision | OpenAI Batch API | Anthropic Message Batches |
| --- | --- | --- |
| Input and limits | Upload a [JSONL file](https://developers.openai.com/api/docs/guides/batch); check endpoint support and the batch queue for your model. | Send a [requests array](https://platform.claude.com/docs/en/build-with-claude/batch-processing); check batch size and workspace limits. |
| Result mapping | Download output and error files; result order need not match input order. | Stream records covering successes and non-successes; match by `custom_id`. |
| Deadline | The example requests a 24-hour window; an expired job may have partial results. | Batches can expire after 24 hours; inspect individual request outcomes. |

## Price for the same monthly workload

10,000 successful classifications using 20 million uncached input and 5 million billed output tokens. OpenAI GPT-5.4 mini Batch: **20 × $0.375 + 5 × $2.25 = $18.75**. Claude Haiku 5.5 Message Batches for prompts up to 100,000 tokens: **20 × $0.05 + 5 × $0.25 = $2.25**. Both are USD inference-only estimates; the models and resulting token counts can differ.

## What switching involves

Reuse request IDs and your job ledger. Change the payload envelope, polling status mapping, and result importer. Retry only failed or missing records so partial expiry does not repeat successful billable work.

## Research and verification

Prepared by AI Engineering From Scratch. Pricing and capabilities are checked against the sources below; live performance is not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Job creation, limits, and result retrieval | [Official reference](https://developers.openai.com/api/docs/guides/batch) | OpenAI Batch API | 2026-12-18 | Documented only |
| OpenAI batch rates | [Official reference](https://developers.openai.com/api/docs/pricing) | GPT-5.4 mini Batch | 2026-12-18 | Documented only |
| Anthropic setup, results and prices | [Official reference](https://platform.claude.com/docs/en/build-with-claude/batch-processing) | Claude Haiku 5.5 Message Batches | 2026-12-18 | Documented only |

{{faq}}
