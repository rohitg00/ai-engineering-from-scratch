# Multi-Account and Fleet Automation

> An account factory reduces setup drift; a staged fleet rollout reduces the damage from a bad change.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 224 Infrastructure Lifecycle
**Time:** ~45 minutes

## Learning Objectives

- Explain what an SCP does and does not grant
- Match onboarding to AWS Control Tower
- Select StackSets for a multi-account baseline
- Bound a fleet rollout by observed failures

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

AWS Organizations groups accounts into organizational units (OUs). Service control policies (SCPs) bound maximum permissions in member accounts; they do not grant access, and they do not restrict the management account. AWS Control Tower establishes and governs a landing zone. Account Factory standardizes account provisioning; use AWS Config or other monitoring to detect when the resulting controls are no longer satisfied. For a uniform CloudFormation baseline across enrolled accounts and Regions, target the appropriate OUs with StackSets and consider automatic deployment to new members where applicable.

Fleet automation has a different target: existing managed nodes, not accounts. Systems Manager State Manager can schedule an association that applies desired configuration. Run Command runs a command against managed nodes; Automation orchestrates multi-step runbooks. Start with a small tagged group, cap concurrency, set an error threshold, and record results. Patch Manager helps apply baselines on managed nodes; a maintenance window governs timing rather than proving the rollout is safe.

The local gate models wave progression, not the exact Systems Manager delivery semantics. A real threshold can stop new targets without cancelling actions already in flight. Monitor for partial rollouts and retry only the documented safe subset.

Provision model-serving accounts into a pilot OU, then roll out a logging and budget-alert baseline with StackSets. Track EC2 GPU service quotas by account and Region separately from actual accelerator availability and the budget ceiling; an SCP constrains permissions, not spending, and a budget alert alone is not a hard cap. In the fleet exercise, a driver or inference-runtime update is allowed on a small set of tagged managed GPU nodes before a second wave gets permission to start.

### Start with the blast radius

Consider six accounts, each in two approved Regions, and a new event logging stack. A single StackSet review should identify the intended OUs, the approved Regions, a pilot target and how to compare actual stack instances to the expected inventory. Do not use the management account as a test of an SCP that will apply to member accounts. When a new project account enters the OU, verify the baseline instance lands in the expected Regions rather than treating account creation as proof of baseline deployment.

Next assume two hundred nodes need a patch that may restart a service. Inventory nodes by workload and failure domain. Choose a canary slice that exercises the restart but leaves enough healthy capacity. If a threshold stops the next wave, preserve the command results and flag nodes with unknown or partial outcomes. Do not blindly send another mutating command to every node.

Read the applicable AWS scope directly: [Configuration Management and IaC](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain2.html).

## Interactive Lab

```figure
aws-225-multi-account-and-fleet-automation
```

Start with **complete clean pilot**. Predict the decision before reading the result, then choose
**no targets** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Treat selected targets as tagged GPU hosts undergoing a driver update. Record what can still be running if the pilot exceeds the configured error budget, and verify enough unpatched capacity remains.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`selected`, `observed`, `failures`, `wave_limit`, `failure_limit`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| complete clean pilot | next wave |
| no targets | fix target set |
| over concurrency goal | fix target set |
| pilot errors | stop expansion |
| missing pilot result | await evidence |

Limit the first wave to two nodes while sending three selected targets. Then restore the limit and mark one result missing.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [fleet rollout record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/225-multi-account-and-fleet-automation/outputs/decision-record.md) to `learning-artifacts/aws/225-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Account and Region GPU quota, forecast accelerator spend and pilot failures
- OU and account baseline
- Tagged pilot group and limits
- Observation and registered error threshold
- Stop or expand decision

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

Name the approved account and Region set and the first fleet wave. A green release gate does not justify increasing the target scope.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
