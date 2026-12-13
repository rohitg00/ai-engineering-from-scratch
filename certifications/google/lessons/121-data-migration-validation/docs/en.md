# Validate a Data Migration and Cutover

> Distinguish bulk movement from continuous replication before you approve a data workload.

**Type:** Build
**Languages:** Python
**Prerequisites:** [120](../../120-data-system-design/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Distinguish bulk movement from continuous replication
- Define a consistent snapshot boundary
- Reconcile source and target by stable key
- Plan cutover and rollback around accepted writes

## The Concept

A subscription team must retire the database used for monthly revenue. A previous export took three hours and the business accepts only minutes without writes. The challenge is to show that all changes made during the baseline copy are represented at the destination before traffic switches. Inventory readers, writers, key types, dependencies, and acceptable downtime. Establish whether the destination serves transactions or only analytics; a reporting replica cannot replace a payment endpoint merely because it contains the same rows.

### Choose the bridge and record its boundary

Storage Transfer Service supports managed movement for compatible object and file endpoints. Transfer Appliance is an option when a bulk on-premises transfer cannot meet the schedule over the network. BigQuery Data Transfer Service schedules supported imports into the warehouse. Database Migration Service supports specific database migration paths, while Datastream captures supported database changes for targets and downstream processing such as analytics in BigQuery. Inspect actual source, engine version, target, network and encryption support before assuming a familiar service handles every combination.

Start a consistent snapshot at a known change-log position. Retain log history through the copy and a cushion for failure. Apply changes by stable key and version, accounting for deletes, schema changes, and duplicates. Decide whether a late update after a delete should be ignored or resurrect a record. If an added column has no historical value, choose a compatible null or backfill strategy with the schema owner. Audit clients that populate defaults differently in each database. Migration problems often appear as ordinary service success until a report references a field the destination cannot decode.

### Reconcile and fence writes

Compare both systems at the same position. Check counts by meaningful segments, business aggregates, and keyed values or checksums. Equal counts cannot distinguish one missing row and one extra row. Equal grand totals can hide two offsetting customer-balance errors. Normalize time zones, decimal rounding, and null semantics before assigning an operator to unexplained mismatches. Define which checks must be exact and when sampling is acceptable. An exception should identify the effect and caller who approved it, not hide a failed gate.

Rehearse switching traffic. Fence the old writer, record the last acknowledged position, and let the destination catch up to that point. Confirm canary reads and writes only after critical checks pass. Decide how you will recover writes accepted on the new system if rollback becomes necessary. Flipping traffic back without accounting for those writes can lose committed business events. Plan reverse replication when supported or build a bounded write pause and a process to reconcile newly accepted writes. Specify the time by which an operator must choose once a fault appears.

The fixture compares maps keyed by stable identifiers and assumes a single ordered source offset. Actual logs can be partitioned or use nonnumeric positions, but the final fence must still be accounted for across all partitions. The lag budget is separate from exact fence completion: being within the normal replication lag still does not authorize cutover after the last accepted write. The two synthetic counts can match while a keyed total differs, so check both readiness and fidelity.

## Interactive Lab

```figure
google-121-data-migration-validation
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Hold row counts constant while modifying one target value. Then restore that value and move the applied offset one behind the source offset. Explain the separate evidence each failure requires.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/cutover.json`](../outputs/cutover.json) outside the lesson directory. The file contains one reference scenario; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/121-data-migration-validation/code/main.py
python3 -m unittest discover -s certifications/google/lessons/121-data-migration-validation/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Carry the corrected result and at least one deliberate failure to the [data platform release](../../139-data-platform-capstone/docs/en.md). Name the point in the release at which the operator would use this evidence. Mark modeled observations as synthetic and distinguish them from real measurements.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/datastream/docs/overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
