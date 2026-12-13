# Storage Lifecycle Economics

> Price the access pattern, including restores and minimum duration.

**Type:** Build
**Languages:** Python
**Prerequisites:** 04 Cost Guardrails, 109 Storage Access Patterns
**Time:** ~35 minutes

## Learning Objectives

- Identify the measurable requirement that governs the decision.
- Compare the AWS mechanisms against the workload's constraint.
- Predict and reproduce the outcome of a boundary case.
- Produce reviewable evidence for the service architecture.

## Build the Decision

A model checkpoint archive is rarely read but must be available within seconds during rollback. A low per-GB archive tier that requires a restore cannot meet that deadline. S3 Glacier Instant Retrieval offers immediate access but has retrieval and storage-duration considerations. Compare its monthly total to Standard-IA with a realistic retrieval estimate, not storage price alone.

### Compare alternatives

Lifecycle configuration can transition or expire objects, but versions and delete markers need explicit attention in versioned buckets. Object Lock and retention obligations may limit deletion. Measure expected object sizes and request volumes, and model transitions, noncurrent objects, retrieval and early deletion. Use Intelligent-Tiering when access is uncertain only after checking monitoring costs and tier eligibility.

See the [AWS documentation](https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html) and the [SAA-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain4.html)
for task 4.1, “Design cost-optimized storage solutions.” Look for the condition in the scenario
that rules out a tempting alternative. An answer can name a valid AWS service
and still be wrong if it places a control on the wrong flow, accepts a different
failure scope, or optimizes a metric the stakeholder did not ask for.

### Specify the acceptance rule

Compare the full cost of retaining and reading rollback checkpoints. If restoration takes longer than the rollback deadline, the cheapest tier is not viable.

The lab applies the following cases as a small decision table, not as requests to
AWS. Values such as counts, latencies, costs and booleans describe one synthetic
proposal. The first row meets the gate. The second changes a constraint or
observation and fails it. Use the third row to check a second failure mode, or
to show another way to remain within the gate when it passes.

- `storage=40, retrieval=25, requests=4, early_delete=0, budget=70, restore_min=1, deadline_min=2`: accept.
- `storage=40, retrieval=25, requests=4, early_delete=5, budget=70, restore_min=1, deadline_min=2`: reject.
- `storage=20, retrieval=5, requests=1, early_delete=0, budget=70, restore_min=3, deadline_min=2`: reject.

All prices are fixture integers in cents and the result is not an AWS quote. An `accept` result means the fixture meets this lesson's gate; it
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

Make a cost comparison with common units and a separate retrieval availability objective. Describe a concrete symptom that would disprove the result in a
real system. If the symptom is missing, the design might be correct, or the test
might have exercised a different path. Write down the account and Region
boundary as a synthetic label and which control owner would check the result
in an approved live environment.

## Interactive Lab

```figure
aws-115-storage-lifecycle-economics
```

Predict the first three decisions for the model checkpoint retention scenario before opening the selector. Change the input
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
Create `learning-artifacts/aws/115-storage-lifecycle-economics/` and copy the worksheet there
before editing it. Record the original decision
and your counterexample so another learner can reproduce both results.
Use a new synthetic workload rather than reusing the service names as evidence.

Make a cost comparison with common units and a separate retrieval availability objective. Include the input units or allowed values in the artifact.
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

Make a cost comparison with common units and a separate retrieval availability objective. Tie the record to the MCP service release packet, with a named
owner and the condition under which the team should revisit the trade-off.
For any live alternative, review current service pricing, use an approved
sandbox, log no secrets, and verify teardown independently of launch success.

This independent community curriculum is not affiliated with, endorsed by,
sponsored by, or authorized by AWS. Exam guide edition: SAA-C03, verified
December 13, 2026. Practice results are not AWS scaled scores.
