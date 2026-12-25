# Agent2Agent (A2A) Delegation and Discovery

> Connect autonomous agents across team and framework boundaries using Agent Cards, A2A task lifecycles, and Agent Registry.

**Type:** Build
**Languages:** Python
**Prerequisites:** [MCP Tool Contracts, Schemas, and Progressive Discovery](../../25-mcp-tool-contracts/docs/en.md), [Custom Agent Development With ADK and Model Selection](../../26-adk-agent-development/docs/en.md)
**Time:** ~125 minutes

## Learning Objectives

- Distinguish when to use Agent2Agent (A2A) protocol versus Model Context Protocol (MCP) in an enterprise architecture
- Design A2A Agent Cards declaring capabilities, skills, authentication schemes, and input/output modalities
- Model the A2A task lifecycle (`submitted`, `working`, `input-required`, `completed`, `failed`) for long-running and interactive delegations
- Discover remote agents through Agent Registry and enforce Agent Identity and OAuth 2.0 scopes across agent boundaries
- Validate an A2A delegation contract for card completeness, lifecycle handling, auth propagation, and timeout bounds

## The Problem

A procurement orchestrator built in ADK needs to delegate supplier risk assessment to a separate compliance team's agent written in another framework, and contract redlining to a legal team's agent hosted in a different Google Cloud project. The teams first try exposing entire autonomous agents as flat synchronous MCP tools - causing HTTP timeouts after 30 seconds, losing multi-turn `input-required` clarifications, and forcing the procurement team to know internal prompt and tool details of the legal agent.

**MCP connects an agent to tools and data; A2A connects autonomous agents to other autonomous agents** as opaque peers with discoverable **Agent Cards** and asynchronous **task lifecycles**.

## The Concept

### A2A vs. MCP: Complementary Protocols

Section 3.3 of the Professional Agentic Architect exam guide tests **integrating multi-agent frameworks via Agent2Agent (A2A)** alongside **MCP** and **Agent Registry**:

| Dimension | MCP (Model Context Protocol) | A2A (Agent2Agent Protocol) |
|-----------|------------------------------|----------------------------|
| Primary peers | Agent to tools, APIs, and data sources | Autonomous agent to autonomous agent |
| Abstraction | Deterministic tool schemas and resources | Capabilities and skills advertised in an Agent Card |
| Execution model | Typically request/response tool calls | Asynchronous task lifecycle with streaming and `input-required` |
| Opacity | Tool input/output contracts are explicit | Remote agent hides its internal prompts, models, and tools |

### Agent Cards, Discovery, and Task Lifecycle

```mermaid
flowchart LR
    C["Caller Agent<br/>(ADK Orchestrator)"] --> R["Agent Registry<br/>(discover Agent Card)"]
    R --> A["Remote A2A Agent<br/>(OAuth + Agent Identity)"]
    A --> S["submitted -> working"]
    S -->|needs info| I["input-required"]
    I --> S
    S -->|done| D["completed (artifacts)"]
    S -->|error| F["failed (typed reason)"]
```

A production A2A integration enforces four contracts:

1. **Agent Card (`/.well-known/agent-card.json` or Agent Registry entry)**: Declares the agent's `name`, `url`, `version`, `authentication` schemes (OAuth 2.0 / OIDC), supported `skills`, and `capabilities` (`streaming`, `pushNotifications`).
2. **Task lifecycle handling**: The caller must handle `submitted`, `working`, `input-required` (pause and supply missing context or human approval), `completed` (structured artifacts), and `failed` (typed error with retryability).
3. **Zero credential forwarding of broad admin keys**: Each caller authenticates with its own **Agent Identity** and narrow OAuth scopes; remote agents authorize only the skills explicitly granted to that caller.
4. **Bounded timeouts and hop limits**: Delegations declare `max_task_timeout_sec` and `max_delegation_depth` so circular A2A calls (`Agent A -> Agent B -> Agent A`) cannot deadlock or loop forever.

## Interactive Lab

```figure
google-29-a2a-handoff
```

Step through the A2A handoff stages above to inspect Agent Registry discovery, Agent Card verification, OAuth identity propagation, and task lifecycle transitions.

## Practice Lab

Author an A2A delegation contract for a procurement orchestrator delegating supplier risk checks and legal redlines to two remote peer agents registered in Agent Registry, complete with Agent Cards, lifecycle handlers, OAuth scopes, and circular-delegation guards.

## Shipped Artifact

The filled [`outputs/a2a-delegation-contract.json`](../outputs/a2a-delegation-contract.json) specifies the caller orchestrator, Agent Registry bindings, remote Agent Cards, required A2A lifecycle states, OAuth scopes, and delegation depth limits.

## Verify It

Run the A2A contract validator and unit tests:

```bash
cd certifications/google/lessons/29-a2a-delegation
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove `input-required` from `handled_task_states` or set `max_delegation_depth` above 3 and confirm the validator rejects the contract.

## Capstone Connection

The Lesson 38 capstone demonstrates how an ADK orchestrator uses MCP for deterministic backend tools while preserving an A2A-ready boundary for delegating specialized sub-tasks to peer agents.

## Exam Decision Patterns

- Choose **A2A** when independent teams or frameworks expose autonomous agents that need discovery, long-running tasks, and opaque internal reasoning.
- Choose **MCP** when an agent needs structured access to databases, SaaS APIs, or deterministic tools.
- Publish and discover enterprise Agent Cards through **Agent Registry** rather than hardcoding unverified peer URLs.
- Handle **`input-required`** explicitly so remote agents can request missing fields or human approval without timing out or failing the whole workflow.

## Common Traps

### Wrapping Long-Running Autonomous Agents as Synchronous MCP Tools

Synchronous tool calls time out on multi-minute workflows and cannot cleanly express mid-task clarification (`input-required`).

### Sharing Static API Keys Between Peer Agents

Passing a shared static key breaks per-agent audit trails and violates least privilege; use Agent Identity and scoped OAuth 2.0 tokens.

### Omitting Delegation Depth Limits

Without a `max_delegation_depth` header or cycle check, two peer agents with overlapping skill descriptions can delegate back and forth indefinitely.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| A2A Protocol | Agent-to-agent | Open standard for cross-framework autonomous agent discovery, task lifecycle management, and artifact exchange |
| Agent Card | Agent profile | Machine-readable JSON metadata describing an A2A agent's endpoint, skills, capabilities, and auth schemes |
| `input-required` | Pause for info | A2A task state indicating the remote agent needs additional data or approval before resuming |
| Agent Registry | Agent catalog | Central Google Cloud registry for publishing, discovering, and governing enterprise agents and MCP servers |
| Delegation Depth | Hop limit | Maximum number of chained A2A handoffs allowed for a single user request to prevent loops |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 3.3: Integrating multi-agent frameworks via A2A)
- [A2A Protocol overview](https://cloud.google.com/blog/products/ai-machine-learning/a2a-a-new-era-of-agent-interoperability)
- Optional deep dive: `certifications/claude/lessons/16-multi-agent-orchestration-and-delegation`
