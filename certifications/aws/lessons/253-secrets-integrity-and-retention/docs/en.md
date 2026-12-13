# Secrets, Integrity, and Retention

> Retention controls decide who can shorten them, and secrets controls decide whether a password ever sits in plain text.

**Type:** Build
**Languages:** Python
**Prerequisites:** 252 KMS Keys and Encryption at Rest
**Time:** ~45 minutes

## Learning Objectives

- Choose S3 Object Lock governance mode, compliance mode, or legal holds for a retention requirement
- Predict who can delete a protected object version and when
- Protect backups against deletion with immutable vaults and separate accounts
- Store and rotate credentials with AWS Secrets Manager
- Find plaintext secrets in configuration and mask sensitive data in logs

## Build the Decision

Define different lifetimes for model approval records, temporary evaluation data, and application secrets. Apply immutable retention only to the evidence that must be preserved, not to every application log; test both early-delete denial and secret access by the correct runtime identity.

A financial team must keep model approval records for seven years so that nobody, including administrators, can delete them early. An engineer enables S3 Object Lock in governance mode. A year later, a script running under an administrator role with bypass permission deletes a batch during a cleanup. In a separate finding, the same application reads its database password from an environment variable that is visible in the console. SCS-C03 Tasks 5.2 and 5.3 cover integrity, retention, backups, secrets, and masking. This lesson addresses both findings.

### Object Lock modes

[S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html) stores object versions in a write-once-read-many model and works only in buckets with S3 Versioning enabled. A version can have a retention period, a legal hold, or both.

- **Governance mode** protects a version from most users, but users with the `s3:BypassGovernanceRetention` permission can delete it or shorten retention if they explicitly send the bypass header.
- **Compliance mode** prevents anyone, including the root user, from deleting the protected version or shortening its retention until the period expires.
- **Legal hold** protects a version with no expiry until someone with `s3:PutObjectLegalHold` removes it.

The model approval records requirement says nobody may delete them early, so it needs compliance mode. Governance mode is right when you want protection with a controlled override for administrators. The lab's `can_delete_version` checks legal hold first, then active retention by mode, then the bypass permission and header together.

Object Lock protects specific versions. New versions and delete markers can still be added on top, so readers of the "current" object can be affected even though the protected version remains.

### Back up beyond the blast radius

The guide lists AWS Backup, Amazon Data Lifecycle Manager, and AWS DataSync for replication and backup, and names ransomware protection as a goal. Copy backups to a separate account and use AWS Backup Vault Lock in compliance mode, which becomes immutable once its grace time ends. Governance mode can be removed by users with the right IAM permissions, so turning on Vault Lock alone does not guarantee immutable retention. S3 Glacier Vault Lock does the same for Glacier vaults. Test restores on a schedule; a backup you have not restored is a hypothesis.

### Store and rotate secrets

[AWS Secrets Manager](https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html) stores secrets encrypted with KMS and can rotate them on a schedule, using managed rotation for supported services or a Lambda rotation function. Applications fetch the secret at run time by its name or ARN, so the plaintext never sits in a template, an environment variable, or source control. The lab's `rotation_due` reports secrets with no rotation or an overdue rotation, and `find_plaintext_secrets` flags configuration keys that look like secrets but are not Secrets Manager references.

### Mask what you log

Sensitive data still ends up in logs. CloudWatch Logs data protection policies detect and mask data such as credentials and personal information in a log group, and Amazon SNS message data protection can audit, mask, or block such data in messages. Combine masking with the guardrail plan from lesson 247 for generative AI logs.

## Interactive Lab

```figure
aws-253-secrets-integrity-and-retention
```

Pick each delete request and predict whether it succeeds before reading the result. Compare governance mode with bypass, compliance mode with the same principal, and a legal hold. The objects are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo allows the governance bypass, refuses the compliance delete, reports an overdue rotation, and finds the plaintext database password. Remove `sends_bypass_header` from the principal and predict the governance result. Then set `today` past `retain_until` for the compliance version and confirm the delete succeeds. Write which mode you would choose for the model approval records and why.

## Shipped Artifact

Copy the [retention and secrets plan](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/253-secrets-integrity-and-retention/outputs/retention-and-secrets-plan.md) to `learning-artifacts/aws/` and complete it.

- Retention controls with mode, period, and who can shorten them
- Integrity evidence and the backup copy location with a restore test
- Each secret with store, rotation interval, method, and consumers
- Log groups or topics with masking policies

Never paste a real secret. Use synthetic names. Keep the checked-in plan unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check that compliance mode blocks everyone, that governance bypass needs the header, that a legal hold wins, expired retention, the versioning requirement, rotation states, and plaintext detection. Add a test for a governance version with a legal hold and a principal with bypass.

## Capstone Connection

The capstone's data protection section includes this plan. Show the retention mode chosen for each data set, one restore test, and one secret moved out of plain text.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
