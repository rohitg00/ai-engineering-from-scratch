# Lay Out a Data Lake and Choose a Vector Store

> A warranty team keeps repair notes, invoices, and product photos.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 55](../../55-batch-and-stream-ingestion/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 1.1.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A warranty team keeps repair notes, invoices, and product photos. Analysts scan recent receipts by region; an assistant retrieves policy text by semantic similarity. Both workloads need lineage, but an analyst's filtered table scan and the assistant's nearest-neighbor lookup do not have the same access pattern. The team wants to retain the original media rather than copying it into each specialized index.

## The Concept

Keep raw documents and media on S3 with stable object paths and source versions. Store queryable, typed records separately from raw objects. Parquet can let an engine such as Athena read only referenced columns, while useful partitions narrow the set of files inspected. Catalog table definitions using Glue, and use Lake Formation permissions where you want an integrated governed data-lake access model. Avoid minute-level partitioning on low-volume tables; tiny files and large partition counts complicate planning.

The vector store holds representations and references to authoritative objects; it is not the system of record for the document. A query that must filter by product line or policy date should preserve these fields as metadata. OpenSearch Service is a candidate where search, filtering, and vector retrieval belong together; RDS with pgvector can suit a solution already built on relational data and joins. The public guide also names S3 as an example for scalable vector storage. Compare supported filters, capacity, retrieval latency and operational ownership rather than assuming that every vector API offers the same index behavior.

The fixture starts with 24 partitions of four megabytes each; the input is the number matched by a query. It omits caching, column projection and request overhead. In a production architecture record both bytes scanned and the number and sizes of files opened; a layout that saves reported scan volume may still be slower if it creates thousands of tiny files. Rebuilding embeddings must not change the raw source version you cite in audit evidence.

## Common Traps

A partition key is not an authorization policy. A caller that can reach the underlying objects might bypass a dashboard filter. Treat metadata filtering, identity-based authorization, and content retention as distinct design decisions. Preserve embedding model versions next to vectors and do not compare distance scores across incompatible model spaces.

## Interactive Lab

```figure
aws-mla-56-data-layout-and-vector-stores
```

Adjust **Partitions matched** and observe **MB scanned**. The figure uses an illustrative
review limit of 32, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 6
python3 main.py 1
python3 main.py 24
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: Analysts mainly filter by invoice month. What reduces bytes scanned?

Matching the partition key to a common bounded predicate lets the engine prune files before scanning. A unique invoice ID would create many tiny partitions and does not match month-range queries.

### Decision 2: A filtered result must link to approved policy text. What should each embedding record retain?

A durable source ID and version tie each vector to the exact evidence used by a response. A score or vector shape cannot validate provenance after reindexing.

### Decision 3: Existing relational product tables must join with vector matches. Which candidate fits?

RDS with a compatible PostgreSQL pgvector setup can keep vectors alongside relational product data, where predicates and joins are already required. A stream and a monitor do not answer this query.

## Shipped Artifact

Copy [the decision card](../outputs/decision-card.md) into your own study
folder. Complete it from the evidence above, not from the final printed
decision alone. Record one rejected alternative and explain when it would
become a better fit. Name the owner who will verify the production assumption,
the metric that owner should collect, and the evidence needed to revisit the
decision. Keep example record IDs and measurements separate from production
records; this local exercise needs no account, keys, or private data.

## Verify It

```bash
python3 -m unittest discover -s tests -v
```

Check your card against your prediction and the simulator's output. An exact
match at the limit is accepted in this exercise. If your design requires
margin, document a stricter acceptance criterion rather than claiming the
simulator already enforces it. Passing the unit tests confirms only the
behavior of the supplied local model. Before implementing the decision in AWS,
verify the service-specific constraints using the linked documentation.

## Capstone Connection

Carry the completed card into lesson 79 as an example of a release decision
backed by evidence. In the capstone, distinguish locally simulated evidence
from observations measured in a deployed environment. A decision that needs
live evidence should remain pending until a responsible owner records it.

## Further Reading

- [AWS MLA-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html)
- [AWS technical documentation](https://docs.aws.amazon.com/athena/latest/ug/partitions.html)
