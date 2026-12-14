# Gate Training Data for Quality, Leakage, and Bias

> A lending support team builds a synthetic routing model; it does not make lending decisions.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 57](../../57-feature-transforms-and-parity/docs/en.md), [Lesson 59](../../59-foundation-model-training-data/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 1.3.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A lending support team builds a synthetic routing model; it does not make lending decisions. Data includes support tickets and generated summaries across different intake channels. Some case IDs recur in multiple snapshots, timestamps disagree, and quality looks high when averaged across the entire dataset. The engineer must protect the split and still notice that one small channel has much higher missingness.

## The Concept

Start with sources, schema, and business invariants: validate accepted types and units, a range consistent with sensor or form behavior, completeness in required fields, and uniqueness where duplicates change the sample population. Glue Data Quality can express checks in a data pipeline. Record whether a failure quarantines rows, blocks the batch, or opens a review; making everything silently nullable can turn a clear upstream incident into model drift.

Split on the entity or time boundary that matches intended deployment. A random row split can put different versions of one case in training and evaluation. Calculate checks using point-in-time inputs, never later case dispositions that would not be known at inference. Imputation statistics, scaling parameters, or resampling must be configured with training data only to avoid learning the held-out data.

Coverage and error can vary across segments even when a weighted aggregate passes. Compare meaningful slices by data type, source, and relevant group membership; report counts and use caution with small denominators. SageMaker Clarify is one option for bias analysis; it does not turn aggregate metrics into a fairness conclusion. The fixture holds overall missingness at three percentage points and measures the absolute gap to one slice. Gaps are an investigation trigger; the affected group still needs enough evidence and a review of the real harm and scope.

## Common Traps

A unique row ID is not enough if the same underlying case occurs across snapshots. Conversely, do not automatically remove repeated events that describe genuinely different outcomes. For text or image fixtures, check appropriate invariants (legible, relevant, safe, and not duplicated) rather than pretending a numeric range test covers all modalities.

## Interactive Lab

```figure
aws-mla-60-data-quality-leakage-and-bias
```

Adjust **Slice missing rate in whole percent** and observe **percentage-point gap**. The figure uses an illustrative
review limit of 4, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 6
python3 main.py 0
python3 main.py 20
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: A duration column unexpectedly changes from minutes to seconds. Which check helps?

Type and name can remain unchanged after a unit error. A unit contract and range checks capture the semantic mismatch before the values reach a model.

### Decision 2: Average missingness passes but a small route's missingness rises. What is the next step?

Slice metrics expose concentrated quality failures and counts support interpretation. The aggregate alone can mask a serious problem in a small intake population.

### Decision 3: Which records may determine fitted imputation values?

Fitting on held-out data makes the transform incorporate information not available during actual model training. Apply the fitted training transform unchanged to evaluation.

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
- [AWS technical documentation](https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html)
