# Organization Logging and Log Troubleshooting

> A detection is only as good as the log that reaches it, so design the path and then prove each link.

**Type:** Build
**Languages:** Python
**Prerequisites:** 240 SCS-C03 Blueprint and Study Plan, 02 Accounts and Regions
**Time:** ~45 minutes

## Learning Objectives

- Design an organization-wide CloudTrail trail with integrity and encryption controls
- Choose which sensitive resources need data events in addition to management events
- Diagnose missing log delivery by checking the delivery path in a fixed order
- Compare retention against an evidence requirement
- Name the log sources that SCS-C03 expects you to correlate

## Build the Decision

The support assistant's index starts returning stale policy after a source file disappears. Investigators need evidence of which principal deleted the object and when. Include S3 object data events for the relevant corpus bucket; do not confuse CloudTrail evidence about object access with model invocation logs or assume that any event stream should retain raw prompts.

A security team inherits a twelve-account organization. An auditor asks for proof of who deleted objects from a policy-corpus bucket last quarter. The team finds a CloudTrail trail in one account, created in a single Region, with no digest files and no data events. The trail records management events, but S3 object deletes are data events. The answer to the auditor is "we cannot prove it." SCS-C03 Task 1.2 asks you to design and implement logging solutions, and Task 1.3 asks you to troubleshoot them. This lesson does both with a synthetic checker.

### Design the trail once for the organization

An [organization trail](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/creating-trail-organization.html) is created from the management account or a delegated administrator account and logs events for the member accounts. Make it multi-Region so activity in an unused Region is still recorded. Turn on [log file integrity validation](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html) so CloudTrail writes digest files that let you show whether a log file was modified or deleted after delivery. Encrypt the log objects with a customer managed AWS KMS key when you need separate control over who can decrypt them, and store them in a dedicated log archive account where workload administrators cannot delete them.

Management events record control-plane operations such as creating a role or changing a bucket policy. Data events record resource operations such as reading or deleting S3 objects or invoking a Lambda function. Data events are not recorded by default and add cost, so select them for the resources that hold sensitive data or evidence. The lab's `data_event_gaps` compares sensitive buckets with the buckets a trail selects.

### Know the other sources

SCS-C03 Task 1.2 names more than CloudTrail. VPC Flow Logs and transit gateway flow logs record IP traffic metadata, not packet payloads. Route 53 Resolver query logs record DNS queries made from VPCs. CloudWatch Logs holds application and service logs and supports subscription filters for streaming. [Amazon Security Lake](https://docs.aws.amazon.com/security-lake/latest/userguide/what-is-security-lake.html) centralizes security data in an S3-based data lake and normalizes it to the Open Cybersecurity Schema Framework (OCSF), which lets Athena or OpenSearch queries correlate sources by common field names. The guide also names Amazon Managed Grafana for visualizations. Know which question each source answers: who called an API, which IPs talked, which domains were resolved, or what an application did.

### Troubleshoot in delivery order

When logs stop arriving, check the delivery path in order and stop at the first broken link. The lab's `diagnose_missing_logs` uses this order:

1. Is logging enabled on the trail?
2. Does the destination bucket policy allow the CloudTrail service principal to write?
3. If the trail uses a KMS key, does the key policy allow CloudTrail to use it?
4. Is the event type you expect, such as a data event, actually selected?
5. Only then look at time windows and Regions.

This order prevents a common mistake: widening a bucket policy when the real failure is a key policy. Each fix should come with a negative test showing the change did not let anyone else write or read the logs.

### Retention is a requirement, not a default

Each log source has its own retention setting: S3 lifecycle rules for trail objects, CloudWatch Logs retention per log group, and Security Lake retention settings. Start from the evidence requirement, such as one year for an audit, and compare every source against it. The lab's `retention_days_short` lists sources that keep data for less time than required. Remember that a short retention on flow logs can make a correlation impossible even when CloudTrail is retained.

## Interactive Lab

```figure
aws-241-organization-logging-and-log-troubleshooting
```

Pick each missing-log symptom and predict the first failing check before reading the result. Compare a stopped trail, a bucket policy gap, and a key policy gap. The figure uses synthetic states and does not query an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo reports one trail gap, one sensitive bucket without data events, and a key policy failure. Make three changes and predict each result first: set `log_file_validation` to true, add `policy-corpus` to the data event list, and set `key_policy_allows_service` to true. Then set `bucket_policy_allows_service` to false and confirm the diagnosis moves earlier in the order.

Write down why the order matters for the corpus deletion investigation. If logging was stopped for a week, no later fix recovers those events.

## Shipped Artifact

Copy the [logging coverage checklist](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/241-organization-logging-and-log-troubleshooting/outputs/logging-coverage-checklist.md) to `learning-artifacts/aws/` and complete it for a synthetic organization.

- Coverage, destination, encryption, retention, and integrity evidence for each source
- The owner who approves changes to each log path
- One missing-log diagnosis with its first failing check and a negative test

Keep account IDs, bucket names, and keys synthetic. Keep the checked-in checklist unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check that a complete trail has no gaps, that a missing validation setting is named, that data event gaps are found, that the diagnosis follows the delivery order, and that short retention is listed. A useful extra test is a trail that is multi-Region but not an organization trail.

## Capstone Connection

The capstone evidence bundle needs a logging section. Reuse your checklist: show the organization trail settings, the data event selection for evidence buckets, and the retention that meets your requirement. The detection lesson that follows assumes these logs exist and reach a central place.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
