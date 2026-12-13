# AgentCore Tool Boundaries and Human Approval

> A signed but expired decision must not authorize the requested state change.

**Type:** Build
**Languages:** Python
**Prerequisites:** 152-bedrock-rag-and-inference, 03-iam-and-temporary-credentials
**Time:** ~45 minutes

## Learning Objectives

- Assign responsibility for the decision to execute
- Compare content screening with server-side authorization
- Quantify remaining approval validity in minutes for the claim adjustments scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Meadow Mutual

An assistant can summarize claim files. The same assistant can propose refunds, but the insurer must prove that no payment can be released without a signed decision tied to that exact adjustment.

## Design the Decision

Separate the untrusted model proposal from the authority to run a tool. AgentCore Runtime can host agent workloads, Gateway can make authorized tools discoverable, and AgentCore Identity can support identity and credential flows. Treat the calls those components send as requests, not approvals. The tool validates tenant, action and resource independently. An authentic adjuster who can look at a claim is not necessarily authorized to issue a refund. Scope workload credentials by purpose, and make write requests carry a stable idempotency key.

Bedrock Guardrails can apply content policies but they do not grant or deny a payment in a business workflow. Use a server-side approval state, for example a Step Functions callback workflow with expiry. Bind approval to the claim, amount, currency, recipient and version. Deny modified or stale proposals and make the final executor enforce the decision exactly once at the business boundary. Log the correlation ID and redacted decision; full claim contents are not needed for most approval evidence. Distinguish retries of the same proposal from a newly proposed amount.

The design review checks 2.5 Design security and responsible AI controls; 1.2 Integrate AI and ML services into architectures. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain2.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **remaining approval validity in minutes** against the **minimum validity at execution**. Its ordinary observation is 5; compare it with 15 and 0. These are synthetic observations, not AWS prices, defaults, or measured guarantees. A signed but expired decision must not authorize the requested state change. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Try the approved, changed-amount, expired and retried versions of the same refund; reconcile the payment record with the approval evidence. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-153-agentcore-and-human-approval
```

Read the fields in the order shown above the selector. Predict the verdict before switching to Boundary failure. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `ttl_minutes`, `approved_cents`, `proposed_cents`, `prior_executions`. Hold tenant, claim and currency constant; in production all must be bound to the approval and checked atomically. Keep each input in its stated unit; none refers to a live account. The demo compares the three reviewed cases. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(15, 1200, 1300, 0)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Meadow Mutual, try the approved, changed-amount, expired and retried versions of the same refund; reconcile the payment record with the approval evidence. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Approval binding and retry contract for the refund executor](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/153-agentcore-and-human-approval/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Tenant, operation and resource**, **Exact approval fields and expiry**, and **Duplicate request and changed-amount behavior**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Include the approval lifetime, replay policy, and proof that the final executor binds approval to the exact version. A content filter alone fails the security gate. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
