# Event Routing and Safe Remediation

> Match the event narrowly, make the action idempotent, and route delivery failures somewhere visible.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 225 Multi Account And Fleet Automation, 229 Alarms And Observability
**Time:** ~45 minutes

## Learning Objectives

- Filter a rule to a least-scope event
- Separate routing, buffering and execution
- Block repeated or stale actions
- Design a bounded retry and review path

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

EventBridge rules match event fields and route to targets. Restrict the source, detail type and resource scope; routing every finding into an automatic change magnifies blast radius. SNS fans out notifications, SQS buffers work for a consumer, and Systems Manager Automation can execute an approved runbook. Route an operational failure to a human when the event lacks sufficient identity or the change is high-impact.

Assume a consumer can receive repeats or observe stale context. Use an idempotency key appropriate to the event source and operation, then recheck live state and authorization before mutating. A consumer that writes a deduplication record and then crashes before mutation needs an explicit retry and state design; “saw the event” is not the same as “completed the action.” Ensure that remediation changes do not trigger the same rule indefinitely.

Set a bounded retry policy and configure a target dead-letter queue if the integration supports it. A DLQ stores certain undelivered events; it does not prove the target performed its business action or replay them automatically. Keep notification, delivery failures and application-level failures distinct.

A staging model rollout emits a synthetic drift or endpoint-error signal to stop expansion and open a review, not to retrain or promote a new model. The lab exercises the related safe-write path: an AWS Config finding shows a sandbox inference resource no longer matches its approved baseline. Recheck it before applying the scoped configuration change. Treat the drift alert as an application-produced event, not as an AWS Config event or proof of the cause.

### Make the retry path explicit

Imagine a finding for a sandbox resource that needs to be returned to its approved baseline. The rule matches a specific source and detail type for scoped accounts. The target checks the authorized tag and live state; a sandbox prefix in a synthetic fixture is not authorization in AWS. It records a claim, applies the smallest safe change, verifies state and records completion. If it crashes after applying the change, the next attempt should observe the corrected state and avoid a duplicate mutation. Define separate behavior for stale findings and partial changes.

An event copied to a DLQ is evidence of a delivery problem, not proof the application ran or failed. Assign an owner to inspect aging events. Replays should preserve original operation identity and repeat the eligibility checks. Otherwise a historical event can affect a resource whose owner or environment has changed.

Read the applicable AWS scope directly: [Incident and Event Response](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain5.html).

## Interactive Lab

```figure
aws-230-event-driven-remediation
```

Start with **fresh scoped finding**. Predict the decision before reading the result, then choose
**completed operation** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Treat the scoped finding as a sandbox model-artifact bucket outside its approved Config baseline. Replay the event after recording verified completion, then compare it with an event targeting production.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`source`, `resource`, `event_id`, `completed`, `still_noncompliant`, `approved`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| fresh scoped finding | remediate |
| completed operation | duplicate |
| wrong scope | ignore |
| obsolete finding | already compliant |
| approval not recorded | request review |

Replay a processed event and then present a fresh event for an out-of-scope resource. Note why the duplicate and unmatched event take separate paths.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [event-remediation contract](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/230-event-driven-remediation/outputs/decision-record.md) to `learning-artifacts/aws/230-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Inference alert route, scoped sandbox baseline, replay key and state check
- Source, detail type and approved scope
- Idempotency key and stored operation state
- Pre-action validation and approval
- Retry budget, failure destination and owner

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

Link the event rule to approved remediation scope, a named owner, and validation on replay after a partial action.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
