---
slug: anthropic-prompt-caching-vs-openai-prompt-caching
type: comparison
group: concepts
title: "Anthropic Prompt Caching vs OpenAI Prompt Caching"
description: "Compare setup, costs and switching for this job: reuse a long support handbook while changing the ticket."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/15-prompt-caching
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://platform.claude.com/docs/en/build-with-claude/prompt-caching
  - https://developers.openai.com/api/docs/guides/prompt-caching
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Are cached tokens free?"
    a: "No. Both quoted models bill cache reads; Anthropic also bills cache writes separately."
---

Choose Anthropic caching if you want an explicit cache breakpoint and can manage separate cache-write and read meters. Choose OpenAI caching if automatic prefix matching on supported requests is a better fit for your client. Switching probably isn't worth it if your shared prefixes are short, unstable, or repeated too infrequently.

## Do the same job: reuse a long support handbook while changing the ticket

Prepend this input to either example:

```python
handbook = "\n".join(
    f"Support policy {index}: billing issues cover payments, invoices, and refunds."
    for index in range(500)
)
tickets = ["I was charged twice.", "The invoice shows the wrong amount."]
```

### Anthropic Prompt Caching

Install `anthropic`; set `ANTHROPIC_API_KEY`.

```python
import os
from anthropic import Anthropic

client = Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"], base_url="https://api.anthropic.com")
for ticket in tickets:
    result = client.messages.create(
        model="claude-haiku-5-5", max_tokens=64,
        system=[{"type": "text", "text": handbook,
                 "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": "Return one route label: " + ticket}],
    )
    label = next((block.text for block in result.content if block.type == "text"),
                 f"No text returned ({result.stop_reason})")
    print(label, result.usage.cache_creation_input_tokens,
          result.usage.cache_read_input_tokens)
```

### OpenAI Prompt Caching

Install `openai`; set `OPENAI_API_KEY`.

```python
import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"], base_url="https://api.openai.com/v1")
for ticket in tickets:
    result = client.responses.create(
        model="gpt-5.4-mini", instructions=handbook,
        input="Return one route label: " + ticket, store=False,
    )
    print(result.output_text, result.usage.input_tokens_details.cached_tokens)
```

Expect a billing route for each ticket. The first call may be a miss; confirm a hit from the counters rather than timing alone. Reused cache entries depend on matching content and provider conditions.

## What changes the decision?

| Decision | Anthropic Prompt Caching | OpenAI Prompt Caching |
| --- | --- | --- |
| Choosing a prefix | Put a cache breakpoint on a supported content block; the demo uses the default five-minute write. | Keep repeated instructions at the front; automatic prefix caching does not require a manual breakpoint. |
| Minimum | Haiku 5.5 has a documented 512-token minimum cacheable prompt. | For GPT-5.4 mini, the minimum varies with request settings. Read the usage counter to confirm eligibility and hits. |
| Usage | Inspect cache creation and cache-read counters separately. | Inspect cached input tokens as part of total input usage. |

## Price for the same monthly workload

One month, 10,000 tickets with 20 million total prefix tokens (2 million misses/writes, 18 million hits), 5 million fresh suffix tokens and 2 million billed output tokens. Claude Haiku 5.5, five-minute cache and prompts at most 100,000 tokens: **2 × $0.125 + 18 × $0.01 + 5 × $0.10 + 2 × $0.50 = $1.93**. GPT-5.4 mini Standard: **7 × $0.75 + 18 × $0.075 + 2 × $4.50 = $15.60**. This compares the invoiced scenario, not model quality or guaranteed hit rates.

## What switching involves

Preserve the prefix and prompt version. Move the breakpoint or reconstruct the shared prefix and replace usage metrics. Check cold starts, possible expiry and whole-run token bills before enabling the change.

## Research and verification

Prepared by AI Engineering From Scratch. The recipes follow documented interfaces; observed latency, quality and account-specific quotas are not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Explicit cache control, eligibility and cache rates | [Official reference](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) | Haiku 5.5 five-minute cache | 2026-12-18 | Documented only |
| Automatic prefix matching and counters | [Official reference](https://developers.openai.com/api/docs/guides/prompt-caching) | OpenAI Prompt Caching | 2026-12-18 | Documented only |
| Base and cached rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini Standard | 2026-12-18 | Documented only |

{{faq}}
