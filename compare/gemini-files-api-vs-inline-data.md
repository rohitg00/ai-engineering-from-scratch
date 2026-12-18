---
slug: gemini-files-api-vs-inline-data
type: comparison
group: concepts
title: "Gemini Files API vs Inline Data"
description: "Compare setup, costs and switching for this job: ask Gemini the same question about a PNG diagram."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://ai.google.dev/gemini-api/docs/files
  - https://ai.google.dev/gemini-api/docs/image-understanding
  - https://ai.google.dev/gemini-api/docs/pricing
  - https://github.com/googleapis/python-genai#optional-using-environment-variables
faq:
  - q: "Does uploading a file make token usage free?"
    a: "No. Free upload storage is different from model input and output billing."
---

Choose the Files API if you need to reuse an upload or the full request exceeds the inline limit. Choose inline data if a small one-off image should travel with the prompt and you want no separately managed upload. Switching probably isn't worth it if your current payload fits the limit, is used once and already meets handling requirements.

## Do the same job: ask Gemini the same question about a PNG diagram

Prepend this input to either example:

```python
from pathlib import Path

image_path = Path(__file__).with_name("support-flow.png")
prompt = "What is the first step shown in this support flow?"
```

### Gemini Files API

Install `google-genai`; set `GEMINI_API_KEY`. Place a PNG named `support-flow.png` beside the script.

```python
import os
from google import genai
from google.genai import types

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"], vertexai=False,
                      http_options=types.HttpOptions(base_url="https://generativelanguage.googleapis.com"))
uploaded = client.files.upload(file=image_path, config={"mime_type": "image/png"})
try:
    result = client.models.generate_content(model="gemini-3.5-flash-lite",
                                            contents=[uploaded, prompt])
    print(result.text)
finally:
    client.files.delete(name=uploaded.name)
```

### Inline Data

Use the same key and SDK. Keep the total request within the inline limit.

```python
import os
from google import genai
from google.genai import types

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"], vertexai=False,
                      http_options=types.HttpOptions(base_url="https://generativelanguage.googleapis.com"))
image = types.Part.from_bytes(data=image_path.read_bytes(), mime_type="image/png")
result = client.models.generate_content(model="gemini-3.5-flash-lite",
                                        contents=[image, prompt])
print(result.text)
```

Expect a text answer describing the first step visible in your image. The first example deletes its uploaded object after use; for repeated requests, keep the reference until the job is done.

## What changes the decision?

| Decision | Gemini Files API | Inline Data |
| --- | --- | --- |
| Payload | Upload once, then pass the returned file reference to generation calls. | Send the PNG bytes with each generation request. |
| Limits | Files can be stored for up to 48 hours; check file and project capacity before using a shared cache. | Use Files when the total request exceeds 20 MB, including text and other parts. |
| Lifecycle | Save the file name only if you need reuse or cleanup; upload storage is not a durable application asset store. | Your application retains the source image and sends it as needed; no Files API cleanup. |

## Price for the same monthly workload

One month, 10,000 requests over identical diagrams, 20 million billed input tokens (including PNG content) and 5 million billed output tokens. Gemini 3.5 Flash-Lite paid Standard rates: **20 × $0.30 + 5 × $2.50 = $18.50** on either path. Files API uploads are listed as free; reuse avoids retransmitting bytes, not inference charges by itself. No caching, retry or your own network/storage cost included.

## What switching involves

Keep the source PNGs and prompts. Add temporary file ownership and cleanup when moving to uploads, or fetch the original bytes before switching to inline. Replay expired references and requests near the limit.

## Research and verification

Prepared by AI Engineering From Scratch. The recipes follow documented interfaces; observed latency, quality and account-specific quotas are not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| File lifecycle and upload limits | [Official reference](https://ai.google.dev/gemini-api/docs/files) | Files API | 2026-12-18 | Documented only |
| Inline image and upload recipes | [Official reference](https://ai.google.dev/gemini-api/docs/image-understanding) | Generate Content | 2026-12-18 | Documented only |
| Model token rates | [Official reference](https://ai.google.dev/gemini-api/docs/pricing) | Gemini 3.5 Flash-Lite Paid | 2026-12-18 | Documented only |
| Developer API selection | [Official reference](https://github.com/googleapis/python-genai#optional-using-environment-variables) | Google Gen AI SDK | 2026-12-18 | Documented only |

{{faq}}
