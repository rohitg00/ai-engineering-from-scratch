# Storage Access Patterns

> Choose a storage interface before comparing throughput.

**Type:** Build
**Languages:** Python
**Prerequisites:** 100 Architecture Decisions
**Time:** ~35 minutes

## Learning Objectives

- Identify the measurable requirement that governs the decision.
- Compare the AWS mechanisms against the workload's constraint.
- Predict and reproduce the outcome of a boundary case.
- Produce reviewable evidence for the service architecture.

## Build the Decision

Versioned model weights need object keys and lifecycle rules. Evaluation workers sharing a Linux dataset tree need concurrent POSIX-style access. A self-hosted vector index on EC2 needs a low-latency block device. S3, EFS, and EBS solve those different interface requirements. Single-AZ EBS volumes are zonal; volume snapshots have different placement semantics. Some EBS types and instance combinations support specialized Multi-Attach, not a generic shared file service.

### Compare alternatives

Size throughput and IOPS with workload shape, not capacity alone. Sequential large reads can hit throughput before IOPS; small random reads can invert the bottleneck. EFS throughput mode, EBS type, and S3 parallel access patterns solve different limits. A backup, a mount, and a durable object are not substitutes: describe the consumer and recovery behavior before choosing the service.

See the [AWS documentation](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html) and the [SAA-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain3.html)
for task 3.1, “Determine high-performing and/or scalable storage solutions.” Look for the condition in the scenario
that rules out a tempting alternative. An answer can name a valid AWS service
and still be wrong if it places a control on the wrong flow, accepts a different
failure scope, or optimizes a metric the stakeholder did not ask for.

### Specify the acceptance rule

Model the byte rate of checkpoint shards separately from the IOPS of smaller vector-index reads. The supplied traces are synthetic, not volume specifications.

The lab applies the following cases as a small decision table, not as requests to
AWS. Values such as counts, latencies, costs and booleans describe one synthetic
proposal. The first row meets the gate. The second changes a constraint or
observation and fails it. Use the third row to check a second failure mode, or
to show another way to remain within the gate when it passes.

- `horizon_s=1, bytes_per_io=4194304, operations=64, limit_iops=100, limit_mib_s=256`: accept.
- `horizon_s=1, bytes_per_io=4194304, operations=65, limit_iops=100, limit_mib_s=256`: reject.
- `horizon_s=1, bytes_per_io=4096, operations=101, limit_iops=100, limit_mib_s=256`: reject.

The idealized budget treats operations and byte throughput as two independent ceilings. An `accept` result means the fixture meets this lesson's gate; it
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

Record the storage interface and calculate peak IOPS and MiB/s from a synthetic trace. Describe a concrete symptom that would disprove the result in a
real system. If the symptom is missing, the design might be correct, or the test
might have exercised a different path. Write down the account and Region
boundary as a synthetic label and which control owner would check the result
in an approved live environment.

## Interactive Lab

```figure
aws-109-storage-access-patterns
```

Predict the first three decisions for the model weights and vector index I/O scenario before opening the selector. Change the input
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
Create `learning-artifacts/aws/109-storage-access-patterns/` and copy the worksheet there
before editing it. Record the original decision
and your counterexample so another learner can reproduce both results.
Use a new synthetic workload rather than reusing the service names as evidence.

Record the storage interface and calculate peak IOPS and MiB/s from a synthetic trace. Include the input units or allowed values in the artifact.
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

Record the storage interface and calculate peak IOPS and MiB/s from a synthetic trace. Tie the record to the MCP service release packet, with a named
owner and the condition under which the team should revisit the trade-off.
For any live alternative, review current service pricing, use an approved
sandbox, log no secrets, and verify teardown independently of launch success.

This independent community curriculum is not affiliated with, endorsed by,
sponsored by, or authorized by AWS. Exam guide edition: SAA-C03, verified
December 13, 2026. Practice results are not AWS scaled scores.
