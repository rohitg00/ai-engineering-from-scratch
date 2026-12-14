# Detect Data and Model Drift and Respond with Evidence

> A fulfillment model looks healthy on the endpoint dashboard.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 65](../../65-model-evaluation-and-registry/docs/en.md), [Lesson 67](../../67-inference-modes-and-rollouts/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 4.1.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A fulfillment model looks healthy on the endpoint dashboard. Reviewers notice that distances in one region have doubled and that labels take a week to arrive. The team must determine whether the issue is a feature contract break, expected covariate drift, or a real performance loss that requires changing the model.

## The Concept

Monitor input data, model outputs, and eventual label-based performance separately. Data drift is a shift in input distributions; performance degradation must be checked against relevant outcomes. A shift might reflect a holiday workload rather than model decay, while a change in label relationships may hurt quality with no obvious change in input marginals. An endpoint 200 response is not a prediction quality measurement.

Build an appropriate reference baseline and define the sampling window and affected slices. SageMaker Model Monitor can support baseline and scheduled monitoring workflows with data capture subject to its supported modes and requirements. Send operational signals to CloudWatch and attach a runbook that identifies who investigates. Join eventual ground-truth data to prediction identifiers for quality reports; validate label completeness and latency, or the monitoring population can silently shift.

The local fixture holds a baseline rate of eight percentage points and compares it with a recent window. The absolute rate difference allows both rises and falls to trigger review. The fixture does not estimate sampling confidence. Investigate low counts, upstream transforms and seasonal patterns before requiring a retraining job. A drift event should usually start investigation and evaluation; it should not automatically approve any retrained artifact. Preserve a safe previous version and treat retraining, evaluation, approval and rollout as separate events.

## Common Traps

Do not use feature drift as proof of accuracy loss. Conversely, do not ignore a contract break simply because labels are not yet available. Record units, schema, and slice counts, and avoid rolling the baseline forward during an incident without an explicit review.

## Interactive Lab

```figure
aws-mla-73-drift-alerts-and-response
```

Adjust **Recent flagged rate in whole percent** and observe **percentage-point change**. The figure uses an illustrative
review limit of 5, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 10
python3 main.py 0
python3 main.py 30
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: How should delayed ground truth be linked to predictions?

Stable identifiers connect the observed outcome to the specific prediction. Timing and completeness checks prevent misleading measurements on an accidental subset.

### Decision 2: An endpoint returns 200 but predictions become useless. What was missing?

Availability measures service responses, not whether the predictions meet the business objective. Evaluate prediction quality on suitable labels and representative slices.

### Decision 3: What should happen after a seasonal input-shift alert?

A distribution change needs triage. Seasonality can explain some shifts, whereas broken source contracts or real performance decline require different action.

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
- [AWS technical documentation](https://docs.aws.amazon.com/sagemaker/latest/dg/model-monitor.html)
