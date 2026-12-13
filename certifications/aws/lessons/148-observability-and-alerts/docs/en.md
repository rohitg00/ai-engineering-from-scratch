# Instrument Logs, Metrics, Traces, and Health Checks

> Decide what you will need to ask during an incident, and emit it before the incident.

**Type:** Build
**Languages:** Python
**Prerequisites:** 147 Find Root Causes in Logs, Traces, and Deployment Output
**Time:** ~45 minutes

## Learning Objectives

- Emit structured log events with correlation IDs and no secrets
- Emit custom metrics with the CloudWatch embedded metric format
- Add X-Ray annotations for searchable trace fields
- Evaluate alarms over M of N datapoints and route notifications
- Separate liveness from readiness in health checks

## Build the Decision

Lesson 147 was easy because the logs were structured, the traces existed, and an alarm fired. This lesson builds those signals into the code, so the next incident starts with answers instead of guesses.

### Structured logging

Emit one JSON object per event with stable fields: timestamp, level, message, service, `requestId`, and a correlation ID passed between services. Log user actions and state changes that matter, such as `order.placed` with the order ID, not every variable. Never log secrets or tokens, and mask PII as lesson 140 described. The demo's logger drops fields named like secrets before writing.

### Custom metrics with EMF

The CloudWatch embedded metric format (EMF) puts metric definitions inside a log event. CloudWatch extracts the metrics asynchronously, so the function does not make a `PutMetricData` call on the request path. An EMF record has an `_aws` object with a millisecond `Timestamp` and a `CloudWatchMetrics` list naming the namespace, dimension sets, and metrics, and top-level fields holding the dimension and metric values. See the [EMF specification](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Embedded_Metric_Format_Specification.html). Keep dimension cardinality low; a dimension per user creates a metric per user.

### Tracing

Turn on X-Ray tracing for Lambda or the API Gateway stage, or instrument code with the X-Ray SDK or AWS Distro for OpenTelemetry. Annotations are indexed key-value pairs you can filter traces by, such as `tenant = "t-42"`; metadata is stored with the trace but is not indexed. Put fields you will search by in annotations.

### Alarms and notifications

A CloudWatch alarm evaluates a metric against a threshold over a number of periods. With M of N evaluation, it goes to `ALARM` when at least M of the last N datapoints breach, which filters single spikes. Route alarm actions to an SNS topic for paging or chat. Use EventBridge rules for event notifications, such as a CodeDeploy deployment state change to `SUCCESS` or `FAILURE`. Alarm on Service Quotas usage metrics before a quota limit, such as concurrent executions, becomes an outage.

### Health checks

A liveness check answers whether the process should be restarted. A readiness check answers whether it should receive traffic now. A container that is warming a cache is alive but not ready; failing liveness there would restart it in a loop. Load balancer target health checks and ECS container health checks decide when a task receives traffic or is replaced; Kubernetes on EKS has separate liveness and readiness probes.

### Limits of the model

The fixtures model alarm evaluation without missing-data rules and probes without timing. Check the CloudWatch documentation for how missing data is treated.

## Interactive Lab

```figure
aws-148-observability-and-alerts
```

For each need, choose the signal before reading the answer. Then name a field that would be a bad dimension or annotation and say why.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo writes a log event with a secret field, builds an EMF record, evaluates an alarm on two datapoint series, and checks two probe results. Change the alarm to 2 of 3 and rerun. Then add a `userId` dimension and explain the metric count it would create.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [observability plan template](../outputs/observability-plan.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Log fields, the correlation ID, and fields that must never be logged
- Custom metrics with namespace, dimensions, and unit
- Trace annotations and sampling
- Alarms with threshold, M of N, and the notification target
- Liveness and readiness checks for each component

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints a log line without the token field, an EMF record with namespace `Orders`, `ALARM` for the sustained series and `OK` for the single spike, and `restart` versus `hold traffic` for the probes. The tests check the EMF structure and the M of N boundary.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone emits a `SummariesFailed` EMF metric, annotates traces with the tenant, and alarms on 3 of 5 breaching minutes to an SNS topic. Record all three.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 4.2.1: implement structured logging for application events and user actions
- Skill 4.2.2: implement code that emits custom metrics
- Skill 4.2.3: implement notification alerts for actions such as quota limits and deployment completions
- Skill 4.2.4: implement tracing with AWS services and tools
- Skill 4.2.5: monitor workload health with health checks and liveness and readiness probes

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
