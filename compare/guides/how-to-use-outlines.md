---
slug: how-to-use-outlines
type: guide
group: start
title: "How to Use Outlines for Constrained Structured Generation"
description: "Install Outlines in Python, wrap a local Transformers model or API client, and enforce Pydantic schemas or regexes at token-generation time."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/03-structured-outputs
  - phases/13-tools-and-protocols/04-structured-output
  - phases/13-tools-and-protocols/05-tool-schema-design
sources:
  - https://github.com/dottxt-ai/outlines
  - https://dottxt-ai.github.io/outlines/latest/
faq:
  - q: "How does Outlines guarantee valid JSON or regex output on local models?"
    a: "Outlines compiles your Pydantic schema or regular expression into a finite-state machine and masks invalid token logits at every decoding step, so syntax errors cannot be sampled."
  - q: "Does Outlines work only with local Hugging Face models?"
    a: "No. Outlines supports local runtimes (Transformers, llama.cpp, vLLM, MLX) as well as hosted API providers such as OpenAI and Anthropic through adapter constructors like outlines.from_transformers() and outlines.from_openai()."
  - q: "Does constrained decoding eliminate semantic mistakes?"
    a: "No. Constrained decoding guarantees syntactic adherence to your schema or regex, not factual accuracy. You still need evaluation tests to verify the field values are truthful."
  - q: "When should I pick Outlines over retry-based validation wrappers?"
    a: "Pick Outlines when you serve local open-weight models and want zero-retry token-level grammar or regex enforcement. Pick retry wrappers when you rely on custom Python business validators across hosted APIs."
---

Use Outlines with local open-weight models when you want token-level constrained generation for Pydantic JSON, regexes, or choices with zero retries.

## 1. Install Outlines and a model backend

Install `outlines` alongside your chosen backend (for example `transformers` and `torch` for local Hugging Face models, or `openai` for hosted APIs).

```bash
pip install outlines transformers torch accelerate pydantic
```

Outlines compiles each schema once and reuses the compiled grammar across calls so per-request overhead stays low.

## 2. Generate a schema-constrained Pydantic object

Wrap a Hugging Face model with `outlines.from_transformers()` and pass a Pydantic `BaseModel` class as the second argument when calling the model.

```python
from typing import Literal
import outlines
from pydantic import BaseModel
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL_NAME = "Qwen/Qwen2.5-1.5B-Instruct"
model = outlines.from_transformers(
    AutoModelForCausalLM.from_pretrained(MODEL_NAME, device_map="auto"),
    AutoTokenizer.from_pretrained(MODEL_NAME),
)

class SupportTicket(BaseModel):
    category: Literal["billing", "bug", "account"]
    priority: Literal["low", "medium", "high"]
    summary: str

raw_json = model(
    "Classify this message: Invoice 4021 charged my card twice today.",
    SupportTicket,
    max_new_tokens=128,
)
ticket = SupportTicket.model_validate_json(raw_json)
print(ticket.category, ticket.priority, ticket.summary)
```

Because invalid tokens are masked during decoding, `raw_json` follows the schema up to the token limit. Keep `max_new_tokens` above the longest expected object and handle `ValidationError` in case generation truncates early.

## 3. Constrain outputs with regex or explicit choices

When a full JSON object is unnecessary, pass `outlines.types.regex(...)` or a `Literal` type. This restricts generation to an exact format like an ISO date.

```python
from outlines.types import regex

iso_date = model(
    "Extract the invoice date as YYYY-MM-DD: Paid on December 18, 2026.",
    regex(r"\d{4}-\d{2}-\d{2}"),
    max_new_tokens=16,
)
print(iso_date)
```

Keep regular expressions tight and bounded (for example `{1,64}` instead of unbounded `.*`) so generation terminates cleanly within your token budget.

## 4. Watch common structured-generation pitfalls

| Pitfall | How to avoid it | Why it matters |
|---|---|---|
| Truncated JSON | Set `max_new_tokens` above the longest expected object | Cutting off mid-object still yields incomplete JSON |
| Deeply nested schemas | Keep fields flat with small `Literal` enums | Simpler grammars compile faster and stay coherent |
| Missing semantic checks | Pair schema enforcement with unit tests and evals | Valid JSON can still contain hallucinated facts |
| Schema compilation cost | Reuse one compiled schema across batched calls | Avoids rebuilding the finite-state machine per request |

Study constrained decoding mechanics in the [structured outputs lesson](/learn/llm-engineering/structured-outputs), the [structured output protocol lesson](/learn/tools-and-protocols/structured-output), and the [tool schema design lesson](/learn/tools-and-protocols/tool-schema-design).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install outlines` and `outlines.from_transformers(model, tokenizer)` | `dottxt-ai/outlines` README | Current docs | 2026-12-18 | Documented only |
| Passing Pydantic `BaseModel` to `model(prompt, Schema)` | `dottxt-ai/outlines` README | Current docs | 2026-12-18 | Documented only |
| `outlines.types.regex(...)` constrained generation | Outlines official docs | `latest` docs | 2026-12-18 | Documented only |
| Finite-state-machine logit masking across local and API backends | `dottxt-ai/outlines` README | Current docs | 2026-12-18 | Documented only |

{{faq}}
