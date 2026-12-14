# Optimize Retrieval Without Hiding Its Failure Modes

> A parts assistant retrieves manuals using both exact model numbers and descriptions written by technicians.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 58](../../58-prepare-documents-and-embeddings/docs/en.md), [Lesson 63](../../63-prompting-and-model-customization/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 2.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A parts assistant retrieves manuals using both exact model numbers and descriptions written by technicians. It often misses exact serial patterns or returns several copies of a passage from different versions. The engineer needs better useful candidate coverage without flooding the reranker and generation context.

## The Concept

First diagnose whether the relevant item is absent from the index, absent from the retrieved candidate set, or ranked too low. An index not refreshed after a source update will not recover the missing evidence by raising top k. Lexical search helps exact tokens and identifiers, semantic retrieval helps paraphrases, and a hybrid strategy can combine evidence. Metadata filters can limit the candidates to authorized or relevant revisions only where the access and application architecture also enforce the right data boundary.

Keep the report divided by stage. Recall at k answers whether a relevant item appears among candidates; a ranking metric such as reciprocal rank rewards moving the first relevant result earlier. A reranker sees only its input candidates. If recall is poor there, a more accurate reranker may raise cost without solving it. Sweep candidate size, query variations, and embedding model versions on a fixed evaluation set, recording service latency and candidate redundancy.

In the local policy, candidate generation takes a fixed 30 ms and per-candidate reranking consumes two additional milliseconds. The model is a serial arithmetic approximation; a live hosted reranker may batch requests. Tune the candidate size against a fixed latency bound and a measured recall floor, not just the printed bound. Log the candidate IDs and their versions when an authorized replay needs to distinguish a missing source from a ranking defect.

## Common Traps

Avoid raising k merely to add more evidence. Duplicate matches can be costly distractions. Do not use end-to-end response quality to infer that document retrieval is healthy: a model may answer a common question from memorized knowledge even when the index returned the wrong source.

## Interactive Lab

```figure
aws-mla-64-retrieval-and-embedding-optimization
```

Adjust **Candidate count** and observe **milliseconds for retrieval and reranking**. The figure uses an illustrative
review limit of 70, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 8
python3 main.py 1
python3 main.py 30
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: Queries use part numbers and paraphrases. What strategy is worth testing?

Hybrid search can preserve exact identifier matches and handle semantic paraphrases. Measure it against representative queries rather than assuming it always wins.

### Decision 2: Which metric indicates whether any relevant document entered the top k?

Candidate recall measures whether relevant material reaches the examined set. Token rate and training loss answer different questions in the system.

### Decision 3: A reranker cannot find a relevant item. Candidate logs show it never entered the set. What should change?

The reranker can only reorder supplied candidates. Investigate indexing, filters, query strategies, and candidate recall before changing how candidates are sorted.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/rerank.html)
