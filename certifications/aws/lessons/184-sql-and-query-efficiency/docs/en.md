# SQL Grain and Query Efficiency

> A query that scans fewer bytes is still wrong if it counts at the wrong grain.

**Type:** Build
**Languages:** Python
**Prerequisites:** 181-catalog-and-partitions
**Time:** ~45 minutes

## Learning Objectives

- Declare the grain of each relation
- Detect join fan-out with a fixture
- Reduce scans with layout and projection
- Compare a query plan with business reconciliation

## Build the Decision

An ML platform reports daily accelerator-serving cost and billing credits. One inference run can receive several credit events. Joining them before summing the original cost makes a model look more expensive than it was. The base table has one row per run, the credit table one row per adjustment, and the report one row per day.

### Build totals on stable keys

Preaggregate adjustments to one row per inference run before joining to inference charges, or compute independent totals at their appropriate grains and join at the final day. A left join preserves inference runs without adjustments, but the resulting NULL needs explicit treatment for arithmetic. Calling SUM(DISTINCT charge) is not a general fix: two different inference runs can share a charge and must both count. If you use a window for deduplication, use a deterministic ordering field and a stable business key; selecting the latest arbitrary physical row is not a contract.

The offline exercise uses integers for cents and SQLite in memory. Load a small data set that makes the join multiply a charge, then compare naive totals with a CTE that preaggregates. Compare at least one day by hand. Bound both the report scope and inputs to what the metrics represent. The model restricts each row in the query to the requested day using a bound parameter. A production event table might place its business day in a partition column; define a timezone, and don't let a string containing UTC days imply the same thing as the reporting day.

### Review physical work only after verifying semantics

Use EXPLAIN and actual scan statistics when assessing [Athena query performance](https://docs.aws.amazon.com/athena/latest/ug/performance-tuning.html) or reviewing a Redshift plan. Read the requested columns rather than selecting all columns in a large Parquet table. Use predicates that match how the engine sees partition keys, and consider precomputing a recurring expensive result. Materialized results may be stale until refreshed. An Athena workgroup can constrain bytes scanned per query and help isolate responsibilities; it cannot make an incorrect aggregate right. For Redshift, investigate data distribution, joins, sort and skew, or workload isolation where relevant. An in-memory SQLite plan illustrates SQL logic, not distributed optimizer behavior.

Record two independent observations: the reconciled result at the requested grain and the resource evidence for the representative workload. A physically lighter query that drops rows is a failure, not an optimization.

### Model boundary

SQLite validates transferable SQL grain and NULL handling. It does not implement Athena partitions, Redshift distribution or AWS billing. Day and charge types are explicit fixture fields; referential integrity of synthetic adjustments is an input assumption.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-184-sql-and-query-efficiency
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Two credits for one inference run:** `[[["a","mon",100]],[["a",-5],["a",-10]],"mon"]` → `[200,100,-15]`. The naive join repeats the charge.
- **Uncredited inference run:** `[[["a","mon",100]],[],"mon"]` → `[100,100,0]`. The left join preserves the charge.
- **Other serving day:** `[[["a","mon",100]],[["a",-5]],"tue"]` → `[0,0,0]`. The report excludes other days.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Give two inference runs the same charge and two adjustments to only one run. Compare the naive join with the CTE. Then query a day with no inference runs and check that both totals are zero.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/184-sql-and-query-efficiency/outputs/decision-record.md) to `learning-artifacts/aws/184-sql-and-query-efficiency-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Record source and result grain, the query and fixture, expected totals by hand, and what real scan metric would be needed before claiming improved efficiency.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Charge totals must count each run once even when multiple adjustments exist. Empty results are represented as zero for both measures.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

Validate chunk counts at document grain as well as chunk grain. A join from document to chunk can inflate the count of documents passing release policy.
