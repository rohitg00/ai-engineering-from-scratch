# Progressive Deployments and Rollback

> Before any rollout, decide how much traffic can see the new revision and what reverses it.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 222 Test Gates And Artifacts
**Time:** ~45 minutes

## Learning Objectives

- Contrast rolling and blue/green updates
- Select a traffic shifting strategy
- Assess candidate-specific errors
- Preserve data compatibility for rollback

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

In-place deployment changes the existing fleet; a rolling update limits concurrent change but mixes revisions while it proceeds. Blue/green keeps a separate replacement environment; a traffic shift is easy to reverse while the original fleet is healthy, but temporary overlap costs capacity. An all-at-once shift has no intermediate exposure, while a canary shifts a small portion first and a linear shift uses equal increments over time. Compare operational risk, temporary capacity, and state compatibility rather than picking canary by habit.

For Lambda, publish a version and shift a weighted alias between versions. For supported ECS blue/green deployments managed by CodeDeploy, the load balancer can direct traffic between original and replacement task sets. For EC2, deployment choice depends on failure tolerance and whether new capacity can be retained. Build a rollback decision around revision-specific errors and sample size; aggregated fleet metrics can hide a failing small cohort. Configure the release controller to consume the alarm and test the revert path.

Traffic rollback does not reverse an incompatible database change. Prefer an expand-and-contract migration so both versions can read persisted state during rollout; remove older structures only after rollback is no longer needed. Likewise, keep the old model and configuration retrievable rather than assuming reverting an image reverts the model.

For a model-serving update, [SageMaker AI deployment guardrails](https://docs.aws.amazon.com/sagemaker/latest/dg/deployment-guardrails.html) support blue/green deployments with canary and linear shifting on eligible endpoints. Treat the candidate in the simulator as a new inference fleet. Send comparable synthetic prompts to both revisions, count candidate timeouts separately, and check that the rollback version still understands the stored inference metadata. Two live GPU fleets can exceed the overlap budget even when either fleet alone is affordable.

### Work a rollout observation

At 5% exposure, assess requests per cohort rather than expecting a precise fraction in a small sample. If the old revision serves 950 requests with no errors and the candidate serves 50 with 5 errors, the whole service shows 0.5% errors but the candidate shows 10%. The gate should evaluate whether 50 samples are enough and whether a 10% error rate breaches its threshold. Record behavior for insufficient samples, missing samples and hard safety failures separately; the classroom simulator focuses on sample and error thresholds, not emergency controls.

Before timing a rollback, check how you will find the previous artifact, choose the correct routing control, and verify the same signal after reversion. If a production feature writes data the old version can't interpret, make the feature independently disableable or build a compatible migration. Review this before beginning exposure, not after an alarm.

Read the applicable AWS scope directly: [SDLC Automation](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain1.html).

## Interactive Lab

```figure
aws-223-progressive-deployments
```

Start with **healthy cohort**. Predict the decision before reading the result, then choose
**tiny cohort** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Treat the cohort errors as failed inference requests. Change only the candidate request count and determine whether you now have enough evidence to decide; then determine how the larger rollout would affect GPU overlap cost.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`compatible`, `candidate_requests`, `errors`, `minimum_requests`, `max_error_fraction`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| healthy cohort | advance |
| tiny cohort | observe |
| threshold breach | roll back |
| breaking migration | block rollout |
| no traffic | observe |

Compare a bad error rate on nine requests with that same rate on the tenth request. Set migration compatibility to false and justify holding before the rollout.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [rollout decision](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/223-progressive-deployments/outputs/decision-record.md) to `learning-artifacts/aws/223-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Candidate model revision, cohort-specific errors and accelerator overlap budget
- Deployment target and compatible revisions
- Candidate request floor and alarm threshold
- Observation and traffic shift schedule
- Rollback path and state compatibility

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

Record canary steps, sample floor and abort threshold. Identify the previous compatible version before attempting a traffic revert.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
