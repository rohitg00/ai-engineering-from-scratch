# SAP-C03 Architecture Review

> Response time is a property of the API boundary, not of a queue or payment provider.

**Type:** Build
**Languages:** Python
**Prerequisites:** 00-exam-guides-and-versions, 01-aws-service-glossary
**Time:** ~45 minutes

## Learning Objectives

- Define the checkout acknowledgement boundary
- Identify the outcome that has actually become durable
- Quantify request duration in ms for the station ticketing scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Brindle Rail

The rail operator must sell tickets when a payment provider is slow, but cannot issue a paid ticket twice. An API that both charges and issues a ticket before returning is easy to explain and hard to recover. The operator wants an architecture packet another team can approve without a meeting.

## Design the Decision

Model the difference between acknowledging a request and completing it. Put an explicit lifecycle on the order: accepted, payment pending, paid and issued. Store the payment provider's reference with the order. A retry of the same order changes no business outcome once that order is issued. If payment is ambiguous after a timeout, reconcile the provider's status before charging again. An SQS queue gives a durable handoff but an at-least-once delivery contract still requires idempotent processing. A Step Functions workflow can coordinate a durable multi-step process, but orchestration does not turn the payment API into an atomic transaction.

An alternative is a synchronous design with a fast provider and a tight timeout. Keep it only if there is a safe ambiguous-payment path and if the measured request budget can tolerate waiting. A second alternative is to send each event to SNS when separate consumers need the same fact; this does not supply a sequencing contract between their side effects. The architect should write an ADR that records the chosen boundary and what evidence would overturn it. A platform owner may approve the queue, while the commerce owner must approve the definition of a paid order.

The design review checks 1.1 Design architectures built for the cloud. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. This track follows SAP-C03, effective November 17, 2026. SAP-C02 was in use through November 16 and had four domains; C03 has five. Do not use an older blueprint or third-party question bank to infer today’s task coverage. AWS publishes 75 questions (65 scored, 10 unscored), 180 minutes, a 300 USD base fee and a 750 minimum scaled score. Use the official booking page for localized pricing. Course percentages are raw practice scores, not scaled AWS scores. [Compare editions](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/sap-03-comparison.html).

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **request duration in ms** against the **maximum API response**. Its ordinary observation is 800; compare it with 350 and 1,400. These are synthetic observations, not AWS prices, defaults, or measured guarantees. Response time is a property of the API boundary, not of a queue or payment provider. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Snapshot the order state at the timeout and after two retries; verify the provider receives no duplicate charge and the operator can reconcile an uncertain result. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-150-sap-c03-architecture-review
```

Read the fields in the order shown above the selector. Predict the verdict before switching to Boundary failure. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `work_ms`, `overhead_ms`, `limit_ms`. Reconcile payment in a separate durable workflow; this lab only computes the synchronous response budget. Keep each input in its stated unit; none refers to a live account. The demo compares the three reviewed cases. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(501, 300, 800)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Brindle Rail, snapshot the order state at the timeout and after two retries; verify the provider receives no duplicate charge and the operator can reconcile an uncertain result. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Order and payment lifecycle with reconciliation actions](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/150-sap-c03-architecture-review/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **API acknowledgement and payload**, **Order states and durable write**, and **Settlement lookup and duplicate proof**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Capture order IDs and payment references before evaluating replay. An accepted response should link to a status endpoint, not fabricate a paid ticket. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
