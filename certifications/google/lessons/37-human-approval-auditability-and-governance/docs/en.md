# Human Approval, Cloud Audit Logs, and Agent Governance

> Gate high-impact actions with human approval, capture immutable Cloud Audit Logs, and govern agent lifecycles through Agent Registry and kill switches.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Model Armor, Prompt Injection Defense, and Data Boundaries](../../36-secrets-prompt-injection-and-data-boundaries/docs/en.md)
**Time:** ~120 minutes

## Learning Objectives

- Classify agent actions by blast radius and enforce **human-in-the-loop (HITL)** approval gates for irreversible or high-value mutations
- Capture immutable **Cloud Audit Logs** (Admin Activity + Data Access) and structured decision trails linking user, agent identity, tool arguments, and approver
- Govern agent and MCP server lifecycles in **Agent Registry** (review, versioning, ownership, deprecation, and emergency kill switch)
- Implement compliance retention policies and incident kill switches that can halt a misbehaving agent in seconds
- Validate an enterprise agent governance policy for HITL thresholds, audit completeness, registry ownership, and kill-switch readiness

## The Problem

An operations team deploys twelve autonomous agents across finance, HR, and infrastructure. When an automated agent accidentally deletes a staging database replica, nobody knows who owns the agent, which user initiated the chain, whether a human approved the deletion, or how to disable the agent across projects without deleting the whole Cloud Run service manually.

Section 5.2 of the Professional Agentic Architect exam guide focuses on **governance, compliance, human-in-the-loop approvals, auditability, and operational kill switches**.

## The Concept

### Tiered Autonomy, Immutable Audit Trails, and Kill Switches

```mermaid
flowchart LR
    A["Proposed Agent Action"] --> C{"Risk Tier?"}
    C -->|Read-only| EX["Execute + Data Access Log"]
    C -->|Reversible Low Risk| CB["Deterministic Policy Check<br/>+ Execute + Audit Log"]
    C -->|High Impact / Irreversible| HITL["Human Approval Gate<br/>(approver_id + expiry)"]
    HITL -->|Approved| EX2["Execute + Immutable<br/>Cloud Audit Log"]
    HITL -->|Denied / Expired| RJ["Block + Log Denial"]
```

Enterprise governance rests on four pillars:

1. **Risk-tiered human-in-the-loop (HITL) approvals**: Read-only queries run autonomously; reversible low-impact actions run under deterministic spend/rate limits; irreversible or high-impact mutations (deletions, external financial transfers, IAM changes) require explicit human approval bound to the exact action payload hash and a short expiration TTL.
2. **Immutable Cloud Audit Logs and decision trails**: Enable both **Admin Activity** and **Data Access** audit logs, exported to a locked retention sink (Cloud Storage with Bucket Lock or BigQuery), recording `trace_id`, `caller_id`, `agent_identity`, `tool_name`, `payload_hash`, and `approver_id`.
3. **Agent Registry lifecycle governance**: Every production agent and MCP server must have a named owner team, review date, version tag, and risk classification in **Agent Registry**.
4. **Emergency kill switch**: Maintain a centralized feature flag or IAM deny / Agent Registry disable switch that halts an agent's mutating tools within seconds without waiting for a full code redeploy.

## Interactive Lab

```figure
google-37-governance-audit
```

Step through the governance lifecycle above to inspect risk classification, HITL approval payload binding, immutable audit logging, and emergency kill-switch execution.

## Practice Lab

Create an enterprise governance-and-audit policy for an operations agent covering risk-tiered HITL approval rules, payload-hash binding, Cloud Audit Logs export with retention lock, Agent Registry ownership metadata, and a verified emergency kill switch.

## Shipped Artifact

The filled [`outputs/governance-audit-policy.json`](../outputs/governance-audit-policy.json) declares the action risk tiers, HITL approval requirements, immutable Cloud Audit Log retention settings, Agent Registry ownership fields, and emergency kill-switch SLA.

## Verify It

Run the governance-and-audit validator and unit tests:

```bash
cd certifications/google/lessons/37-human-approval-auditability-and-governance
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove `payload_hash_bound` from HITL approvals or disable `audit_logs.retention_lock_enabled` and confirm the validator blocks compliance sign-off.

## Capstone Connection

The Lesson 38 capstone integrates HITL approval checks, immutable audit trail records, and kill-switch readiness into the final production sign-off bundle.

## Exam Decision Patterns

- Require **human-in-the-loop (HITL) approval** bound to an exact **payload hash and expiration TTL** for irreversible or high-impact mutations (deletions, financial payouts, IAM edits).
- Enable **Cloud Audit Logs (Admin Activity + Data Access)** exported to a **retention-locked sink** for tamper-evident compliance trails.
- Track ownership, version, risk tier, and review dates for every agent and MCP server in **Agent Registry**.
- Provide a **centralized kill switch** (feature flag, registry disable, or IAM deny policy) that halts mutating actions immediately without a code redeploy.

## Common Traps

### Approving a Generic Intent Instead of the Exact Payload Hash

If a human approves "issue refund" without binding the approval to the exact amount and recipient hash, a mutated or replayed tool call can abuse the approval.

### Relying Only on Admin Activity Logs

Admin Activity logs do not record read/data operations; enable **Data Access audit logs** on sensitive services to track what data an agent read.

### Requiring a Full CI/CD Redeploy to Stop a Misbehaving Agent

Incident response needs a sub-minute kill switch via Agent Registry or IAM deny - waiting 15 minutes for a build pipeline amplifies damage.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| HITL Approval Gate | Human sign-off | Deterministic pause requiring a verified human approver to sign off on an exact payload hash before execution |
| Cloud Audit Logs | Compliance logs | Google Cloud immutable logs capturing Admin Activity, Data Access, System Event, and Policy Denied events |
| Retention Lock | WORM storage | Cloud Storage Bucket Lock preventing deletion or modification of exported audit logs during the retention period |
| Kill Switch | Emergency stop | Centralized runtime or IAM control that immediately disables an agent's mutating capabilities |
| Agent Registry Governance | Catalog ownership | Tracking owner team, risk tier, version, and approval status for every enterprise agent and MCP server |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 5.2: Governance, auditability, and human-in-the-loop controls)
- [Cloud Audit Logs overview](https://cloud.google.com/logging/docs/audit)
- Optional deep dive: `certifications/claude/lessons/28-governance-auditability-and-human-approval`
