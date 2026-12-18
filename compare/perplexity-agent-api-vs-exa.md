---
slug: perplexity-agent-api-vs-exa
type: comparison
group: concepts
title: "Perplexity Agent API vs Exa Answer"
description: "Compare two APIs for answering public web questions with citations, including what changes when migrating from Sonar."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://docs.perplexity.ai/docs/agent-api/migrate-from-sonar/overview
  - https://docs.perplexity.ai/docs/agent-api/tools/web-search
  - https://docs.perplexity.ai/docs/getting-started/pricing
  - https://exa.ai/docs/reference/answer
  - https://exa.ai/docs/admin/pricing
faq:
  - q: "Can I run the old Sonar examples instead?"
    a: "Synchronous and streaming Sonar Chat Completions requests still work and are gradually reformulated as Agent API requests. Asynchronous Sonar requests no longer work; use Agent API background mode instead. Use the Agent API for new integrations."
---

Choose Perplexity Agent API if you need to choose the model and search tool configuration independently. Choose Exa Answer if a single request and a separate citations array fit your product. Switching probably isn't worth it if your current source set and citation quality pass your review and you need neither pricing change nor a migration.

## Do the same job: answer one public question with sources

Prepend this shared input to either Python example:

```python
question = "Which Linux versions introduced the io_uring API? Cite primary sources."
```

### Perplexity Agent API

Install `perplexityai` and set `PERPLEXITY_API_KEY`.

```python
import os
from perplexity import Perplexity

client = Perplexity(api_key=os.environ["PERPLEXITY_API_KEY"],
                    base_url="https://api.perplexity.ai")
result = client.responses.create(
    model="openai/gpt-5.6-terra", input=question,
    tools=[{"type": "web_search", "search_type": "web"}],
)
print(result.output_text)
for item in result.output:
    if item.type == "search_results":
        print(item)
```

### Exa Answer

Use Python 3 with `EXA_API_KEY` set.

```python
import json
import os
from urllib.request import Request, urlopen

request = Request("https://api.exa.ai/answer",
                  json.dumps({"query": question}).encode(),
                  {"x-api-key": os.environ["EXA_API_KEY"],
                   "Content-Type": "application/json"})
with urlopen(request, timeout=30) as response:
    result = json.load(response)
print(result["answer"])
print([source["url"] for source in result["citations"]])
```

Review the answer against a primary source rather than accepting the presence of a citation. Perplexity's model decides whether to call the search tool in this recipe; treat missing search evidence as unverified. The examples are documented recipes, not measurements from authenticated requests.

## What changes the decision?

| Decision | Perplexity Agent API | Exa Answer |
| --- | --- | --- |
| Citations | [Search results](https://docs.perplexity.ai/docs/agent-api/tools/web-search) can appear as an output item with IDs used in inline citations. | [Answer](https://exa.ai/docs/reference/answer) returns answer text and a citations array. |
| Choice of execution | Select an Agent API model and standard or Fast Search; tool invocations are billed separately. | Use a single Answer endpoint priced per request. |
| Sonar migration | [Sonar Chat Completions support ended September 27, 2026](https://docs.perplexity.ai/docs/agent-api/migrate-from-sonar/overview). Synchronous and streaming requests still work through a gradual Agent API rollout; migrate asynchronous requests to [Agent API background mode](https://docs.perplexity.ai/docs/agent-api/background-mode). | Exa Answer is a separate service, not a compatible Sonar endpoint. |

## Price for the same monthly workload

10,000 successful questions. Perplexity's documented example uses 500 fresh input tokens, 200 output tokens and one standard web search at **$0.0059/request = $59** with GPT-5.6 Terra; multiple searches or more tokens change the invoice. Exa Answer at $5 per 1,000 requests is **$50** before any Starter credits. Neither estimate includes separate fetches or search endpoints.

## What switching involves

Retain the test questions and answer annotations. Replace the key and response adapter; preserve URL and evidence offsets where available. Test absent or stale citations and monitor searches per answer separately from client requests.

## Research and verification

Prepared by AI Engineering From Scratch. Pricing and capabilities are checked against the sources below; live performance is not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Sonar migration status | [Official reference](https://docs.perplexity.ai/docs/agent-api/migrate-from-sonar/overview) | Agent API | 2026-12-18 | Documented only |
| Agent web search request and results | [Official reference](https://docs.perplexity.ai/docs/agent-api/tools/web-search) | Standard web search | 2026-12-18 | Documented only |
| Model-plus-search worked estimate | [Official reference](https://docs.perplexity.ai/docs/getting-started/pricing) | GPT-5.6 Terra | 2026-12-18 | Documented only |
| Answer request and citations | [Official reference](https://exa.ai/docs/reference/answer) | Exa Answer | 2026-12-18 | Documented only |
| Answer charges and credits | [Official reference](https://exa.ai/docs/admin/pricing) | Listed request rates | 2026-12-18 | Documented only |

{{faq}}
