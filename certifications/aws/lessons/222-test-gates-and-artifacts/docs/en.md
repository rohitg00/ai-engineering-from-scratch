# Test Gates and Immutable Artifacts

> A successful build says the code packaged; a useful release gate says what was actually tested.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 221 Delivery Pipelines
**Time:** ~45 minutes

## Learning Objectives

- Order tests by cost and scope
- Block a release on missing evidence
- Tie an image to its tested digest
- Interpret a model evaluation threshold

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

Layer fast unit checks before expensive integration or end-to-end tests. Integration tests should exercise contracts with real dependencies where feasible, using an isolated test environment. Run smoke tests after deployment to verify the deployed path. CodeBuild report groups can retain test outcomes; an archived report is not a gate unless failure blocks promotion. A missing report is not a passing report.

Store container builds in ECR by digest to preserve identity; mutable tags may move, even when the string in a deployment manifest stays the same. Tag immutability can prevent overwrites, but a digest is what directly identifies the tested bytes. Keep artifact retention long enough to roll back, and let lifecycle policies expire only revisions outside retention needs. For model-serving releases, record the tested model version and inference settings with the image, not just the image revision.

Choose review criteria before you run the gate. A deterministic inference fixture can record a minimum task-quality score and a max p95 latency under a specified load; it cannot prove model quality under an unseen distribution. Track package checks, provenance and evaluation evidence separately so a fast model can't win by trading away required accuracy.

A RAG prompt revision can pass unit tests but fail to produce grounded answers when connected to the actual retrieval service. Integration checks use a seeded staging index; an offline evaluation scores whether synthetic answers cite the expected passages. Smoke-test the deployed inference path, then block promotion if quality, integration evidence or the tested manifest is missing. Inspect the model and index revisions even when the container is unchanged.

### Decide which report can block which action

Imagine a release with a unit pass, a 92-point offline quality score under a minimum of 90, an unknown integration result and a smoke test planned after staging deployment. The unit and quality evidence are useful, but they cannot prove that the integration ran. Allow the smoke test only where the rollout design permits staging exposure, and block production until all required evidence maps to the same artifact identity. An owner may revise a threshold through review; automatically reducing it after a failure hides the failure.

Design negative fixtures before tuning the positive path. Include a digest mismatch despite green reports, a report marked failed, and a missing dependency result. On an image release, compare retention with the maximum time it takes your organization to discover a regression. Keeping only “the last two builds” can remove all recoverable digests within hours when release frequency rises.

Read the applicable AWS scope directly: [SDLC Automation](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain1.html).

## Interactive Lab

```figure
aws-222-test-gates-and-artifacts
```

Start with **quality exactly at floor**. Predict the decision before reading the result, then choose
**no integration report** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Compare the floor case with a missing seeded-index integration report. Change only the grounding score to one point below the floor and show why the gate still fails with a healthy staging path.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`tested_digest`, `candidate_digest`, `unit_ok`, `integration_ok`, `quality`, `minimum`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| quality exactly at floor | gate passed |
| no integration report | missing evidence |
| candidate differs | wrong artifact |
| quality below floor | gate failed |
| failing unit suite | gate failed |

Lower the quality result by one at the boundary; then remove the integration report. Explain why a failed check and missing evidence produce different outputs.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [gate evidence bundle](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/222-test-gates-and-artifacts/outputs/decision-record.md) to `learning-artifacts/aws/222-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Seeded evaluation dataset, grounding score and staging retrieval result
- Artifact digest and model revision
- Test report and evaluated workload
- Quality threshold and measured value
- Disposition and rollback artifact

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

Include evaluation results and the exact model revision. Identify which missing report should block promotion and keep the tested rollback digest available for the response window.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
