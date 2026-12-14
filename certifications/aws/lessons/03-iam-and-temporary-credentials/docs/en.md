# IAM and Temporary Credentials

> A request needs valid credentials and permission for the specific action and resource.

**Type:** Build
**Languages:** Python
**Prerequisites:** 02 Accounts and Regions
**Time:** ~35 minutes

## Learning Objectives

- Identify principal, action, and resource
- Separate session expiry from permission evaluation
- Predict explicit and implicit denial
- Write a testable least-privilege statement

## Build the Decision

A report reader can download a published synthetic report but must never publish content. That requirement is more useful than “give the reader access.” Identify the principal making the request, the action it needs, and the resource it can touch. Then state a negative case: reading a different report or writing to the same one should not pass. A permission test is incomplete if it only asserts that the happy path works.

### Credentials and authorization are different

Credentials establish who is making a request. The presence of temporary credentials does not by itself grant an action. A role describes permissions; a role session uses temporary credentials that eventually expire. In real AWS setups, AWS recommends federation with temporary credentials for human users and roles for workloads. Use those patterns instead of copying long-lived access keys into a demo or agent session. See [AWS IAM best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html).

The code represents a request as a pair, such as `("read", "report")`. It first checks whether the session is still valid at the stated fixture time. It then checks whether there is an explicit denial for that pair. If not, a matching allow can authorize it; if nothing grants it, the result is an implicit denial. Use the same timestamp as expiry to test what happens exactly at the boundary. Testing only after expiry can hide an off-by-one error.

### Read the failure before changing permissions

If a session is expired, adding permissions does not make it current. If an action is not granted, using another session with the same effective policies does not create an allow. If an explicit denial applies, adding a competing allow does not override it. These need different diagnoses and evidence. Before broadening access, ask which of the three happened and which person or workload owns the policy that should be reviewed.

Real AWS authorization evaluates multiple types of policies with resource scope, principals, conditions, and other constraints. This fixture does not model policy JSON, cross-account trust, resource policies, permission boundaries, or Organizations policy behavior. It actually checks only exact action and resource pairs in two sets using a synthetic clock. Do not copy its data model into a production authorization system. Its purpose is to make a few core distinctions testable without an account.

### Keep the boundary visible

A good least-privilege statement contains a positive entitlement and a negative entitlement, plus an expiration assumption. For example, a workload session may read a report at its designated path during the expected window, but may not edit the same report. The evidence should include a test for an unrelated path. Confirm actual service actions and ARN scoping in official AWS documentation before translating an exercise to a real policy.

## Interactive Lab

```figure
aws-03-iam-and-temporary-credentials
```

Compare the matching allow, the same request with a denial, and the expired session. Name the first check that stops each blocked case. Make a prediction before changing the selector. The result represents a synthetic case, not a query against an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Give the demo an exact deny entry also present in its allow set. Change the time to the expiry boundary, then try a fresh session against another path. Run the tests to see the three resulting classes of blocked requests.

Keep your experiments local. In addition to the examples, design a negative case yourself. Write down the input, the expected result, and the reason for the expectation before modifying anything. Compare the result you see against that note, then decide whether the difference is a mistake in your reasoning or a missing case in the simplified model.

## Shipped Artifact

Copy the [permission-review template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/03-iam-and-temporary-credentials/outputs/permission-review.md) into `learning-artifacts/aws/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Synthetic principal and temporary credential lifetime
- One permitted action and resource pair
- One explicit denial, one ungranted action, and expected outcomes
- Observed result at expiry and how the workload would renew a real session

Give it to a teammate without explaining your setup verbally. Ask them to reproduce one result from the written inputs and point out any assumption they had to guess. Add that assumption to the report and preserve evidence of the negative case. Do not include account identifiers, credentials, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default prints `allowed`. Explicit deny beats the matching allow. At expiry the session fails before any review of the toy policy. With a fresh session and no matching grant, expect `implicit deny`. If the first result differs, restore the original fixture and compare one changed field at a time. Now rerun with your negative case and complete the lesson quiz. Save a short explanation of the most tempting wrong answer as a reminder of the distinction you just practiced.

## Capstone Connection

Describe two capstone identities, one for a human operator and one for the workload. Give each a different responsibility and attach a negative test so a reviewer can detect overbroad access. The local model is evidence of your reasoning, not proof that the cloud implementation matches it. If you later do optional live work, confirm current AWS documentation, get separate approval, and plan the spend and cleanup first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
