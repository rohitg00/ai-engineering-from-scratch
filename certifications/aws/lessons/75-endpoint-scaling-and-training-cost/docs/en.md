# Manage Endpoint Capacity, Scaling, and Training Costs

> A regression endpoint is quiet overnight but receives a sharp morning burst.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 04](../../04-cost-guardrails/docs/en.md), [Lesson 67](../../67-inference-modes-and-rollouts/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 4.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A regression endpoint is quiet overnight but receives a sharp morning burst. Training jobs can be restarted from checkpoints; the endpoint cannot tolerate an interrupted request. The engineer must choose distinct cost strategies for serving and training while preserving an approval-ready service objective.

## The Concept

Inspect request rate, latency, errors, concurrency and resource utilization before changing the instance fleet. A high accelerator utilization for short periods may be expected while sustained queue growth or throttle errors push the service past its objective. Test scaling signals, provision enough warm capacity to absorb measured startup delay, and track cooldown and minimum capacity. GPU memory pressure or one oversized model request can require a different change than increasing fleet size.

For SageMaker AI training, compare instance types and training duration, not hourly price alone. Managed Spot Training can lower cost where interruptions are tolerable; checkpointing allows compatible jobs to resume rather than redo all progress. Include storage, preprocessing, failures and data transfer in the budget. A quiet synchronous endpoint may be a candidate for serverless or a different mode if the documented capabilities and latency fit. Shut down training resources and idle experiments when no longer needed.

The local example assumes 1.8 budget units per active instance-hour plus four fixed units. It counts only the variable entered in the lab. Real dollar estimates depend on Region, hardware, commitment, interruptions and utilization; use billing data or a fresh estimate, not fixture constants. Compare the bill with throughput and observed latency, and use tags to connect costs to workloads. Budgets and Cost Explorer can help explain spend but budget visibility does not replace scaling safeguards.

## Common Traps

A lower hourly rate is not necessarily a lower job cost if execution takes much longer. Autoscaling never retroactively serves requests queued before new capacity arrives. Verify whether the workload is bursty, interruptible, or continuously utilized before choosing a capacity strategy.

## Interactive Lab

```figure
aws-mla-75-endpoint-scaling-and-training-cost
```

Adjust **Active instance-hours** and observe **fixture cost units**. The figure uses an illustrative
review limit of 22, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 5
python3 main.py 0
python3 main.py 25
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: A scaling policy starts instances after a steep burst. How can startup impact be reduced?

Warm or predictively prepared capacity helps absorb delays before reactive scaling finishes. Validate the setting with realistic traffic and observed start times.

### Decision 2: How should two training instance types be compared?

Elapsed resource use and interruptions affect total cost. A cheaper hourly instance can cost more per completed job if it runs longer.

### Decision 3: Which service helps investigate the costs of a tagged workload?

Cost Explorer helps analyze and group spend, subject to availability of the cost allocation tags and data. It does not replace runtime metrics.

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
- [AWS technical documentation](https://docs.aws.amazon.com/sagemaker/latest/dg/automatic-scaling.html)
