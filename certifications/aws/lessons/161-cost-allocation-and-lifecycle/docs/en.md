# Cost Allocation and Lifecycle

> Keep unknown inference spend visible and reconcile to the independent bill.

**Type:** Build
**Languages:** Python
**Prerequisites:** 159-compute-and-inference-unit-economics
**Time:** ~45 minutes

## Learning Objectives

- Allocate direct, shared and unknown usage
- Reconcile charged units against independent totals
- Quantify unallocated usage in percent for the shared inference chargeback scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Alder Robotics

Three workspaces share model inference and a training archive. Finance needs reproducible charges from per-team tokens and accelerator usage, even when a client omits its tenant label.

## Design the Decision

Write an allocation rule for direct, shared and unattributed spend. Activate relevant cost allocation tags and use a detailed billing export to reconcile totals. Use Cost Categories to group line items under a finance taxonomy, not to fill in nonexistent measurements. Split shared charges on a stable driver such as measured tokens or GB-months. Keep unattributed spend visible instead of silently reassigning it; make the service owner responsible for reducing it.

Use Budgets and Cost Anomaly Detection as monitoring signals, not a universal enforcement boundary. Keep request or worker limits in the execution path. Model cost of duplicate snapshots and data retention, with an explicit exception for records that cannot legally be deleted. Align lifecycle rules for the destination copy, not only the producer. Evaluate observability spend by examining log bytes, metric cardinality and retention; preserve reliability metrics while dropping redundant debug data. A dashboard cannot establish an audit trail if allocation inputs mutate without versioning.

The design review checks 3.3 Design cost allocation and visibility solutions; 3.4 Optimize storage and database costs. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain3.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **unallocated usage in percent** against the **maximum unattributed usage**. Its ordinary observation is 5; compare it with 2 and 11. These are synthetic observations, not AWS prices, defaults, or measured guarantees. Keep unknown inference spend visible and reconcile to the independent bill. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Reconcile three teams’ metered inference usage to the independent total, then remove a tenant dimension and expose the residual. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-161-cost-allocation-and-lifecycle
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “unknown inference usage exceeds ceiling”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `total_units`, `attributed_units`, `ceiling_percent`. A suspected overcount is an error, not a negative unallocated amount. Keep each input in its stated unit; none refers to a live account. The demo compares three shared inference chargeback cases: inference bill reconciles; more calls tagged to tenants; unknown inference usage exceeds ceiling. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(100, 101, 5)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Alder Robotics, reconcile three teams’ metered inference usage to the independent total, then remove a tenant dimension and expose the residual. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Inference chargeback and lifecycle worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/161-cost-allocation-and-lifecycle/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Direct, split and unattributed model charges**, **Token or accelerator driver and independent total**, and **Lifecycle owner and cost alert response**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Preserve allocation logic with the billing period and independent control total. Treat unattributed spend as an unresolved evidence item until it reconciles. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
