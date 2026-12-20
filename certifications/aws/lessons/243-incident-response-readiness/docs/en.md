# Incident Response Readiness

> The time to find a missing permission in your runbook is a rehearsal, not the incident.

**Type:** Build
**Languages:** Python
**Prerequisites:** 242 Threat Detection and Findings, 03 IAM and Temporary Credentials
**Time:** ~40 minutes

## Learning Objectives

- Describe the elements of a tested incident response runbook
- Pre-provision responder roles and break-glass access before an event
- Score a runbook for missing owners, roles, and evidence
- Detect runbooks that have not been exercised within a review window
- Find routed finding types that have no runbook

## Build the Decision

Rehearse a leaked build credential for the assistant's ingestion image. Assign separate owners for disabling the credential, preserving audit evidence, and checking whether the corpus or image digest changed. Verify the responder can act before calling the tabletop successful.

At 02:00 a high-severity finding reports API calls from an access key that should exist only on a model image build server. The on-call engineer opens the runbook. Step two says "deactivate the key." Nobody on call has a role that can do it, and the identity team's contact is a former employee. SCS-C03 Task 2.1 asks you to design and test an incident response plan. The test is what would have caught this.

### What a runbook contains

The [AWS Security Incident Response Guide](https://docs.aws.amazon.com/whitepapers/latest/aws-security-incident-response-guide/aws-security-incident-response-guide.html) organizes response into preparation, operations, and post-incident activity. For this lesson, a runbook is ready when it has:

- A trigger, such as a finding type routed by the previous lesson
- Steps that each name an owner, a pre-approved IAM role that can perform the step, and the evidence the step produces
- A record of when it was last exercised
- A tested break-glass path for when normal federation is unavailable

The lab's `readiness` scores these elements and returns the gaps in a stable order. An empty gap list does not mean the plan is good; it means the plan is complete enough to rehearse.

### Prepare access ahead of time

Responders need permissions that most engineers should not hold day to day. Create a dedicated responder role in each account, deployed centrally, with permissions to isolate resources, snapshot volumes, and read logs. Grant it through your identity provider with a short session and MFA, and log its use. Keep a break-glass path, such as a sealed emergency role in the security account, and test it on a schedule. A runbook that relies on a role nobody can assume fails at the first step.

### Automate what is repeatable

[AWS Systems Manager Automation](https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-automation.html) runbooks, AWS Step Functions, and Lambda functions can perform steps like tagging, isolating an instance, or collecting a snapshot the same way every time. These are the services the SCS-C03 guide names for automated remediation. Automation reduces error under pressure, but each automated step still needs an owner who decides when it runs and who reviews its evidence. For destructive steps, require an approval before execution.

### Exercise the plan

Plans decay as teams and accounts change. Run tabletop exercises and technical rehearsals in a non-production account. The guide names AWS Fault Injection Service and AWS Resilience Hub for testing resilience, which is a related concern. The lab's `is_stale` uses a 90-day window as a fixture value; pick yours from your own risk and policy. A runbook never exercised is stale by definition.

### Cover what you route

Every finding type that pages a person should have a runbook. The lab's `coverage` compares routed finding types with runbook triggers and lists the uncovered ones. In the demo, a cryptocurrency mining finding pages on call but has no runbook, so the engineer would improvise.

## Interactive Lab

```figure
aws-243-incident-response-readiness
```

Pick each runbook state and predict whether it is ready to rehearse before reading the result. Compare a runbook with a missing role, one that was last tested months ago, and one with everything in place. The states are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo reports a missing role on step two, a stale exercise date, and an uncovered finding type. Fix the role, change `last_tested_day` to 100, and rerun. Predict the result first. Then add a second runbook for the mining finding and confirm `coverage` returns an empty list.

Write one sentence for each gap explaining what would happen during a real event if it stayed open.

## Shipped Artifact

Copy the [runbook template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/243-incident-response-readiness/outputs/runbook-template.md) to `learning-artifacts/aws/` and complete it for one synthetic finding type.

- Trigger, severity, last exercise, and break-glass test date
- At least three steps with owner, role, evidence, and automation choice
- What failed during your exercise and how you changed the runbook

Do not include real account IDs, phone numbers, or credentials. Keep the checked-in template unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check that a complete runbook is ready, that missing fields are named by step, the stale boundary, that an untested runbook is stale, the order of gaps, and finding coverage. Add a test for a runbook with no steps and decide whether that should count as ready.

## Capstone Connection

The capstone asks for one exercised runbook. Use this artifact, link the routed finding from lesson 242, and record the evidence each step produced. Lesson 244 uses the same runbook to practice containment and evidence preservation.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
