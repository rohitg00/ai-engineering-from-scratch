# Production Incident Triage

> Mitigate user impact with a reversible action while preserving the evidence needed to explain the failure.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 223 Progressive Deployments, 230 Event Driven Remediation
**Time:** ~45 minutes

## Learning Objectives

- Construct a scoped incident timeline
- Distinguish correlation from causation
- Choose a reversible mitigation
- Verify impact after a change

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

Begin with scope and a timeline: affected Regions, versions, endpoints and the first trustworthy signal. Compare the old and new release at similar load before inferring a deployment issue. CloudTrail can correlate a configuration change with its principal and timestamp, but timing alone is not proof of causation. Compare health checks, backend latency, permissions, queue age and changes to downstream dependencies.

For a recent rollout correlated with cohort-specific errors, pause promotion and revert if the previous version is compatible and known good. For broad failures across unchanged versions, test shared dependencies as well as release-specific hypotheses. A safe rollback may be justified before root cause is known; identify the counterfactual and verify whether impact recedes. Do not roll back a schema blindly when both old and new revisions rely on the new schema.

Keep a short incident record with observation, action, result and open questions. Assign owners for targeted mitigations; avoid several uncoordinated changes that make recovery harder to measure. In a post-incident review, choose a repair and a regression test, rather than concluding that every alert should be noisier.

The new RAG model revision times out on long prompts after a 5% traffic shift. Compare matched synthetic requests for the candidate and old model: if both time out while fetching passages, investigate the shared retrieval dependency first. If only the candidate fails and the old version can still read inference state, pause the shift, roll back and re-run the same long-prompt probe.

### Rank evidence during a release incident

At 10:15, customers see errors. At 10:12, the release system shifted 5% to a new revision. First identify the requests and which revision handled them. If failures concentrate in the candidate and the previous revision is healthy, pause traffic changes and test whether a compatible rollback removes the same symptoms. If both revisions fail, compare dependency failures and inspect relevant quota or configuration events; a recent pipeline event doesn't exclude a shared problem. State how your leading hypothesis could be disproved.

Publish a short update with affected scope, mitigation and the next observation time. Keep source logs and recorded offset or transition times with consistent time zones. When metrics recover, compare the same view that detected impact, not a different health endpoint. In the follow-up, distinguish a corrective action, such as enforcing a schema compatibility test, from a detection improvement, such as attributing errors to the rollout cohort.

Read the applicable AWS scope directly: [Incident and Event Response](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain5.html).

## Interactive Lab

```figure
aws-231-incident-triage
```

Start with **candidate-only errors**. Predict the decision before reading the result, then choose
**schema incompatible** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Map the candidate-only failures to timeouts on long prompts and the dependency failure to shared retrieval. Compare which evidence allows reverting rather than isolating retrieval.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`impact`, `candidate_only`, `previous_healthy`, `compatible`, `dependency_failed`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| candidate-only errors | revert candidate |
| schema incompatible | contain and investigate |
| shared dependency failure | isolate dependency |
| non-impacting observation | monitor |
| no known-good cohort | contain and investigate |

Hold customer impact constant while changing whether the previous cohort is healthy. Explain why the model stops recommending a release rollback.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [incident timeline](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/231-incident-triage/outputs/decision-record.md) to `learning-artifacts/aws/231-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Matched prompts, model and index revisions, dependency evidence and mitigation
- Signal, timestamp and affected cohort
- Leading hypothesis and disconfirming check
- Mitigation, owner and compatibility
- Observed recovery and follow-up test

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

Include the earliest reliable signal, the first reversible action and a disconfirming check. Verify the same user-impact symptom after mitigation.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
