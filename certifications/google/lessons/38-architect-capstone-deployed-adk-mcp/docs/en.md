# Architect Capstone: Deployed ADK Agent With Governed MCP

> Assemble an end-to-end Google Cloud agentic architecture combining ADK orchestration, governed MCP tools on Cloud Run, Agent Runtime deployment, Gen AI Evaluation, Cloud Trace, Model Armor, Agent Identity, and HITL governance.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Human Approval, Cloud Audit Logs, and Agent Governance](../../37-human-approval-auditability-and-governance/docs/en.md)
**Time:** ~180 minutes

## Learning Objectives

- Synthesize all five Professional Agentic Architect exam domains into one coherent, production-ready Google Cloud architecture
- Wire an ADK orchestrator deployed on Agent Runtime to a Cloud Run MCP server and Agent Search retrieval layer
- Enforce end-to-end security boundaries: dedicated Agent Identity, Principal Access Boundary, VPC Service Controls, Model Armor, Cloud DLP, and Secret Manager
- Verify quality and operational resilience with trajectory evaluations, Cloud Trace correlation, context caching, and canary auto-rollback
- Audit a complete production sign-off bundle with deterministic Python gates before go-live

## The Problem

Individual architectural patterns - ADK callbacks, MCP strict schemas, Memory Bank scoping, Agent Runtime deployment, Gen AI Evaluation Service, Model Armor, PAB, and HITL approvals - are easy to pass in isolation and easy to drop when systems integrate. Production incidents almost always happen at the **seams**: an ADK agent passes a trace header that the Cloud Run MCP server drops, a Model Armor template screens user input but forgets retrieved runbooks, or a mutating tool ships with strict schemas but no human approval gate or kill switch.

This capstone unites every layer of the Professional Agentic Architect track into a single **credential-free, verifiable architecture release bundle** for an enterprise **Incident Response & Remediation Agent** on Google Cloud.

## The Concept

### End-to-End Google Cloud Agentic Architecture

```mermaid
flowchart TB
    U["SRE User<br/>(OAuth 2.0 + tenant_id)"] --> MA1["Model Armor + Cloud DLP<br/>(Ingress)"]
    MA1 --> AR["ADK Orchestrator<br/>(Agent Runtime)"]
    AR --> MEM["Sessions + Memory Bank<br/>(tenant + user scoped)"]
    AR --> RET["Agent Search + GCS URIs<br/>(query-time ACLs + provenance)"]
    AR --> MCP["Governed MCP Server<br/>(Cloud Run, IAM invoker, Direct VPC)"]
    AR --> A2A["Remote Specialist<br/>(A2A + Agent Card)"]
    RET --> MA2["Model Armor<br/>(Indirect Injection Screen)"]
    MA2 --> AR
    MCP --> HITL["HITL Approval +<br/>Immutable Audit Logs"]
    AR --> OBS["Cloud Trace + Cloud Monitoring<br/>+ Gen AI Eval Gate"]
    AR --> SEC["Agent Identity + PAB + VPC-SC<br/>+ Kill Switch"]
```

To pass the capstone readiness gate, all five exam domains must align simultaneously:

1. **Low-code & Enterprise Data (Domain 1)**: Managed grounding via Agent Search with query-time ACLs, multimodal Cloud Storage URIs with provenance, and Agent Registry registration.
2. **Coding Agents & Reusable Skills (Domain 2)**: Scoped sandboxed CI checks, concise repository rules, and versioned Skill Registry entries for runbook procedures.
3. **Custom Agents, ADK, MCP & A2A (Domain 3)**: ADK workflow + `before_tool_callback`, tiered model routing (Flash triage + Pro planner), tenant-isolated Sessions & Memory Bank, strict MCP schemas with idempotency keys, and A2A `input-required` support.
4. **Evaluation, Observability & Deployment (Domain 4)**: Agent Runtime for ADK + Cloud Run (authenticated, `min_instances >= 1`, Secret Manager, canary split) for MCP, 100% safety invariant pass in Gen AI Evaluation Service, OpenTelemetry Cloud Trace propagation, context caching, and auto-rollback.
5. **Security & Governance (Domain 5)**: Dedicated Agent Identity, Principal Access Boundary, VPC Service Controls, Model Armor on both user prompts and retrieved outputs, Cloud DLP, CMEK, payload-bound HITL approvals, retention-locked Cloud Audit Logs, and a <= 60s kill switch.

## Interactive Lab

```figure
google-38-capstone-adk-mcp
```

Step through the five capstone readiness gates above to verify how architecture, runtime, evaluation, security, and governance sign-off lock together.

## Practice Lab

Audit and refine the complete architecture sign-off bundle for the **Enterprise Incident Response & Remediation Agent** so every cross-domain invariant - from ADK callbacks and MCP idempotency to Model Armor, PAB, Cloud Trace, and kill-switch SLA - passes deterministic verification with zero findings.

## Shipped Artifact

The filled [`outputs/capstone-release-bundle.json`](../outputs/capstone-release-bundle.json) captures the full cross-domain sign-off manifest across all five Professional Agentic Architect exam domains.

## Verify It

Run the end-to-end capstone readiness gate and unit tests:

```bash
cd certifications/google/lessons/38-architect-capstone-deployed-adk-mcp
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Break any single domain invariant - such as removing `pab_enforced`, disabling Model Armor on retrieved outputs, dropping `idempotency_key` on mutating MCP tools, or setting `safety_invariant_pass_rate` below `1.0` - and verify the capstone gate blocks go-live.

## Capstone Connection

This lesson is the capstone for the **Professional Agentic Architect** track. Passing its release gate confirms you can integrate all five exam domains into one defensible Google Cloud production architecture before taking the diagnostic and full mock exams.

## Exam Decision Patterns

- **Verify the seams, not just single services**: Ensure trace headers propagate from Agent Runtime to Cloud Run MCP, Model Armor screens both ingress and retrieved outputs, and caller permissions intersect with Agent Identity.
- **Pair managed platforms to their strengths**: Agent Runtime for ADK orchestration and managed Sessions/Memory Bank; Cloud Run for authenticated standalone MCP servers; GKE only when GPUs or custom sandboxes are required.
- **Gate every production release**: Require 100% deterministic safety/trajectory invariants, calibrated Gen AI Evaluation rubrics, canary traffic splitting, and automated rollback.
- **Keep humans and kill switches in control**: Payload-bound HITL approvals for irreversible mutations, retention-locked Cloud Audit Logs, and a sub-minute kill switch.

## Common Traps

### Securing the Agent While Leaving the MCP Server Public

Hardening Agent Runtime with PAB and Model Armor does nothing if the downstream Cloud Run MCP server still has `--allow-unauthenticated` enabled.

### Passing Unit Tests While Skipping Trajectory and Safety Evals

Green code unit tests do not verify that a prompt edit still invokes `verify_incident_scope` before calling a mutating remediation tool.

### Shipping Without an End-to-End Kill Switch

When a multi-agent system misbehaves across projects, operators need a centralized Agent Registry or IAM deny kill switch that activates within seconds.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Release Bundle | Go-live manifest | Single machine-verifiable architecture contract combining runtime, data, eval, security, and governance gates |
| Seam Failure | Integration bug | Security or reliability gap occurring at the handoff between two individually valid services (for example, ADK to MCP) |
| Cross-Domain Gate | Holistic sign-off | Deterministic audit verifying that all five exam domains pass simultaneously before production promotion |
| Trajectory + Safety Gate | Eval release bar | Requirement that 100% of safety invariants and >= 95% of tool trajectories pass in staging before rollout |
| Sub-Minute Kill Switch | Emergency cutoff | Centralized Agent Registry or IAM deny mechanism halting mutating agent actions in <= 60 seconds |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (All five exam sections)
- [Google Cloud Professional Agentic Architect page](https://cloud.google.com/learn/certification/agentic-architect)
- Optional deep dive: `certifications/claude/lessons/32-architect-professional-system-capstone`
