# Agent Identity, IAM Least Privilege, and Policy Boundaries

> Confine every agent to a dedicated Agent Identity, least-privilege IAM roles, Principal Access Boundary policies, and VPC Service Controls.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Latency, Cost, Context Caching, and Rollout Controls](../../34-latency-cost-and-rollout-controls/docs/en.md)
**Time:** ~125 minutes

## Learning Objectives

- Assign dedicated **Agent Identity** principals with least-privilege IAM roles rather than shared developer accounts or default service accounts
- Enforce **Principal Access Boundary (PAB)** policies to cap the maximum set of Google Cloud resources an agent principal can ever reach
- Configure **VPC Service Controls (VPC-SC)** perimeters to prevent data exfiltration from BigQuery, Cloud Storage, and Gemini Enterprise Agent Platform
- Prevent confused-deputy attacks by intersecting user caller permissions with the agent's own least-privilege role
- Validate an agent security boundary manifest for identity separation, PAB attachment, VPC-SC coverage, and zero wildcard IAM roles

## The Problem

A finance-reporting agent runs under a shared project-level `roles/editor` service account. A junior analyst with read-only access to the `eu-sales` dataset asks the agent to summarize `global-payroll` - and because the agent queries BigQuery using its own broad service account without intersecting the caller's permissions, it leaks executive compensation records. Worse, a misconfigured IAM binding accidentally grants that service account access to a second project outside the regulated finance perimeter.

Section 5.1 of the Professional Agentic Architect exam guide centers on **securing agent identities and access boundaries** using **Agent Identity**, **IAM least privilege**, **Principal Access Boundary (PAB)**, and **VPC Service Controls (VPC-SC)**.

## The Concept

### Defense-in-Depth Identity and Perimeter Controls

```mermaid
flowchart LR
    U["Authenticated User<br/>(narrow claims)"] --> A["Agent Identity<br/>(least-privilege IAM)"]
    A --> I["Caller + Agent<br/>Permission Intersection"]
    I --> PAB["Principal Access Boundary<br/>(max reachable resources)"]
    PAB --> VPC["VPC Service Controls<br/>(anti-exfiltration perimeter)"]
    VPC --> D["BigQuery / Cloud Storage /<br/>Agent Search"]
```

Four Google Cloud controls work together:

1. **Dedicated Agent Identity + IAM least privilege**: Each agent gets its own identity with narrow custom or predefined roles (for example, `roles/bigquery.dataViewer` on one specific dataset) - never `roles/owner`, `roles/editor`, or `*` wildcards.
2. **Confused-deputy defense (permission intersection)**: For user-delegated queries, enforce the **intersection** of the calling user's identity and the agent's permissions (via OAuth delegation or query-time ACL filters) so an agent never amplifies a caller's privileges.
3. **Principal Access Boundary (PAB)**: Even if someone mistakenly grants an agent principal a role on an unrelated project, a **PAB policy** caps the exact resource set (projects/folders) that principal is allowed to access.
4. **VPC Service Controls (VPC-SC)**: Places a service perimeter around sensitive Google Cloud APIs (BigQuery, Cloud Storage, Gemini Enterprise Agent Platform) so data cannot be exfiltrated to external projects or unauthorized networks even with valid credentials.

## Interactive Lab

```figure
google-35-identity-pab
```

Toggle identity hygiene, PAB enforcement, and VPC-SC perimeter status above to see how each boundary blocks confused-deputy and exfiltration paths.

## Practice Lab

Author an identity-and-boundary security manifest for a regulated finance agent that binds a dedicated Agent Identity, rejects primitive wildcard roles, enforces caller-agent permission intersection, attaches a Principal Access Boundary policy, and protects sensitive services inside a VPC Service Controls perimeter.

## Shipped Artifact

The filled [`outputs/identity-boundary-policy.json`](../outputs/identity-boundary-policy.json) declares the Agent Identity, narrow resource-scoped IAM bindings, PAB policy binding, VPC-SC protected services, and confused-deputy intersection settings.

## Verify It

Run the identity-and-boundary policy validator and unit tests:

```bash
cd certifications/google/lessons/35-agent-identity-and-policy-boundaries
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Add `roles/editor` to `iam_roles` or disable `pab_policy.enforced` and confirm the validator blocks deployment.

## Capstone Connection

The Lesson 38 capstone applies this exact Agent Identity, PAB, and VPC-SC checklist to its deployed ADK agent and MCP server.

## Exam Decision Patterns

- Use **Principal Access Boundary (PAB)** when you need a hard ceiling limiting which Google Cloud projects or folders an Agent Identity can access, even if future IAM bindings are misconfigured.
- Use **VPC Service Controls (VPC-SC)** to prevent **data exfiltration** across project boundaries from BigQuery, Cloud Storage, and Gemini Enterprise Agent Platform APIs.
- Prevent **confused-deputy escalation** by enforcing the **intersection** of caller permissions and agent permissions - never running user requests solely under a broad service account.
- Ban primitive roles (`roles/owner`, `roles/editor`) and shared human credentials on all production agents.

## Common Traps

### Relying Only on IAM Allow Policies Without PAB

A single accidental `roles/viewer` grant on another project exposes that project unless a Principal Access Boundary caps the principal's reachable resources.

### Confusing VPC Firewalls With VPC Service Controls

VPC firewall rules control VM/pod network packets; **VPC Service Controls** enforce API-level data perimeters across managed Google Cloud services like BigQuery and Cloud Storage.

### Running User-Delegated Tool Calls Under a Shared Admin Service Account

If the backend checks only the agent's service account, a low-privilege user can ask the agent to read restricted records - a classic confused-deputy vulnerability.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Principal Access Boundary (PAB) | Access ceiling | IAM policy that restricts the maximum set of Google Cloud resources a principal can access regardless of allow bindings |
| VPC Service Controls (VPC-SC) | Data perimeter | Service-level security perimeter blocking unauthorized data exfiltration across Google Cloud APIs |
| Confused Deputy | Privilege escalation | Attack where a low-privilege caller tricks a higher-privilege agent into accessing unauthorized data or actions |
| Agent Identity | Agent principal | Dedicated, least-privilege IAM identity bound to an individual agent for scoped access and audit trails |
| Permission Intersection | Dual authorization | Requiring both the calling user and the agent principal to hold authorization before accessing a resource |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 5.1: Securing agentic systems and identities)
- [Principal Access Boundary overview](https://cloud.google.com/iam/docs/principal-access-boundary-policies)
- [VPC Service Controls overview](https://cloud.google.com/vpc-service-controls/docs/overview)
- Optional deep dive: `certifications/claude/lessons/25-security-and-least-privilege`
