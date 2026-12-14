# Organization Governance and Audit

> An alert is not evidence that the model audit records survived.

**Type:** Build
**Languages:** Python
**Prerequisites:** 156-identity-and-key-separation
**Time:** ~45 minutes

## Learning Objectives

- Distinguish preventive controls from evidence
- Model evidence survival when a workload account is compromised
- Quantify evidence retention in days for the multi-account model governance scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Rookwood Media

Rookwood Media enrolls acquired teams into an AI platform with separate sandbox, training and production inference accounts. The platform allows only approved model Regions and must preserve API evidence even if a workload administrator removes local logging.

## Design the Decision

Use Organizations to map OUs by control needs, not by the org chart alone. Control Tower provides landing-zone and account-enrollment mechanisms. Service control policies limit permissions for affected member-account principals; they do not grant identities access. Resource control policies apply to supported resources and address a different control surface. Test workload roles as well as administrators, and write exception scope and expiry before rollout. Treat a failed preventive check separately from a detected deviation.

CloudTrail organization trails record configurable account activity; AWS Config records supported resource configuration and can evaluate rules. A Config aggregator gives visibility, not universal enforcement. Separate log archive, audit and workload access. For a residency requirement, identify both data plane and management plane paths; permit specific services or paths only after verifying AWS global-service behavior and dependencies. Document what counts as evidence of compliance. The log archive should preserve an observation of changes even when a workload stops emitting its own logs.

The design review checks 2.3 Design multi-account governance and compliance solutions; 2.4 Design architectures to meet compliance requirements. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain2.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **evidence retention in days** against the **minimum retained audit window**. Its ordinary observation is 365; compare it with 730 and 90. These are synthetic observations, not AWS prices, defaults, or measured guarantees. An alert is not evidence that the model audit records survived. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Enroll a training account, deny an inference Region override and prove the central archive retains the corresponding activity. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-157-organization-governance-and-audit
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “model audit history expires too early”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `retention_days`, `required_days`, `independent_archive`. A compliant retention period is insufficient if the workload also controls the evidence archive. Keep each input in its stated unit; none refers to a live account. The demo compares three multi-account model governance cases: model audit retention met; longer protected trail history; model audit history expires too early. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(730, 365, 0)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Rookwood Media, enroll a training account, deny an inference Region override and prove the central archive retains the corresponding activity. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [AI platform OU and evidence worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/157-organization-governance-and-audit/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Training and inference OU design**, **Model API log custody and exception expiry**, and **Exception scope, tests and expiry**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Place the OU tree, enrollment check, log custody and exception expiry in the packet. Explain how responders still find evidence when workload access is withdrawn. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
