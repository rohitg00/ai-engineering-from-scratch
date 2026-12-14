# Authorization and Policy Evaluation

> Find the layer that decides a request before changing any policy; an allow cannot beat a deny or a missing guardrail allow.

**Type:** Build
**Languages:** Python
**Prerequisites:** 249 Authentication and Temporary Credentials
**Time:** ~50 minutes

## Learning Objectives

- Evaluate identity, resource, SCP, RCP, boundary, and session policies for one request
- Explain why cross-account access needs an allow on both sides
- Design attribute-based access control with matching principal and resource tags
- Use IAM Access Analyzer findings to remove unintended external access
- Diagnose an authorization failure without widening access

## Build the Decision

When a RAG indexing role cannot write an embedding manifest, identify the deciding policy layer before widening any permission. Check the boundary and the resource scope separately; test that the same role still cannot modify source documents.

An embedding job's role has an identity policy that allows `s3:PutObject` on a bucket, but writing its embedding manifest fails with AccessDenied. A teammate suggests attaching AdministratorAccess to test. That would not help: the role also has a permissions boundary that allows only `s3:GetObject`, and the boundary caps what any identity policy can grant. SCS-C03 Task 4.2 asks you to design, implement, and troubleshoot authorization strategies, and Skill 4.2.4 asks you to analyze authorization failures. The discipline is to find the deciding layer first.

### The evaluation order in brief

The [policy evaluation logic](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html) documentation describes how AWS combines policy types. This lesson uses a simplified model with three rules:

1. An explicit deny in any applicable policy denies the request.
2. Guardrail policies, which are SCPs, RCPs, permissions boundaries, and session policies, never grant access. If one applies, it must allow the action, or the request is denied.
3. Within the same account, an allow in the identity policy or the resource policy is enough. For cross-account requests, the caller's identity policy and the resource's policy must both allow it.

The lab's `evaluate` follows these rules and returns the deciding reason. The real logic has more cases, including how permissions boundaries interact with resource policies that name a role session, and how RCPs apply to resources while SCPs apply to principals. Use the documentation flowchart when a scenario turns on those details.

### SCPs and RCPs set the maximum

[SCPs](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html) limit the maximum permissions of principals in member accounts and do not affect principals in the management account. [RCPs](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_rcps.html) limit the maximum permissions available on resources in member accounts, which lets you stop principals outside your organization from reaching your resources even if a bucket policy is too open. Neither grants anything.

### Boundaries and session policies

A permissions boundary is a managed policy that sets the maximum permissions an identity policy can grant to a user or role. Delegated administrators often must attach an approved boundary to any role they create, so the role can never exceed what that boundary allows, even when its identity policy is broader. A session policy is passed when assuming a role and limits that session further. Both are intersections, not additions.

### ABAC for scale

[Attribute-based access control](https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html) uses conditions that compare tags, such as allowing access only when `aws:PrincipalTag/project` equals `aws:ResourceTag/project`. One policy then covers new projects without edits. The lab's `abac_allows` denies when the tag is missing on either side, which matches how a condition with an absent key behaves for a simple equality check. Protect the tags themselves, or a user who can tag a resource can grant themselves access.

### Find unintended access

IAM Access Analyzer reports resources shared with principals outside your zone of trust, such as your organization, and can identify unused access. The lab's `external_access` lists resource policies with principals outside the organization or a wildcard. Review each as intended or not, then remove the unintended ones. The IAM policy simulator lets you test a principal's policies against an action before and after a change.

## Interactive Lab

```figure
aws-250-authorization-and-policy-evaluation
```

Pick each request and predict the deciding layer before reading the result. Compare a boundary that omits the action, a cross-account request with only an identity allow, and a same-account request with only a bucket policy allow. The policies are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo shows the boundary blocking `PutObject`, a cross-account read missing the resource allow, a matching ABAC tag, and an external wildcard principal. Add `s3:PutObject` to the boundary and predict the result. Then add an SCP that allows only `s3:GetObject` and rerun. Write which change you would approve if ingestion owns a separate manifest prefix but must not be able to modify source documents.

## Shipped Artifact

Copy the [authorization decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/250-authorization-and-policy-evaluation/outputs/authorization-decision-record.md) to `learning-artifacts/aws/` and complete it for one failing request.

- The state of each policy type and the first deciding layer
- The smallest change that fixes the failure and a negative test
- One external access finding with your decision

Use synthetic ARNs and account IDs. Keep the checked-in record unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check explicit deny, an SCP that omits the action, the same-account union, the cross-account rule, implicit deny, ABAC with missing or different tags, and external access. Add a test with a session policy that removes an action the identity policy allows.

## Capstone Connection

The capstone's identity section includes one decision record and one Access Analyzer review. Show the deciding layer and the smallest fix. Lesson 254 attaches the SCPs and RCPs you reasoned about here to organizational units.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
