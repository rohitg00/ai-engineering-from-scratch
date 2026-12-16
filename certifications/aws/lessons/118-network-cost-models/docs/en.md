# Network Cost Models

> Create a traffic matrix before estimating the monthly bill.

**Type:** Build
**Languages:** Python
**Prerequisites:** 113 Regional and Global Networking, 04 Cost Guardrails
**Time:** ~35 minutes

## Learning Objectives

- Identify the measurable requirement that governs the decision.
- Compare the AWS mechanisms against the workload's constraint.
- Predict and reproduce the outcome of a boundary case.
- Produce reviewable evidence for the service architecture.

## Build the Decision

A private training worker downloads large same-Region S3 datasets through NAT even though it does not need general internet access. A same-Region gateway endpoint can remove that path from NAT processing when route and policy permit. Interface endpoints instead have endpoint and processing charges. Do not assume a change that helps a high-volume path is equally helpful for all low-volume traffic.

### Compare alternatives

Count each leg: internet egress, cross-AZ flow, cross-Region replication, and managed network processing. Review applicable pricing and service exceptions rather than multiplying outbound payload once. For multi-AZ NAT, a NAT gateway in each zone can trade extra fixed fees for availability and fewer cross-zone hops. A cache only saves origin transfers if the workload gets actual hits.

See the [AWS documentation](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html) and the [SAA-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain4.html)
for task 4.4, “Design cost-optimized network architectures.” Look for the condition in the scenario
that rules out a tempting alternative. An answer can name a valid AWS service
and still be wrong if it places a control on the wrong flow, accepts a different
failure scope, or optimizes a metric the stakeholder did not ask for.

### Specify the acceptance rule

Trace model weights and dataset bytes separately through each billed leg. Check whether NAT still serves any package-download traffic before removing it.

The lab applies the following cases as a small decision table, not as requests to
AWS. Values such as counts, latencies, costs and booleans describe one synthetic
proposal. The first row meets the gate. The second changes a constraint or
observation and fails it. Use the third row to check a second failure mode, or
to show another way to remain within the gate when it passes.

- `fixed=100, regional_gb=10, regional_rate=2, nat_gb=20, nat_rate=4, ceiling=200`: accept.
- `fixed=100, regional_gb=11, regional_rate=2, nat_gb=20, nat_rate=4, ceiling=200`: reject.
- `fixed=100, regional_gb=10, regional_rate=2, nat_gb=21, nat_rate=4, ceiling=200`: reject.

Fixture bytes go on every billed leg they traverse; rates are illustrative cents per GB. An `accept` result means the fixture meets this lesson's gate; it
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

Draw the path from each source to each destination before attaching a rate. Describe a concrete symptom that would disprove the result in a
real system. If the symptom is missing, the design might be correct, or the test
might have exercised a different path. Write down the account and Region
boundary as a synthetic label and which control owner would check the result
in an approved live environment.

## Interactive Lab

```figure
aws-118-network-cost-models
```

Predict the first three decisions for the training dataset transfer scenario before opening the selector. Change the input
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
Create `learning-artifacts/aws/118-network-cost-models/` and copy the worksheet there
before editing it. Record the original decision
and your counterexample so another learner can reproduce both results.
Use a new synthetic workload rather than reusing the service names as evidence.

Draw the path from each source to each destination before attaching a rate. Include the input units or allowed values in the artifact.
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

Draw the path from each source to each destination before attaching a rate. Tie the record to the MCP service release packet, with a named
owner and the condition under which the team should revisit the trade-off.
For any live alternative, review current service pricing, use an approved
sandbox, log no secrets, and verify teardown independently of launch success.

This independent community curriculum is not affiliated with, endorsed by,
sponsored by, or authorized by AWS. Exam guide edition: SAA-C03, verified
December 13, 2026. Practice results are not AWS scaled scores.
