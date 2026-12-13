# Data Store Selection by Access Pattern

> Choose the store from the query and update contract, not the shape of a demo.

**Type:** Build
**Languages:** Python
**Prerequisites:** 175-dea-exam-blueprint
**Time:** ~45 minutes

## Learning Objectives

- Compare lake, warehouse, relational, and key-value models
- Match store placement to the access pattern
- Explain operational and cost trade-offs
- Keep authoritative and derived copies distinct

## Build the Decision

A transit team has four needs: fetch current vehicle state by identifier, write reservations with relational constraints, run complex analytics over repeated reporting slices, and keep raw immutable telemetry for occasional scans. A single database can sometimes support several of those needs, but a selection justified by access pattern and retention is easier to maintain than one justified by the word “scalable.” Start with a sample query, cardinality, latency requirement, write frequency, consistency expectation, and ownership of a mutable record.

### Match the critical path

DynamoDB is a candidate for predictable key-based requests; a partition and optional sort key can serve known patterns, and distribution matters under sustained load. A scan followed by a filter is not equivalent to a targeted key query. RDS or Aurora is a stronger fit for transaction boundaries and relational constraints across entities. A read replica can help designated reads, but workload routing and any allowable staleness still matter. Amazon Redshift is engineered for SQL analytics; consider columnar scans, workload mixing, and compute choices. Keeping raw material in S3 and querying external files with Athena fits occasional SQL over curated object layouts. A durable object store does not provide low-latency relational updates or referential integrity just because files contain structured records.

### Account for copies and costs

If immutable raw telemetry sits in S3 and a warehouse table serves reporting, name the raw dataset as the rebuild source and define which warehouse version derived from it. Repeated scans of poorly partitioned data can increase cost; duplicated data and long-running compute also have cost. Test the representative query and backfill, not only the fast lookup. For a mixed workload, record why a separate materialized serving path is needed and the expected delay. The best store for the primary request may not replace the lineage, retention and export requirements of every downstream copy.

### Vectors as a specialized access pattern

The current [DEA-C01 store management guide](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain2.html) names vectorization concepts. A vector index is a derived representation that optimizes similarity search, not a system of record for original text or access grants. An Aurora PostgreSQL design can, for example, use a vector extension index as part of a SQL-backed design. Consider the metadata filter, update latency, and recall requirement before choosing an index or engine; the existence of vectors does not require performing model inference in the exam or this track. Document why you would rebuild that index from the governed source rather than recover it as your only copy.

### Model boundary

The selector classifies a single dominant access pattern. It does not benchmark AWS latency, infer supported SQL features, or make statements about provisioned or serverless price. A choice labeled combined means the requirements need separate designs or clarified priorities.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-180-data-store-selection
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Lookup by vehicle key:** `[["key"]]` → `"DynamoDB"`. The hot path is a known key lookup.
- **Reservation transaction:** `[["relational"]]` → `"RDS or Aurora"`. The request needs relational constraints.
- **Ad hoc archive analysis:** `[["object-sql"]]` → `"S3 and Athena"`. Occasional SQL can query curated files.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Start with key lookup and add a requirement for relational transactions. Observe why the result is unresolved instead of treating the first selected store as a universal answer. Use an inventory example to propose two derived paths with a declared authority.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/180-data-store-selection/outputs/decision-record.md) to `learning-artifacts/aws/180-data-store-selection-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Write one representative query pattern for each proposed store, what happens on update, who owns the authoritative copy, and an explicit cost driver such as scanned bytes or retained capacity.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Check the single-pattern defaults, the mixed case, and an undeclared pattern. Add a fixture to force clarification if your new requirement can't be represented by the selector.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

In the capstone, S3-like raw and curated object collections have separate roles. A chunk manifest is a derived serving artifact, not the source of truth for retention or permissions.
