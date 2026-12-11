# Sessions, Memory Bank, and Context Management

> Separate ephemeral turn state from durable cross-session memory with strict tenant isolation and TTLs.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Custom Agent Development With ADK and Model Selection](../../26-adk-agent-development/docs/en.md)
**Time:** ~125 minutes

## Learning Objectives

- Distinguish short-term session state from long-term user and organizational memory in agentic systems
- Choose among Gemini Enterprise Agent Platform Sessions, Memory Bank, Memorystore for Redis, and Firestore for different state workloads
- Enforce tenant isolation, explicit TTLs, and PII minimization across session and memory layers
- Design context compaction policies that summarize older turns while preserving verifiable tool facts
- Validate a session-and-memory architecture policy against leakage, unbounded growth, and missing retention rules

## The Problem

A customer-support agent stores the entire raw JSON output of every BigQuery and ERP lookup inside an unbounded conversation history. By turn twelve, prompts exceed token budgets, latency triples, and older user preferences get buried under raw tool payloads. Worse, when a second support engineer logs in for a different enterprise tenant, a shared cache key leaks a memory summary from the previous account.

Effective multi-turn agents require **tiered state architecture**: short-lived session state for the active task, curated long-term memory for durable preferences, and deterministic compaction so context windows stay sharp.

## The Concept

### Short-Term Sessions vs. Long-Term Memory

Section 3.1 of the Professional Agentic Architect exam guide covers configuring **sessions and memory** using managed Google Cloud services:

```mermaid
flowchart TB
    T["Active Turn"] --> S["Short-Term Session State<br/>(Agent Platform Sessions / Redis)"]
    S --> C["Context Compaction<br/>(summarize turns, keep tool IDs)"]
    S --> M["Long-Term Memory<br/>(Memory Bank / Firestore)"]
    M --> P["Tenant + User Scope Filter<br/>+ TTL Retention"]
    P --> T
```

Match each storage tier to its workload:

1. **Gemini Enterprise Agent Platform Sessions**: Managed turn history, event logs, and working state scoped to a session ID and user ID, integrated directly with ADK and Agent Runtime.
2. **Memory Bank**: Managed long-term memory that extracts, consolidates, and retrieves durable user facts and preferences across sessions without replaying full transcripts.
3. **Memorystore for Redis**: Sub-millisecond ephemeral cache for high-throughput rate limits, tool-call deduplication, idempotency keys, and hot working state with strict TTL expiration.
4. **Firestore**: Strongly consistent, document-oriented persistence for structured workflow checkpoints, approval records, and auditable tenant-scoped state.

### Tenant Isolation, Compaction, and Privacy Boundaries

Three invariants keep state safe in production:

- **Composite tenant-user keys**: Every session and memory lookup must bind both `tenant_id` and `user_id` from verified authentication claims, never from untrusted prompt text.
- **Bounded context compaction**: Summarize old conversational turns past a token threshold, but preserve structured references (order IDs, ticket numbers, verified tool statuses) so compaction never causes hallucinations.
- **Explicit TTL and PII scrubbing**: Ephemeral caches and sessions must declare expiration TTLs; regulated PII (payment card numbers, SSNs) must be scrubbed before promotion to long-term Memory Bank entries.

## Interactive Lab

```figure
google-27-session-memory
```

Select different state workloads above to compare short-term session stores, Memory Bank consolidation, Memorystore caching, and Firestore checkpoints.

## Practice Lab

Configure a session-and-memory policy for a multi-tenant B2B support agent that uses managed Sessions for turn history, Memory Bank for cross-session preferences, Memorystore for idempotency keys, and Firestore for approval checkpoints, while enforcing tenant isolation, compaction thresholds, and PII scrubbing.

## Shipped Artifact

The filled [`outputs/session-memory-policy.json`](../outputs/session-memory-policy.json) declares each memory tier, its Google Cloud backing store, tenant-scoping keys, TTL windows, compaction rules, and PII promotion filters.

## Verify It

Run the session-and-memory policy validator and unit tests:

```bash
cd certifications/google/lessons/27-state-and-sessions
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove `tenant_id` from a tier's scope keys or disable `scrub_pii_before_memory_promotion` and verify the policy fails validation.

## Capstone Connection

The Lesson 38 capstone wires ADK session state and Memory Bank scoping into the deployed agent runtime so multi-turn incident investigations stay bounded and tenant-isolated.

## Exam Decision Patterns

- Choose **Gemini Enterprise Agent Platform Sessions** for managed per-conversation ADK turn history and event state.
- Choose **Memory Bank** when the agent needs cross-session personalization or durable facts extracted from past interactions.
- Choose **Memorystore for Redis** for sub-millisecond ephemeral locks, rate counters, or idempotency keys with automatic TTL expiration.
- Choose **Firestore** for auditable, queryable structured workflow checkpoints or multi-step approval state.
- Always derive **tenant and user scope keys** from verified auth tokens, never from model-generated parameters.

## Common Traps

### Stuffing Raw Tool Payloads Into Conversation History

Keeping full API dumps in every turn inflates prompt tokens and degrades recall; store compact structured facts and reference artifact URIs instead.

### Promoting Unredacted PII Into Long-Term Memory

Saving raw credentials, payment numbers, or sensitive customer records in Memory Bank violates data minimization and retention policies.

### Relying on Session ID Alone for Multi-Tenant Isolation

If a session lookup skips `tenant_id` verification, a guessed or misrouted session ID can expose another organization's conversation state.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Memory Bank | Long-term memory | Managed Gemini Enterprise Agent Platform service that extracts and retrieves cross-session user facts |
| Session State | Chat history | Scoped short-term events and working variables for a single active conversation |
| Context Compaction | History trimming | Summarizing older turns past a token budget while preserving structured entity IDs and verified tool outcomes |
| Memorystore for Redis | Fast cache | Managed in-memory store for low-latency ephemeral state, locks, and TTL-bounded idempotency keys |
| Tenant Isolation | Data separation | Enforcing verified `tenant_id` and `user_id` predicates on every session and memory read or write |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 3.1: Configuring sessions and memory)
- [Vertex AI name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes)
- Optional deep dive: `certifications/claude/lessons/19-context-engineering-and-compaction`
