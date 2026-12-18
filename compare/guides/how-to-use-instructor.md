---
slug: how-to-use-instructor
type: guide
group: start
title: "How to Use Instructor for Structured LLM Outputs"
description: "Install Instructor in Python, define a Pydantic response_model, validate LLM outputs with automatic retries, and switch providers cleanly."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/03-structured-outputs
  - phases/13-tools-and-protocols/04-structured-output
  - phases/13-tools-and-protocols/05-tool-schema-design
sources:
  - https://python.useinstructor.com/
  - https://python.useinstructor.com/concepts/retrying/
  - https://python.useinstructor.com/integrations/
faq:
  - q: "How does Instructor handle validation errors from an LLM?"
    a: "When the model output fails Pydantic validation, Instructor feeds the exact validation error message back to the model and retries up to max_retries times."
  - q: "Does Instructor work with providers other than OpenAI?"
    a: "Yes. instructor.from_provider() supports OpenAI, Anthropic, Google Gemini, Ollama, LiteLLM, and other providers through one unified client API."
  - q: "Can Instructor run asynchronously in FastAPI or async workers?"
    a: "Yes. Pass async_client=True to instructor.from_provider() and await client.create(...)."
  - q: "When should I use Instructor instead of raw JSON mode?"
    a: "Use Instructor when you want typed Pydantic models, custom field validators, and automatic retry loops on schema errors rather than manually parsing JSON strings."
---

Use Instructor when your Python application needs typed, validated Pydantic objects from an LLM with automatic retries on validation errors across multiple providers. If you only need basic syntax-level JSON from a single local server without validation retries, raw provider structured outputs can be enough.

## 1. Install Instructor and your provider SDK

Install `instructor` alongside the SDK for your chosen model provider (such as `openai` or `anthropic`). Export your provider API key (for example `OPENAI_API_KEY`) in your shell before running the script.

```bash
pip install instructor openai
```

Instructor builds directly on Pydantic v2, so your existing domain models and custom `@field_validator` rules work without a separate schema DSL.

## 2. Extract a validated Pydantic model with retries

Use `instructor.from_provider()` to select a provider and model, pass your Pydantic class as `response_model`, and set `max_retries` to recover from occasional schema mistakes.

```python
from typing import Literal
import instructor
from pydantic import BaseModel, Field

class SupportTicket(BaseModel):
    category: Literal["billing", "bug", "account"]
    priority: Literal["low", "medium", "high"]
    summary: str = Field(description="One-sentence summary of the user issue.")

client = instructor.from_provider("openai/gpt-4o-mini")

ticket = client.create(
    response_model=SupportTicket,
    max_retries=3,
    messages=[
        {
            "role": "user",
            "content": "Invoice 4021 charged my company card twice this morning.",
        }
    ],
)

print(ticket.category, ticket.priority, ticket.summary)
```

Because `ticket` is a real `SupportTicket` instance, static type checkers and downstream code get exact field names and types instead of untyped dictionaries.

## 3. Add custom validation rules that guide retries

Add Pydantic validators to enforce business constraints (such as non-empty citations or valid ID formats). When a validator raises `ValueError`, Instructor sends that error text back to the model on the next retry.

```python
from pydantic import BaseModel, field_validator

class PolicyReply(BaseModel):
    answer: str
    quoted_clause: str

    @field_validator("quoted_clause")
    @classmethod
    def clause_must_not_be_empty(cls, value: str) -> str:
        if len(value.strip()) < 10:
            raise ValueError("Quote at least one exact policy sentence.")
        return value
```

Write validator error messages as clear, short instructions so the model knows how to repair its output on retry.

## 4. Keep schemas reliable in production

| Practice | Why it matters |
|---|---|
| Keep `Literal` enums small and flat | Deeply nested unions raise schema error rates |
| Cap `max_retries` at 2 or 3 | Prevents runaway token spend on bad inputs |
| Use `async_client=True` in async web services | Avoids blocking the event loop during retries |
| Test schemas against edge-case inputs | Finds ambiguous field descriptions before launch |

Study constrained decoding in the [structured outputs lesson](/learn/llm-engineering/structured-outputs), the [structured output protocol lesson](/learn/tools-and-protocols/structured-output), and the [tool schema design lesson](/learn/tools-and-protocols/tool-schema-design).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install instructor`, `instructor.from_provider()`, `response_model` | Instructor Python docs | Current docs | 2026-12-18 | Documented only |
| `max_retries` validation retry loop and Pydantic validators | Instructor Retrying docs | Current docs | 2026-12-18 | Documented only |
| `async_client=True` support on `from_provider()` | Instructor Python docs | Current docs | 2026-12-18 | Documented only |
| Multi-provider support across OpenAI, Anthropic, Gemini, Ollama, LiteLLM | Instructor Integrations docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
