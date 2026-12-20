# MCP Service Capstone

> Deploy the retrieval step of a RAG service without giving it blanket AWS access.

**Type:** Build
**Languages:** Python
**Prerequisites:** 101 Federation and Roles, 104 Ingress and Edge Protection, 119 Observability and Budget Guardrails, 120 Architecture Trade-off Review
**Time:** ~50 minutes

## Learning Objectives

- Identify the measurable requirement that governs the decision.
- Compare the AWS mechanisms against the workload's constraint.
- Predict and reproduce the outcome of a boundary case.
- Produce reviewable evidence for the service architecture.

## Build the Decision

A RAG client needs source passages about model evaluation and index rollback. The tool ranks two synthetic passages by token overlap and returns the best match with its source ID. No vector database or external model is required; a client would pass this evidence to generation in a complete RAG system. A query with no match returns no context instead of an invented answer.

Keep protocol handling, request admission, and AWS permissions separate. The local process binds only to loopback. In the optional sandbox design IAM authorizes callers at the Lambda function URL; the Lambda execution role only needs bounded logging. The tool accepts a bounded query and never executes commands or uses AWS credentials.

### Compare alternatives

A stateless Streamable HTTP server can respond with JSON and decline a standalone event stream with HTTP 405. Initialization negotiates an agreed version, then a client lists and calls the tool. HTTP reachability is not evidence of authorization: test both an intended caller and a denied caller. Record attempts, alarm routing, budget notifications, and verified removal separately.

See the [AWS documentation](https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html) and the [SAA-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03-domain1.html)
for task 1.2, “Design secure workloads and applications.” Look for the condition in the scenario
that rules out a tempting alternative. An answer can name a valid AWS service
and still be wrong if it places a control on the wrong flow, accepts a different
failure scope, or optimizes a metric the stakeholder did not ask for.

### Specify the acceptance rule

Capture retrieval accuracy for a known query, no-hit handling for an unknown query, and separate IAM, monitoring, budget, and teardown evidence.

The lab applies the following cases as a small decision table, not as requests to
AWS. Values such as counts, latencies, costs and booleans describe one synthetic
proposal. The first row meets the gate. The second changes a constraint or
observation and fails it. Use the third row to check a second failure mode, or
to show another way to remain within the gate when it passes.

- `iam=True, errors_alarm=True, budget=True, tool_ok=True, deleted=True`: accept.
- `iam=False, errors_alarm=True, budget=True, tool_ok=True, deleted=True`: reject.
- `iam=True, errors_alarm=False, budget=True, tool_ok=True, deleted=True`: reject.

A successful tool response does not demonstrate a successful lifecycle. An `accept` result means the fixture meets this lesson's gate; it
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

Collect the protocol, IAM, alarm, budget, and deletion evidence in one delivery packet. Describe a concrete symptom that would disprove the result in a
real system. If the symptom is missing, the design might be correct, or the test
might have exercised a different path. Write down the account and Region
boundary as a synthetic label and which control owner would check the result
in an approved live environment.

## Interactive Lab

```figure
aws-121-mcp-service-capstone
```

Predict the first three decisions for the mcp retrieval capstone scenario before opening the selector. Change the input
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

### Deploy the local MCP service

Run the self-terminating probe. It starts the HTTP handler on an ephemeral
loopback port, discovers the tool, retrieves a known passage, checks two negative
paths, then shuts down and verifies that the port no longer accepts connections.
The deployment, protocol exchange, and teardown are real; IAM, AWS budgets, and
CloudWatch do not run in this local process.

```bash
python3 code/probe.py
```

The tool uses the explicitly pinned [2025-11-25 MCP Streamable HTTP transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports).
It implements a narrow, stateless learning subset, not a latest-version or
general-purpose server. For the optional AWS path, see the
sandbox runbook `outputs/aws-sandbox.md` under **What This Lesson Ships**.

## Shipped Artifact

In **What This Lesson Ships** or the lesson folder, find `outputs/decision-worksheet.md`.
Create `learning-artifacts/aws/121-mcp-service-capstone/` and copy the worksheet there
before editing it. Record the original decision
and your counterexample so another learner can reproduce both results.
Use a new synthetic workload rather than reusing the service names as evidence.

Collect the protocol, IAM, alarm, budget, and deletion evidence in one delivery packet. Include the input units or allowed values in the artifact.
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

Collect the protocol, IAM, alarm, budget, and deletion evidence in one delivery packet. Tie the record to the MCP service release packet, with a named
owner and the condition under which the team should revisit the trade-off.
For any live alternative, review current service pricing, use an approved
sandbox, log no secrets, and verify teardown independently of launch success.

This independent community curriculum is not affiliated with, endorsed by,
sponsored by, or authorized by AWS. Exam guide edition: SAA-C03, verified
December 13, 2026. Practice results are not AWS scaled scores.
