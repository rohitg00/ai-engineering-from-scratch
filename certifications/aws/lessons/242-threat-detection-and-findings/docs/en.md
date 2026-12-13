# Threat Detection and Findings

> A finding becomes useful when it reaches an owner with the right urgency and nothing important is silenced.

**Type:** Build
**Languages:** Python
**Prerequisites:** 241 Organization Logging and Log Troubleshooting
**Time:** ~40 minutes

## Learning Objectives

- Explain what GuardDuty, Security Hub, Macie, Inspector, and Detective each contribute
- Route findings by severity to paging, ticketing, or review queues
- Write suppression rules that are scoped to a resource or source, not only a finding type
- Deduplicate repeated findings without losing the highest severity
- Use delegated administration so detection covers the whole organization

## Build the Decision

Route high-severity findings for embedding workers and model-serving accounts to an accountable on-call team. In the fixture, distinguish known scanner noise from a finding on an unrelated inference worker. Suppress narrowly enough that the second finding still reaches responders.

A platform team enables Amazon GuardDuty in every account. Within a week the on-call channel receives hundreds of low-severity port probe findings from an approved vulnerability scanner. Someone writes a suppression rule that archives every port probe finding in the organization. Two weeks later, a real probe against a model-serving EC2 instance is archived too. SCS-C03 Task 1.1 asks you to design and implement monitoring and alerting. The design problem here is not turning on detection; it is routing and suppressing findings without creating blind spots.

### Know what each service detects

[GuardDuty](https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html) analyzes foundational sources such as CloudTrail management events, VPC Flow Logs, and DNS logs to produce threat findings, and you do not need to enable those logs separately for GuardDuty to analyze them. Optional protection plans extend it to S3 data events, EKS, runtime monitoring, malware scanning, and other sources. [Amazon Macie](https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html) finds sensitive data in S3. [Amazon Inspector](https://docs.aws.amazon.com/inspector/latest/user/what-is-inspector.html) finds software vulnerabilities and unintended network exposure. [AWS Security Hub](https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub.html) aggregates findings and runs security control checks across accounts. [Amazon Detective](https://docs.aws.amazon.com/detective/latest/userguide/what-is-detective.html) helps investigate a finding by linking related entities and activity. AWS Config records configuration and evaluates rules. The exam often asks which of these a scenario needs, so state the question each one answers.

### Organize for the whole organization

Use a delegated administrator account, typically a security tooling account, for each detection service so findings are visible in one place. Delegation alone does not enroll members: configure automatic enablement for existing and new member accounts in every Region you use, because preferences such as GuardDuty auto-enable are set per Region and can be left at none, then verify that each account is enrolled. Aggregate findings to one Region for a single view. The management account should not be the daily operations account for detection.

### Route by severity and ownership

Findings flow to Amazon EventBridge, where rules match on fields such as source, finding type, and severity and send matching events to targets like SNS, a ticketing integration, or a Lambda function. The lab's `route` uses a three-level policy: high and critical findings page the on-call engineer, medium findings open a ticket for triage, and low findings are aggregated for weekly review. Your thresholds will differ; what matters is that every severity has a destination and an owner, and that the routing is tested with sample findings. GuardDuty can generate sample findings for exactly this purpose.

### Suppress narrowly

A suppression rule archives findings that match its criteria. A rule that matches only the finding type silences that behavior everywhere, including on resources you did not mean to exclude. The lab's `unsafe_rules` flags any rule whose match fields are only the type. Scope a rule to the finding type and a specific resource or source. In a port probe finding the resource is the probed instance and the scanner appears as the remote IP address, so scope the scanner rule to the type and the scanner's IP address, and record who approved it and when it is reviewed. Suppression is applied before routing, so a suppressed critical finding never pages anyone; this is why its scope matters.

### Deduplicate without losing signal

The same finding type on the same resource can arrive many times. Group them by type and resource, keep the highest severity, and track the count. The lab's `deduplicate` shows the grouping. Do not deduplicate across resources, because two instances with the same finding are two problems.

## Interactive Lab

```figure
aws-242-threat-detection-and-findings
```

Pick each finding and predict its route before reading the result. Compare a scanner finding covered by a scoped rule with the same finding type from another source. The findings are synthetic and the figure does not query AWS.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo archives the approved scanner's low-severity probe against the embedding worker and pages on-call for a synthetic high-severity probe against the unrelated inference worker. The scoped rule matches the finding type, target resource, and approved scanner IP. Now add a rule that matches only the port probe type and run `unsafe_rules` on the rule list. Confirm that the broad rule incorrectly archives the inference-worker finding.

Record which rule you would reject in review and the reason. Write the rule you would approve in its place.

## Shipped Artifact

Copy the [finding routing matrix](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/242-threat-detection-and-findings/outputs/finding-routing-matrix.md) to `learning-artifacts/aws/` and complete it.

- A route, owner, and response time for each finding source and severity
- Each suppression rule with type and resource or source scope, reason, reviewer, and review date
- One reproduction showing an input finding and its expected route

Use synthetic resource names. Keep the checked-in matrix unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check scoped suppression, the unsafe-rule flag, high and medium routing, that suppression is applied before severity, and that deduplication keeps the highest severity. Add a test of your own for a finding whose severity is missing, and decide whether it should page.

## Capstone Connection

The capstone asks for a detection section with tested routing. Show your EventBridge routing policy, your suppression rules with scope and reviewer, and one sample finding that you routed end to end. The incident response lessons that follow start from a routed finding.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
