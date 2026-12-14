# Configure and Refresh a Bedrock Knowledge Base

> A policy assistant must search manuals by territory and show a citation to a current revision.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 64](../../64-retrieval-and-embedding-optimization/docs/en.md), [Lesson 68](../../68-foundation-model-hosting-and-capacity/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 3.1, 3.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A policy assistant must search manuals by territory and show a citation to a current revision. New documents reach object storage each day, but testing revealed that uploading a replacement never guaranteed queryable results. The engineer needs a refresh contract as well as a query plan.

## The Concept

Trace the stages separately: write the authoritative object and metadata, schedule or start ingestion for the configured data source, inspect ingestion results, and query a known updated passage before marking the release ready. A knowledge base combines an embedding configuration, compatible storage and retrieval settings. Choose parsing and chunking policies appropriate for the document formats. A refresh that finishes with some failed documents is not proof that the expected policy was indexed.

Grounded responses depend on the retrieval result, not merely on the knowledge-base endpoint being up. Use metadata filters for relevance or routing where appropriate, and enforce tenancy or territorial access at the applicable identity and application boundaries. Test a retrieval call separately from a retrieve-and-generate call so you can locate an indexing, filtering, ranking or generation defect. Reranking changes candidate order and cannot recover an unseen source.

The local fixture assumes six minutes for preparation and one minute per batch of source documents. The figure shows the projected refresh completion time for varying batch counts. Live ingestion throughput and scheduling capacity differ; record start, completion and verification time so freshness can be measured. A fallback to the previous approved index may help during a failed refresh, but do not answer with an older source when policy requires the new revision. In that case fail safely or route to review.

## Common Traps

Do not assume that object versioning alone updates a retrieval index. Do not declare freshness based only on a successful status for the majority of files. Define a canary query and expected revision so an incorrect but reachable index cannot be mistaken for a published update.

## Interactive Lab

```figure
aws-mla-69-knowledge-base-indexing-and-refresh
```

Adjust **Changed document batches** and observe **minutes until refresh completes**. The figure uses an illustrative
review limit of 20, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 6
python3 main.py 0
python3 main.py 30
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: Which test isolates the candidates without generating an answer?

Retrieval alone exposes candidate documents, metadata and ordering before the generator adds another source of failure.

### Decision 2: What should a freshness canary check?

Checking a known updated passage by revision proves more than endpoint reachability or object arrival. It tests the relevant index path.

### Decision 3: Why do territorial filters still need authorization?

A query filter narrows results but does not enforce all ways a caller might reach underlying data. Apply authorization at the appropriate service boundary.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-how-it-works.html)
