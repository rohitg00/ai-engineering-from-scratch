# Pipeline Observability and Triage

> Combine freshness, lag, and API evidence to locate the first broken boundary.

**Type:** Build
**Languages:** Python
**Prerequisites:** 179-orchestration-and-recovery
**Time:** ~45 minutes

## Learning Objectives

- Pick actionable freshness and lag measurements
- Distinguish operational logs from API audit evidence
- Route incidents from symptoms to checks
- Keep sensitive payloads out of telemetry

## Build the Decision

An archive runs a nightly import at midnight. At 02:00 the source and worker dashboards are green, but readers still see yesterday's release. A healthy compute fleet and empty error log can coexist with missing output. Monitor the observed age of the latest valid dataset, not only job status. Track source arrival age, worker throughput, backlog age, quality rejects, and sink commit timestamps with a logical run ID to join the evidence. Define the expected time and observation window so operators know where to look.

### Separate an outage, a late source, and a disputed write

Check the source watermark first when there is no input. If the source is current and backlog grows, inspect consumers and downstream capacity. If processing is current but the visible manifest is stale, inspect the release gate, sink error logs, and read path. Classify the first failing boundary using evidence and assign an owner. A transient failure during an otherwise healthy interval may not warrant a page. Missing telemetry itself is another state: an absent heartbeat is not the same as a successful zero count.

[CloudWatch](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html) metrics and alarms indicate workload behavior; CloudWatch Logs can hold structured diagnostics. [CloudTrail](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html) records API activity, subject to event selection, configuration, and scope. The latter can help determine whether a role or configuration changed, but it is not the producer's application error log or per-event pipeline lag metric. Use bounded identifiers in metric dimensions, and put high-cardinality run identifiers in logs rather than creating a metric time series per record. Log counts, timestamps and stable error categories; avoid copying source payloads, secret values, or authorization headers into diagnostics.

### Publish an actionable runbook

If a reader reports stale output, write down the last committed revision and compare expected versus observed availability. A good runbook names the diagnosis and next query, not “rerun everything.” Keep alarm windows and missing data behavior explicit. Holidays or idle source windows may legitimately produce empty batches; publish a verified empty manifest or record the exception in the schedule. If one noisy alarm covers multiple boundaries, operators will learn to ignore it. Revisit thresholds with evidence after incidents, especially when changing expected input frequency.

The local triage classifier uses a source reading, lag, an aggregate failure count for the current processing window, and last publish age. The decision gives precedence to absent telemetry before other checks. It returns one starting action, not every potential cause. In a real incident, prove the labeled condition occurred in this run before treating it as the root cause.

### Model boundary

The classifier uses a fixed freshness budget of 30 minutes and a lag budget of 10. It is not a CloudWatch evaluation model. Inputs are recent, nonnegative, window-aligned fixture measurements; the current failure count indicates failures to inspect, not a proven cause.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-185-pipeline-observability
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Quietly stale edition:** `[5,0,0,47]` → `"check publication"`. No visible new edition despite current input.
- **Consumer backlog:** `[4,14,0,6]` → `"check consumer capacity"`. Lag exceeds budget and the source is current.
- **Missing measurement:** `[5,None,0,9]` → `"collect telemetry"`. Absence is not a healthy zero.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Replay an example with a fresh source, no errors and a stale sink. Increase lag above its budget and note which boundary moves first in triage. Set one measurement to missing and describe how an operator collects it safely.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/185-pipeline-observability/outputs/decision-record.md) to `learning-artifacts/aws/185-pipeline-observability-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Add an alarm definition, metric unit, observation window, missing-data handling, first diagnostic query and owner. Include a synthetic incident showing why job success isn't an availability signal.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

A value equal to its budget is acceptable; exceeding it changes the diagnostic action. Missing inputs remain unknown, not zero.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

Record document freshness, published revision, rejects and source version separately. Test a blocked run that leaves the last good manifest readable and triggers a freshness observation.
