# Operate and Recover Data Workloads

> Distinguish freshness, latency, and capacity signals before you approve a data workload.

**Type:** Build
**Languages:** Python
**Prerequisites:** [122](../../122-batch-data-pipelines/docs/en.md), [123](../../123-streaming-data-pipelines/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Distinguish freshness, latency, and capacity signals
- Plan repeatable orchestration and backfills
- Assign workloads to capacity intentionally
- Validate bounded recovery with consumer evidence

## The Concept

An inventory report is 35 minutes behind its source. The recent deployment appears healthy and most queries succeed, so the first impulse is to increase capacity. That may help if jobs are queued behind a backfill, but capacity will not fix an upstream file that never arrived. Start from the product SLO and reconstruct stage timestamps: arrival, validation, transform start and finish, and query visibility. A worker uptime graph can look normal while a downstream table stops receiving updates. Separate stage efficiency from end-to-end freshness.

### Locate the bottleneck before buying capacity

Inspect Cloud Monitoring and Cloud Logging for pipeline lag, errors, rejections, retries, input volume, and skew. Correlate a job's identity and timestamp with warehouse job metadata and scheduler logs. In BigQuery, queue time, slot usage, and query plan can separate contention from a poorly written query. BigQuery reservations and assignments can separate workloads such as critical reporting and bulk processing within a chosen capacity model. Use job priorities when the workload can tolerate waiting; batch priority is a scheduling decision, not proof of capacity isolation. Compare on-demand costs and an Editions capacity configuration for representative usage and SLOs. Don't infer spend directly from one latency chart or from averages that hide peak periods.

Decide whether intermittent Dataproc jobs should run in ephemeral clusters or a suitable serverless batch, and when sustained workload demands justify a persistent cluster. Retaining an idle cluster may cost more than repeated provisioning, while strict startup requirements may reverse the trade-off. Use resource and budget visibility with named owners. Verify whether costs, throttles, or scheduling delay explain the symptom before scaling, then track whether the change actually improves the consumer's delay.

### Make repairs narrow and repeatable

A Cloud Composer DAG can anchor tasks to a logical data interval and make dependencies explicit. If reruns use today's wall clock instead, repairing yesterday may silently rewrite today's partition. Pass the intended interval, validate the input versions, and make downstream writes idempotent. Separate transient retries from permanently invalid inputs. A failed validation should not retry without bound against the same corrupt data. Give backfills their own schedule or capacity limits so rebuilding historical data doesn't starve time-critical publication.

Plan for both infrastructure loss and logical corruption. Replication and failover can recover from a zone or region problem only within their supported topology and may replicate bad writes. Document backup versions, isolated restoration, reconciliation, and when to switch traffic back. Restore or replay only the affected partitions unless a wider rewrite is required. Repeat a consumer query using the correct access context and measure freshness; the fact that a recovery job prints success is not enough.

The lab chooses a diagnostic path from a small set of observations. Its utilization threshold is specific to the exercise. The rules are intentionally incomplete: if neither the source nor saturation explains the incident, inspect stage evidence rather than guessing. The recovery check also compares the intended interval to the actual replay and requires a separate verification observation, so a report appearing fresh cannot hide a corrupted historic partition.

## Interactive Lab

```figure
google-128-data-workload-operations
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Lower slot utilization but keep queue time high. Compare that result with an unhealthy source, then correct the diagnosis evidence. Point the replay at a different date and check whether improved aggregate freshness alone can approve the recovery.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/recovery.json`](../outputs/recovery.json) outside the lesson directory. The file contains one reference scenario; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/128-data-workload-operations/code/main.py
python3 -m unittest discover -s certifications/google/lessons/128-data-workload-operations/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Carry the corrected result and at least one deliberate failure to the [data platform release](../../139-data-platform-capstone/docs/en.md). Name the point in the release at which the operator would use this evidence. Mark modeled observations as synthetic and distinguish them from real measurements.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/bigquery/docs/reservations-intro)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
