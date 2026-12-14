# Keep Feature Transforms Consistent from Training to Serving

> A shop trains a late-order classifier on historical order aggregates.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 55](../../55-batch-and-stream-ingestion/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 1.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A shop trains a late-order classifier on historical order aggregates. The offline job fills missing durations with a training-set median, but the endpoint replaces missing durations with zero. Its schema still matches. The engineer must catch this silent skew and decide how to publish transformations and retrieve features without using information that was not known when a past prediction would have been made.

## The Concept

Separate state learned from data from stateless computations. A scaler, vocabulary, or imputer is fitted only on the training partition. The fitted values are artifacts with versions, just like model weights; apply the exact same transform state to validation and production. Simple deterministic mappings are still versioned because a change in units or null handling changes the model's inputs.

For reproducible offline training, an as-of join uses feature values available at the timestamp the training example represents. A join to the newest record for an entity can leak future information while looking valid by column name. An online store serves fresh values by record identifier for low-latency inference; an offline store is used for historical records and analysis. SageMaker Feature Store offers online and offline stores for these distinct requirements. Store event time and the transform version so a serving vector can be compared with its historical replay.

Run a parity check on held-back fixtures that include already-valid values, nulls, and time-boundary records. The supplied decision model scores only one input feature: offline uses a median of 12 for a record with a missing duration, while serving uses the fallback entered in the figure. Its absolute difference is compared with a one-unit tolerance. A production parity test also checks feature order, units, type conversions, retrieval behavior under timeout, and whether the version your model expects actually reached the endpoint.

## Common Traps

Matching field names or vector shapes doesn't guarantee parity. A valid numeric zero could be a sentinel in one pipeline and a real reading in another. When feature data arrives late, distinguish what was known at prediction time from what you now know about an old event. Fix the data join rather than retraining on biased features.

## Interactive Lab

```figure
aws-mla-57-feature-transforms-and-parity
```

Adjust **Serving fallback** and observe **units of feature skew**. The figure uses an illustrative
review limit of 1, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 10
python3 main.py 0
python3 main.py 24
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: Which join prevents the training set from seeing future updates?

An as-of join uses data already known at the example timestamp. Joining the latest row or waiting for the label can expose future values that will not exist when serving.

### Decision 2: What should an endpoint use for low-latency retrieval by entity?

An online store is designed for low-latency access to individual entities. The offline store supports historical data, training, and larger scans rather than endpoint lookups.

### Decision 3: Identical feature names hide different null handling. What catches this?

Sending the same missing-value fixtures through both versions compares actual numeric inputs to the model. Structural schemas do not encode fitted statistics or fallback behavior.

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
- [AWS technical documentation](https://docs.aws.amazon.com/sagemaker/latest/dg/feature-store.html)
