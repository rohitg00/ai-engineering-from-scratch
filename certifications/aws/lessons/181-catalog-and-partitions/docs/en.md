# Data Catalogs and Partition Pruning

> A table definition tells a query engine where to look; it does not load the data.

**Type:** Build
**Languages:** Python
**Prerequisites:** 180-data-store-selection
**Time:** ~45 minutes

## Learning Objectives

- Separate storage from metadata
- Choose useful partition keys
- Compare crawlers with explicit schemas
- Estimate scan cost from a representative predicate

## Build the Decision

A museum lands dated exhibit-event objects in S3 and lets researchers use Athena for SQL. New records arriving under a path are not automatically a new table definition. The AWS Glue Data Catalog stores material such as columns, location and partition metadata; Athena or another compatible engine reads the underlying data. An AWS Glue crawler can discover layouts and infer a schema or partitions, but discovery is not a substitute for a schema review. An approved schema written explicitly may give more predictable behavior than allowing sparse or ambiguous files to change a production table. Separate permission to discover metadata from permission to read object contents.

### Design from the common predicate

Partition an event table by date if most queries filter for a date range. Adding very high-cardinality keys such as visitor ID may create many tiny prefixes and metadata lookups. Date partitions can contain columnar files so a query only reads required columns and the dates it selects. Compression reduces byte volume but does not by itself tell a query engine which locations it can skip. For a data layout with dates in strings, use the documented partition type and predicates the engine can push down. Use [Athena partition documentation](https://docs.aws.amazon.com/athena/latest/ug/partitions.html) before assuming a particular optimizer recognizes a computed expression.

### Show that a catalog sees the release you published

If a manifest names a complete revision, make the catalog refer to that revision rather than a mixture of staged and published paths. Verify one newly registered partition by sampling an aggregate or count, not by trusting a crawler success status. Wrong prefix structure, an incompatible schema, or an engine viewing stale metadata can all cause incomplete results without a failed ingestion task. Partition projection and transaction-capable formats make metadata discovery work differently; do not mix their assumptions with explicit partition registration.

Compare scans for a date predicate versus a filter that only names an event category. In the local model there are three registered dates with known byte counts. With no date predicate, all partitions are candidates. With explicit dates, only matching registered dates are candidates; an unknown date yields an empty candidate set but might reflect a missing registration rather than proof of an empty lake. Record expected source coverage before interpreting zero rows. This distinction is especially important when an upstream producer is late or revised object keys without notifying the owners of consuming tables.

### Model boundary

This model sums whole-partition bytes for partitions registered in a fixture. File-level statistics, predicate pushdown within files, compression, minimum query billing, caching, and service pricing are intentionally absent.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-181-catalog-and-partitions
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **One date:** `[{"mon":120,"tue":90},["tue"]]` → `[["tue"],90]`. The predicate uses the partition key.
- **No date filter:** `[{"mon":120,"tue":90},None]` → `[["mon","tue"],210]`. No date is excluded by metadata.
- **Unregistered date:** `[{"mon":120},["wed"]]` → `[[],0]`. No matching partition is visible to the model.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Select two dates and compare their sum with the fully scanned footprint. Add new objects conceptually but leave their date absent in the catalog fixture; show how a seemingly valid query can still return no matching partition.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/181-catalog-and-partitions/outputs/decision-record.md) to `learning-artifacts/aws/181-catalog-and-partitions-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Record the intended predicate, expected date coverage, available partitions, estimated bytes, and who controls schema and partition changes.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Selecting a known date sums only its bytes. An empty filter selects no dates; no filter means all dates. An unregistered requested date should not silently trigger a full scan.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

Record each release's authoritative prefix and published metadata. Treat a query over a missing partition as incomplete evidence for an ingestion run.
