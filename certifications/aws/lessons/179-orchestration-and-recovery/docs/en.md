# Orchestration and Bounded Recovery

> Retry recoverable steps; make dependency and commit state explicit.

**Type:** Build
**Languages:** Python
**Prerequisites:** 177-streaming-and-checkpoints, 178-transform-and-publish
**Time:** ~45 minutes

## Learning Objectives

- Separate scheduling from orchestration
- Explain dependency gates and bounded retries
- Distinguish a permission error from a transient error
- Define reproducible backfills

## Build the Decision

A library publishes a searchable catalog every morning. Ingestion can be triggered by S3 arrival or a schedule, but publication must wait for extraction, normalized schema checks, and a quality gate. EventBridge can route an event or run a schedule; it does not by itself model the completion of every downstream dependency. Options include Step Functions for explicit state-machine transitions, Glue workflows for Glue-centric chains, and MWAA for existing Apache Airflow DAGs and operator-based pipelines. Choose the orchestrator based on operational ownership, retry behavior, required integrations, and whether a team already manages a DAG ecosystem.

### Treat retries as decisions about state

An orchestrator needs more than an error label. A permission failure should normally stop and surface the scoped operation. Throttling or a transient condition might be retried with bounded attempts, backoff and jitter, and a deadline; both attempts and elapsed time matter. The worker must also handle an ambiguous outcome: when a request times out, the sink may have committed. Query commit evidence or write idempotently instead of assuming no side effect. Step Functions catch branches and Airflow task states can represent those decisions, but they do not invent a stable business key for your data.

A run owns a logical version, such as a specific import date and source revision. It should not use its attempt number as the durable identity of the published data. Partial completion must remain visible to operators without being mistaken for a successfully published dataset. For example, if extraction succeeded but validation was blocked by an expired role session, keep extracted artifacts at the known run path, change the failing access configuration with review, and resume validation against the saved inputs. Running a fresh extract may produce a different snapshot and remove the value of the original evidence.

### Backfill on purpose

A backfill recovers a known interval or rebuilds it under a stated version. Limit concurrency so it does not starve current traffic or multiply spend, record a published watermark after the output is usable, and use an explicit route for quarantine. If an old run can still finish while the daily run is active, define which manifest it can update. An alarm based on dataset freshness can catch a run that never started even when every visible task reports success. Tie notifications to the terminal state or harm rather than emitting a page on each retry. The [AWS Step Functions error handling reference](https://docs.aws.amazon.com/step-functions/latest/dg/concepts-error-handling.html) describes the runtime's retry and catch controls.

### Model boundary

The lab evaluates a linear release path from supplied outcomes and a cap on total attempts per step. It never sleeps or schedules retries. A real orchestration workflow must enforce time budgets, idempotency, and dependency-aware cancellation separately.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-179-orchestration-and-recovery
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Recovered stage:** `[[["extract",["transient","ok"]],["check",["ok"]]],2]` → `["release","ready"]`. All steps succeed within their budgets.
- **Blocked role:** `[[["extract",["denied"]],["check",["ok"]]],2]` → `["extract","stop"]`. A permanent error blocks dependent work.
- **Deadline by attempts:** `[[["extract",["transient","ok"]]],1]` → `["extract","exhausted"]`. The first call consumes the entire budget.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Add a publishing step with a transient failure followed by success. Change its outcome to a permanent failure and confirm publication is not reported. Raise the attempt budget and distinguish budget exhaustion from a truncated fixture that has not supplied a terminal result.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/179-orchestration-and-recovery/outputs/decision-record.md) to `learning-artifacts/aws/179-orchestration-and-recovery-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Include a state table with input version, current step, terminal result, and replay action. Identify the side effect where an idempotency key is required.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

An attempt limit includes the initial call. A denied step skips dependents; an incomplete attempt trace leaves the run pending rather than fabricating success.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

Use the same logical run ID throughout the capstone. Test a failing stage and show that no partial manifest becomes visible.
