# Select a SageMaker AI Inference Mode and Safe Rollout

> A manufacturer scores short inspection requests during a shift, processes archived footage overnight, and occasionally receives large inputs that can wait for a result.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 65](../../65-model-evaluation-and-registry/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 3.1.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A manufacturer scores short inspection requests during a shift, processes archived footage overnight, and occasionally receives large inputs that can wait for a result. Each path needs its own response contract. The engineer must match the contract to a deployment mode and decide when a new version should receive production traffic.

## The Concept

SageMaker AI real-time inference fits interactive requests with low-latency requirements and a persistent endpoint. Serverless inference can fit intermittent synchronous traffic when the documented feature, resource, and startup constraints are acceptable. Asynchronous inference moves work behind a queue and is suited to larger or longer requests that can return out of band. Batch Transform fits an offline collection whose outputs need not be delivered as synchronous responses. Decide against the actual payload size, response deadline, hardware needs, load shape and pricing; a single mode does not win all four comparisons.

Treat the rollout as a second decision. A canary sends a limited portion of live traffic to the revision so you can compare outcomes against a baseline; a shadow test lets a second variant see a copy of requests without returning its result to the caller. Ensure that duplicated inference has no external side effects and that the team has the required capture approval. A blue/green deployment keeps a previous environment available for a defined rollback plan. Alarms and rollback triggers must identify which version failed.

This local figure models a canary with 10,000 requests and treats each whole percentage point shifted as 100 caller-visible requests. Its 700-request exposure limit is an example, not a platform maximum. Production risk is not uniformly distributed; one high-impact request can matter even if a canary percentage is small. Use version-tagged quality and latency signals, enough observations to interpret them, and a time-bounded rollback owner.

## Common Traps

Do not use a queue without acknowledging that it changes the response protocol. Do not count shadow responses as live user success, and avoid directing all traffic to a new version merely because an endpoint health check succeeded.

## Interactive Lab

```figure
aws-mla-67-inference-modes-and-rollouts
```

Adjust **Traffic shifted in whole percent** and observe **caller-visible canary requests**. The figure uses an illustrative
review limit of 700, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 5
python3 main.py 0
python3 main.py 30
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: Callers submit large inputs and can fetch results later. Which inference mode fits?

An asynchronous response contract decouples request submission and result retrieval. Verify payload and duration limits for the chosen service mode.

### Decision 2: Which test duplicates requests without showing candidate responses to users?

Shadowing observes a candidate without using its responses. Canary results do reach a controlled portion of live callers and therefore carry different exposure.

### Decision 3: What helps trigger rollback for a bad canary?

Version-specific outcome signals distinguish candidate regressions from an unrelated incident. Define decision thresholds and an operator or automated rollback policy upfront.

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
- [AWS technical documentation](https://docs.aws.amazon.com/sagemaker/latest/dg/deploy-model-options.html)
