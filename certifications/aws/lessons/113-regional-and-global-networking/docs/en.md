# Regional and Global Networking

> Select the ingress and routing layer that matches the protocol.

**Type:** Build
**Languages:** Python
**Prerequisites:** 102 Private Network Paths, 104 Ingress and Edge Protection
**Time:** ~35 minutes

## Learning Objectives

- Identify the measurable requirement that governs the decision.
- Compare the AWS mechanisms against the workload's constraint.
- Predict and reproduce the outcome of a boundary case.
- Produce reviewable evidence for the service architecture.

## Build the Decision

A public model-weight download service wants edge caching; a separate inference client uses a TCP protocol and needs static entry addresses and routing to healthy Regional endpoints. CloudFront and Global Accelerator solve different problems. Route 53 can return DNS answers according to routing policy, but cached answers and connection lifetimes affect the pace of a cutover.

### Compare alternatives

Measure the bottleneck: viewer latency, origin latency, routing convergence, or cross-Region throughput. Private connectivity can use Transit Gateway for hub-and-spoke connectivity or VPC peering for pairs; peering does not provide transitive routing. For hybrid requirements compare VPN setup and redundancy with Direct Connect provisioning and capacity, without assuming a private circuit encrypts every packet by default.

See the [AWS documentation](https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html) and the [SAA-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain3.html)
for task 3.4, “Determine high-performing and/or scalable network architectures.” Look for the condition in the scenario
that rules out a tempting alternative. An answer can name a valid AWS service
and still be wrong if it places a control on the wrong flow, accepts a different
failure scope, or optimizes a metric the stakeholder did not ask for.

### Specify the acceptance rule

Evaluate cacheable model weights and a static-IP TCP inference endpoint as separate candidates; do not reuse a cache rule for live generation.

The lab applies the following cases as a small decision table, not as requests to
AWS. Values such as counts, latencies, costs and booleans describe one synthetic
proposal. The first row meets the gate. The second changes a constraint or
observation and fails it. Use the third row to check a second failure mode, or
to show another way to remain within the gate when it passes.

- `requires_cache=True, requires_static_ip=False, tls=True, cache=True, static_ip=False`: accept.
- `requires_cache=True, requires_static_ip=False, tls=True, cache=False, static_ip=True`: reject.
- `requires_cache=False, requires_static_ip=True, tls=True, cache=False, static_ip=True`: accept.

Flags describe observed capabilities for one candidate, rather than implying one service supplies both. An `accept` result means the fixture meets this lesson's gate; it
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

Record the client protocol, whether responses can be cached, and the routing fallback. Describe a concrete symptom that would disprove the result in a
real system. If the symptom is missing, the design might be correct, or the test
might have exercised a different path. Write down the account and Region
boundary as a synthetic label and which control owner would check the result
in an approved live environment.

## Interactive Lab

```figure
aws-113-regional-and-global-networking
```

Predict the first three decisions for the global model delivery and inference scenario before opening the selector. Change the input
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
Create `learning-artifacts/aws/113-regional-and-global-networking/` and copy the worksheet there
before editing it. Record the original decision
and your counterexample so another learner can reproduce both results.
Use a new synthetic workload rather than reusing the service names as evidence.

Record the client protocol, whether responses can be cached, and the routing fallback. Include the input units or allowed values in the artifact.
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

Record the client protocol, whether responses can be cached, and the routing fallback. Tie the record to the MCP service release packet, with a named
owner and the condition under which the team should revisit the trade-off.
For any live alternative, review current service pricing, use an approved
sandbox, log no secrets, and verify teardown independently of launch success.

This independent community curriculum is not affiliated with, endorsed by,
sponsored by, or authorized by AWS. Exam guide edition: SAA-C03, verified
December 13, 2026. Practice results are not AWS scaled scores.
