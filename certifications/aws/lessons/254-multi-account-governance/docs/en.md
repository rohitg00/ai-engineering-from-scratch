# Multi-Account Governance

> Guardrails belong at the organization, where new accounts inherit them without anyone remembering to apply them.

**Type:** Build
**Languages:** Python
**Prerequisites:** 250 Authorization and Policy Evaluation, 02 Accounts and Regions
**Time:** ~45 minutes

## Learning Objectives

- Design an OU structure with security, workload, and sandbox accounts
- Evaluate SCP inheritance from the root through OUs to an account
- Choose between SCPs, RCPs, declarative policies, and AI service opt-out policies
- Centralize root access for member accounts and design break-glass access
- Delegate security services out of the management account

## Build the Decision

Separate AI sandbox, serving, log-archive and security administration accounts. Apply guardrails to the relevant member-account OUs, verify new accounts inherit detection, and test that a model-serving team cannot publish an unapproved snapshot.

A company runs its model-serving workload in the management account, has root user passwords for 30 member accounts in a shared vault, and asks each team to turn on GuardDuty. A new account created last month has no detection at all and allows public EBS snapshots. SCS-C03 Task 6.1 asks you to develop a strategy to centrally deploy and manage AWS accounts. The fix is structural.

### Structure the organization

Use AWS Organizations with all features enabled and AWS Control Tower to set up a landing zone with a log archive account and an audit or security tooling account. Group accounts in OUs by function and risk, such as Security, Workloads, and Sandbox, so policies can differ by OU. Keep workloads out of the management account: SCPs do not affect principals in the management account, and it holds the power to change every guardrail. Control Tower offers preventive, detective, and proactive controls you can enable per OU, and you can add custom controls.

### SCP inheritance

An action is available to an account only if every level above it allows it. The [SCP documentation](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html) explains that a permission blocked at any level, implicitly by not being in an allow or explicitly by a deny, is blocked for the account below, including its root user. The default `FullAWSAccess` policy allows everything, so most organizations keep it and add deny statements. The lab's `scp_allows` walks the path from root to account, stops at the first deny or missing allow, and treats the management account as unaffected. AWS recommends testing an SCP on a test OU before attaching it to the root.

### Pick the policy type

| Need | Policy type |
|---|---|
| Limit what principals in member accounts can do | SCP |
| Limit what anyone, including outside principals, can do to resources in member accounts | RCP |
| Enforce a service configuration baseline that holds as the service adds APIs | Declarative policy |
| Opt out of AWS AI services storing or using content for service improvement | AI service opt-out policy |

[Declarative policies](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_declarative.html) are enforced in the service's control plane rather than by authorizing API calls, and AWS documents that the configuration is maintained even when the service introduces new features or APIs, and that detaching the policy rolls the attribute back to its previous state. They cover settings such as blocking public access for VPC resources and EBS snapshots. The lab's `effective_declarative` merges settings from root to account, with lower levels overriding, as a simplified model of inheritance; check the inheritance operators in the documentation before relying on that order.

### Root user and break-glass

Centralized root access lets the management account or a delegated administrator remove root user credentials from member accounts and perform the few tasks that need root centrally. That removes 30 passwords from the vault. Keep a documented break-glass procedure for the management account root user with MFA, and alert on any root sign-in.

### Delegate security services

Use delegated administrator accounts for GuardDuty, Security Hub, Macie, Inspector, and IAM Access Analyzer, configured to enable new accounts automatically. The new account from the scenario would then have detection from day one. The lab's `account_baseline_gaps` flags root credentials, missing delegation, workloads in the management account, and a missing AI opt-out policy.

## Interactive Lab

```figure
aws-254-multi-account-governance
```

Pick each request and predict whether the organization allows it and at which level it is decided before reading the result. Compare a deny at a workload OU, an allow list at root that omits the service, and the management account. The organization is synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo denies leaving the organization at the workload OU, reports root credentials in a member account, and shows the merged declarative settings. Replace the root SCP allow with `{"s3:*"}` and predict the result for `ec2:RunInstances`. Then call `scp_allows` with `is_management_account=True` and write why that result is a reason to keep workloads elsewhere.

## Shipped Artifact

Copy the [organization guardrail map](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/254-multi-account-governance/outputs/organization-guardrail-map.md) to `learning-artifacts/aws/` and complete it.

- The OU structure and purpose
- Each policy with type, attachment, intent, and a test that must fail
- The root user plan and break-glass procedure
- The delegated administrator for each security service

Use synthetic account names. Keep the checked-in map unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check the default full access, a deny at an OU, an allow list that omits the action, the management account exemption, a clean baseline, workloads in the management account, and declarative inheritance. Add a test for an account directly under root with no OU.

## Capstone Connection

The capstone's governance section includes this map. Show one SCP, one RCP, and one declarative policy with the test that proves each one blocks what it should.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
