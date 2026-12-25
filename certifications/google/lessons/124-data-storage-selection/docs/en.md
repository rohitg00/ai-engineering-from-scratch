# Choose Storage from Access Patterns

> Choose separate stores for online features, model artifacts, and embedding search.

**Type:** Build
**Languages:** Python
**Prerequisites:** [120](../../120-data-system-design/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Distinguish transactions, analytical scans, and object reads
- Filter candidates by hard requirements
- Compare access and lifecycle costs
- State the limits of a storage benchmark

## The Concept

A recommendation team needs online feature lookups by user ID, a transactional registry for approved model versions, analytical scans over inference logs, and immutable model artifacts for rollback. Write the access pattern, key distribution, latency, region, and consistency requirement for each. A feature lookup by known ID is not a nearest-neighbor query over embeddings; benchmark those separately.

### Compare service families by the question they answer

Cloud Storage is object storage suitable for replayable landing data and archival. Lifecycle rules can transition or expire eligible objects subject to retention policies and minimum storage durations. BigQuery is designed for analytics such as scans, joins, and aggregates; partitioning and clustering can reduce work in suitable queries. Bigtable serves high-throughput low-latency keyed data. Select a row-key design for representative lookup and write distribution; monotonically increasing prefixes can concentrate writes rather than distributing them. A single-row mutation guarantee does not give the same semantics as a multi-row relational transaction.

Spanner can fit strongly consistent relational transactions at horizontal scale when configuration, location, and economics meet the requirements. Cloud SQL fits many familiar managed relational workloads; AlloyDB can fit demanding PostgreSQL-compatible workloads. Evaluate migration compatibility instead of assuming all extensions or operational tasks carry over. Firestore fits document access driven by known query and index requirements. Memorystore can accelerate repeat access as a cache, but the system still needs an authoritative store and an invalidation rule. BigLake enables governed access to supported external data and is not an online transaction system.

### Eliminate invalid options before ranking

Reject an option that fails a required region, transaction scope, or latency budget before looking at price. Forecast over a representative interval, including requests, retrieval, egress, metadata, query compute, backup versions, and the effect of growth. A colder object class may not be economical when data is scanned regularly or deleted before the minimum duration. Record which pieces have been measured and which are estimates. Run benchmarks with peak concurrency and realistic data skew: a solitary test query cannot prove tail latency under a write-heavy workload.

The local selector chooses the lowest modeled monthly cost after applying hard constraints. Its locations, p95 latency numbers, and costs are synthetic, not commitments. The transaction flag denotes the scenario's multi-row relational requirement; false does not mean a service has no atomic operations. A service can be cheap in a fixture because a separate cost is outside the model. If no candidate qualifies, revisit and document stakeholder requirements or split the workloads; do not silently ignore a hard constraint.

Document the rejected alternatives and why they were rejected. A high-growth product may return to the same decision later with different peak behavior. An evidence packet should spell out the benchmark query mix, capacity configuration, query freshness and permitted location. This gives the next operator a test to repeat rather than a recommendation that only makes sense while the original designer is in the room.

## Interactive Lab

```figure
google-124-data-storage-selection
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Start with a feature lookup by user ID. Enable transactions to model an atomic change to a serving pointer and approval record; then request a location with no candidate. For embedding retrieval, outline a separate benchmark for recall at k, filtered latency, and index freshness; this fixture does not simulate vector search.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/storage.json`](../outputs/storage.json) outside the lesson directory. The file contains the reference online feature-store benchmark; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/124-data-storage-selection/code/main.py
python3 -m unittest discover -s certifications/google/lessons/124-data-storage-selection/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Carry the corrected result and at least one deliberate failure to the [data platform release](../../139-data-platform-capstone/docs/en.md). Name the point in the release at which the operator would use this evidence. Mark modeled observations as synthetic and distinguish them from real measurements.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/architecture/data-engineering)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
