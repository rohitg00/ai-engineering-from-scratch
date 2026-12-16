# Deploying Agents on Agent Runtime

> Choose Agent Runtime (formerly Vertex AI Agent Engine) when you want managed scaling, sessions, tracing, and framework-native ADK deployment.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Custom Agent Development With ADK and Model Selection](../../26-adk-agent-development/docs/en.md), [Sessions, Memory Bank, and Context Management](../../27-state-and-sessions/docs/en.md)
**Time:** ~120 minutes

## Learning Objectives

- Select the optimal Google Cloud deployment runtime among Agent Runtime (formerly Vertex AI Agent Engine), Cloud Run, and GKE
- Package an ADK agent for Agent Runtime with pinned dependencies, managed Sessions, Memory Bank, and Cloud Trace instrumentation
- Design environment promotion (dev, staging, prod) with evaluation gates and rollback targets
- Apply IAM least privilege, VPC Service Controls compatibility, and Agent Registry registration to deployed Agent Runtime services
- Validate an Agent Runtime deployment manifest for runtime fit, observability, security identity, and rollback readiness

## The Problem

A platform team has built a Python ADK agent that uses Gemini, managed Sessions, and Memory Bank. Before launch, engineers debate three options: stand up a custom GKE cluster with hand-rolled autoscaling and tracing sidecars, write a FastAPI wrapper on Cloud Run, or deploy directly to **Agent Runtime** (formerly **Vertex AI Agent Engine**). Choosing GKE adds weeks of cluster operations they do not need; deploying without pinned requirements, an evaluation gate, or a rollback revision risks breaking production on the first prompt update.

Selecting the right deployment runtime is a core Section 4.2 architectural decision on the Professional Agentic Architect exam.

## The Concept

### Comparing Google Cloud Agent Runtimes

| Runtime | Best fit | Operational burden | Key strengths |
|---------|----------|--------------------|---------------|
| **Agent Runtime** (formerly Vertex AI Agent Engine) | ADK and Python/framework agents needing managed sessions, Memory Bank, tracing, and auto-scaling | Lowest | Native ADK integration, managed Sessions & Memory Bank, built-in Cloud Trace/Logging, Agent Identity |
| **Cloud Run** | Custom HTTP/gRPC agent services, standalone MCP servers, polyglot runtimes, custom container middleware | Low | Scale-to-zero or min-instances, custom containers, revision traffic splitting, VPC egress |
| **GKE** | GPU-backed self-hosted OSS models, isolated coding-agent sandboxes, long-running stateful or custom networking workloads | High | Full Kubernetes control, GPU node pools, gVisor/Sandbox pods, custom sidecars |

```mermaid
flowchart TB
    Q1{"Need GPU self-hosted OSS<br/>or custom K8s sandboxes?"}
    Q1 -->|Yes| GKE["GKE"]
    Q1 -->|No| Q2{"Need custom polyglot container<br/>or standalone MCP server?"}
    Q2 -->|Yes| CR["Cloud Run"]
    Q2 -->|No| AR["Agent Runtime<br/>(formerly Agent Engine)"]
```

### Production Packaging on Agent Runtime

A production-ready Agent Runtime deployment enforces five invariants:

1. **Pinned dependencies and immutable build artifact**: Lock ADK and Python package versions so staging and production execute identical code.
2. **Dedicated Agent Identity**: Run the deployed agent with its own least-privilege identity, never a human developer's credentials or the default Compute Engine service account.
3. **Managed Sessions, Memory Bank, and OpenTelemetry tracing**: Enable Cloud Trace and structured Cloud Logging so every tool call and model turn is observable from day one.
4. **Evaluation gate before production promotion**: Run automated quality and safety evals in staging before shifting production traffic.
5. **Verified rollback target**: Record the previous known-good version ID and automated rollback trigger on error-rate or latency spikes.

## Interactive Lab

```figure
google-30-runtime-choice
```

Toggle the workload constraints above to compare when Agent Runtime, Cloud Run, or GKE is the right deployment target.

## Practice Lab

Create an Agent Runtime deployment manifest for an ADK incident-triage agent that pins dependencies, enables managed Sessions and Cloud Trace, binds a dedicated Agent Identity, registers in Agent Registry, and defines staging-to-production promotion gates with a rollback target.

## Shipped Artifact

The filled [`outputs/agent-runtime-deploy.json`](../outputs/agent-runtime-deploy.json) declares the runtime selection rationale, pinned dependency lock, Agent Identity, observability hooks, staging evaluation gate, and rollback configuration.

## Verify It

Run the Agent Runtime deployment validator and unit tests:

```bash
cd certifications/google/lessons/30-agent-runtime-deployment
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove `previous_stable_version` or disable `staging_eval_gate_passed` and confirm the deployment validator blocks the release.

## Capstone Connection

The Lesson 38 capstone pairs this Agent Runtime deployment checklist with a Cloud Run MCP tool server so the whole architecture reflects real Google Cloud production topology.

## Exam Decision Patterns

- Choose **Agent Runtime (formerly Vertex AI Agent Engine)** for ADK agents when you want managed scaling, native Sessions/Memory Bank, and built-in observability with minimal infrastructure toil.
- Choose **Cloud Run** for custom containerized web APIs, non-Python runtimes, or standalone MCP servers with fine-grained revision traffic splitting.
- Choose **GKE** when workloads require GPU node pools for self-hosted OSS models, gVisor coding sandboxes, or custom Kubernetes networking.
- Never promote a new agent version straight to production without **pinned dependencies**, a **staging evaluation gate**, and a **known-good rollback version**.

## Common Traps

### Provisioning GKE for a Standard ADK Agent

Running Kubernetes clusters for a stateless ADK + Gemini agent adds unnecessary cluster-upgrade, node-scaling, and observability maintenance.

### Deploying With the Default Compute Service Account

Default service accounts carry broad Editor-like permissions; always bind a dedicated least-privilege Agent Identity or custom service account.

### Skipping Dependency Pinning

Unpinned `requirements.txt` installs can silently pull breaking SDK updates between staging and production deployments.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Agent Runtime | Managed agent host | Managed Gemini Enterprise Agent Platform runtime (formerly Vertex AI Agent Engine) for deploying and scaling agents |
| Staging Eval Gate | Quality gate | Automated evaluation suite that must pass in staging before promoting an agent revision to production |
| Rollback Target | Safe prior version | Immutable previous version ID ready to receive traffic immediately if error or latency SLOs breach |
| Agent Identity | Agent principal | Dedicated, least-privilege IAM principal assigned to a deployed agent for auditable resource access |
| Cloud Trace | Distributed tracing | Managed Google Cloud tracing backend capturing end-to-end latency across prompts, tools, and subagents |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 4.2: Deploying and operating agentic systems)
- [Vertex AI name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes) (Agent Engine -> Agent Runtime)
- Optional deep dive: `certifications/claude/lessons/27-production-deployment-and-scaling`
