# Choose and Deploy Google Cloud Compute

> Choose the smallest platform that satisfies your workload's hard requirements.

**Type:** Build
**Languages:** Python
**Prerequisites:** [40](../../40-projects-billing-and-quotas/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Match VM, GKE, Cloud Run, functions, and Agent Runtime to requirements
- Plan VM availability, Spot tolerance, disks, OS Login, and instance groups
- Compare GKE Autopilot with Standard and validate a release target
- Plan serverless event processing with retries and idempotency

## The Concept

An AI team must serve read-only policy search over HTTP, process document arrivals, and benchmark a model whose serving stack needs particular accelerator and driver settings. Choose the deployable unit and dependencies before you choose the runtime. A managed model endpoint is also an option when the team does not need to maintain the serving container.

Start with the interface and operational constraints. Use Compute Engine when you need OS control or specialized VM agents; pair an instance template with a managed instance group for repeatable, autoscaled replicas. Use Spot VMs only when interruptions are acceptable. Choose zonal or replicated regional Persistent Disk and compare Hyperdisk performance options; use OS Login for IAM-controlled SSH, and VM Manager for supported fleet management.

Use GKE for the Kubernetes API and controllers. Prefer Autopilot for managed node operations when workload constraints permit it, or Standard when you need node configuration that Autopilot does not support. A regional or private cluster is a separate availability or networking decision. Use `kubectl` with the intended cluster context, and verify Deployment rollouts.

Cloud Run handles container HTTP services and jobs; Cloud Run functions fit function-shaped handlers. Eventarc can route Cloud Storage and Pub/Sub events; treat retries as possible duplicate deliveries. Use Agent Runtime on Gemini Enterprise Agent Platform when the built agent fits its managed execution and session model (formerly Vertex AI Agent Engine). Choose accelerators by model and framework support: GPU and TPU are not interchangeable. The lab discriminates these decisions with explicit constraints; it does not call the provider.

## Compare deployable units

A catalog team owns a container that serves HTTP but depends on an internal database. A second team owns a Kubernetes operator that must watch custom resources. Both ship images, but that does not make their operational needs identical. The catalog container can go to Cloud Run if its networking, quotas, and request lifecycle are compatible. The controller needs an API server and Kubernetes semantics. Choose GKE for the second team rather than introducing it to the first team solely to make the platform look uniform.

### Work through a GKE release

Build an image, place it in an approved Artifact Registry repository, and check the identity that will pull it from the cluster. Use a manifest with immutable version information and explicit resource requests. Get cluster credentials, check the active context and namespace, then apply the workload to the intended cluster. A successful apply only confirms that the control plane accepted the request. Verify the Deployment rollout, inspect Pod status and events, and check the Service from an approved client. Choosing a private cluster configuration can impose additional access and networking decisions for that operator.

For the VM variant, identify whether application state is local or external. An autoscaler can replace instances in a managed group and cannot protect data that only exists on an individual boot disk. Put reproducible launch settings in the template and decide how to preserve necessary data elsewhere. Use a regional group when zonal resilience is required and check that every zone has the supported shape and capacity. VM Manager provides fleet tooling rather than a replacement for an application health check.

### Diagnose a serverless trade-off

One serverless service handles incoming API requests, and another parses a newly uploaded object. For the API, choose a concurrency limit compatible with the process and its dependencies. For the parser, request delivery and application success are separate: an object created once can lead to more than one event delivery. Use a stable object identifier or event identity to deduplicate durable writes and treat transient errors in the downstream datastore as retryable only where appropriate.

In the exercise, a target is derived from its strongest requirement. Real workloads can satisfy several branches; write down which constraint ruled out alternatives. For example, managed sessions can guide a compatible agent to Agent Runtime, but an independently callable general-purpose MCP server can still run on Cloud Run. Compare the operational duties before coupling the two services.

## Interactive Lab

```figure
google-41-compute-fit
```

Move the stage control from left to right. At each stop, identify what evidence you would show before moving on.

## Practice Lab

Choose runtimes for the policy-search HTTP API, a Kubernetes training controller, and a checkpointable batch worker. Explain what would disqualify Spot capacity for user-facing inference. Then change the API fixture to a function receiving Pub/Sub events; validate the event trigger and retry handling.

## Shipped Artifact

Use [`outputs/compute-fit.json`](../outputs/compute-fit.json) as a starting point. Keep your changes in a separate JSON file so you can compare your plan with the reference.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/41-compute-and-deployment
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass a path to your own JSON plan as the first argument to `code/main.py`. It prints each blocking issue and exits nonzero if the plan fails. The lab uses only local data and needs no Google credentials.

## Capstone Connection

Carry your compute fit evidence into the [Cloud Run MCP capstone](../../46-cloud-run-mcp-service-capstone/docs/en.md); a passing isolated check is not by itself a release approval.

## Official Sources

- [Google Cloud Associate Cloud Engineer standard exam guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)
- [Compute Engine instances](https://cloud.google.com/compute/docs/instances)
- [GKE overview](https://cloud.google.com/kubernetes-engine/docs/concepts/kubernetes-engine-overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
