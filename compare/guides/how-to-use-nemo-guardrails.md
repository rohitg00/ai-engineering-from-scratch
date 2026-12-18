---
slug: how-to-use-nemo-guardrails
type: guide
group: evaluation
title: "How to Use NeMo Guardrails for Programmable LLM Safety"
description: "Install NVIDIA NeMo Guardrails in Python, configure YAML and CEL tool-call or input rails with RailsConfig, and test blocked requests locally."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/12-guardrails
  - phases/14-agent-engineering/27-prompt-injection-defense
  - phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust
sources:
  - https://github.com/NVIDIA-NeMo/Guardrails
  - https://docs.nvidia.com/nemo/guardrails/about-nemo-guardrails-library/overview
faq:
  - q: "What types of guardrails can NeMo Guardrails enforce?"
    a: "NeMo Guardrails supports five rail stages: input rails (checking user prompts), dialog rails (steering conversation flows), retrieval rails (filtering RAG chunks), execution/tool-call rails (validating tool arguments), and output rails (checking LLM replies)."
  - q: "Do I have to call an extra LLM for every guardrail check?"
    a: "No. Deterministic rules such as CEL tool-call expressions, regex filters, and allowlists run locally with sub-millisecond overhead. Reserve LLM-based self-check rails for nuanced policy checks."
  - q: "How do I install CEL expression support in NeMo Guardrails?"
    a: "Install the optional cel extra with pip install 'nemoguardrails[cel]' when using deterministic CEL tool-call validation rails."
  - q: "When should I use NeMo Guardrails instead of simple prompt instructions?"
    a: "Use NeMo Guardrails when you need enforceable, auditable policy checks outside the system prompt, especially for tool-call argument limits, PII redaction, and topic boundaries."
---

Use NVIDIA NeMo Guardrails when you need programmable, auditable input, output, RAG, and tool-call safety checks enforced outside your model's system prompt. System prompts alone are easy to override with prompt injection. Deterministic rails enforce hard limits in code.

## 1. Install NeMo Guardrails with the CEL extra

Install `nemoguardrails` with the `cel` extra so you can run fast, deterministic Common Expression Language (CEL) checks on agent tool calls without extra LLM latency.

```bash
pip install "nemoguardrails[cel]"
```

For LLM-based input or output self-check rails, export your provider API key (such as `OPENAI_API_KEY`) and declare a model under `models:` in your YAML config.

## 2. Enforce a deterministic tool-call guardrail with CEL

Use `RailsConfig.from_content()` and `Guardrails(config)` to block risky tool calls (for example blocking any refund over $500) before the tool executes.

```python
import asyncio
import json
from nemoguardrails import Guardrails, RailsConfig
from nemoguardrails.rails.llm.options import RailStatus, RailType

config = RailsConfig.from_content(
    yaml_content="""
models: []
rails:
  tool_call:
    flows: [tool call validation]
    per_tool:
      issue_refund: [cel check tool call]
  config:
    cel:
      tool_call:
        issue_refund:
          expressions: ["args.amount > 500"]
"""
)

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "issue_refund",
            "parameters": {
                "type": "object",
                "properties": {"amount": {"type": "number", "minimum": 0}},
                "required": ["amount"],
                "additionalProperties": False,
            },
        },
    }
]

async def main():
    async with Guardrails(config, require_iorails=True) as rails:
        call = {
            "role": "assistant",
            "tool_calls": [
                {
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "issue_refund",
                        "arguments": json.dumps({"amount": 750}),
                    },
                }
            ],
        }
        result = await rails.check_async(
            [call], rail_types=[RailType.TOOL_CALL], tools=TOOLS
        )
        print("Blocked:", result.status == RailStatus.BLOCKED, "Rail:", result.rail)

asyncio.run(main())
```

Because `models: []` is empty, this CEL rail runs completely offline with zero external LLM calls and deterministic latency.

## 3. Layer deterministic and LLM rails by cost

| Rail stage | Deterministic first | Model-based second |
|---|---|---|
| Input rails | Length caps, regex PII detection, deny lists | Prompt-injection or jailbreak classifier |
| Retrieval rails | Tenant ACL filters and metadata checks | Relevance or poisoned-chunk check |
| Tool-call rails | JSON Schema + CEL argument bounds (`args.amount > 500`) | Human approval for irreversible actions |
| Output rails | Regex secret scrubbing and format validation | Factuality or policy self-check |

Always keep hard authorization checks (such as user permissions and spending caps) in deterministic code or CEL rails, never solely in an LLM judge. Study defense layers in the [guardrails lesson](/learn/llm-engineering/guardrails) and the [prompt injection defense lesson](/learn/agent-engineering/prompt-injection-defense).

## 4. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install nemoguardrails` and `pip install "nemoguardrails[cel]"` | `NVIDIA-NeMo/Guardrails` README | Current docs (`develop`) | 2026-12-18 | Documented only |
| `Guardrails`, `RailsConfig.from_content()`, `RailStatus`, `RailType` | `NVIDIA-NeMo/Guardrails` README | Current docs (`develop`) | 2026-12-18 | Documented only |
| Deterministic CEL tool-call validation (`cel check tool call`) | `NVIDIA-NeMo/Guardrails` README | Current docs (`develop`) | 2026-12-18 | Documented only |
| Five rail stages (input, dialog, retrieval, execution/tool, output) | NVIDIA NeMo Guardrails Overview | Current docs | 2026-12-18 | Documented only |

{{faq}}
