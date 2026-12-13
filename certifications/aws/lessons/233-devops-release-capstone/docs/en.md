# Capstone: Release and Recover an Inference Service

> Ship a model-serving revision only if you can name the bytes, the guardrails, and the path back.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 223 Progressive Deployments, 227 Disaster Recovery, 231 Incident Triage, 232 Security And Compliance Automation, 05 Teardown And Evidence
**Time:** ~60 minutes

## Learning Objectives

- Assemble evidence across all six exam domains
- Gate release on review and recovery evidence
- Decide whether to advance, revert or contain
- Write an explicit recovery verification plan

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

You own a synthetic RAG service in two accounts. Tooling pins the query container digest, model ID, prompt revision and vector-index revision in a release manifest. Before traffic moves, replay a versioned set of support questions with known source passages; reject a candidate that cites the wrong passages, even if latency improves. Production runs the old model in a healthy cohort. Compare grounded-answer quality, p95 latency and errors on matched inputs before moving all traffic. All values are invented.

Compose a release packet using the earlier lab artifacts. Show the path from source to promotion (tested digest and cross-account IAM/KMS permissions), a reviewed infrastructure change, and a rollback target that can still read shared state. Show where logs and metrics land, what alarm triggers a halt, how a scoped event reaches a named incident owner, and how the last tested restore meets the service RTO and RPO. Add security evidence that the deploy role has bounded scope, and that secrets, logs and keys are handled separately.

Release evidence comes before traffic exposure. During the rollout, a breach triggers rollback only when that path was tested and state remains compatible. Otherwise stop exposure growth and contain the fault. After reverting, measure the original signal again; a successful deploy API response isn't recovery. The simulator evaluates a small evidence packet; no AWS resources are created or changed.

### Run two contrasting release rehearsals

For a success rehearsal, use digest sha:example with model revision demo-v3, a grounded-answer quality floor of 90/100 and p95 latency ceiling of 300 milliseconds under a specified synthetic load. Include a reviewed rollback manifest and a verified index restore that resumes grounded answers after 18 minutes, with 2 minutes of source updates missing, against RTO and RPO limits of 20 and 3 minutes.

Set a separate accelerator budget before shifting traffic. For this rehearsal, the overlap may use at most 12 GPU-hours: a pair of four-GPU fleets for 90 minutes uses exactly 12 GPU-hours. At a synthetic rate of USD 2 per GPU-hour this costs USD 24 before other charges. Check quota and placement separately; neither is a spending limit. Approve the overlap only with an explicit maximum fleet size and a deadline to stop the candidate or obtain fresh approval. Mark `accelerator_budget_review` present only after checking the estimate and these controls. With the sample floor met, excellent latency cannot offset inadequate quality, missing security evidence or an unapproved overlap budget.

For a failure rehearsal, keep the same approved evidence but make the candidate fail the latency ceiling. First show a compatible reversion and repeat the failing synthetic request check. Then assume the old revision can no longer read writes from the new one. Explain whom you page, where you stop traffic expansion, which writes need protection and which signal shows impact has receded. An effective packet equips another operator to make the decision without guessing. It does not say “rollback” when none is safe.

Read the applicable AWS scope directly: [SDLC Automation](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain1.html), [Configuration Management and IaC](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain2.html), [Resilient Cloud Solutions](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain3.html), [Monitoring and Logging](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain4.html), [Incident and Event Response](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain5.html), [Security and Compliance](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain6.html).

## Interactive Lab

```figure
aws-233-devops-release-capstone
```

Start with **verified healthy canary**. Predict the decision before reading the result, then choose
**no restore drill** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`evidence`, `samples`, `minimum_samples`, `breach`, `reversible`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| verified healthy canary | promote |
| no restore drill | hold for evidence |
| no GPU overlap budget approval | hold for evidence |
| not enough traffic | observe canary |
| recoverable breach | revert and verify |
| non-reversible breach | contain and escalate |

Remove one evidence key and run the demo. Then compare breached canaries with compatible and incompatible rollback targets, and record who owns containment.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [inference release packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/233-devops-release-capstone/outputs/decision-record.md) to `learning-artifacts/aws/233-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Source, image digest, model, prompt and index revisions, eval dataset and observed grounding score
- IaC change review, scope and audit evidence
- Alarm measurements, event scope and owner
- RTO and RPO drill results
- Estimated GPU-hours and cost for both fleets, approved ceiling, quota headroom and the owner of the overlap deadline
- Rollback compatibility and recovery verification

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

Submit both rehearsals and a table mapping your decisions to all six domains. Put the next action and owner beside unresolved evidence.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
