# Event-Driven and Container Platforms

> A consumer offset is useful only while the original records remain available.

**Type:** Build
**Languages:** Python
**Prerequisites:** 150-sap-c03-architecture-review
**Time:** ~45 minutes

## Learning Objectives

- Choose delivery semantics for retained events
- Distinguish replay, fan-out and immediate notification
- Quantify retained history in hours for the cargo status processing scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Hawthorn Docks

Cargo scanners publish duplicates and bursts. Customers need live status, but accounting needs to replay records from a known point. The container team also wants service-to-service discovery and centralized image scanning.

## Design the Decision

Separate the event transport from the client connection. Kinesis Data Streams supports retained replay and ordering within a shard; choose the partition key for the ordering unit, not for the client address. SQS queues suit independently retried work and isolate busy consumers. EventBridge rules route business events by fields, but consumers should not assume globally ordered events. An API Gateway WebSocket API can deliver updates to connected dispatchers without making the device connection the system of record. Build a small idempotency store or enforce a uniqueness rule at the write boundary.

Place HTTP services behind an Application Load Balancer when routing by path helps; choose a Network Load Balancer when the requirement is at the transport layer. ECS Service Connect helps ECS services discover and connect to one another; VPC Lattice can simplify application networking across VPCs and accounts. Neither replaces an event log. Use ECR scan signals and lifecycle policies deliberately; exempt artifacts needed for a known rollback and prove the reverse promotion path. A durable workflow may span container jobs, Lambda tasks or human waits; record which step may safely run twice.

The design review checks 1.1 Design architectures built for the cloud. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain1.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **retained history in hours** against the **minimum replay window**. Its ordinary observation is 24; compare it with 72 and 8. These are synthetic observations, not AWS prices, defaults, or measured guarantees. A consumer offset is useful only while the original records remain available. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Throttle one consumer and inject a duplicate scanner record; measure lag and verify a replay from the agreed checkpoint never duplicates the accounting entry. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-151-event-driven-and-container-platforms
```

Read the fields in the order shown above the selector. Predict the verdict before switching to Boundary failure. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `retention_hours`, `lag_hours`, `buffer_hours`. The lag is measured from the oldest record needed; the buffer covers time to recover before retention expires. Keep each input in its stated unit; none refers to a live account. The demo compares the three reviewed cases. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(36, 25, 12)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Hawthorn Docks, throttle one consumer and inject a duplicate scanner record; measure lag and verify a replay from the agreed checkpoint never duplicates the accounting entry. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Consumer replay worksheet with offsets and ordering keys](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/151-event-driven-and-container-platforms/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Event partitions and retained window**, **Consumer checkpoint and worst-case lag**, and **Ingress choice, scanning and rollback digest**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Preserve a replay offset, retention settings and the ordering key in the packet. Note which audit task needs history and which client path only needs current state. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
