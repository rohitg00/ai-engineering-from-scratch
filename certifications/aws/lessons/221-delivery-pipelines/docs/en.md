# Delivery Pipelines Across Accounts

> Build once, then move evidence and trust rather than rebuilding in every account.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 220 Dop Orientation And Glossary, 02 Accounts And Regions, 03 Iam And Temporary Credentials
**Time:** ~45 minutes

## Learning Objectives

- Separate pipeline and build responsibilities
- Trace the cross-account role chain
- Identify separate artifact permissions
- Promote the same validated artifact

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

A production release starts with a source revision and ends with an immutable target. CodePipeline schedules stages and actions; CodeBuild executes a buildspec in an isolated environment. A source commit, an artifact digest, and the result of automated checks should travel together. A manual approval controls promotion, not compilation; rebuilding in production discards the evidence attached to the tested artifact.

For a cross-account action, distinguish the pipeline role, the role assumed for the target action, and any deployment service role or CloudFormation execution role. Start by following each call: which principal assumes which role, reads the artifact, decrypts it, and changes the destination? When the pipeline artifact uses a customer-managed KMS key, the cross-account access design needs both key authorization and identity authorization, plus access to the bucket/object. A bucket policy alone cannot decrypt an SSE-KMS protected artifact, and a valid role trust policy does not grant target API permissions.

Place broad build or source permissions in the tooling account and narrow deployment permissions at the target. Use separate target roles for environments. Keep build credentials temporary, let stages emit evidence, and avoid granting production mutation to untrusted source changes. The simulator checks evidence and the three authorization prerequisites together; it is not an IAM policy evaluator.

The tooling account builds the RAG query service image and uploads an immutable release manifest with the model ID, prompt revision, and index alias. The production action reads the same tested manifest, assumes a scoped role, and updates the query service without rebuilding the image. In the lab, the artifact digest identifies this manifest: even if the image is identical, a different model or prompt means a different tested release.

### Walk the boundary with a concrete manifest

Suppose a tooling pipeline builds revision e31, tests digest sha:abc, and stores the artifact under one path in an artifact bucket. A promotion action in the production account assumes a local role to read that artifact and update one stack. An approval is not permission to assume the role, and role assumption is not permission to decrypt the artifact. Put the action names and principals in order on paper. If an event shows the wrong principal attempting decryption, fix that link rather than enabling broad key use.

Record provenance in a release manifest rather than copying the build directory between accounts. For an urgent retry, confirm the retry still selects sha:abc. If the retry picks up a moving source reference, it is a different release and needs validation. An environment-specific parameter such as a stack name can differ without rebuilding the artifact; record the approved version of that configuration separately.

Read the applicable AWS scope directly: [SDLC Automation](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain1.html).

## Interactive Lab

```figure
aws-221-delivery-pipelines
```

Start with **approved immutable artifact**. Predict the decision before reading the result, then choose
**rebuild changed digest** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Compare the approved manifest with the rebuild case as if only the prompt revision had changed. Then restore the manifest digest and remove the tooling role's authorization on the artifact key.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`source_digest`, `tested_digest`, `role_assumed`, `bucket_read`, `key_use`, `approved`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| approved immutable artifact | promote |
| rebuild changed digest | unverified artifact |
| key authorization missing | access blocked |
| review pending | wait for approval |
| role not assumable | access blocked |

Remove only the key authorization from the working fixture. Then restore access and change the tested digest; compare the two failure reasons.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [promotion contract](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/221-delivery-pipelines/outputs/decision-record.md) to `learning-artifacts/aws/221-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Image, model, prompt and index revisions pinned by the tested manifest
- Source revision and immutable artifact digest
- Tooling and destination accounts
- Artifact read, key use and target role evidence
- Approval decision and reviewer

Include both an example that proceeds and a case that waits, fails or needs review. A decision record should let a peer
compare the two cases against the same policy. Write actual input values and a reason, not only a screenshot or the word
“passed.” Where data is missing, state what would produce the needed evidence and who would verify it before moving on.
If you make a simplifying assumption about an upstream dependency, call it out separately from the evidence you actually collected.
Have a peer read only the record and predict your decision. Any disagreement is useful: identify whether the policy is ambiguous,
the inputs leave a gap, or the verification did not test the claim.

## Verify It

```bash
python3 code/tests/test_decision.py
```

The test suite covers independent positive and negative decisions, including conditions that can have similar symptoms.
Add an assertion for your new fixture. Make sure the expected result changes for a reason you can write in one sentence.
If you cannot explain the result from the requirements, inspect the evidence and check whether your new test captures
the intended policy or an accidental implementation detail. A useful test can fail for the right reason, not just run
the code. Finally, record the commands and the observed outcomes next to the expected decisions in your artifact.
A complete result answers what you tested, what you did not test, and what would justify changing the decision.

## Capstone Connection

Carry the source revision, image digest, account handoff and approval into the release packet. Trace how the target reads the tested image without gaining unrelated production access.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
