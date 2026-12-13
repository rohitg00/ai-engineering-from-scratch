# Ship an Authenticated MCP Service on Cloud Run

> Rehearse a bounded release from project setup through verified teardown.

**Type:** Build
**Languages:** Python
**Prerequisites:** [40](../../40-projects-billing-and-quotas/docs/en.md), [41](../../41-compute-and-deployment/docs/en.md), [42](../../42-storage-and-data-solutions/docs/en.md), [43](../../43-networking-and-infrastructure-as-code/docs/en.md), [44](../../44-operating-cloud-solutions/docs/en.md), [45](../../45-iam-and-workload-identity/docs/en.md)
**Time:** ~90 minutes

## Learning Objectives

- Release a pinned container behind an IAM invoker boundary
- Verify that an authenticated AI agent can retrieve a current source and cannot retrieve a restricted source
- Set monitoring and cost guardrails and rehearse rollback
- Plan and verify deletion of every provisioned resource

## The Concept

The scenario is a disposable training project with an MCP Streamable HTTP retrieval service for a policy-answering agent. Its read-only `search_policy` tool returns a synthetic passage with an approved source ID and version. The agent can use it to ground a draft, but no model call, GPU, or real document is required. A release consists of a digest-pinned image, a non-public IAM policy, distinct caller and runtime identities, a positive maximum instance count, an alert destination, and a cleanup inventory. Budget notifications are not a cost cap; combine a project-scoped budget with limited instance count, optional quotas, zero minimum instances for this lab, and a timeboxed cleanup. Cloud Run limits are scaling controls, not a guarantee of a total spend ceiling.

The offline deployment rehearsal consumes ordered observations from a synthetic harness: an unauthenticated request is rejected before the service, an authorized client discovers the tool, obtains the expected source ID and version for a known query, and receives no passage for a restricted source, and a rollback plus teardown leave no planned resources. It validates the evidence packet, not an actual cloud deployment.

### Optional live runbook

1. Use a disposable project you control. Link an approved billing account, configure a project-scoped budget and tested notification channel, enable Cloud Run and Artifact Registry, and create distinct deployer, invoker, and runtime identities. Set the smallest practical quota and timebox the lab. Do not reuse production data or credentials.
2. Build a compatible MCP Streamable HTTP retrieval image from a trusted implementation containing only synthetic passage fixtures, push it to Artifact Registry, and record its digest. Deploy to Cloud Run with the dedicated runtime account, IAM authorization enabled, a finite service-level maximum, no minimum instances, and a short request timeout. Grant Run Invoker to the caller only. Do not grant a project-wide role merely to make a smoke test work.
3. Confirm an unauthenticated request is rejected. As the approved caller, obtain a short-lived Cloud Run ID token with the service URL as audience; use it for an MCP client session. Run initialization, `tools/list`, and `tools/call` for `search_policy`. Verify that a known query returns an approved source ID and version and that a request for a restricted source returns no passage. Confirm this second check with an authorized caller: the Cloud Run invoker gate and document permissions test different things. Capture only response codes and synthetic output, never tokens.
4. Create a revision-specific error-rate alert and verify its notification channel. Record current revision traffic, rehearse routing it back to the stable revision if a test canary fails, and check that logs and metrics reflect the change.
5. Remove the service, repository/image, alert and budget, invoker grants and dedicated accounts created for the lab; verify the revised inventory and billing view. If you created a disposable project for this exercise, remove it under the lab owner's change policy. Do not delete shared resources.

## Sign off on evidence, not intent

Treat the JSON as a release packet reviewed by someone who cannot see your terminal. In a live rehearsal, associate each finding with the service URL or revision identifier and retain the observation time. For the offline fixture, a passing gate means the supplied record meets the scenario rules; it does not attest those observations occurred on Google Cloud. Keep two packets: one exactly as the failing test observed it, and one with evidence of the successful correction.

After deployment, an alert definition is not proof a person can respond. Verify where notifications go and who owns rollback. Then match the final inventory against the original list instead of assuming deletion of a parent service removed everything. Include remaining shared dependencies as exclusions with an owner so the next trainee knows what not to delete. Treat budget alerts and usage reports as an additional check, not as evidence that monitoring, identities, or images were removed.

## Interactive Lab

```figure
google-46-mcp-release
```

Move the stage control from left to right. At each stop, identify what evidence you would show before moving on.

## Practice Lab

Copy the evidence packet and run a release rehearsal. Simulate a public IAM binding, a restricted source returned to an authorized agent, and a leftover image repository as separate failures. Submit the corrected packet, rollback evidence, and a per-resource cleanup inventory.

## Shipped Artifact

Use [`outputs/mcp-release.json`](../outputs/mcp-release.json) as a starting point. Keep your changes in a separate JSON file so you can compare your plan with the reference.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/46-cloud-run-mcp-service-capstone
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass a path to your own JSON plan as the first argument to `code/main.py`. It prints each blocking issue and exits nonzero if the plan fails. The lab uses only local data and needs no Google credentials.

## Capstone Connection

Combine the project, compute, network, data, operations, and IAM decisions into one retrieval release packet. Show how the agent would decline to ground a draft on a missing or restricted passage. Keep the failed rehearsal alongside your passing evidence so a reviewer can see what the controls catch.

## Official Sources

- [Google Cloud Associate Cloud Engineer standard exam guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/run/docs/authenticating/service-to-service)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
