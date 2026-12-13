# Build a Replayable Batch Pipeline

> Choose a processing engine by workload before you approve a data workload.

**Type:** Build
**Languages:** Python
**Prerequisites:** [120](../../120-data-system-design/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Choose a processing engine by workload
- Record versions in a replay manifest
- Quarantine malformed or duplicate rows
- Publish an output partition idempotently

## The Concept

Each store deposits a daily sales file. Some files are resent after a network timeout, and restarting the workflow has counted the same sales twice. An upload signal tells you an object arrived, not that every store delivered a valid file. Define the expected sources, destination partition, schema, identity, and network path. The run manifest names immutable input versions so an operator knows whether a restart will rerun the same source or accidentally pick up a replacement file.

### Select an engine and operating model

A BigQuery load followed by SQL transformations can fit warehouse-native data and a SQL team. Dataform can manage dependent BigQuery SQL transformations and assertions. Dataflow runs Beam pipelines for batch or streaming, including transformations that are easier to express outside SQL. Dataproc supports Spark and Hadoop workloads for teams with the relevant code or libraries. An intermittent compatible Spark workload may fit a serverless batch or short-lived cluster instead of an idle persistent cluster. Cloud Data Fusion is a managed visual integration platform for connector-driven pipelines. Compare connectors, scale, package support, network paths, location, and ownership before selecting an engine.

An orchestrator such as Cloud Composer can schedule a dependent DAG. Workflows can sequence managed API calls. Retrying a task is distinct from making its writes safe. A CI/CD change should validate schema and meaningful output against local fixtures, pin deployable templates and dependencies, and verify the service identity in an isolated dataset. The writer of curated data does not need the ability to change the production schema or retention policy. Check the staging and destination location rules and ensure that the intended service account can decrypt the chosen input and stage output.

### Test at the publication boundary

Stage transformed rows under a run identifier before exposing them. Reconcile accepted amounts, row counts, and rejects against the manifest. Record rejected input with source lineage and reason, under restricted access and retention. Publish atomically at the granularity readers need. Replacing one intended partition works when the source generation contains the complete partition. A keyed merge can fit row-level changes if the source supplies stable keys and ordering. Neither strategy prevents races unless concurrent writers have a defined coordination or transactional mechanism.

The local contract treats the first valid record for each ID as accepted and amounts as nonnegative integer cents. A different contract might allow negative refund rows or place all conflicting duplicates in quarantine. Keep the rejected rows separate from the metric you display. A failed validation must leave the last good partition available. Compare logical output rather than run timestamps when checking repeatability.

Backfills have a wider operating impact than ordinary publication. Use a separate backfill priority or capacity budget; don't make today's SLA depend on reprocessing the whole year. Rerun a bounded affected partition using its immutable manifest and documented transformation version. Publish only after the same assertions as a normal run, and record why a historic value changed. If a correction races with a scheduled run, require the current writer to prove its input version is still appropriate before replacing the result.

## Interactive Lab

```figure
google-122-batch-data-pipelines
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Read the replay test and inspect how two runs use the same table. Change an accepted amount without updating the expected total, then try adding a valid zero-cent row without updating the expected accepted count. Try a duplicate ID and predict whether the partition should advance.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/batch.json`](../outputs/batch.json) outside the lesson directory. The file contains one reference scenario; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/122-batch-data-pipelines/code/main.py
python3 -m unittest discover -s certifications/google/lessons/122-batch-data-pipelines/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Carry the corrected result and at least one deliberate failure to the [data platform release](../../139-data-platform-capstone/docs/en.md). Name the point in the release at which the operator would use this evidence. Mark modeled observations as synthetic and distinguish them from real measurements.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/dataflow/docs/concepts/overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
