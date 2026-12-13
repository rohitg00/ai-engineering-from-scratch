# Data Access and Encryption Boundaries

> A successful login does not grant table permissions or the right to decrypt.

**Type:** Build
**Languages:** Python
**Prerequisites:** 181-catalog-and-partitions
**Time:** ~45 minutes

## Learning Objectives

- Separate authentication and authorization
- Use role sessions for workloads
- Distinguish data access from key access
- Test least-privilege decisions with negative cases

## Build the Decision

A research department prepares an analytics view with confidential columns. A Glue job curates raw objects, another role publishes the table, and analysts see only approved columns through an integrated engine. Draw the identity and permission chain before assigning policies. An assumed role establishes a temporary identity and a trust relationship; it does not establish authorization for every API or dataset. A source bucket policy granting object access does not automatically grant a Lake Formation table action or permission to use a KMS key. Different queries and integrations may use separate underlying principals. Map the real identity in each step rather than assuming the human session performs every service operation.

### Identify the decision layers

Prefer scoped temporary IAM roles for workloads rather than static keys. IAM identity policies, resource policies, trust relationships, session restrictions, and explicit denials can interact. The expected principal must have the access required by the chosen query path. [Lake Formation permissions](https://docs.aws.amazon.com/lake-formation/latest/dg/lf-permissions-overview.html) can control catalog-governed tables and columns for supported integrations. Where an approved engine vends credentials, the actual reader of encrypted S3 objects may not be the human principal directly. Block broad direct object access if it would bypass the purpose of a column or row policy; catalog metadata visibility is not permission to read sensitive content.

For SSE-KMS encrypted objects, check that the actual decrypting operation is authorized to use the appropriate key, not just access the storage location. A cross-account design must consider the resource policy, principal permissions, and the KMS key policy; an AWS managed key is generally not the solution for cross-account object access. Read the [KMS cross-account policy guidance](https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-modifying-external-accounts.html) before translating the model to cloud configuration. TLS protects traffic in transit and does not grant any of the above permissions. Secrets Manager can store and rotate application credentials where a database still requires passwords; those values should not become artifact content.

### Prove least privilege from both sides

A positive test that an analyst can query approved data does not show that raw restricted data is inaccessible. Test a denied column, a denied raw location, and a denied decrypt by the relevant principal. Do not fix a failed permission check by adding broad wildcard access to all layers. Identify the first missing authorization with the actual identity and data or key scope, and then repeat the same narrow test. Record policy revision and decision category without copying protected payloads or secret values into logs. In the local case, every required gate must pass and an explicit denial prevents access. A gate result names only the first failed layer; in a real configuration there may be more than one missing control.

### Model boundary

The exercise models one simplified query path whose identity, object, catalog, and key gates have already been determined. It is not the IAM cross-account evaluation algorithm or a claim that every Lake Formation path uses the same principal.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-187-data-access-and-encryption
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Curated data reader:** `[True,False,True,True,True]` → `"allow"`. All grants needed by this path are present.
- **Encrypted object, no key grant:** `[True,False,True,True,False]` → `"missing key grant"`. A bucket grant does not supply decryption.
- **Explicit denial on a granted path:** `[True,True,True,True,True]` → `"explicit deny"`. The allow gates do not override denial.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Vary only the KMS decision in an otherwise allowed case. Add an explicit denial even though all positive gates are granted. Explain how you would collect proof that an approved analyst cannot directly read restricted raw objects.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/187-data-access-and-encryption/outputs/decision-record.md) to `learning-artifacts/aws/187-data-access-and-encryption-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Record actor, assumed runtime identity, dataset representation, required decisions, two negative tests, and the narrower corrective action for the missing gate.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

An expired or absent identity fails before any modeled resource decision. Explicit denial blocks an otherwise granted request.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

The capstone's allowlist determines who may read a released manifest separately from whether a document is eligible to publish. Test authenticated but unauthorized viewers as well as an approved one.
