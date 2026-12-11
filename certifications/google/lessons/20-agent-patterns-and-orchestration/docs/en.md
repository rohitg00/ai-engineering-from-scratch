# Agent Patterns and Orchestration on Google Cloud

> Pick the smallest orchestration topology that isolates failure and keeps deterministic invariants in code.

**Type:** Reference
**Languages:** Python
**Prerequisites:** Shared foundations: Generative AI and model limits, Gemini models and model selection, Prompts and context
**Time:** ~120 minutes

## Learning Objectives

- Select among single-agent, sequential, parallel, loop, and graph workflows for Google Cloud workloads
- Separate deterministic orchestration invariants from adaptive model decisions
- Design bounded subagent delegation contracts with explicit result states and budgets
- Map orchestration patterns to Agent Development Kit (ADK), Agent Registry, Agent Identity, and Agent Runtime
- Evaluate orchestration trajectories for redundant calls, missing prerequisites, and silent partial failures

## The Problem

A platform team builds a cloud migration assistant on Gemini Enterprise Agent Platform. One monolithic agent receives a 40-page architecture inventory, queries BigQuery cost exports, inspects Cloud Run manifests, proposes a migration sequence, and reviews its own security posture in a single prompt loop. After four turns, the agent drops early compliance constraints, repeats BigQuery queries, and approves a migration plan that skips a required VPC Service Controls check.

To fix the sprawl, the team splits the assistant into five autonomous agents with identical IAM roles and a shared instruction to collaborate until the migration brief is ready. Latency triples, token spend jumps fourfold, and two agents query the same datasets in parallel while producing conflicting recommendations. When the security specialist times out, the synthesizer omits the security section and marks the plan ready for execution.

Multi-agent orchestration does not repair missing contracts. Without explicit topology boundaries, state transitions, and failure semantics, adding agents multiplies coordination cost and hides errors.

## The Concept

### Choose the Simplest Pattern That Earns Its Cost

The Professional Agentic Architect exam tests whether you can match a workload's dependency graph and risk profile to the right orchestration pattern rather than defaulting to a multi-agent swarm.

```mermaid
flowchart TD
    Q["Incoming task"] --> D{"Fixed order or<br/>adaptive steps?"}
    D -->|"Fixed order"| S["Sequential or<br/>graph workflow"]
    D -->|"Adaptive"| P{"Independent<br/>subtasks?"}
    P -->|"No"| A["Single bounded<br/>ADK agent"]
    P -->|"Yes"| F["Parallel fan-out<br/>+ deterministic reducer"]
    F --> R["Independent<br/>reviewer agent"]
    S --> R
    R --> G{"Gates pass?"}
    G -->|"Yes"| O["Final artifact"]
    G -->|"Gaps"| Q
```

Five core patterns cover nearly every Google Cloud production topology:

1. **Single bounded agent**: One Gemini model loop with a small, scoped tool set. Start here. It is the cheapest to run, easiest to trace in Cloud Trace, and simplest to evaluate with an ADK evalset.
2. **Sequential workflow (`SequentialAgent`)**: Fixed stage order where step N+1 requires validated output from step N (for example: extract inventory, validate schema, score risk, render plan). Code enforces the order; the model never decides whether to skip a stage.
3. **Parallel fan-out and reduce (`ParallelAgent`)**: Independent read-only specialists run concurrently (for example: BigQuery cost analyst, GKE capacity analyst, IAM posture analyst) and emit normalized JSON records that a deterministic reducer merges before synthesis.
4. **Coordinator and specialists**: A router or orchestrator dispatches bounded subtasks based on runtime gaps when the exact set of specialists cannot be known upfront. Each specialist receives only its required slice of state and a least-privilege Agent Identity.
5. **Generator and independent reviewer**: One context drafts an artifact or patch; a second isolated context grades it against an explicit rubric and evidence bundle without seeing the generator's persuasive chain-of-thought.

### Keep Invariants in Code and Judgment in the Model

A durable rule across ADK, Workflow Builder, and custom Python orchestrators is the split between **deterministic control flow** and **probabilistic reasoning**:

- **Code owns invariants**: stage prerequisites, maximum turn and tool budgets, concurrency caps, schema validation, approval-gate state, and Agent Identity boundaries.
- **The model owns semantic judgment**: classifying an ambiguous ticket, choosing which missing evidence to query next, or drafting a remediation summary within an allowed schema.

Never rely on a system prompt to guarantee that security review happens after cost estimation or that a write tool cannot run before human approval. Encode those rules in the workflow graph or execution policy.

### Enforce Three Explicit Result States

Every specialist or workflow node should return one of three typed states:

```text
complete : all required schema fields populated with verifiable provenance
partial  : valid subset returned plus explicit list of missing sources or failed tools
blocked  : cannot proceed safely without new authority, credentials, or human decision
```

Treating a timed-out specialist as an empty list converts missing evidence into false negative evidence ("no security findings"). A deterministic reducer must propagate `partial` and `blocked` states upward so downstream reviewers and operators see every gap.

### Coordinate With Google Cloud Platform Primitives

In the Professional Agentic Architect blueprint (Section 3.3), orchestration pairs workflow patterns with managed Google Cloud governance:

- **Agent Registry**: central catalog of approved agents, MCP servers, and A2A agent cards so coordinators discover vetted capabilities instead of hardcoding endpoints.
- **Agent Identity**: distinct non-human identities per specialist so a read-only researcher cannot invoke a deployment mutation tool even if prompted to do so.
- **Agent Runtime (formerly Agent Engine)**: managed execution environment for ADK agents with managed sessions, scaling, and Cloud Trace integration.
- **Agent policies and Model Armor**: policy enforcement and prompt-injection screening applied at orchestration boundaries.

## Interactive Lab

```figure
google-20-agent-patterns
```

Adjust task coupling and parallel independence in the interactive selector above. Observe how tight step dependencies favor a single agent or sequential workflow, while high independence with explicit merge rules justifies parallel specialists.

## Practice Lab

Design an orchestration contract for a three-specialist Google Cloud migration assessment (cost, runtime fit, and IAM posture). Define deterministic stage order, per-specialist tool allowlists, turn budgets, three result states, merge rules, and an isolated reviewer gate.

## Shipped Artifact

The completed [`outputs/orchestration-plan.json`](../outputs/orchestration-plan.json) defines a concrete migration-assessment workflow with bounded specialists, explicit dependency edges, per-agent budgets, partial-state propagation, and independent review isolation.

## Verify It

Run the orchestration plan validator and unit test suite locally without any cloud credentials:

```bash
cd certifications/google/lessons/20-agent-patterns-and-orchestration
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove the isolated reviewer flag or introduce a dependency cycle in a test copy of the plan and confirm the validator rejects the topology with a structured finding.

## Capstone Connection

The deployed ADK + MCP capstone in Lesson 38 reuses this orchestration contract to separate read-only retrieval specialists from write-gated action execution and independent quality review.

## Exam Decision Patterns

- Choose a **single agent** or **sequential workflow** when steps depend on prior outputs and a single context fits the evidence cleanly.
- Choose **parallel fan-out** only when subtasks are independent and share a normalized output schema with conflict-preserving merge rules.
- Choose **deterministic graph or code checks** over prompt instructions for mandatory stage order, budgets, and write-approval gates.
- Assign separate **Agent Identity** principals to read-only specialists and write-capable executors rather than sharing one broad service account.

## Common Traps

### Over-Splitting Deterministic Steps

Creating an LLM subagent to parse JSON or sort rows adds latency, cost, and hallucination risk. Deterministic transforms belong in Python tools or workflow code.

### Silent Partial Aggregation

Allowing a synthesizer to proceed when a parallel specialist times out without marking the final output `partial` hides operational blind spots.

### Shared Context Between Generator and Reviewer

Passing the generator's full reasoning transcript to the reviewer biases the review toward confirming the draft instead of testing claims against evidence.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| SequentialAgent | Chain of prompts | Deterministic ADK workflow that executes subagents in fixed order with validated handoffs |
| ParallelAgent | Multi-threading LLMs | Concurrent execution of independent subagents followed by deterministic state reduction |
| Graph workflow | Complex agent | Explicit state machine where code controls edges, retries, and stop conditions |
| Partial state | Almost done | Typed result carrying valid outputs alongside named gaps and failed tool calls |
| Agent Registry | Tool list | Managed Google Cloud catalog of vetted agents, MCP servers, and A2A cards |
| Agent Runtime | Agent host | Managed execution runtime on Gemini Enterprise Agent Platform (formerly Agent Engine) |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 3.3: Orchestrating and coordinating agentic workflows)
- [Vertex AI to Gemini Enterprise Agent Platform name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes)
- Optional deep dive: `certifications/claude/lessons/16-multi-agent-orchestration-and-delegation`
