# Custom Agent Development With ADK and Model Selection

> Pair the right model tier with an explicit ADK agent lifecycle and deterministic tool callbacks.

**Type:** Build
**Languages:** Python
**Prerequisites:** [MCP Tool Contracts, Schemas, and Progressive Discovery](../../25-mcp-tool-contracts/docs/en.md)
**Time:** ~130 minutes

## Learning Objectives

- Select among LLMs vs. SLMs, proprietary Gemini models vs. open-source Model Garden models, and SaaS vs. self-hosted serving based on cost, latency, and security
- Structure custom agents using Agent Development Kit (ADK) primitives (`LlmAgent`, workflow agents, tools, and callbacks)
- Enforce deterministic guardrails inside `before_model_callback` and `before_tool_callback` hooks
- Keep model configuration, tool schemas, and structured output contracts testable without live API credentials
- Validate an ADK agent blueprint for model-tier fit, callback coverage, tool bounds, and fallback behavior

## The Problem

An enterprise logistics team builds a custom Python shipment-exception agent using the largest frontier reasoning model for every single turn, including simple address normalization and JSON classification. Every call takes four seconds, monthly token bills blow past budget, and there is no `before_tool_callback` to block a shipment-reroute tool when the cost delta exceeds $500.

Meanwhile, a compliance team demands that European customs classification run on a self-hosted open-weight model inside a private VPC region with zero third-party SaaS egress, while customer-facing explanations still need Gemini's multimodal reasoning.

Building custom agents in code means choosing the **right model architecture per subtask** and wrapping the **ADK execution lifecycle** with deterministic callbacks.

## The Concept

### Model Architecture Selection: LLM vs. SLM, SaaS vs. Self-Hosted, OSS vs. Proprietary

Section 3.1 of the Professional Agentic Architect exam guide explicitly tests architectural model tradeoffs across three axes:

1. **LLM vs. SLM (Small Language Model)**:
   - Use **SLMs** (or fast Flash-tier Gemini models) for high-volume, bounded tasks: routing, intent classification, entity extraction, and schema formatting where latency and cost per million tokens dominate.
   - Reserve **frontier LLMs** for multi-step planning, complex code synthesis, and ambiguous reasoning where error cost exceeds token savings.
2. **Proprietary vs. Open-Source (OSS) via Model Garden**:
   - **Proprietary Gemini LLMs** on Gemini Enterprise Agent Platform deliver managed safety tuning, multimodal native inputs, long context, and zero serving-infrastructure toil.
   - **Open-weight / OSS models** from **Model Garden** (for example, Gemma or Llama families) fit workloads requiring custom weight fine-tuning, strict model-version freeze, or self-managed serving.
3. **SaaS vs. Self-Hosted**:
   - **Managed SaaS / MaaS endpoints** minimize operational overhead and auto-scale to bursty traffic.
   - **Self-hosted serving** (on GKE or Gemini Enterprise Agent Platform Endpoints) fits strict data-residency boundaries, predictable high baseline utilization, or custom quantization/serving stacks.

### Structuring an ADK Agent Lifecycle

**Agent Development Kit (ADK)** is Google's open-source framework for building modular, testable agents in code. An ADK agent separates reasoning, deterministic control flow, tools, and lifecycle callbacks:

```mermaid
flowchart LR
    U["User / Caller Turn"] --> BM["before_model_callback<br/>(PII / policy check)"]
    BM --> M["LlmAgent<br/>(Gemini / Model Garden)"]
    M --> BT["before_tool_callback<br/>(authz + budget gate)"]
    BT --> T["Tool / MCP Server"]
    T --> AT["after_tool_callback<br/>(schema + redaction)"]
    AT --> M
    M --> O["Structured Response"]
```

Key ADK building blocks tested on the exam:

- **`LlmAgent`**: Core reasoning agent configured with a model, concise instruction, scoped tools (Python functions, MCP toolsets, or subagents), and optional structured `output_schema`.
- **Workflow agents (`SequentialAgent`, `ParallelAgent`, `LoopAgent`)**: Deterministic orchestrators that compose `LlmAgent` nodes without paying model tokens for control-flow decisions.
- **Lifecycle callbacks (`before_model_callback`, `after_model_callback`, `before_tool_callback`, `after_tool_callback`)**: Deterministic Python hooks that inspect arguments, enforce spend or approval limits, redact sensitive fields, and short-circuit unsafe calls before side effects occur.
- **Agents CLI integration**: Package ADK agents with plugins and run local `adk` evaluations before deploying to Agent Runtime or Cloud Run.

## Interactive Lab

```figure
google-26-adk-lifecycle
```

Step through the ADK callback and execution rail above to see where deterministic hooks intercept prompts, tool arguments, and outputs before returning to the caller.

## Practice Lab

Design an ADK agent blueprint for a shipment-exception assistant that routes classification to a fast SLM/Flash tier, reserves a frontier Gemini model for complex recovery planning, attaches `before_tool_callback` spend gates, and supports an optional self-hosted OSS model for regulated customs tasks.

## Shipped Artifact

The filled [`outputs/adk-agent-blueprint.json`](../outputs/adk-agent-blueprint.json) specifies a multi-tier ADK agent configuration with explicit model-tier routing, deterministic lifecycle callbacks, bounded `LoopAgent` iterations, and credential-free local test fixtures.

## Verify It

Run the ADK blueprint validator and unit test suite locally:

```bash
cd certifications/google/lessons/26-adk-agent-development
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove `before_tool_callback` or set `max_iterations` to an unbounded value and confirm the validator blocks the blueprint.

## Capstone Connection

The Lesson 38 capstone implements a full ADK agent blueprint with these exact callback hooks, model-tier splits, and MCP tool integrations.

## Exam Decision Patterns

- Route high-volume classification and extraction to an **SLM or fast Flash tier**; reserve **frontier LLMs** for complex reasoning steps.
- Choose **self-hosted OSS models from Model Garden** when strict weight control, custom fine-tuning, or isolated VPC residency outweighs managed SaaS convenience.
- Implement authorization, spend limits, and PII redaction in **ADK callbacks** (`before_model_callback`, `before_tool_callback`), never only in system instructions.
- Wrap bounded iterative refinement in **`LoopAgent`** with an explicit `max_iterations` stop condition and deterministic exit check.

## Common Traps

### Using One Frontier Model for Every Subtask

Calling the largest reasoning model for simple routing or formatting multiplies latency and cost without improving accuracy.

### Omitting `before_tool_callback` on Mutating Tools

If a prompt injection tricks the LLM into passing an excessive dollar amount to a reroute tool, only a deterministic callback catches it before execution.

### Unbounded `LoopAgent` Execution

A critic-generator loop without `max_iterations` and a deterministic convergence flag can burn tokens indefinitely on ambiguous inputs.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| ADK | Google agent SDK | Open-source Agent Development Kit for building modular, testable single- and multi-agent systems |
| `before_tool_callback` | Tool hook | Deterministic ADK hook invoked before tool execution to validate arguments, scopes, and budgets |
| Model Garden | Model catalog | Gemini Enterprise Agent Platform catalog hosting Gemini, partner, and open-source models |
| SLM | Small model | Compact language model optimized for low latency and low cost on bounded classification or extraction tasks |
| `LoopAgent` | Retry loop | ADK workflow agent that repeats subagents until an escalation condition or `max_iterations` cap fires |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 3.1: Designing and building agentic workflows in code)
- [Google Skills ADK agents path](https://www.skills.google/paths/3545)
- Optional deep dive: `certifications/claude/lessons/12-claude-agent-sdk-and-hooks`
