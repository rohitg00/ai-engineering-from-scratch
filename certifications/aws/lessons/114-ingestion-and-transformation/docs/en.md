# Ingestion and Transformation

> Choose buffering and processing around the replay requirement.

**Type:** Build
**Languages:** Python
**Prerequisites:** 105 Queues, Events, and Workflows, 109 Storage Access Patterns
**Time:** ~35 minutes

## Learning Objectives

- Identify the measurable requirement that governs the decision.
- Compare the AWS mechanisms against the workload's constraint.
- Predict and reproduce the outcome of a boundary case.
- Produce reviewable evidence for the service architecture.

## Build the Decision

An inference fleet streams synthetic latency and model-revision events. One team needs independent consumers to replay recent events; another needs buffered delivery to an S3 analytics destination. Kinesis Data Streams and Amazon Data Firehose fit those distinct needs. A partition key influences record placement in Data Streams, so benchmark uneven producer traffic and plan for lag when consumers pause.

### Compare alternatives

Glue can transform batch data, and Athena can query data in S3 without running a permanent query fleet. Use columnar formats and select meaningful partitions so queries scan less data. Tiny files can hurt planning and throughput. For late or duplicate events, document how the job decides whether to overwrite, append, or quarantine outputs before increasing the worker count.

See the [AWS documentation](https://docs.aws.amazon.com/streams/latest/dev/introduction.html) and the [SAA-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain3.html)
for task 3.5, “Determine high-performing data ingestion and transformation solutions.” Look for the condition in the scenario
that rules out a tempting alternative. An answer can name a valid AWS service
and still be wrong if it places a control on the wrong flow, accepts a different
failure scope, or optimizes a metric the stakeholder did not ask for.

### Specify the acceptance rule

Size the event replay window for an evaluator outage plus catch-up. Key replay evidence by model revision and confirm that a corrected consumer recovers the missing metrics.

The lab applies the following cases as a small decision table, not as requests to
AWS. Values such as counts, latencies, costs and booleans describe one synthetic
proposal. The first row meets the gate. The second changes a constraint or
observation and fails it. Use the third row to check a second failure mode, or
to show another way to remain within the gate when it passes.

- `retention_h=24, outage_h=10, catchup_h=14, can_replay=True`: accept.
- `retention_h=24, outage_h=11, catchup_h=14, can_replay=True`: reject.
- `retention_h=24, outage_h=10, catchup_h=14, can_replay=False`: reject.

The lab uses a deliberately conservative replay window that covers the outage and catch-up. An `accept` result means the fixture meets this lesson's gate; it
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

Choose the point to checkpoint a stream and record the replay and deduplication policy. Describe a concrete symptom that would disprove the result in a
real system. If the symptom is missing, the design might be correct, or the test
might have exercised a different path. Write down the account and Region
boundary as a synthetic label and which control owner would check the result
in an approved live environment.

## Interactive Lab

```figure
aws-114-ingestion-and-transformation
```

Predict the first three decisions for the replayable model telemetry scenario before opening the selector. Change the input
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
Create `learning-artifacts/aws/114-ingestion-and-transformation/` and copy the worksheet there
before editing it. Record the original decision
and your counterexample so another learner can reproduce both results.
Use a new synthetic workload rather than reusing the service names as evidence.

Choose the point to checkpoint a stream and record the replay and deduplication policy. Include the input units or allowed values in the artifact.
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

Choose the point to checkpoint a stream and record the replay and deduplication policy. Tie the record to the MCP service release packet, with a named
owner and the condition under which the team should revisit the trade-off.
For any live alternative, review current service pricing, use an approved
sandbox, log no secrets, and verify teardown independently of launch success.

This independent community curriculum is not affiliated with, endorsed by,
sponsored by, or authorized by AWS. Exam guide edition: SAA-C03, verified
December 13, 2026. Practice results are not AWS scaled scores.
