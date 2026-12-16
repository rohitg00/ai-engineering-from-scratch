# Deploy an Agent with Boundaries Around State and Tools

> A maintenance agent reads work orders, requests authorization for proposed changes, and resumes across messages.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 03](../../03-iam-and-temporary-credentials/docs/en.md), [Lesson 68](../../68-foundation-model-hosting-and-capacity/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 3.1, 3.2.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A maintenance agent reads work orders, requests authorization for proposed changes, and resumes across messages. Operators need to know whether a stored value belongs to the current session, a durable preference, or a pending write. The deployment should limit which tools the agent can invoke and distinguish retrying a read from repeating a write.

## The Concept

Separate runtime, state, and external integrations. Bedrock AgentCore Runtime is one choice for hosting supported agents; Gateway can provide a managed interface to supported tools, and Memory can support state beyond the immediate request depending on configuration. Agent state also includes your own workflow records and stable operation identifiers. Select deployment resources based on latency, session behavior, scaling, underlying agent technology and integration requirements, not just on which tool protocol is familiar.

Scope state by actor and session or tenant as required. Put short-lived context and long-lived state under different retention and access rules. Durable operation state belongs in an authoritative store when a retry needs to determine whether a prior write committed. A model's summary is advisory context, not a permission grant or transaction log. Every tool gateway should validate the request and authorize the current action with least-privilege credentials even when a model proposes it.

The local model assumes retry detection at seven seconds and a configured wait between attempts. It estimates elapsed time before a retry and flags delays beyond 15 seconds. This is not an AgentCore timeout. The model does not authorize repeating a side effect: choose idempotency keys, check server-side receipt or reconciliation status, and cap or stop retries before touching any write path. Production deployments should test session isolation and recovery after the agent process restarts.

## Common Traps

Restarting a runtime does not clear or authorize durable operations. Do not store secrets in conversation memory, and do not retry state-changing tools blindly when the first outcome is unknown. Version tool contracts and measure failure reasons separately from model responses.

## Interactive Lab

```figure
aws-mla-70-agent-deployment-and-state
```

Adjust **Retry wait seconds** and observe **seconds before a retry**. The figure uses an illustrative
review limit of 15, not a service quota, a pricing claim, or a recommended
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

### Decision 1: What should determine whether an earlier tool write committed?

A durable transaction or receipt is evidence of the write. Model summaries can be incomplete or stale and should not authorize repeating an operation.

### Decision 2: How should a multi-tenant agent isolate conversation state?

Isolation requires enforced scope at the storage and application boundaries. Text instructions alone do not stop records from leaking between actors.

### Decision 3: What control helps make retrying a supported write safe?

With server-side enforcement, a stable key can associate duplicates with one operation. A fresh key makes duplicates appear as independent requests.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html)
