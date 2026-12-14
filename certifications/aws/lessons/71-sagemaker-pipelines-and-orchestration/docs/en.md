# Orchestrate Reproducible ML Work with SageMaker Pipelines

> A model update starts after a trusted data snapshot arrives.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 62](../../62-training-and-hyperparameter-tuning/docs/en.md), [Lesson 67](../../67-inference-modes-and-rollouts/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 3.3.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A model update starts after a trusted data snapshot arrives. Processing and training run before evaluation, but analysts also need a report of the snapshot's collection lag. The engineer wants safe retries and a visible approval boundary so a delayed data feed never installs an unreviewed model.

## The Concept

Express the workflow as tasks and artifact dependencies. SageMaker Pipelines can coordinate processing, training, model evaluation conditions, and registration. A condition step can act on a recorded metric, but metric production and comparison must use the same definition and population across runs. Pin parameters and input paths to versions rather than an unqualified latest object. Preserve a run ID and immutable outputs so operators can reproduce a decision.

Choose broader orchestration where the task extends beyond the ML pipeline. Step Functions can coordinate AWS service actions and conditional workflow state; EventBridge routes events or starts scheduled actions; MWAA can be appropriate where the team owns an Airflow workflow. An event means a trigger was received, not that the previous run is finished or a dataset is valid. Deduplicate by snapshot identifier and make retry repeat only safe and bounded units. Register as pending when human or independent approval is required.

An independent data lag report lasts six minutes. The main branch has four minutes of processing and a variable training stage. Since the two branches run together, the fixture's critical path is the slower branch plus a fixed two-minute evaluation step after both finish. Real machines queue and fail, so treat the result as a dependency explanation, not a deadline guarantee. Measure wait creation, queue times, retries, and external approval separately before setting an alert.

## Common Traps

Do not add the time of independent branches as if they ran serially. Avoid retries that publish multiple copies of a shared output. A successful trigger should not overwrite a prior snapshot or bypass the model registry condition.

## Interactive Lab

```figure
aws-mla-71-sagemaker-pipelines-and-orchestration
```

Adjust **Training minutes** and observe **minutes on the critical path**. The figure uses an illustrative
review limit of 15, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 7
python3 main.py 1
python3 main.py 20
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: What can route an approved dataset-arrival event to start orchestration?

EventBridge routes events to targets or scheduled actions. A separate workflow must validate the snapshot and coordinate its processing steps.

### Decision 2: How should duplicate snapshot notifications be handled?

A stable snapshot identifier ties repeated events to one unit of work. It also improves lineage when a run is retried or reconciled.

### Decision 3: What should a failed evaluation gate do before model release?

Training completion is not quality approval. Preserve the failed metrics and stop promotion so reviewers can investigate the exact candidate.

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
- [AWS technical documentation](https://docs.aws.amazon.com/sagemaker/latest/dg/pipelines.html)
