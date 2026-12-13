# Telemetry Collection and Log Analysis

> A metric narrows the time window; a structured log can identify the affected revision.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 220 Dop Orientation And Glossary
**Time:** ~45 minutes

## Learning Objectives

- Separate workload metrics from API audit events
- Choose structured log correlation fields
- Control log retention and metric cardinality
- Compute a cohort-specific error rate

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

Publish workload metrics and structured application logs to CloudWatch. Metrics are aggregates intended for tracking and alerting; logs hold per-event context. CloudWatch Logs Insights can query structured data by request ID, revision, and error across a time window. CloudTrail records AWS API activity and answers questions about who changed infrastructure, not why a request in your application timed out. Ensure the trail includes the event types you actually need.

CloudWatch cross-account observability gives a monitoring account visibility into linked source accounts in a Region; it does not copy every log to a single durable store by default. Choose a subscription or export design if logs need forwarding or retention elsewhere. A subscription sends matching new events to an eligible destination; do not assume it backfills historical logs. Set explicit retention and limit access to the log groups or aggregation destination. Avoid putting tokens, prompts with customer data, or plaintext secrets into logs.

Use low-cardinality metric dimensions such as service and deployment cohort. Keep request IDs in logs or traces; a dimension per request produces a new time series per request. When calculating an error rate, fix the cohort and time range and anchor the numerator to that cohort's traffic. Zero observations do not establish a zero error rate.

Instrument the RAG query by model revision, prompt revision and retrieval outcome. Compare p95 inference latency, input/output tokens and GPU saturation where applicable rather than equating one signal with another. [Bedrock reports token counts in CloudWatch](https://docs.aws.amazon.com/bedrock/latest/userguide/monitoring-cw.html); [SageMaker AI exposes GPU utilization on GPU-backed endpoints](https://docs.aws.amazon.com/sagemaker/latest/dg/monitoring-cloudwatch.html). Keep raw prompts and retrieved text out of the shared log; correlate synthetic request IDs in logs, not metric dimensions. The lab counts failed inferences by revision.

### Investigate without losing the denominator

Suppose prod reports 51 failures across 1,000 requests. Structured logs show the new cohort served 50 of those requests and produced 50 failures. The fleet-wide rate of 5.1% and the candidate rate of 100% answer different questions. If the logs show only errors, you cannot compute a total request rate from that stream without a separate denominator. Define a log query over events that capture successes and failures, or pair a failure counter with a compatible request metric.

For a central monitoring account, write separate requirements for visibility, exports and evidence retention. Cross-account observability answers how an operator can inspect linked data; a forwarding destination answers how an independent retained copy gets there. Validate that the service, revision and synthetic request ID fields survive the pipeline. A query that returns zero matching logs may indicate an idle cohort, a missing source, permissions or a bad filter. Verify the telemetry path before concluding that zero rows means health.

Read the applicable AWS scope directly: [Monitoring and Logging](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain4.html).

## Interactive Lab

```figure
aws-228-telemetry-and-log-analysis
```

Start with **mixed revisions**. Predict the decision before reading the result, then choose
**time range excludes endpoint** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Treat revisions as model releases, and mark a timeout as a failed inference. Move the analysis window and explain which timed-out requests leave the denominator.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`events`, `revision`, `start`, `end`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| mixed revisions | 1/2 errors |
| time range excludes endpoint | 0/1 errors |
| unknown revision | no samples |
| include lower boundary | 1/1 errors |
| empty stream | no samples |

Add an error for another revision and confirm that it does not affect the selected revision. Then choose a time range containing no samples.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [telemetry design](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/228-telemetry-and-log-analysis/outputs/decision-record.md) to `learning-artifacts/aws/228-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Synthetic request ID, model revision, token usage and per-revision error rate
- Source account, Region and retention
- Dimensions and log redaction strategy
- Query with time and revision scope
- Error count, total and rate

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

Prove the gate observes the candidate cohort rather than aggregating away a regression. Keep identifiable content out of the packet.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
