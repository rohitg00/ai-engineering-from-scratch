# Choose Foundation Model Hosting and Capacity

> A publisher evaluates a managed language model and a model artifact it already built outside AWS.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 63](../../63-prompting-and-model-customization/docs/en.md), [Lesson 67](../../67-inference-modes-and-rollouts/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 3.1, 3.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A publisher evaluates a managed language model and a model artifact it already built outside AWS. Some customers need predictable throughput at peak periods; another tool is used only a few times a day. The engineer must compare service capabilities and provision capacity without advertising a service quota inferred from a notebook experiment.

## The Concept

Compare Bedrock-hosted inference, supported Bedrock Custom Model Import, and deploying model artifacts with SageMaker AI, which gives control over inference infrastructure and containers. Model import has compatibility requirements; check supported architecture, artifacts, regions, and hosting options for the actual model. Do not confuse importing weights with a fine-tuning job. With a managed FM, also verify context limits, supported throughput options, and whether cross-Region routing meets data residency requirements.

Provision for observed traffic shape. On-demand capacity limits commitment but can encounter quotas or throttling; provisioned capacity can suit a steady measured requirement when supported. With a self-managed GPU endpoint, select accelerator memory and compute based on model footprint, concurrent requests and KV cache, then test realistic token lengths. Memory exhaustion is different from a simple quota refusal. Autoscaling responds to signals and takes time; validate warmup, cooldown and emergency backpressure.

The lab assigns a fixed 8 GB footprint to model weights and reserves 0.75 GB per active request. Compare the total to a 16 GB exercise capacity. The measured dependence can be nonlinear in production because sequence lengths, batching and allocator behavior differ. Repeat load tests with the longest representative requests and record both time to first token and total response time. Prefer evidence from service metrics and controlled load over a spreadsheet number presented as a guarantee.

## Common Traps

A context window is not a throughput allotment. Large inputs may consume more memory or time than short ones even at the same request rate. Avoid importing arbitrary external weights into a managed service without checking compatibility and permission to use the artifacts.

## Interactive Lab

```figure
aws-mla-68-foundation-model-hosting-and-capacity
```

Adjust **Active requests** and observe **GB estimated GPU memory**. The figure uses an illustrative
review limit of 16, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 8
python3 main.py 0
python3 main.py 24
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: What choice gives control of an inference container for compatible externally trained weights?

SageMaker AI hosting supports serving compatible artifacts with a managed inference configuration and container. Object storage and logs alone do not serve predictions.

### Decision 2: What best establishes whether to pay for provisioned throughput?

Steady demand, throttling impact and actual capacity support drive the choice. Context size alone cannot justify a fixed throughput commitment.

### Decision 3: When testing GPU memory, what beyond request count matters?

Active sequences and batch shape affect memory used at inference. Measure representative prompts and generations rather than treating concurrency as a complete estimate.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/model-customization-import-model.html)
