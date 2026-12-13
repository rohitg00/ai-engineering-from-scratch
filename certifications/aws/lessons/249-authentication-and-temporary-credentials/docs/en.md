# Authentication and Temporary Credentials

> Every actor should prove who it is with a credential that expires, and every trust policy should say exactly who may assume it.

**Type:** Build
**Languages:** Python
**Prerequisites:** 240 SCS-C03 Blueprint and Study Plan, 03 IAM and Temporary Credentials
**Time:** ~40 minutes

## Learning Objectives

- Choose an authentication mechanism for workforce users, application users, and workloads
- Issue temporary credentials with AWS STS, Roles Anywhere, and presigned URLs
- Write a role trust policy with an external ID to prevent the confused deputy problem
- Find long-lived access keys that should be replaced by roles
- Troubleshoot an assume-role failure from its first failing condition

## Build the Decision

Draw the identities for the policy publisher, the nightly embedding job, and the external monitoring provider. The third-party role should be scoped to telemetry and use a customer-specific external ID; the job gets short-lived credentials for its own corpus prefix.

An organization has 40 engineers with IAM users and access keys, a data center job that uploads training manifests with a key created three years ago, and a SaaS monitoring vendor that assumes a role in each account. The vendor's role trusts the vendor's account but has no condition. Another customer of the same vendor could configure the vendor to use your role ARN, and the vendor would assume it on their behalf. SCS-C03 Task 4.1 asks you to design, implement, and troubleshoot authentication strategies. This lesson replaces each long-lived credential with one that expires and closes the confused deputy.

### Match the actor to the mechanism

| Actor | Mechanism |
|---|---|
| Workforce users | IAM Identity Center federated to your identity provider, with MFA and permission sets |
| Users of your application | Amazon Cognito user pools for sign-in; identity pools when they need AWS credentials |
| Workloads on AWS | IAM roles through instance profiles, task roles, or execution roles |
| Workloads outside AWS | IAM Roles Anywhere, which exchanges an X.509 certificate for temporary credentials |
| Another AWS account | A cross-account role assumed through AWS STS |
| One-time object access | An S3 presigned URL with a short expiry |

The lab's `choose_mechanism` returns these choices and refuses to recommend long-lived keys for an unknown actor. [IAM Roles Anywhere](https://docs.aws.amazon.com/rolesanywhere/latest/userguide/introduction.html) is the answer for the data center job: it authenticates with a certificate from a trust anchor you register and receives role credentials that expire.

### Close the confused deputy

The [confused deputy problem](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html) happens when a trusted party with access to many customers is tricked into using its access for the wrong one. For third-party cross-account roles, add an `sts:ExternalId` condition to the trust policy with a value the vendor assigns uniquely to you. For AWS services acting on your behalf, use the `aws:SourceArn` and `aws:SourceAccount` condition keys. The lab's `trust_allows` checks the trusted account first, then the external ID, then MFA, and returns the first failing condition so you can tell the vendor exactly what to fix.

### Prefer short sessions and MFA

Temporary credentials from STS carry an expiry. Pick session durations that match the task, shorter for privileged roles. Require MFA in the trust policy for roles that humans assume directly. Identity Center permission sets define what a user gets in each account, and the session duration is configured per permission set.

### Troubleshoot authentication

Failed sign-ins and assume-role attempts appear in CloudTrail. An `AccessDenied` on `AssumeRole` usually means the trust policy does not trust the caller, a condition such as external ID or MFA is not met, or the caller lacks `sts:AssumeRole` permission in its own account. Cognito and Identity Center have their own logs and settings to check; the guide names permission sets and AWS Directory Service as troubleshooting areas. The lab's `long_lived_key_findings` lists access keys older than a fixture age and keys used by AWS workloads that should use roles instead.

## Interactive Lab

```figure
aws-249-authentication-and-temporary-credentials
```

Pick each assume-role attempt and predict whether it succeeds and which condition fails before reading the result. Compare a missing external ID, an untrusted account, and a correct call. The calls are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo chooses Roles Anywhere for the data center job, rejects the vendor's call without an external ID, and accepts it with one. Add `require_mfa=True` to the trust fixture and predict the result for the vendor's automated call. Explain why MFA is the wrong condition for a machine caller and the external ID is the right one.

Then run `long_lived_key_findings` on a synthetic list of the engineers' keys and write the replacement for each.

## Shipped Artifact

Copy the [authentication matrix](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/249-authentication-and-temporary-credentials/outputs/authentication-matrix.md) to `learning-artifacts/aws/` and complete it.

- The mechanism, lifetime, MFA or device check, and logging for each actor
- One trust policy review with a negative test
- The long-lived keys to remove and their replacements

Use synthetic account IDs and names. Keep the checked-in matrix unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check the mechanism choices, the unknown actor refusal, the external ID condition, that an untrusted account fails first, MFA, and the key findings. Add a test for a trust policy that trusts two accounts but only one passes the external ID.

## Capstone Connection

The capstone's identity section includes this matrix and one trust policy with its negative test. Lesson 250 continues with what each authenticated principal is allowed to do.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
