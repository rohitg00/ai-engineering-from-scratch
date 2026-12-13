# Elasticity and high availability

> An EC2 GPU inference fleet scales out during a burst, but all ready targets sit in one Availability Zone. An instance is not serving capacity until its weights load and it can run inference.

**Type:** Build
**Languages:** Python
**Prerequisites:** Incident remediation and performance
**Time:** ~35 min

## Learning Objectives

- Explain Auto Scaling and load-balancer health using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Measure backlog per ready model server and set warmup from observed weight-load times. Compare accelerator spend per successful inference and cap idle capacity without placing all warm replicas in one zone. A TCP listener alone cannot verify that the model loaded.

EC2 Auto Scaling distinguishes minimum, desired and maximum capacity. Target tracking uses a metric that represents utilization or work per capacity unit. For a queue, divide backlog by workers and relate the target to the acceptable wait and processing time. Use instance warmup and pick sensible maximums; scaling up too late and scaling down too early are different failures.

An Elastic Load Balancing health check reflects the request that it actually sends to the target. A TCP check can succeed while an HTTP readiness endpoint fails. Align port, protocol and expected status; do not include every external dependency in readiness without considering the effect of ejecting all targets during dependency degradation.

Inventory placement across Availability Zones independently of capacity. For a relational database, choose an RDS deployment that provides the failover and read capacity you need; a traditional Multi-AZ DB instance standby is not a read target. Test fault recovery and reconnect behavior; a healthy standby or an extra target exists does not prove the application recovers on time.

## Interactive Lab

```figure
aws-203-elasticity-and-high-availability
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| Balanced GPU fleet at backlog target | `[[2,2],80,20]` | hold |
| Inference backlog above target | `[[2,2],81,20]` | scale out |
| Ready model targets in one zone | `[[4,0],40,20]` | restore zone diversity |
| No ready model targets | `[[0,0],12,20]` | restore service |
| Uneven GPU counts across healthy zones | `[[1,2],30,20]` | hold |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

At three ready targets and 60 waiting jobs, the local backlog per target is 20. One zone loses both of its targets; even if backlog stays at 60 the per-target signal triples. The model chooses to restore zone diversity first because a single failure boundary is already visible. A live operation may also need temporary scaling to protect the surviving zone while investigating.

Repeat with a new target that starts but fails readiness: do not add it to the healthy count. Include a time series of desired, running and ready counts in the artifact to expose slow warmup or an unhealthy launch template.

Compare two one-hour tests of the same inference load. A two-zone warm fleet consumes four GPU-hours and completes 1,800 inferences within the latency target; keeping an extra GPU hot consumes five GPU-hours and raises that count to 1,900. At a synthetic rate of $2 per GPU-hour, the options cost about $4.44 and $5.26 per 1,000 on-time inferences, respectively. Record the price premium and the change in successful requests before recommending a minimum. If the smaller fleet cannot survive a zone interruption within the latency objective, the lower unit cost is not enough to recommend it.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/203-elasticity-and-high-availability/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 2](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain2.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
