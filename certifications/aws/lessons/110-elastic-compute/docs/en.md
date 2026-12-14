# Elastic Compute

> Match the runtime model to work duration and operational constraints.

**Type:** Build
**Languages:** Python
**Prerequisites:** 108 Scaling and Load Distribution
**Time:** ~35 minutes

## Learning Objectives

- Identify the measurable requirement that governs the decision.
- Compare the AWS mechanisms against the workload's constraint.
- Predict and reproduce the outcome of a boundary case.
- Produce reviewable evidence for the service architecture.

## Build the Decision

A RAG request's small metadata lookup has short bursts; a nightly corpus re-index runs for hours and needs controlled CPU and memory. Lambda can react to events with little server management, while ECS tasks on Fargate can run containers without a fleet of EC2 hosts. EC2 is appropriate when the workload requires host-level controls, specialized placement, or software not supported by the managed runtime.

### Compare alternatives

Separate concurrency, latency, and aggregate throughput. Lambda reserved concurrency reserves and also caps capacity for a function; provisioned concurrency pre-initializes execution environments. A burst hitting reserved concurrency is a different problem from cold-start latency. Event source backpressure, task placement, and downstream connection pools may set usable throughput lower than the compute tier's own capacity.

See the [AWS documentation](https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html) and the [SAA-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain3.html)
for task 3.2, “Design high-performing and elastic compute solutions.” Look for the condition in the scenario
that rules out a tempting alternative. An answer can name a valid AWS service
and still be wrong if it places a control on the wrong flow, accepts a different
failure scope, or optimizes a metric the stakeholder did not ask for.

### Specify the acceptance rule

Treat the warmed slots as RAG metadata-handler environments, not GPU slots. Measure model inference startup and concurrency separately.

The lab applies the following cases as a small decision table, not as requests to
AWS. Values such as counts, latencies, costs and booleans describe one synthetic
proposal. The first row meets the gate. The second changes a constraint or
observation and fails it. Use the third row to check a second failure mode, or
to show another way to remain within the gate when it passes.

- `burst=12, account_free=16, reserved=12, warm=10, max_cold=2`: accept.
- `burst=13, account_free=16, reserved=12, warm=10, max_cold=3`: reject.
- `burst=12, account_free=11, reserved=12, warm=10, max_cold=2`: reject.

The decisions use synthetic available capacity and warm slots, not a Lambda concurrency forecast. An `accept` result means the fixture meets this lesson's gate; it
does not establish compliance, validate a real policy, or predict AWS billing.
State the units next to any numeric input. Treat a boolean as an observation
you must obtain, not as a setting you can assume from the name of a service.
The code assumes instructionally valid inputs; decide what validation a real
system would need before reusing any calculation.

### Make the evidence reproducible

An independent reviewer should be able to distinguish what you measured from
what you assumed. Give the candidate a short identifier and record both the
nominal observation and a negative case with only one input changed. If the
rule rejects the candidate, identify that input first. Then decide whether to
remediate the design or correct how the measurement was collected. Do not
quietly weaken a requirement to make the result acceptable.

Name which metric would distinguish cold starts from throttles. Describe a concrete symptom that would disprove the result in a
real system. If the symptom is missing, the design might be correct, or the test
might have exercised a different path. Write down the account and Region
boundary as a synthetic label and which control owner would check the result
in an approved live environment.

## Interactive Lab

```figure
aws-110-elastic-compute
```

Predict the first three decisions for the rag request compute scenario before opening the selector. Change the input
and explain which observed value drives the new decision. If more than one
value changes, propose a fourth scenario that isolates exactly one input. This
activity uses the same inputs as the Python example and never calls AWS.

## Practice Lab

Run the demo from this lesson directory:

```bash
python3 code/main.py
```

Read the `accepts` predicate after making your prediction. Create one new
passing fixture and one that misses the requirement by the smallest useful
increment or by flipping only one required observation. Give the rejected
candidate a short name and explain why you cannot substitute an unrelated
control. If an assumption is not represented in the predicate, do not infer it
from the printed result. Add an evidence requirement for it instead.

## Shipped Artifact

In **What This Lesson Ships** or the lesson folder, find `outputs/decision-worksheet.md`.
Create `learning-artifacts/aws/110-elastic-compute/` and copy the worksheet there
before editing it. Record the original decision
and your counterexample so another learner can reproduce both results.
Use a new synthetic workload rather than reusing the service names as evidence.

Name which metric would distinguish cold starts from throttles. Include the input units or allowed values in the artifact.
Then add a follow-up owner for one unresolved assumption. Choose a check that
could change your conclusion: a screenshot of a configuration is often weaker
than an observed request, a recovery exercise, or a measured cost input.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Compare the test labels and printed rows to your predictions. In the review,
write down which case would have incorrectly passed if its relevant condition
were removed. Ask a reviewer to repeat one case without your assistance and
give the reason for their result. If their reasoning and the test disagree,
check the scope of the inputs before changing the rule.

## Capstone Connection

Name which metric would distinguish cold starts from throttles. Tie the record to the MCP service release packet, with a named
owner and the condition under which the team should revisit the trade-off.
For any live alternative, review current service pricing, use an approved
sandbox, log no secrets, and verify teardown independently of launch success.

This independent community curriculum is not affiliated with, endorsed by,
sponsored by, or authorized by AWS. Exam guide edition: SAA-C03, verified
December 13, 2026. Practice results are not AWS scaled scores.
