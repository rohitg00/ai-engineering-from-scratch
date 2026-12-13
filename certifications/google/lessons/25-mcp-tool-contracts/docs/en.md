# MCP Tool Contracts, Schemas, and Progressive Discovery

> An MCP server turns arbitrary enterprise capabilities into typed, auditable, least-privilege contracts.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Repository Instructions, Skills, Hooks, and Agents CLI](../24-repository-instructions-and-reusable-skills/)
**Time:** ~125 minutes

## Learning Objectives

- Design Model Context Protocol (MCP) tool schemas with strict input validation, structured outputs, and typed errors
- Register Google Cloud MCP servers and third-party SaaS MCP connectors in Agent Registry
- Apply progressive tool discovery to prevent capability bloat and improve model tool selection
- Enforce idempotency keys, read-only vs. mutating annotations, and OAuth 2.0 scopes at the MCP boundary
- Validate an MCP server tool catalog for schema strictness, error taxonomy, and permission scoping

## The Problem

A platform team exposes 68 internal microservice endpoints as MCP tools on a single remote server so every ADK agent and Antigravity session can "reach anything." Most tools accept an unstructured `payload: str` argument, return raw HTTP stack traces on failure, and mix read-only lookups with destructive write actions under one shared OAuth token.

In production, Gemini frequently picks the wrong tool from the 68-item list, passes malformed dates that trigger opaque 500 errors, and retries a timed-out `create_ticket` call three times because the server lacks idempotency keys. Worse, a read-only triage agent accidentally invokes `close_incident` because the MCP server did not split read and write scopes.

Model Context Protocol standardizes how agents discover and invoke capabilities, but reliability and safety still depend on disciplined **tool contracts**, **progressive discovery**, and **least-privilege server boundaries**.

## The Concept

### Anatomy of a Production MCP Tool Contract

Sections 2.1, 3.2, and 3.3 of the Professional Agentic Architect exam guide emphasize **Model Context Protocol (MCP) servers**, **Google Cloud MCP servers**, and **Agent Registry** as the standard integration layer connecting agents to managed databases, internal APIs, and third-party SaaS tools.

```mermaid
flowchart LR
    H["Host / ADK Agent<br/>(or Antigravity)"] --> R["Agent Registry<br/>(scoped server discovery)"]
    R --> G["Agent Gateway<br/>(OAuth 2.0 + policy + audit)"]
    G --> M["MCP Server<br/>(typed JSON Schema + structured errors)"]
    M --> S["Google Cloud / SaaS Backend<br/>(BigQuery, Cloud SQL, Ticketing)"]
```

Every production MCP tool should enforce five contract invariants:

1. **Strict JSON Schema inputs**: Explicit parameter types, enums, regex/format constraints, required fields, and `additionalProperties: false`. Reject invalid payloads at the server boundary before calling downstream backends.
2. **Structured outputs with provenance**: Return compact, machine-parseable JSON objects (`data`, `source_uri`, `fetched_at`, `truncated`) rather than megabyte raw logs that blow up the agent's context window.
3. **Typed, actionable errors**: Distinguish `validation_error` (fix arguments), `permission_denied` (do not retry; escalate), `not_found` (stop searching), `rate_limited` (retry with backoff), and `upstream_timeout` (bounded retry only if idempotent). Never leak internal stack traces or credentials.
4. **Side-effect annotations and idempotency**: Explicitly mark whether a tool is `read_only` or `mutating`. Every mutating tool must require an `idempotency_key` and explicit authorization scope (and human approval when high-impact).
5. **Progressive discovery**: Expose a small, role-scoped tool set (typically 5 to 15 tools) or a catalog search tool via **Agent Registry** instead of dumping dozens of unrelated schemas into every model call.

### Google Cloud MCP Servers and Third-Party Connectors

On Google Cloud, architects combine:

- **Google Cloud MCP servers**: Vetted servers for managed services (BigQuery, Cloud SQL, Firestore, Cloud Logging, Cloud Trace, Cloud Run) that apply IAM and Agent Identity consistently.
- **Custom and remote MCP servers**: Self-hosted servers (often deployed on Cloud Run behind Agent Gateway) wrapping proprietary APIs or third-party SaaS platforms with OAuth 2.0 token exchange and Principal Access Boundary (PAB) enforcement.
- **Agent Registry**: Central directory governing which MCP servers are approved for discovery by specific agents, environments, and teams.

## Interactive Lab

```figure
google-25-mcp-contract
```

Adjust the exposed tool count and request ambiguity sliders above to see how exposing all tools degrades selection accuracy compared to progressive discovery or a fixed workflow.

## Practice Lab

Author an MCP tool catalog for an incident-operations server registered in Agent Registry. Enforce strict JSON schemas (`additionalProperties: false`), bounded tool count, explicit `read_only` vs. `mutating` flags, mandatory `idempotency_key` on mutating tools, typed error codes, and least-privilege OAuth scopes.

## Shipped Artifact

The completed [`outputs/mcp-tool-catalog.json`](../outputs/mcp-tool-catalog.json) defines a governed four-tool MCP server catalog for incident triage and ticket creation with strict input schemas, idempotency requirements, OAuth 2.0 scopes, and structured error codes.

## Verify It

Run the MCP tool contract validator and tests locally:

```bash
cd certifications/google/lessons/25-mcp-tool-contracts
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove `idempotency_key` from the mutating tool or allow `additionalProperties: true` in a test copy and verify the validator flags the contract violation.

## Capstone Connection

In Lesson 38, you build and deploy a real credential-free MCP server contract consumed by your ADK agent, reusing this exact schema, idempotency, and structured-error design.

## Exam Decision Patterns

- Choose **MCP servers registered in Agent Registry** over bespoke per-agent HTTP wrappers when multiple agents or coding tools need governed access to databases, APIs, or SaaS tools.
- Use **progressive discovery** and role-scoped MCP server splits (read-only vs. mutating) to prevent capability bloat and unintended writes.
- Require **idempotency keys** on mutating MCP tools so transient network retries never create duplicate tickets, charges, or deployments.
- Return **typed structured errors** so the agent knows whether to fix parameters, back off, or escalate rather than looping blindly.

## Common Traps

### Exposing Every Internal Endpoint as One Giant MCP Server

Dumping 50+ tools into one agent degrades tool-selection precision, inflates input token cost on every turn, and widens the security blast radius.

### Unstructured String Payloads and Raw Stack Traces

Passing `payload: string` defeats schema validation, while returning raw stack traces leaks internal hostnames and confuses the model's recovery loop.

### Retrying Non-Idempotent Mutations on Timeout

Without an idempotency key, an agent retrying a timed-out write call can silently execute the side effect twice.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| MCP server | Tool plugin | Standardized protocol server exposing typed tools, resources, and prompts to AI hosts and agents |
| Progressive discovery | Lazy tool loading | Revealing only a small relevant subset of tools per role or step instead of loading an entire catalog |
| Idempotency key | Request ID | Client-generated token guaranteeing that retrying a mutating tool call applies the side effect at most once |
| Structured error | Error JSON | Typed failure payload (`code`, `retryable`, `message`) that guides deterministic agent recovery |
| Agent Registry | MCP directory | Google Cloud catalog managing approved MCP servers, agents, and capability discovery |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Sections 2.1, 3.2, and 3.3)
- Optional deep dives: `certifications/mcpa/lessons/08-tool-schemas-and-structured-content` and `certifications/claude/lessons/11-mcp-server-design-and-integration`
