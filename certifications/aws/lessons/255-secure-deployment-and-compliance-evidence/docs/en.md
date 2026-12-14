# Secure Deployment and Compliance Evidence

> Catch the misconfiguration in the template, detect the one that slips through, and keep evidence fresh enough to show an auditor.

**Type:** Build
**Languages:** Python
**Prerequisites:** 254 Multi-Account Governance
**Time:** ~45 minutes

## Learning Objectives

- Block insecure infrastructure as code before deployment with policy-as-code rules
- Roll out baselines across accounts with StackSets, Service Catalog, RAM, and Firewall Manager
- Require tags that support ownership, environment, and data classification
- Detect and remediate noncompliant resources with AWS Config
- Collect and date audit evidence with Audit Manager and AWS Artifact

## Build the Decision

Require the pipeline for the assistant's corpus and embedding workers to reject public buckets and exposed administrative ports. After delivery, keep dated configuration evidence and define who remediates drift. Review the model application controls separately; compliant infrastructure alone does not prove authorization at retrieval.

An auditor asks a company to show that every production corpus bucket blocks public access and is encrypted, and that no security group allows SSH from the internet. The team runs a one-time script, pastes a screenshot into a document, and passes. Three months later a new stack creates an open security group, and nobody notices until a GuardDuty finding. SCS-C03 Task 6.2 asks you to implement a secure and consistent deployment strategy, and Task 6.3 asks you to evaluate compliance. This lesson connects prevention, detection, and evidence.

### Check templates before they deploy

Run cfn-lint to catch invalid templates and [AWS CloudFormation Guard](https://docs.aws.amazon.com/cfn-guard/latest/ug/what-is-guard.html) to evaluate templates against policy-as-code rules, such as "every bucket has a public access block and default encryption." Fail the pipeline on violations, with an exception process that records who approved what and when it expires. The lab's `template_violations` applies three such rules to a synthetic template, and `deploy_decision` blocks unless every violation has an approved exception. Proactive controls in Control Tower and CloudFormation hooks provide similar checks at deployment time.

### Deploy baselines everywhere

CloudFormation StackSets deploy the same stack to many accounts and Regions, and with service-managed permissions they can deploy automatically to new accounts in target OUs. AWS Service Catalog lets teams launch approved products without needing permissions to create every underlying resource. AWS Resource Access Manager shares resources such as subnets or transit gateways across accounts without copying them. AWS Firewall Manager applies WAF rules, security group policies, and Network Firewall policies across accounts from one place.

### Tag for ownership and classification

Tags support governance only when they are consistent. Require tags for owner, environment, and data classification, and use them in ABAC conditions from lesson 250 and in cost and incident routing. The lab reports missing required tags per resource. Organizations tag policies can standardize tag keys and values.

### Detect and remediate drift

[AWS Config](https://docs.aws.amazon.com/config/latest/developerguide/conformance-packs.html) records resource configurations and evaluates rules. Conformance packs bundle rules and remediation actions that you can deploy across an organization. Remediation can run Systems Manager Automation runbooks, for example to remove an open SSH rule, and Config results flow into Security Hub. The lab's `compliance_summary` counts compliant and noncompliant results per rule, the first number an auditor asks for.

### Keep evidence current

AWS Audit Manager collects evidence continuously from sources such as Config and CloudTrail and maps it to controls in a framework. AWS Artifact provides AWS's own compliance reports and agreements, which cover AWS's side of the shared responsibility model from lesson 09. The AWS Well-Architected Tool reviews a workload against best practices, including the security pillar. The lab's `stale_evidence` lists controls whose evidence is older than a fixture age. A screenshot from three months ago is stale evidence.

## Interactive Lab

```figure
aws-255-secure-deployment-and-compliance-evidence
```

Pick each template change and predict whether the pipeline blocks it before reading the result. Compare an open SSH rule, a bucket without a public access block, and a change with an approved exception. The templates are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo lists three violations, blocks the deploy, and summarizes one rule. Fix the template until `template_violations` returns an empty list. Then add one violation back and give it an approved exception; confirm the deploy proceeds. Write how that exception would expire and who reviews it. Record how the next model image or corpus deployment would supply fresh evidence instead of inheriting a stale approval.

## Shipped Artifact

Copy the [deployment and evidence checklist](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/255-secure-deployment-and-compliance-evidence/outputs/deployment-and-evidence-checklist.md) to `learning-artifacts/aws/` and complete it.

- Each pipeline check with its tool, whether it blocks, and the exception process
- The rollout method for baselines
- Each Config rule or conformance pack with scope, remediation, and notification
- Each control's evidence source, date, and owner

Use synthetic stack and account names. Keep the checked-in checklist unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check a clean bucket, open SSH, missing tags, exceptions, the compliance summary, and stale evidence. Add a test for a bucket that has encryption but no public access block.

## Capstone Connection

The capstone's governance section includes this checklist. Show one template rule that blocked a change, one Config rule with remediation, and dated evidence for each control in your bundle.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
