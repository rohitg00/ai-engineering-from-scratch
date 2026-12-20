# Choose a Traditional Model, Foundation Model, or Retrieval

> A retailer wants to flag delayed orders from known structured signals and answer staff questions from changing policy documents.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 07](../../07-model-selection/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 2.1.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A retailer wants to flag delayed orders from known structured signals and answer staff questions from changing policy documents. A vendor wants to use the same large model for both. The engineer must take cost, explainability, output format, labeled data availability, and the freshness of policy evidence into account before selecting a baseline.

## The Concept

For a structured prediction task, begin with a simple executable baseline and a loss or success metric tied to the decision. A supervised classification model can learn a known target from labeled rows; a regression model predicts a numeric quantity. Unsupervised methods can discover groups or unusual records when no target labels exist, but an anomaly score is not a labeled classification result. A prebuilt managed API can be a fit where the task matches its contract, avoiding custom training and operations.

Candidate FMs differ in supported modalities, context, latency, pricing and output quality. Evaluate Bedrock models on a representative task set, not on popularity or context length alone. If the assistant must quote policy evidence as it changes, retrieval can supply current snippets without changing weights. Prompting is a low-cost way to change instructions; fine-tuning can help with consistent behavior when enough high-quality examples exist. None of these approaches guarantees correctness or adheres to security constraints by default.

Map model quality to operations. A small baseline that meets the target with predictable latency may be more valuable than a high-ranking model that misses an endpoint deadline. This lab models a serial classifier path with a fixed 35 ms preprocessing step and an input model latency. Production latency percentiles cannot generally be added independently; the lab variables are single-request observations. Measure held-out accuracy and tail latency separately before committing to any managed or custom design.

## Common Traps

Do not select an FM just because it can emit a number. Evaluate a comparable estimator on the actual operational objective. Conversely, do not use an ungrounded model to generate changing facts merely because its presentation reads well. A polished sentence can conceal that the cited policy or threshold came from the wrong version.

## Interactive Lab

```figure
aws-mla-61-choose-modeling-approaches
```

Adjust **Model execution milliseconds** and observe **milliseconds total**. The figure uses an illustrative
review limit of 100, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 50
python3 main.py 10
python3 main.py 120
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: An internal assistant must cite new policy changes each week. What approach fits?

Retrieval keeps evidence refresh independent of model weights and supports current citations. Context length alone cannot supply missing policy text.

### Decision 2: No given labels exist and operators want candidate outliers for review. Which approach fits?

Unsupervised scoring can prioritize unusual examples without target labels. Operators still need to validate what counts as an actionable anomaly.

### Decision 3: Two Bedrock FMs have different prices and context limits. What best supports a choice?

A shared workload measures quality and operational requirements together. Maximum context or one friendly test does not characterize the application's real traffic.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/models.html)
