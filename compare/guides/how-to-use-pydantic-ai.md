---
slug: how-to-use-pydantic-ai
type: guide
group: start
title: "How to Use PydanticAI to Build Typed Python Agents"
description: "Install PydanticAI, define an Agent with typed dependencies, Pydantic output_type, and @agent.tool functions, and test with deterministic mocks."
updated: 2026-12-18
lessons:
  - phases/14-agent-engineering/01-the-agent-loop
  - phases/14-agent-engineering/06-tool-use-and-function-calling
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
sources:
  - https://github.com/pydantic/pydantic-ai
  - https://pydantic.dev/docs/ai/overview/
faq:
  - q: "What makes PydanticAI different from graph-based agent frameworks?"
    a: "PydanticAI brings FastAPI-style Python type safety to agents: dependency injection via deps_type and RunContext, validated Pydantic output_type models, and model-agnostic tool decorators without a separate graph DSL."
  - q: "Which model providers work with PydanticAI?"
    a: "PydanticAI supports OpenAI, Anthropic, Google Gemini, Groq, Mistral, Bedrock, Vertex AI, and OpenAI-compatible local servers using provider:model strings."
  - q: "How do I unit-test a PydanticAI agent without paying for LLM calls?"
    a: "Pass TestModel() or FunctionModel() from pydantic_ai.models.test and pydantic_ai.models.function via agent.override(model=...) so pytest exercises your tools and output validation deterministically."
  - q: "When should I pick PydanticAI over building a raw agent loop?"
    a: "Pick PydanticAI when your Python team wants typed tools, dependency injection, automatic validation retries, and OpenTelemetry tracing in production. Build a raw loop first when learning how tool calling works under the covers."
---

Use PydanticAI when you want a Python agent framework with static type checking, Pydantic-validated structured outputs, dependency injection via `RunContext`, and built-in deterministic test models. If you are learning agent fundamentals first, follow [how to build an AI agent](/how-to/build-an-ai-agent).

## 1. Install PydanticAI

Install `pydantic-ai` with `pip` or `uv`. Export your chosen provider's API key (such as `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`) before running live agent calls.

```bash
pip install pydantic-ai
```

PydanticAI builds directly on Pydantic v2 and pairs naturally with FastAPI and standard `asyncio` services.

## 2. Build an Agent with a typed tool and structured output

Define a dependency dataclass (`PolicyDeps`), a Pydantic `output_type`, and register a tool with `@agent.tool` receiving `RunContext[PolicyDeps]`.

```python
from dataclasses import dataclass
from pydantic import BaseModel
from pydantic_ai import Agent, RunContext

@dataclass
class PolicyDeps:
    refund_days: dict[str, int]

class PolicyAnswer(BaseModel):
    plan: str
    refund_days: int
    reply: str

agent = Agent(
    "openai:gpt-4o-mini",
    deps_type=PolicyDeps,
    output_type=PolicyAnswer,
    instructions="Look up the refund policy with the tool before answering.",
    defer_model_check=True,
)

@agent.tool
def get_refund_days(ctx: RunContext[PolicyDeps], plan: str) -> int:
    """Return the refund window in days for a subscription plan."""
    return ctx.deps.refund_days.get(plan.lower(), 0)

if __name__ == "__main__":
    deps = PolicyDeps(refund_days={"monthly": 14, "annual": 30})
    result = agent.run_sync("What is the refund window for annual plans?", deps=deps)
    print(result.output)
```

Notice how `deps` keeps database clients, API sessions, and lookup tables injectable instead of hard-coded inside tool globals. Setting `defer_model_check=True` also lets keyless CI import `agent` before overriding the model in tests.

## 3. Unit-test tools and schemas with TestModel

Swap in `TestModel()` inside `with agent.override(model=TestModel()):` to verify that tools execute and return valid `PolicyAnswer` schemas in CI without making network requests or setting `OPENAI_API_KEY`.

```python
from pydantic_ai.messages import ToolCallPart
from pydantic_ai.models.test import TestModel

deps = PolicyDeps(refund_days={"monthly": 14, "annual": 30})
with agent.override(model=TestModel()):
    test_result = agent.run_sync("Check monthly refund policy.", deps=deps)
    assert isinstance(test_result.output, PolicyAnswer)
    called_tools = [
        part.tool_name
        for msg in test_result.all_messages()
        for part in msg.parts
        if isinstance(part, ToolCallPart)
    ]
    assert "get_refund_days" in called_tools
```

Pair `TestModel` unit tests with live end-to-end evals on a small golden set before releasing prompt or tool changes.

## 4. Production habits for PydanticAI agents

| Habit | Practice | Why it matters |
|---|---|---|
| Inject dependencies | Pass DB/HTTP clients through `deps_type` | Makes every tool easy to fake in tests |
| Cap usage | Pass `UsageLimits(request_limit=5)` to `run()` | Stops tool-call loops from running forever |
| Validate outputs | Use `output_type` Pydantic models | Rejects malformed responses before downstream code |
| Trace runs | Enable OpenTelemetry instrumentation | Captures every tool call and token count |

Compare testing patterns in [how to test an AI agent](/how-to/test-an-ai-agent). Study agent architecture in the [agent loop lesson](/learn/agent-engineering/the-agent-loop) and the [agent framework tradeoffs lesson](/learn/llm-engineering/agent-framework-tradeoffs).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install pydantic-ai` / `uv add pydantic-ai` and `Agent` API | `pydantic/pydantic-ai` README & docs | Current docs | 2026-12-18 | Documented only |
| `deps_type`, `output_type`, `@agent.tool`, `RunContext`, `run_sync()` | PydanticAI Overview docs | Current docs | 2026-12-18 | Documented only |
| `TestModel` and `agent.override(model=...)` deterministic testing | PydanticAI docs | Current docs | 2026-12-18 | Documented only |
| `UsageLimits` and OpenTelemetry tracing support | PydanticAI docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
