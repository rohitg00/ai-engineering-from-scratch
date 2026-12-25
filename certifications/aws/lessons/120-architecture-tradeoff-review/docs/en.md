# Architecture Trade-off Review

> Defend the design against hard constraints before selecting a winner.

**Type:** Build
**Languages:** Python
**Prerequisites:** 107 Backup and Disaster Recovery, 114 Ingestion and Transformation, 115 Storage Lifecycle Economics, 116 Compute Purchasing, 117 Database Cost Models, 118 Network Cost Models, 119 Observability and Budget Guardrails
**Time:** ~35 minutes

## Learning Objectives

- Identify the measurable requirement that governs the decision.
- Compare the AWS mechanisms against the workload's constraint.
- Predict and reproduce the outcome of a boundary case.
- Produce reviewable evidence for the service architecture.

## Build the Decision

A partner inference API must keep accepting requests during a zone failure and must preserve a managed operational model. A cheap single-zone design fails before scoring. A second Region may add complexity without meeting any additional stated objective. Compare the minimum acceptable design to richer options and identify what change would make a more expensive topology necessary.

### Compare alternatives

Record gates separately from weighted preferences. A design that misses a hard residency, recovery, or authorization requirement cannot purchase a pass through lower cost. Review a proposed change by measuring both normal and degraded behavior. Give every accepted trade-off an owner, a threshold that triggers reconsideration, and a test proving the current assumptions.

See the [AWS documentation](https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html) and the [SAA-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain2.html)
for task 2.2, “Design highly available and/or fault-tolerant architectures.” Look for the condition in the scenario
that rules out a tempting alternative. An answer can name a valid AWS service
and still be wrong if it places a control on the wrong flow, accepts a different
failure scope, or optimizes a metric the stakeholder did not ask for.

### Specify the acceptance rule

Before comparing spend, run a separate recovery check: reconcile accepted inference requests against recovered results and verify that the restored endpoint serves the required model revision. The fixture measures recovery time and data-loss windows; it does not check either outcome. Reject the design if either separate check fails, even if the fixture passes.

The lab applies the following cases as a small decision table, not as requests to
AWS. Values such as counts, latencies, costs and booleans describe one synthetic
proposal. The first row meets the gate. The second changes a constraint or
observation and fails it. Use the third row to check a second failure mode, or
to show another way to remain within the gate when it passes.

- `zones=2, loss_min=15, restore_min=60, cost=100, managed=True`: accept.
- `zones=1, loss_min=1, restore_min=5, cost=60, managed=True`: reject.
- `zones=2, loss_min=16, restore_min=55, cost=80, managed=True`: reject.

These numbers are a stakeholder's fixture limits, not default AWS architecture goals. An `accept` result means the fixture meets this lesson's gate; it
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

Present two defensible designs, a rejected design, and measurements that could reverse the decision. Describe a concrete symptom that would disprove the result in a
real system. If the symptom is missing, the design might be correct, or the test
might have exercised a different path. Write down the account and Region
boundary as a synthetic label and which control owner would check the result
in an approved live environment.

## Interactive Lab

```figure
aws-120-architecture-tradeoff-review
```

Predict the first three decisions for the inference architecture review scenario before opening the selector. Change the input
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
Create `learning-artifacts/aws/120-architecture-tradeoff-review/` and copy the worksheet there
before editing it. Record the original decision
and your counterexample so another learner can reproduce both results.
Use a new synthetic workload rather than reusing the service names as evidence.

Present two defensible designs, a rejected design, and measurements that could reverse the decision. Include the input units or allowed values in the artifact.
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

Present two defensible designs, a rejected design, and measurements that could reverse the decision. Tie the record to the MCP service release packet, with a named
owner and the condition under which the team should revisit the trade-off.
For any live alternative, review current service pricing, use an approved
sandbox, log no secrets, and verify teardown independently of launch success.

This independent community curriculum is not affiliated with, endorsed by,
sponsored by, or authorized by AWS. Exam guide edition: SAA-C03, verified
December 13, 2026. Practice results are not AWS scaled scores.
