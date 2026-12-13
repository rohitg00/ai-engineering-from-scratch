# Prepare Documents for Retrieval and Embedding

> An internal assistant answers maintenance questions using manuals with tables, photographs, and revision markers.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 56](../../56-data-layout-and-vector-stores/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 1.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

An internal assistant answers maintenance questions using manuals with tables, photographs, and revision markers. Some manuals also contain employee contact details that are not needed for retrieval. The team must pick a preparation sequence that limits the indexed data, preserves source citations, and avoids breaking a procedure into fragments that cannot be understood independently.

## The Concept

Start with parsing and redaction before you send content for embedding. Attach a stable document identifier, section or page locator, and source revision to each published chunk. Unnecessary sensitive strings should not enter vectors, metadata, or optional generation context. Masking preserves some structure, redaction removes the value or span, and anonymization requires an assessment that records cannot reasonably be reidentified from retained context. They are not interchangeable claims.

Tokenize using the embedding model's input assumptions. Splitting by character count can clip a long identifier, a structured table, or text in a language whose token-to-character ratio differs from the sample. A fixed window is predictable, while structural chunking can keep titled sections or rows together. Overlap helps where facts cross boundaries but duplicates material. Choose an overlap based on retrieval evaluation, not on a universal default. Image or text vectors need a compatible embedding model and a deliberate retrieval protocol.

The local model follows a sliding token window for a long document. Eight adjacent window transitions each repeat the selected overlap. Duplicated tokens are a cost and redundancy proxy, not the total text size or a hosted service price. In real indexing runs, measure candidate recall and citation accuracy against representative questions, and record the embedding version. A different model can change the representation space even if the dimension happens to stay constant.

## Common Traps

Never use one similarity score as proof that personal data was removed. Inspect both indexed text and metadata, and validate the source-to-chunk mapping after the redaction step. Raising overlap can return many near-identical candidates; check uniquely relevant source passages as well as whether any one candidate contains the phrase.

## Interactive Lab

```figure
aws-mla-58-prepare-documents-and-embeddings
```

Adjust **Overlap tokens per transition** and observe **duplicated tokens**. The figure uses an illustrative
review limit of 160, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 12
python3 main.py 0
python3 main.py 48
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: Which chunking strategy initially fits a manual whose individual sections must stay intact?

Structure-aware chunking follows semantic section boundaries. This preserves procedure steps together and avoids making page layout or character length the sole decision criterion.

### Decision 2: What should a retrieval citation retain after chunking?

Revision and location point to the exact evidence represented by a chunk. An ingestion timestamp or distance is not enough to recover the relevant passage.

### Decision 3: What is a downside of increasing overlap?

Overlap repeats some text across neighboring chunks. More overlap can raise index work or retrieve redundant context without improving document-level coverage.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-chunking.html)
