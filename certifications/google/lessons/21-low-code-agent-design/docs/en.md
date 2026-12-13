# Low-Code Agent Design With Workflow Builder and CX Agent Studio

> State machines give low-code agents predictable guardrails while prompt templates handle natural language.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Agent Patterns and Orchestration on Google Cloud](../20-agent-patterns-and-orchestration/)
**Time:** ~110 minutes

## Learning Objectives

- Design state-based agent workflows with pages, transition routes, and event handlers
- Select Gemini Enterprise Workflow Builder (formerly Agent Designer) or CX Agent Studio for a workload
- Author system instructions and in-console prompt templates using few-shot and chain-of-thought patterns
- Enforce deterministic exit routes for no-match, no-input, tool-failure, and escalation events
- Validate a low-code state graph for unreachable pages, missing fallbacks, and ambiguous transitions

## The Problem

A customer operations team launches a low-code returns agent in Customer Experience Agent Studio (CX Agent Studio) to deflect routine order inquiries. Instead of modeling distinct conversation pages, the team puts all return policies, authentication steps, and escalation rules into one sprawling system instruction block.

In production, the agent skips order verification when a user sounds urgent, loops indefinitely when a webhook times out, and invents a refund confirmation number when an order ID is missing. Because there is no explicit state machine or event handler for tool errors, operators cannot tell which policy branch fired or guarantee that verification always precedes refund initiation.

Low-code tools accelerate delivery only when you pair **explicit state transitions** with **tightly scoped prompt templates**.

## The Concept

### State-Based Workflows: Pages, Routes, and Event Handlers

Section 1.1 of the Professional Agentic Architect exam guide focuses on building reliable low-code agents using **Gemini Enterprise Workflow Builder** (formerly Agent Designer) and **Customer Experience Agent Studio (CX Agent Studio)**.

```mermaid
stateDiagram-v2
    [*] --> Greeting
    Greeting --> VerifyOrder : intent == return_request
    VerifyOrder --> PolicyCheck : order_verified == true
    VerifyOrder --> EscalateHuman : retries >= 2
    PolicyCheck --> IssueLabel : eligible == true
    PolicyCheck --> ExplainDenial : eligible == false
    PolicyCheck --> EscalateHuman : tool_error
    IssueLabel --> [*]
    ExplainDenial --> [*]
    EscalateHuman --> [*]
```

Three structural primitives separate deterministic control from generative flexibility:

1. **Pages (states)**: Each page represents one bounded phase of a conversation or workflow (for example: `Greeting`, `VerifyOrder`, `PolicyCheck`, `IssueLabel`, `EscalateHuman`). A page declares the exact parameters it must collect before leaving.
2. **Transition routes**: Conditional edges evaluated when required parameters are filled or an intent matches (for example: `order_verified == true AND amount <= 250`). Deterministic conditions prevent the model from jumping directly to an action page.
3. **Event handlers**: Explicit recovery paths for runtime anomalies (`no-match`, `no-input`, `webhook-timeout`, `tool-error`, `policy-violation`). Every interactive page needs a bounded retry count and a deterministic fallback route to human escalation.

### Choosing Between Workflow Builder and CX Agent Studio

Both surfaces live inside the Gemini Enterprise ecosystem, but they optimize for different workloads:

- **Gemini Enterprise Workflow Builder (formerly Agent Designer)**: Best for internal enterprise automation, multi-step business workflows, document triage, and connecting internal data sources with structured steps and approvals.
- **Customer Experience Agent Studio (CX Agent Studio)**: Best for conversational customer-facing channels (chat, voice, contact center) where turn-by-turn dialog pages, slot filling, barge-in, sentiment-aware routing, and live-agent handoff are central.

When a workload requires custom Python orchestration, specialized external SDKs, or complex multi-agent A2A protocols beyond low-code primitives, move to **Agent Development Kit (ADK)** instead of stretching a console flow past its maintainability limit.

### System Instructions and In-Console Prompt Templates

Even inside a well-structured state graph, each page uses system instructions and in-console prompt templates to classify intent, summarize policy, or format replies:

- **System instructions**: Define role boundaries, prohibited actions, tone, and grounding rules ("Only cite policy clauses returned by the eligibility tool; never invent refund IDs").
- **Few-shot templates**: Provide 2 to 4 concrete input-output pairs inside the console template to lock down edge-case formatting, entity extraction, or triage classification.
- **Chain-of-thought templates**: Request structured step-by-step verification (hidden from end users or placed in a dedicated reasoning field) before emitting a policy eligibility verdict on multi-condition rules.

Keep prompt templates scoped to the current page's responsibility. Do not repeat global escalation logic in every page's prompt when a shared event handler can enforce it deterministically.

## Interactive Lab

```figure
google-21-low-code-workflow
```

Step through the low-code state-machine lifecycle above to inspect how pages, parameter fulfillment, transition routes, event handlers, and escalation fallbacks interact at runtime.

## Practice Lab

Build a state-machine specification for a CX Agent Studio returns workflow with five pages, explicit required parameters, deterministic transition guards, retry-bounded event handlers, and scoped few-shot prompt guidance.

## Shipped Artifact

The filled [`outputs/low-code-flow-spec.json`](../outputs/low-code-flow-spec.json) defines a complete five-page returns workflow for CX Agent Studio with entry page, terminal pages, transition conditions, retry limits, and required `no-match` and `tool-error` event handlers.

## Verify It

Run the flow-graph simulator and validator locally:

```bash
cd certifications/google/lessons/21-low-code-agent-design
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove the `tool-error` event handler from `PolicyCheck` or delete the `order_verified` guard and confirm the validator flags the unsafe transition.

## Capstone Connection

While the Lesson 38 capstone is implemented in ADK + MCP, you will document in its architecture section why a low-code Workflow Builder or CX Agent Studio flow was rejected or paired only for the front-door triage layer.

## Exam Decision Patterns

- Choose **Workflow Builder (formerly Agent Designer)** or **CX Agent Studio** when requirements fit state-based pages, in-console prompt templates, and managed connectors with minimal custom code.
- Enforce **required parameter collection and transition routes** in the state machine rather than relying on system instructions alone to enforce step order.
- Configure **explicit event handlers** (`no-match`, `no-input`, `tool-error`) with retry caps and human handoff on every interactive page.
- Add **few-shot examples** in console prompt templates when classification or formatting consistency drifts across edge cases.

## Common Traps

### Prompt-Only State Management

Putting multi-step business logic into a single prompt block without pages or transition routes lets users bypass verification through conversational steering.

### Missing Error Event Handlers

Testing only happy-path intents hides infinite loops when a backend webhook times out or returns a malformed payload.

### Forcing Custom Protocol Logic Into Low-Code

Trying to build custom A2A multi-agent negotiation or complex stateful loops inside a low-code builder creates brittle console logic that belongs in ADK.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Workflow Builder | No-code agent tool | Gemini Enterprise low-code builder for state-based enterprise agentic workflows (formerly Agent Designer) |
| CX Agent Studio | Chatbot builder | Google Cloud low-code studio for conversational customer-facing agents with pages, routes, and live handoffs |
| Page | Conversation screen | One bounded workflow state with its own entry fulfillment, required parameters, and routes |
| Transition route | Next step | Deterministic condition or intent rule that moves execution from one page to another |
| Event handler | Error catcher | Explicit state handler for runtime events such as no-match, no-input, or tool timeout |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 1.1: Configuring agentic workflows and behavior using low-code tools)
- [Vertex AI to Gemini Enterprise Agent Platform name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes)
- Optional deep dive: `phases/11-llm-engineering/16-langgraph-state-machines`
