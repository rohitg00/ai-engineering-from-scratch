# Trace Foundation Model and Agent Failures

> A maintenance agent sometimes returns short incomplete replies.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 66](../../66-human-and-rag-evaluation/docs/en.md), [Lesson 70](../../70-agent-deployment-and-state/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 4.1.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A maintenance agent sometimes returns short incomplete replies. A dashboard tracks total model latency, but not whether a tool failed or a stream was interrupted. The engineer needs a trace that ties the final user event to the runtime, the selected model, the retrieval step and the authorized tool calls.

## The Concept

Start with an end-to-end request or trace identifier and carry it across permitted service boundaries. Use structured events for model invocation, retrieval, tool calls, retries and final delivery. CloudWatch metrics, logs and traces can complement supported instrumentation, including AgentCore observability features; verify what the deployed path emits and which logs are enabled. Do not expect a service dashboard to name failures that your application never recorded.

Separate failure classes with distinct next actions. A model refusal differs from malformed tool output; a denied authorization is not a dependency outage; an incomplete streaming response may indicate a disconnected client, a timeout, or another termination reason. Record whether the application saw a complete response, not just whether it opened a stream successfully. Model and agent evaluations detect quality failures even when traces look operationally healthy. Inspect whether a missing event is a failure in the workflow or a missing instrumentation hook.

The fixture assumes a three-second model stage and measures extra tool milliseconds. It is a serial example, not a hosted latency promise. Use measured spans and observe token throughput, time to first token, total time, tool failures and variation by version. Do not capture entire prompts, retrieved documents or secrets by default. Limit sensitive trace detail and retention, provide an approved replay workflow, and keep access scoped to the incident roles that need it.

## Common Traps

Do not count a successfully opened connection as a completed streamed answer. Avoid aggregating tool authorization denials with rate limits, because the correct remediation differs. A trace that includes credentials is a new security exposure, not an improvement in observability.

## Interactive Lab

```figure
aws-mla-74-agent-and-foundation-model-observability
```

Adjust **Tool milliseconds** and observe **milliseconds to complete**. The figure uses an illustrative
review limit of 4500, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 800
python3 main.py 0
python3 main.py 5000
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: The stream opens successfully then disconnects before the final token. Which metric would expose this?

Track stream completion separately from initiation. A valid initial status does not prove the application delivered all response content.

### Decision 2: A tool call is denied by policy. Which incident category is most useful?

Classify a denial as a policy decision to avoid retrying it as if it were a transient dependency failure. Record enough safe context to investigate.

### Decision 3: How should production traces handle private prompts and secrets?

Privacy boundaries apply to telemetry as to application data. Collect the minimum useful fields, enforce retention, and limit access to approved operators.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/observability.html)
