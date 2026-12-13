# Disaster Recovery and Restore Drills

> A backup is a recovery option only after a timed restore shows it meets the business objective.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 226 Availability And Scaling
**Time:** ~45 minutes

## Learning Objectives

- Distinguish RTO from RPO
- Compare recovery strategies by cost and objectives
- Measure the usable recovery point
- Validate recovery before failback

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

Recovery time objective (RTO) bounds the service interruption; recovery point objective (RPO) bounds acceptable data loss in time. A cross-Region copy schedule alone does not prove an RPO because copies may be delayed. Measure the usable recovery point at failover. Include startup, dependency checks, traffic switching, and validation in the measured RTO instead of timing only a storage restore.

Backup and restore usually has lower standing cost and higher restore time. Pilot light keeps core dependencies such as continuously replicated data ready; warm standby keeps a smaller functional copy that scales up; multi-site active/active serves traffic from multiple sites and adds coordination and data consistency costs. AWS Backup can manage eligible backup copies and restore testing; AWS Elastic Disaster Recovery supports recovery of supported servers. Neither replaces application-level validation.

Run a drill with test traffic only. Check the restore point, secrets and key access, route changes, and the ability to serve correct results. Plan failback as a separate exercise; reversing traffic without reconciling writes can lose newer data. In the local lab, objectives are inclusive and the restore must be verified before comparing numbers.

For the RAG query service, recover the approved model and prompt, the document store, and a consistent vector-index revision. Define the usable recovery point as the latest document change that can actually be retrieved, not the last snapshot creation time. A replica can respond to a health check before it can serve grounded answers; start the traffic cutover clock at failure and end it only when a synthetic retrieval-and-inference probe succeeds.

### Test the failure path, not just the storage path

Suppose service fails at 10:00, the latest recoverable data is from 09:54, and routing and service validation finish at 10:22. The observed data loss is up to six minutes, and the outage lasted 22 minutes. A 30-minute RTO passes; a 5-minute RPO fails even if the backup job itself reports success. Investigate lag in creation, replication or availability of a recovery key before choosing a more expensive recovery mode.

For a warm standby, also confirm scale-up in the recovery Region, required quotas and dependent endpoints. For backup and restore, verify that the restore identity can read the chosen copy before the drill, then prove the application can use it. Capture both the start and finish evidence in the drill record. Do not submit real recovery snapshots, sensitive data or unapproved resources to this local exercise.

Read the applicable AWS scope directly: [Resilient Cloud Solutions](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain3.html).

## Interactive Lab

```figure
aws-227-disaster-recovery
```

Start with **both at limits**. Predict the decision before reading the result, then choose
**unverified restore** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Treat the data age as the age of the latest recoverable document mutation. Try an index restore with a passing storage job but a failing known-document retrieval probe.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`verified`, `restore_minutes`, `data_age_minutes`, `rto`, `rpo`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| both at limits | objectives met |
| unverified restore | verify restored service |
| slow restore | missed RTO |
| stale backup | missed RPO |
| slow and stale | missed RTO and RPO |

Keep restore time low but increase data age above target. Change only the verification flag and note what evidence becomes unavailable.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [recovery drill worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/227-disaster-recovery/outputs/decision-record.md) to `learning-artifacts/aws/227-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Latest retrievable document change and time until grounded answers resume
- Failure and restoration times
- Recovery point age at failure
- RTO and RPO limits
- Dependency checks and failback criteria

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

Include the observed restore time, recovery point and application validation. Show how newer writes would be reconciled before failback.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
