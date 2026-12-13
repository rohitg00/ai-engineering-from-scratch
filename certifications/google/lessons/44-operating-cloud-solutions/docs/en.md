# Operate and Troubleshoot Google Cloud Services

> Turn symptoms into a safe rollback, recovery, or escalation decision.

**Type:** Build
**Languages:** Python
**Prerequisites:** [41](../../41-compute-and-deployment/docs/en.md), [42](../../42-storage-and-data-solutions/docs/en.md), [43](../../43-networking-and-infrastructure-as-code/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Inspect compute inventory, rollout, and autoscaling signals
- Separate an application regression from a shared service incident
- Choose signals for data recovery and network troubleshooting
- Document a bounded rollback and collect evidence before broad changes

## The Concept

After a model release, users report slow answers and missing citations. Compare p95 latency and error rate by revision to isolate the rollout, then trace one synthetic request through retrieval and inference. HTTP 200 is not proof that an answer is grounded; track citation checks separately from infrastructure health.

On Compute Engine, inspect instances, snapshots, and images; use snapshots for disk recovery and images as reusable VM disk sources. Use Ops Agent for supported VM telemetry. On GKE, inspect nodes, Pods and Services, events, and Artifact Registry access. A Horizontal Pod Autoscaler changes replica counts, a Vertical Pod Autoscaler adjusts or recommends resource requests, and node autoscaling changes node capacity. For Cloud Run, compare error and latency rates by revision; if the canary regresses while the stable revision is healthy, route traffic back and preserve diagnostics. For a failing managed agent deployment, inspect the runtime job, service identity, and agent logs before retrying.

For data incidents, inspect BigQuery or Dataflow job state; compare lifecycle rules, backups, restore tests, and CMEK permissions. For connectivity, distinguish missing routes, DNS resolution, depleted subnet IPs, blocked firewall paths, and Cloud NAT port use. A change to one layer does not fix the others.

Use Cloud Monitoring for metrics and alerts and Cloud Logging for details, log-based metrics, and export routing. Use Managed Service for Prometheus with suitable workloads, Cloud Trace for request paths, and Personalized Service Health for events affecting your projects. Check incident scope and preserve evidence before changing permissions or rolling back unrelated services.

## Triage a service without changing the wrong layer

The support team reports errors after a release, but there are two competing explanations: one revision regressed, or both revisions are affected by a shared dependency. Compare request counts and error rates for comparable time windows and scope rates to revisions instead of using a service-wide aggregate. A new revision serving little traffic can have a high error rate from very few requests, and a healthy stable revision can hide it in the total. The simulator's minimum sample size and threshold are illustrative incident policy, not Google defaults.

### Build an evidence-first incident record

Record when the deployment occurred, which traffic weights changed, and the first time the symptom was observed. Use logs to establish what failed, Monitoring to measure the impact, and traces to test a slow downstream request hypothesis. Check whether the same issue appeared in unrelated revisions or projects. Personalized Service Health can identify a relevant provider incident, but a provider status signal alone does not prove the reported symptom has the same cause. Compare timing and scope before closing the investigation.

If the canary alone breaches the threshold, preserve diagnostics and return traffic to stable. Confirm the rollback changed the serving weights and measure whether the symptoms fall. If both revisions fail, examine shared dependencies and avoid repeatedly redeploying the same artifact as a debugging method. For a quiet canary with too few requests, continue a bounded sample or generate an authorized smoke workload; do not mistake lack of evidence for success.

### Apply the same reasoning to data and networking

For a cloud data job, inspect state, input, output, and rejected rows before rerunning a job that may duplicate writes. For a restore, verify backup identity, encryption access, destination isolation, and whether elapsed recovery is within objective. For networking, compare name resolution, routes, firewall decisions, and NAT telemetry in that order when it matches the symptom. Do not assume every connectivity error requires a broader firewall rule. Exhausted subnet addresses or NAT ports explain different populations of failed calls.

On GKE, record scheduling and image events before changing autoscaling, and distinguish server capacity from rejected Pods. On a VM, enable appropriate guest telemetry if basic metrics do not answer the question. Choose an alert with a named recipient, evidence links, and a response action. A useful response states what sample or incident would change the operator's initial decision and how to verify recovery before ending the incident.

## Interactive Lab

```figure
google-44-operations
```

Move the stage control from left to right. At each stop, identify what evidence you would show before moving on.

## Practice Lab

Replay a model-serving canary regression and then an outage of a shared dependency. Record which signal would distinguish between slow retrieval and slow generation. Compare the response decisions, and explain what evidence would make you reverse each decision. Include a log filter by revision and one restore check in your runbook.

## Shipped Artifact

Use [`outputs/operations.json`](../outputs/operations.json) as a starting point. Keep your changes in a separate JSON file so you can compare your plan with the reference.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/44-operating-cloud-solutions
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass a path to your own JSON plan as the first argument to `code/main.py`. It prints each blocking issue and exits nonzero if the plan fails. The lab uses only local data and needs no Google credentials.

## Capstone Connection

Carry your operations evidence into the [Cloud Run MCP capstone](../../46-cloud-run-mcp-service-capstone/docs/en.md); a passing isolated check is not by itself a release approval.

## Official Sources

- [Google Cloud Associate Cloud Engineer standard exam guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/monitoring/docs)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
