# Actionable Alarms and Observability

> An alarm should detect actionable impact without converting every brief spike into a page.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 228 Telemetry And Log Analysis
**Time:** ~45 minutes

## Learning Objectives

- Interpret an M-of-N alarm
- Choose missing-data behavior
- Combine alarms without hiding symptoms
- Route a page to an owned runbook

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

In CloudWatch, an M-of-N alarm evaluates the configured number of breaching datapoints within an evaluation window. Choose a missing-data treatment to match the signal: missing heartbeats can be significant, while sparse error-only metrics need different handling. CloudWatch can examine additional datapoints during evaluation; the local simulator deliberately uses only the provided window so it is not an emulator.

Page on symptoms tied to user impact, such as latency or error rate, and correlate with causes such as saturation or dependency faults. Use composite alarms where an alarm rule over child alarm states is useful, for example requiring both a sustained latency breach and a saturation signal before routing a capacity page. Composite alarms don't create the underlying metrics. CloudWatch Synthetics can exercise a user path on a schedule; a successful instance check is not proof that login or inference works. Central monitoring needs alarm ownership, routing and a runbook link as well as a graph.

Validate a page's threshold, sample count and action using known good and bad cases. Use separate release and on-call signals when partial traffic statistics would hide a bad candidate. Treat a missing dependency signal as unknown rather than inventing healthy data.

Page for a degraded RAG path even when its query container is healthy. Run a synthetic prompt with an expected citation, distinguish missing probe data from healthy results, and route a GPU-capacity page separately from failures in retrieval. In the simulator, samples can be candidate p95 latency measurements; an absent sample from a periodic probe is evidence to investigate, not an observed zero.

### Choose a page that someone can act on

An alarm that fires on a single latency spike may wake an operator when there is nothing to mitigate. The opposite design, paging only when CPU is high, may miss a checkout path that is blocked on a remote dependency. Write an impact alarm with a defined time window; decide whether a capacity-specific page needs a second condition or a different route. Route evidence of a broken end-to-end path even if local CPU is normal. Confirm responders know whether to change the service, contact a downstream owner, or halt a release.

For a heartbeat, use an intentionally missing synthetic sample to test the configuration. For an error-only counter, document whether no emitted value means no errors or telemetry failure. Choose the alarm behavior from that evidence. A blind alarm configured differently from its metric contract will either page on expected quiet periods or stay quiet when telemetry stops.

Read the applicable AWS scope directly: [Monitoring and Logging](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain4.html).

## Interactive Lab

```figure
aws-229-alarms-and-observability
```

Start with **two breaches**. Predict the decision before reading the result, then choose
**missing heartbeat policy** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Use p95 model latency for the measured values. Compare a missing sample from periodic RAG probes with a missing sample from a metric emitted only on failures.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`points`, `threshold`, `needed`, `missing_is_breach`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| two breaches | alarm |
| missing heartbeat policy | alarm |
| undetermined telemetry | insufficient evidence |
| known healthy | ok |
| inclusive threshold | alarm |

Set two of three samples above the limit, then replace one high sample with `None` to represent an unreported interval. Compare missing-as-breaching and insufficient-data behavior.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [alarm decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/229-alarms-and-observability/outputs/decision-record.md) to `learning-artifacts/aws/229-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Grounded-answer probe, p95 latency window and missing-sample decision
- Metric name, unit and dimensions
- Threshold and evaluation windows
- Missing-data policy with rationale
- Owner, page route and runbook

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

Include the metric window, missing-data policy and an owned paging route with a concrete operator action.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
