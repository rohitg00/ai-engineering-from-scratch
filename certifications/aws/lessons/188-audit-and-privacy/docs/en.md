# Audit Evidence, Privacy, and Retention

> An audit trail should prove decisions without becoming a second copy of private data.

**Type:** Build
**Languages:** Python
**Prerequisites:** 185-pipeline-observability, 187-data-access-and-encryption
**Time:** ~45 minutes

## Learning Objectives

- Choose audit evidence by question
- Distinguish masking from anonymization
- Gate replication and reuse by policy
- Track deletion across derived representations

## Build the Decision

A public agency wants to answer “who changed the retention configuration?” and “did an approved client read the document collection?” without recording document bodies in its audit lake. The first question concerns an API operation and configuration timeline. The second may involve data event configuration, application-level authorization, query evidence or a combination depending on the service and read path. A management event trail alone is not proof that every object-level read is recorded. Check the configured event selectors, account and Region scope, retention, and the identity that actually performed the operation. [CloudTrail event documentation](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-events.html) distinguishes management and data events.

### Preserve evidence with purpose

CloudWatch Logs can expose what the pipeline decided at runtime. CloudTrail data events can observe selected resource operations. AWS Config can record and evaluate configuration changes for supported resources. A central audit query may use CloudTrail Lake, Athena over governed logs, or CloudWatch Logs Insights depending on which data has been ingested and retained. Record actor or scoped role identity, time, action, outcome, resource pseudonym if permitted, and policy revision. Do not log access tokens, unrestricted input records, or sensitive query literals. Make sure auditing can answer the question raised without exposing the underlying private record to every operator.

Masking removes or hides particular values in a representation. Pseudonyms can still be linkable and do not imply irreversible anonymization. Amazon Macie can help discover sensitive data in supported S3 datasets; discovery is evidence and does not itself grant permissions, prevent unintended replication, or delete copies. Redshift data sharing can provide different access paths without treating credential sharing as a data access model. Govern each representation, then test the permitted purpose and Region requirements for backup, derived indexes, and replication separately. A backup writer that can change replica Regions should not be the only check against a disallowed destination.

### Deny unknown policy conditions

A release authorization should reject an unapproved Region before publishing a snapshot there. Restrict the exposure of identified sensitive data: the local control permits a protected representation only after a required masking indicator is present, and rejects a release without an audit decision record. The indicator is a local test seam, not a claim about anonymization; in production prove that the sensitive field was transformed and verify any residual identification risk. A request denial remains loggable without the raw data.

When a deletion or purpose change arrives, enumerate the raw objects, curated versions, query result caches or exports, and vector or search indexes. Invalidate the relevant serving path and record the evidence and deadlines for governed backups. Rebuilding a model-facing index from stale exports can undo an earlier deletion. Ensure the index can be traced to a versioned input and that replays use current policy before publication.

### Model boundary

The fixture models a simple allowlist for Region and masking eligibility. It does not implement Macie, certify anonymization, or claim specific data event settings are enabled in any real AWS account.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-188-audit-and-privacy
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Approved protected copy:** `["eu-west-1",["eu-west-1"],True,True,True]` → `"allow release"`. Policy, masking evidence and audit agree.
- **Backup in a disallowed Region:** `["us-west-2",["eu-west-1"],True,True,True]` → `"region not approved"`. An approved representation cannot override location policy.
- **Raw identified values:** `["eu-west-1",["eu-west-1"],True,False,True]` → `"require protected representation"`. Disclosure must respect the masking requirement.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Take the approved eu-west-1 case and try a disallowed replica Region. Use a sensitive fixture with and without masking evidence. Remove the audit decision record and explain why an otherwise valid input fails the local policy.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/188-audit-and-privacy/outputs/decision-record.md) to `learning-artifacts/aws/188-audit-and-privacy-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Write an audit field inventory separating actor, action, time, policy revision, and outcome from private data. Name resource types and evidence sources and add a deletion coverage checklist.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

An unknown Region fails first. For an allowed Region, a missing required mask or audit record prevents the release.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

Link each chunk to its source version but do not place raw personal data in its evidence record. Show that an unapproved raw or stale version cannot become the serving artifact.
