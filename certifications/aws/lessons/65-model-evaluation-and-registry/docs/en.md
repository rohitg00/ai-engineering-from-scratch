# Evaluate a Model and Record Its Release Evidence

> A classifier chooses cases for manual inspection.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 60](../../60-data-quality-leakage-and-bias/docs/en.md), [Lesson 62](../../62-training-and-hyperparameter-tuning/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 2.3.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A classifier chooses cases for manual inspection. Missing a true defect is expensive, but each false alert consumes scarce review time. A candidate improves aggregate accuracy, and someone suggests creating a registry package and deploying it immediately. The team needs a threshold rule, slice evidence, and a version that can be traced back to the training run.

## The Concept

Make the action, target, and denominator explicit. Precision asks what fraction of flagged cases were truly positive; recall asks what fraction of true positives were flagged. A cutoff trades these costs, and the best cutoff depends on how many reviews people can handle and what a missed defect costs. Calibration answers a different question: cases with a reported probability should behave like that probability over a suitable population. A ranking measure alone does not certify calibration.

Evaluate on a frozen held-out set and show counts for important slices. If labels arrive later, document their timestamp and known gaps. Separate model differences from threshold changes, and compare a candidate with the incumbent on the same examples and action rule. Add uncertainty or an investigation trigger for low-count slices. Do not fold operational cost and detection quality into one unexplained score.

In SageMaker Model Registry, packages and version groups help track candidates and approval status. Link training data and code identifiers, metric definitions, selected threshold, constraints, and the approval decision with the model. A pending package is inventory, not a release authorization. The fixture assigns five units to each missed case and holds false-alert cost at eight units. This intentionally illustrates only one evaluation slice; use actual confusion counts and estimates before approving a rollout.

## Common Traps

Do not skip the operating threshold just because ROC-AUC improved. A production threshold can still fail the review-capacity target. Do not approve a candidate whose metric definition or held-out population is unknown. A convenient registry package name cannot substitute for versioned evidence.

## Interactive Lab

```figure
aws-mla-65-model-evaluation-and-registry
```

Adjust **Missed defects** and observe **review-weighted cost units**. The figure uses an illustrative
review limit of 38, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 4
python3 main.py 0
python3 main.py 16
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: Which metric answers what proportion of actual defects were caught?

Recall measures the fraction of actual positives identified. Report counts as well so readers can see when a slice has too few examples.

### Decision 2: What should a registry approval link to?

Reproducible data, code, settings, and metrics let reviewers understand exactly what they approved and which artifact they may need to roll back.

### Decision 3: What is the right comparison when a new threshold and model arrive together?

Evaluate the candidate and incumbent on shared data and isolate the threshold change. Otherwise an apparent improvement may come from a changed action rule.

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
- [AWS technical documentation](https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html)
