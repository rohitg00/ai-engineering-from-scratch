# Batch Ingestion and Change Data Capture

> Make a replay repeat a decision, not create a second record.

**Type:** Build
**Languages:** Python
**Prerequisites:** 175-dea-exam-blueprint
**Time:** ~45 minutes

## Learning Objectives

- Choose a batch or CDC mechanism
- Define a stable source key
- Handle redelivery and out-of-order changes
- Preserve delete markers for replay safety

## Build the Decision

A transportation agency receives a nightly vehicle dimension snapshot and incident updates throughout the day. If yesterday's roster can be rebuilt every morning, a scheduled batch is easier to inspect than a perpetual stream. If downstream freshness is measured in minutes and the database supports log-based replication, a compatible AWS DMS full-load-and-CDC task can seed state and carry changes without repeatedly scanning the entire source. A third feed delivered as files might arrive via AWS Transfer Family or Amazon S3, and needs a boundary that proves the writer has completed the intended batch.

Name the key that must be unique at the destination before choosing an ingestion service. In a snapshot, distinguish source identity, the extract or object version, and the business key. If a producer sends the same object twice with two event IDs, deduplicating by event ID alone cannot protect the sink. A source key with an ordered change version describes the destination decision. Do not compare log positions across unrelated sources; ordering belongs to a declared stream or to a business key whose producer defines that order. Colliding versions with different operations are a contract violation, not a deterministic tie-break opportunity.

### Deletion, reordering, and commit order

When a source deletes a row, keeping the latest version plus a tombstone rejects a late update that would otherwise resurrect it. A downstream view may hide the tombstone while the ingestion state retains it. Tombstone expiry depends on replay horizons and deletion policy; dropping the marker immediately may be wrong, but keeping it forever can violate minimization. Retain only what is needed and document how a full rebuild honors deletes.

Publish durable sink changes before advancing source progress, or commit them together when a transaction makes that possible. If a worker stops after the sink write but before progress updates, the same change reappears and the version check returns no change. If it stops after advancing progress but before writing, the gap is much harder to heal without a controlled backfill. A retry policy is no substitute for a sink that can distinguish a redelivery from a fresh event. Compare the sink state to the source at a specific watermark; an empty retry queue alone does not establish completeness.

### Choose the managed path after documenting the constraints

Check the supported [DMS sources and endpoints](https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Introduction.html), log retention, schema conversion requirements, and downstream permissions before committing to CDC. For batch file loads, record manifests and checksums in a staging area and publish only when the expected parts arrive. Bulk exports often improve throughput but shift the failure mode toward partial delivery and delayed discovery. A change stream reduces the amount copied between batches but introduces lag, sequence recovery, and often a finite recovery horizon. Estimate freshness and recovery from source facts, not from a product label.

### Model boundary

The local reducer receives an ordered version value per business key (not necessarily ordered delivery). It does not emulate DMS log formats, periodic checkpoints, AWS retries, or cross-table transactions. Input rows are trusted synthetic fixture triples; production readers would validate schemas, source identity, and gap handling.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-176-batch-ingestion-and-cdc
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Nightly copy:** `[[["a",1,"upsert"],["b",1,"upsert"]]]` → `["a","b"]`. Both records appear once.
- **Old update after delete:** `[[["a",3,"delete"],["a",2,"upsert"]]]` → `[]`. A stale update cannot resurrect the record.
- **Redelivered update:** `[[["b",2,"upsert"],["b",2,"upsert"]]]` → `["b"]`. The same key and version do not create a second record.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Replace an older upsert with a newer delete and then append a duplicate of the older upsert. Trace the map after each input and compare the public active keys. Try repeating the same version with a different operation and confirm that the fixture fails instead of accepting inconsistent source history.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/176-batch-ingestion-and-cdc/outputs/decision-record.md) to `learning-artifacts/aws/176-batch-ingestion-and-cdc-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Define the business key, version source, and handoff between the full snapshot and ongoing changes. Include the order in which the sink and checkpoint become durable and what a backfill must do with deleted keys.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

A late update must not undo a tombstone; a newer update may supersede an older tombstone if that is permitted at the source. A conflicting record for the same key and version is intentionally an error.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

The capstone publication manifest should separate stable document identity from change version and keep source progress distinct from what has been published and made queryable.
