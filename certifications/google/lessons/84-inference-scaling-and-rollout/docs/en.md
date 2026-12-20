# Serve, Scale, and Roll Back Models

> Test inference capacity and rollout safety before moving traffic.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Scale Training and Tune Models](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F83-training-systems-and-tuning&track=google-pmle)
**Time:** ~55 minutes

## Learning Objectives

- Choose batch or online serving
- Package models and pin preprocessing with Model Registry
- Size online capacity and protect endpoint access
- Use canaries and rollback without confusing them with A/B tests

## The Concept

A payment team scores every checkout before authorization; its finance team recomputes next week's risk reports overnight. The first path needs synchronous low-latency inference; the second can use batch prediction with larger groups of rows and handle partial failures asynchronously. Choose Agent Platform managed inference if its supported serving contract and operations fit. Cloud Run serves containerized workloads when its runtime and request limits fit; GKE provides more control when the team needs orchestration capabilities the managed contract does not provide. A prebuilt container may support a common framework; use a custom container when you need unsupported operators, dependencies, or preprocessing.

Version the trained artifact in Agent Platform Model Registry, pin the container and input transformation, and check endpoint authentication and network reachability separately. A private endpoint serves callers on an approved private connectivity path, but do not treat network access as permission to invoke. Verify pre- and post-processing with replayed requests and log model and feature versions without copying sensitive inputs. If the online request joins features from a store, define what stale means and test how the model handles missing keys. Batching improves throughput only if queuing delay remains acceptable, and more replicas cannot fix a shared upstream bottleneck.

For capacity, measure throughput per replica at target tail latency using realistic payloads and request arrival patterns. Use that empirical figure to estimate a floor; reserve headroom for failures and scaling lag and test cold starts. A canary is intended to contain release risk: choose a small share and stop criteria for latency, errors, and quality proxies. An A/B test instead controls assignment and statistical inference about an outcome. A traffic split can be used in both, but a healthy canary does not prove a business lift. Keep the prior artifact, preprocessing, and rollback route available while testing new versions. Consider client and downstream contract compatibility before assuming rollback is safe.

### Review the decision and its evidence

Start with a strong contract for the previous version rather than assuming the newer model can fall back cleanly. A canary needs a queryable revision identifier and telemetry that lets operators compare equivalent requests in the two groups. Decide what to do when the sample is too small: waiting at a limited traffic share is different from declaring an all-clear, and sending more traffic can be inappropriate if the blast radius exceeds what the service can tolerate.

The fixture reserves a percentage of each replica's measured throughput rather than adding a percentage on top of demand. This distinction matters at a capacity boundary. It assumes replicas are equivalent and that a target service rate has already been measured. In a real test, use concurrency, request sizes, and versioned input paths representative of peak traffic. Measure time until scaling has caught up and test if losing a replica during a deploy takes the service below its floor.

## Interactive Lab

```figure
google-84-serving
```

Use the stage control to walk the review from **Package** to **Rollback**. At **Load test**, name the input evidence and explain what would keep you from moving forward. Compare that answer with the last stage. A step that only checks inputs cannot by itself authorize a production change.

## Practice Lab

Estimate the replica floor for the measured load. Increase the peak demand and tail latency separately; after adding enough replicas for the former, confirm the latter still blocks promotion.

Describe what your load test should do differently if the bottleneck is an external feature lookup rather than model CPU. Identify one possible incident that a healthy mean latency would hide.

Run the reference scenario first. Save two variants: one that leaves the original decision intact and one that changes it. Before executing each variant, write down the expected result and why. If the output disagrees, inspect which fixture field is driving the decision; don't change the test expectation merely to get it green.

## Shipped Artifact

Use [serving.json](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/84-inference-scaling-and-rollout/outputs/serving.json) as a reference, and copy it to a separate file for the exercise. Keep the original unchanged. Store your expected result and the justification beside your own artifact so that a reviewer can distinguish a measured fact from a simplifying assumption.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/84-inference-scaling-and-rollout/code/main.py
python3 -m unittest discover -s certifications/google/lessons/84-inference-scaling-and-rollout/code/tests -v
```

To run your own scenario, pass its JSON file as the first argument to the script. The command prints the decision evidence as JSON. It uses local fixtures and the Python standard library: it signs no requests, sends no data, and cannot verify any live Google Cloud service or permission.

## Capstone Connection

Attach the canary guardrails, rollback target, and input version contract to the release packet. [Continue to the release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F87-ml-release-capstone&track=google-pmle).

## Official Sources

- [Google Cloud Professional Machine Learning Engineer exam guide, June 1, 2026](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf)
- [Google Cloud product or certification documentation](https://cloud.google.com/vertex-ai/docs/predictions/overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
