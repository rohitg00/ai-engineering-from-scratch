# Security and Compliance Automation

> Enforce the boundary before deployment, then retain evidence that it remained in force.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 225 Multi Account And Fleet Automation, 228 Telemetry And Log Analysis, 03 Iam And Temporary Credentials, 09 Shared Responsibility
**Time:** ~45 minutes

## Learning Objectives

- Trace guardrails in an effective access decision
- Separate secret rotation and key authorization
- Select audit or resource-state evidence
- Block promotion when controls lack evidence

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

Use IAM roles and short-lived credentials for workload and human access. IAM Identity Center can assign workforce permission sets across accounts. A permissions boundary limits the identity permissions a role can receive; an SCP bounds accounts under Organizations. Neither grants permission. When investigating assumed-role access, check trust, the identity policy, applicable guardrails and the resource policy rather than making every policy broader.

Use Secrets Manager to hold values and coordinate supported rotation, and let workloads fetch secrets with a narrow role. KMS governs use of encryption keys, not secret rotation logic. Encryption at rest doesn't fix a pipeline that logs a plaintext value. Keep pipeline evidence limited to the fact that a check ran and its redacted result. Remediate configuration through reviewed runbooks with authorized scope.

CloudTrail provides audit events; AWS Config evaluates supported resource configurations and rules; GuardDuty detects threats using available telemetry; Inspector evaluates covered workloads for vulnerabilities; Security Hub aggregates and manages findings. Centralize access to evidence and separate the role that changes resources from the role that maintains audit destinations. A finding by itself isn't a preventive control; classify whether the objective needs denial, detection or correction.

Scope the RAG release role to its own account and approved encrypted model artifacts. Separate deployment from the KMS and audit-storage administrators; trace whether the workload identity can read only its authorized document collection. Show a redacted release finding and an authorized decrypt without recording model inputs, retrieved passages or secrets. The simulator treats a blocking image finding independently from encryption and audit evidence.

### Test a control and its evidence independently

A developer can deploy only to one application account and must never administer the log archive. Review the role trust and effective permissions at deployment time, then confirm a harmless synthetic event arrives at a destination administered separately. For a denied call, trace the intended role session, relevant boundary and resource policy using the recorded actor and target, then correct the smallest misconfiguration. Giving the role unrestricted production access erases the control rather than solving the documented permission problem.

Operational evidence answers distinct questions. CloudTrail may show an actor updated a resource, while Config can signal whether tracked configuration is still compliant. Inspector finding evidence can inform a release gate without embedding package contents or credentials in review records. Verify that the gate responds to a policy-blocking finding and also refuses an unknown check result. Document who can approve exceptions, how they expire, and how the system verifies they do not persist.

Read the applicable AWS scope directly: [Security and Compliance](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain6.html).

## Interactive Lab

```figure
aws-232-security-and-compliance-automation
```

Start with **all controls satisfied**. Predict the decision before reading the result, then choose
**outside permitted account** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Use the deployment role for a model image and an encrypted document bucket. Hold the trust and encryption inputs fixed, then remove the audit evidence to distinguish missing proof from an observed control failure.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`in_scope`, `short_lived`, `encrypted`, `finding_blocked`, `audit_present`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| all controls satisfied | approved |
| outside permitted account | block unapproved scope |
| long-lived credential | block failed control |
| policy-blocking finding | block failed control |
| audit gap | require audit evidence |

Disable evidence collection while leaving controls green. Then mark the approved scope as false and explain why it takes precedence.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [security evidence record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/232-security-and-compliance-automation/outputs/decision-record.md) to `learning-artifacts/aws/232-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Scoped model-artifact access, encrypted document store and redacted review evidence
- Workload role scope and guardrails
- Key and secret handling review
- Audit source and evidence retention
- Exception boundary and disposition

Include both an example that proceeds and a case that waits, fails or needs review. A decision record should let a peer
compare the two cases against the same policy. Write actual input values and a reason, not only a screenshot or the word
“passed.” Where data is missing, state what would produce the needed evidence and who would verify it before moving on.
If you make a simplifying assumption about an upstream dependency, call it out separately from the evidence you actually collected.
Have a peer read only the record and predict your decision. Any disagreement is useful: identify whether the policy is ambiguous,
the inputs leave a gap, or the verification did not test the claim.

## Verify It

```bash
python3 code/tests/test_decision.py
```

The test suite covers independent positive and negative decisions, including conditions that can have similar symptoms.
Add an assertion for your new fixture. Make sure the expected result changes for a reason you can write in one sentence.
If you cannot explain the result from the requirements, inspect the evidence and check whether your new test captures
the intended policy or an accidental implementation detail. A useful test can fail for the right reason, not just run
the code. Finally, record the commands and the observed outcomes next to the expected decisions in your artifact.
A complete result answers what you tested, what you did not test, and what would justify changing the decision.

## Capstone Connection

Give the reviewer scoped deployment identity, encryption and redacted audit evidence. Document exceptions and their expiration.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
