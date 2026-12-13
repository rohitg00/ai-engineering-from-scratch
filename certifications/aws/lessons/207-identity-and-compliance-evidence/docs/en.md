# Identity and compliance evidence

> A policy change may have exposed a training-data bucket. Identify the principal who changed it, check compliance, and determine whether any principal outside the trust boundary can read the corpus.

**Type:** Build
**Languages:** Python
**Prerequisites:** Systems Manager and staged rollouts
**Time:** ~35 min

## Learning Objectives

- Explain IAM, CloudTrail, Config, and detection using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Use CloudTrail for the policy change, AWS Config for recorded configuration against a rule, and IAM Access Analyzer for external reachability. Keep GuardDuty findings separate from proof of disclosure; do not put training rows in the incident record.

CloudTrail activity and Config configuration history answer complementary questions. Align event timestamps and configuration capture timing. Config rules evaluate supported resources against a rule; a compliance finding alone does not establish an attacker, the caller or even the first moment of impact. Preserve context before remediation changes the state.

Access evaluation depends on the request and multiple policy layers. An explicit deny overrides an applicable allow. Service control policies in Organizations limit permissions for applicable member-account principals; they do not grant permissions. IAM Access Analyzer helps identify access findings such as supported resources granting access beyond the configured zone of trust.

GuardDuty surfaces threat findings; Inspector assesses supported workloads for vulnerabilities; Macie discovers sensitive data in S3; Security Hub centralizes security findings and posture views. Distinguish detection, aggregation and prevention. Triage the affected identity or resource, capture evidence and choose the least disruptive containment available.

## Interactive Lab

```figure
aws-207-identity-and-compliance-evidence
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| Who changed the training bucket policy | `["who changed it"]` | CloudTrail |
| Does the corpus bucket meet the rule | `["is it compliant"]` | Config |
| Can an external principal reach the corpus | `["is access external"]` | IAM Access Analyzer |
| Is training-role behavior suspicious | `["is behavior suspicious"]` | GuardDuty |
| Was the training-data change safe | `["was it safe"]` | clarify the question |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Draw a timeline where CloudTrail records a KMS policy update, Config later evaluates a rule and a workload fails to decrypt. Each record answers a different question. Start by confirming the API event's scope rather than labeling everyone who appears in the timeline as the actor. Keep the original evidence and the corrected configuration separately.

An external access finding appears on a resource intended for an approved partner. Document the partner boundary and the policy statement before deciding whether to close it. Do not assume the finding itself demonstrates use of the access.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/207-identity-and-compliance-evidence/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 4](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain4.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
