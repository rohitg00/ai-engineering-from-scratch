# Train and Tune a Model with Measurable Objectives

> An engineering team has a labeled feature table and a hard deadline for comparing classifier candidates.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 57](../../57-feature-transforms-and-parity/docs/en.md), [Lesson 61](../../61-choose-modeling-approaches/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 2.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

An engineering team has a labeled feature table and a hard deadline for comparing classifier candidates. A training script runs remotely, and each trial writes an artifact and a validation score. A colleague proposes choosing the most accurate training run and using the held-out test repeatedly to refine the search.

## The Concept

Hyperparameters configure training rather than being fitted by a single training run. Choose a range or list justified by one baseline, select a validation metric, and name the optimization direction explicitly. SageMaker AI Automatic Model Tuning can launch multiple training jobs using specified hyperparameters and a chosen objective. Verify that the training job exposes the metric correctly; a job that finishes without a usable metric cannot be ranked in the way the study intended.

Split the data before tuning. A training fold fits model state, a validation fold supports trial selection, and a reserved test set estimates performance after the choice is frozen. For class imbalance, raw accuracy may reward an all-negative model, so choose an objective such as PR-AUC or a precision/recall condition that reflects the later decision. Store random seeds, dataset version, code and image version, and metric definition. An apparent improvement is not comparable when the split or measurement changed.

Set a study time and cost envelope before picking concurrency. The fixture assumes four independent workers and three minutes per wave; it counts waves by rounding up the trial count divided by four. The final wave still consumes time even if only one worker is doing a trial. Real workloads vary in duration, can queue, and may hit account quotas. Parallel trials can reduce elapsed time without necessarily reducing billed resource-hours; capture both quantities.

## Common Traps

Do not interpret a larger search as independent validation when the same evaluation set is repeatedly consulted. Do not infer that the cheapest single job yields the cheapest study; retry rates and parallel instance hours matter. Record failed or interrupted trials separately rather than averaging them into valid scores.

## Interactive Lab

```figure
aws-mla-62-training-and-hyperparameter-tuning
```

Adjust **Number of trials** and observe **minutes until study completes**. The figure uses an illustrative
review limit of 12, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 10
python3 main.py 1
python3 main.py 24
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: What stays unused until hyperparameters are frozen?

Repeated decisions based on the test set adapt the workflow to it. Reserve it for independent measurement after the tuning and selection process.

### Decision 2: A positive class is rare. Which objective better tests positive-ranking quality than accuracy alone?

Precision-recall behavior is informative about positive retrieval when negatives dominate. Accuracy alone can reward always predicting the majority class.

### Decision 3: A job exits successfully but exposes no parseable validation metric. What should happen?

A healthy process is not evidence of a valid score. Fix or exclude malformed measurements so the study ranking actually reflects the predefined objective.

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
- [AWS technical documentation](https://docs.aws.amazon.com/sagemaker/latest/dg/automatic-model-tuning.html)
