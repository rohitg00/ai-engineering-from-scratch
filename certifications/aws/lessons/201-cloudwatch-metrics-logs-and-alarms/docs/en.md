# CloudWatch metrics, logs, and alarms

> A GPU inference gateway emits latency only when it receives a request. Its worker heartbeat should still report during idle periods. Distinguish an absence of work from an absence of telemetry.

**Type:** Build
**Languages:** Python
**Prerequisites:** CloudOps operator workflow
**Time:** ~35 min

## Learning Objectives

- Explain CloudWatch alarms and telemetry using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Track p95 inference latency and request count together; a window with no requests cannot establish fast inference. Use a separate heartbeat to catch telemetry loss without paging on normally idle windows.

A metric is identified by namespace, name and dimension set. Latency for an entire service and latency for one target group do not have the same scope. Choose a statistic that matches the symptom: a percentile can reveal a slow tail that the mean hides, but sparse traffic makes interpretation harder. Compare distributions and request counts over the same windows.

For a threshold alarm, periods and datapoints-to-alarm answer different questions. In a two-of-three policy, two breaching evaluations can trigger the alarm without being consecutive. Missing-data treatment is a policy choice: a missing heartbeat may be breaching, while missing errors from a sparse error-only metric should not automatically page. CloudWatch can retrieve extra real datapoints beyond the evaluation periods before substituting missing data; this lab models only a fixed window.

A logs metric filter converts matching new log events to metric samples. Logs Insights is an investigation query, not the alarm's state machine. Use structured fields like request ID and error kind, keep secrets out of logs, and confirm that the application actually emits the event before concluding the filter is broken.

## Interactive Lab

```figure
aws-201-cloudwatch-metrics-logs-and-alarms
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| Two slow inference intervals | `[[80,120,130],100,2,false]` | alarm |
| One slow inference interval | `[[80,120,90],100,2,false]` | ok |
| Missing request latency during idle time | `[[null,120,90],100,2,false]` | ok |
| Missing inference worker heartbeat | `[[null,120,90],100,2,true]` | alarm |
| Inference latency exactly at threshold | `[[100,100,90],100,2,false]` | alarm |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Suppose latency samples are 95, 108 and 120 ms against a threshold of 100. A two-of-three rule triggers even though one period is healthy. Now remove the 120 ms sample. With missing data treated as not breaching, the synthetic result is OK. That is a policy result, not proof the application recovered. Compare request count and an independent probe before closing the page.

Add a nonconsecutive breach pair such as 110, 75 and 110. Then change the interval length while keeping the count at two. Discuss what shorter intervals do to detection delay and sensitivity to brief spikes, especially when small samples make percentiles noisy.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/201-cloudwatch-metrics-logs-and-alarms/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 1](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain1.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
