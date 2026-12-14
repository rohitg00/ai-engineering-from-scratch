# Control Token, Agent, and Vector Workload Costs

> A support assistant's task traffic barely changes, but the bill rises after an agent release.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 69](../../69-knowledge-base-indexing-and-refresh/docs/en.md), [Lesson 74](../../74-agent-and-foundation-model-observability/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 4.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A support assistant's task traffic barely changes, but the bill rises after an agent release. The retriever now sends more context and a tool is retried more often. The engineer must distinguish per-request model expense from embeddings, vector storage, and repeated calls before proposing an optimization.

## The Concept

Break cost down by component and unit. Hosted foundation model prices can vary by model, Region, input and output token units and throughput option. Embedding generation is compute that can run at ingestion and at query time; vector storage and search have their own costs. Agent workflows add model turns, tool invocations, attempts, and possibly orchestration or storage expenses. Measure successful tasks as well as requests so failed loops do not count as productive output.

Approach optimization as a quality-constrained change. Shorten redundant instructions and retrieved text, limit context to useful candidates, cap tool retries, and avoid regenerating unchanged embeddings. Smaller models or model routing may provide acceptable behavior on some tasks, but compare safety, quality, latency and cost on matched examples. Where supported, prompt caching can help repeated stable inputs; do not assume all traffic is cacheable or that cached content can be safely shared across identity boundaries.

In this lab a fixed retrieval and input workload costs four synthetic units and each additional model turn costs three synthetic units. The example uses one price per turn only to isolate the effect of repeated calls. For real cost attribution record separate input/output token counts, model IDs, retries by reason, and storage or index query usage. Compare bill changes against actual traffic before planning provisioned throughput. Apply ceilings and recovery paths rather than forbidding all legitimate retries.

## Common Traps

Avoid optimizing a cost average while a small group of requests spins through a large number of turns. Report the tail. Do not cache sensitive retrieval results under shared keys or shrink context until required evidence disappears. Cost improvements must preserve outcome and authorization constraints.

## Interactive Lab

```figure
aws-mla-76-agent-token-and-vector-cost
```

Adjust **Additional agent model turns** and observe **fixture cost units per task**. The figure uses an illustrative
review limit of 22, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 3
python3 main.py 0
python3 main.py 18
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: An unchanged document is re-embedded on every sync. What saves work safely?

Version-aware reuse avoids redundant compute without assuming that changed content or a new embedding model is compatible with old vectors.

### Decision 2: A prompt optimization cuts tokens but removes necessary evidence. What should the release do?

A cost improvement is not successful if required quality falls. Compare factual grounding and task outcomes on the same workload before release.

### Decision 3: Which pattern reduces wasted expense during repeated tool failures?

Bounded retries and failure attribution prevent uncontrolled expense and expose the cause, while preserving a deliberate recovery or escalation path.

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
- [AWS technical documentation](https://aws.amazon.com/bedrock/pricing/)
