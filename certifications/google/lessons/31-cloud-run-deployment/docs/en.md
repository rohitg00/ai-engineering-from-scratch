# Deploying Custom Agents and MCP Servers on Cloud Run

> Run custom containerized agents and standalone MCP servers on Cloud Run with bounded concurrency, VPC egress, Secret Manager, and revision traffic splitting.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Deploying Agents on Agent Runtime](../../30-agent-runtime-deployment/docs/en.md)
**Time:** ~120 minutes

## Learning Objectives

- Decide when Cloud Run is the optimal runtime over Agent Runtime and GKE for custom agents and MCP tool servers
- Configure Cloud Run concurrency, min/max instances, timeouts, and CPU allocation for streaming LLM and MCP workloads
- Secure Cloud Run services with least-privilege service accounts, Secret Manager bindings, IAM invoker checks, and private VPC egress
- Implement progressive delivery using Cloud Run revision traffic splitting and automated rollback triggers
- Validate a Cloud Run deployment specification for cold-start mitigation, secret hygiene, network isolation, and canary safety

## The Problem

A platform team deploys a custom TypeScript MCP server and a polyglot agent gateway to Cloud Run using default settings: `--allow-unauthenticated`, `min-instances=0`, `concurrency=80` on a single vCPU, database credentials baked into plaintext environment variables, and 100% traffic cutover on every deploy. Under peak load, cold starts breach the 2-second interactive SLO, concurrent streaming tool calls exhaust memory, and an unauthenticated endpoint exposes internal CRM tools to the public internet.

Cloud Run is an ideal serverless host for **custom containerized agents and standalone MCP servers** - provided concurrency, IAM invoker controls, Secret Manager bindings, and canary traffic splits are configured explicitly.

## The Concept

### Configuring Cloud Run for Agentic and MCP Workloads

Section 4.2 of the Professional Agentic Architect exam guide covers deploying agents and tools on **Cloud Run** alongside **Agent Runtime** and **GKE**:

```mermaid
flowchart LR
    C["Agent Runtime /<br/>A2A Caller"] --> IAM["Cloud Run IAM Invoker<br/>(no public unauth)"]
    IAM --> R1["Revision v12<br/>(90% traffic)"]
    IAM --> R2["Revision v13 Canary<br/>(10% traffic)"]
    R1 --> SM["Secret Manager<br/>(runtime mount)"]
    R2 --> SM
    R1 --> VPC["Direct VPC Egress<br/>(Cloud SQL / Memorystore)"]
    R2 --> VPC
```

Five production invariants for Cloud Run agent and MCP services:

1. **Authentication and least-privilege identity**: Set `allow_unauthenticated: false`, require Cloud Run IAM invoker (`roles/run.invoker`) for calling Agent Identities, and bind a dedicated least-privilege service account.
2. **Cold-start and concurrency tuning**: Set `min_instances >= 1` for latency-sensitive interactive agents and MCP gateways; bound `max_instances` to protect downstream databases and LLM quotas; tune `concurrency` to match streaming/CPU profiles rather than leaving high defaults blindly.
3. **Secret Manager instead of plaintext env vars**: Mount API keys, OAuth client secrets, and DB credentials from **Secret Manager** with pinned or managed secret versions, never committed in YAML or plaintext environment variables.
4. **Private VPC egress**: Route calls to Cloud SQL, Memorystore for Redis, or internal ERPs through **Direct VPC egress** with egress restricted to private ranges or approved gateways.
5. **Revision traffic splitting**: Roll out new prompts, tool contracts, or container images to a 5-10% canary revision first, verify latency and error metrics in Cloud Monitoring, and route 100% back to the prior revision if SLOs breach.

## Interactive Lab

```figure
google-31-cloud-run-scale
```

Adjust the Cloud Run concurrency, min-instances, and traffic-split parameters above to see how cold starts, tail latency, and blast radius respond.

## Practice Lab

Author a Cloud Run deployment specification for a production MCP server (`mcp-incident-tools`) serving an ADK agent on Agent Runtime, with authenticated invocation, min/max instance bounds, Secret Manager bindings, Direct VPC egress, and a 10% canary traffic split.

## Shipped Artifact

The filled [`outputs/cloud-run-service-spec.json`](../outputs/cloud-run-service-spec.json) defines the Cloud Run service configuration, IAM invoker policy, scaling bounds, Secret Manager mounts, VPC egress mode, and canary traffic split.

## Verify It

Run the Cloud Run specification validator and unit tests:

```bash
cd certifications/google/lessons/31-cloud-run-deployment
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Flip `allow_unauthenticated` to `true` or set `min_instances` to `0` on a latency-sensitive service and confirm the validator blocks the manifest.

## Capstone Connection

The Lesson 38 capstone pairs an ADK orchestrator with a Cloud Run MCP server validated against these exact authentication, scaling, and secret-management checks.

## Exam Decision Patterns

- Choose **Cloud Run** for **standalone MCP servers**, custom HTTP/gRPC gateways, and polyglot agent containers that benefit from serverless scaling and revision traffic splitting.
- Require **Cloud Run IAM authentication (`roles/run.invoker`)** for internal agent-to-MCP traffic instead of `--allow-unauthenticated`.
- Set **`min_instances >= 1`** for interactive latency-sensitive agents to eliminate cold starts, while bounding **`max_instances`** to protect downstream quotas.
- Store credentials in **Secret Manager** and connect to private Cloud SQL or Memorystore endpoints over **Direct VPC egress**.

## Common Traps

### Leaving `--allow-unauthenticated` Enabled on Internal MCP Servers

An unauthenticated Cloud Run URL exposes internal enterprise tools to the public internet even if the URL is not published.

### Baking Secrets Into Plaintext Environment Variables

Plaintext env vars appear in revision metadata and deployment logs; mount secrets from Secret Manager instead.

### Cutting Over 100% of Traffic Without a Canary Revision

A broken MCP schema or prompt regression hits every user immediately when traffic splitting is skipped.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Cloud Run | Serverless containers | Fully managed Google Cloud container platform supporting autoscaling, IAM invocation, and revision traffic splitting |
| `min_instances` | Warm instances | Minimum idle container instances kept warm to eliminate cold-start latency spikes |
| Direct VPC Egress | Private network link | Cloud Run networking mode routing outbound traffic directly into a VPC subnet without a separate connector VM |
| Secret Manager | Secret vault | Managed Google Cloud service for versioned, IAM-controlled storage and injection of runtime secrets |
| Revision Traffic Split | Canary rollout | Routing a bounded percentage of requests to a new immutable Cloud Run revision before full promotion |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 4.2: Deploying and operating agentic systems)
- [Cloud Run documentation](https://cloud.google.com/run/docs)
- Optional deep dive: `certifications/mcpa/lessons/10-transport-security-and-deployment`
