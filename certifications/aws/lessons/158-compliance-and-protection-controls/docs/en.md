# Compliance and Protection Controls

> An exception must expire even when the evaluation aggregate would otherwise be permitted.

**Type:** Build
**Languages:** Python
**Prerequisites:** 157-organization-governance-and-audit
**Time:** ~45 minutes

## Learning Objectives

- Map each policy obligation to an enforcement point
- Test aggregate access without releasing source records
- Quantify exception age in days for the governed model evaluation scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Tern Research

Tern Research wants partners to measure model quality on an approved slice of annotated examples without exposing raw rows. Results are limited to approved aggregates. Compliance requires a time-bound exception and separate checks for residency and source-file access.

## Design the Decision

Map policy clauses to enforcement at the correct layer. Clean Rooms can support collaborative analyses under configured rules; it is not a blanket permission to release data or a substitute for approved output limits. An application front door might use AWS WAF for HTTP request filtering, while Verified Access can evaluate access to an application and Verified Permissions can centralize application-level authorization decisions. Keep the difference between perimeter filtering, workforce access and business-object authorization explicit in the design.

Use GuardDuty findings, Inspector workload vulnerability findings, Macie sensitive-data discovery, and Security Hub correlation according to the evidence needed. None of those services alone proves that a split account has no cross-border path. Design the incident path as well: isolate the affected workload, keep logs available in a separate account, and prove the recovery role can act within a narrow exception. A service inventory is not an evidence plan. Include scope, owner, test frequency and what prevents a finding from being silently ignored.

The design review checks 2.4 Design architectures to meet compliance requirements. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain2.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **exception age in days** against the **maximum allowed exception age**. Its ordinary observation is 14; compare it with 7 and 21. These are synthetic observations, not AWS prices, defaults, or measured guarantees. An exception must expire even when the evaluation aggregate would otherwise be permitted. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Compare an approved model-evaluation aggregate with a rejected row-level query, then test the same aggregate after the exception expires. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-158-compliance-and-protection-controls
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “model-evaluation exception expired”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `exception_age`, `max_age`, `raw_rows`, `matched_region`. The exception remains valid through the stated final day in this fixture; review output limits separately. Keep each input in its stated unit; none refers to a live account. The demo compares three governed model evaluation cases: approved aggregate evaluation; fresh evaluation exception; model-evaluation exception expired. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(7, 14, 1, 1)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Tern Research, compare an approved model-evaluation aggregate with a rejected row-level query, then test the same aggregate after the exception expires. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Partner model-evaluation controls worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/158-compliance-and-protection-controls/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Evaluation output and disclosure limits**, **Residency and expiring data exception**, and **Owner, expiry and detection signal**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Distinguish the policy owner, enforcement component and detection owner. For shared data, record both allowed outputs and a test that raw access stays blocked. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
