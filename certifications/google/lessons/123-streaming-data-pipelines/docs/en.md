# Process Late and Duplicate Events

> Assign events to event-time windows before you approve a data workload.

**Type:** Build
**Languages:** Python
**Prerequisites:** [122](../../122-batch-data-pipelines/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Assign events to event-time windows
- Distinguish watermark progress from completeness
- Deduplicate by business event ID
- Define a bounded late correction path

## The Concept

A store's inventory sensor can reconnect after closing and send measurements in a burst. Pub/Sub can decouple devices from the processors; Beam on Dataflow can transform, aggregate, and write events. Transport does not choose the store's definition of a minute or determine whether two publications refer to the same observation. Require a stable business event identifier and specify whose timestamps are authoritative. A producer retry should retain the previous business identifier even if a new transport message ID is assigned.

### Use the clock the question asks about

Event time is when the observation happened. Processing time is when a worker sees it; ingestion time is another observable boundary. Use event time for historical totals and an operational clock to observe delay. Fixed event-time windows of 60 seconds starting at zero contain timestamp 59 in the first window and timestamp 60 in the next. A watermark is an estimate of event-time completeness, not proof the source has no older records left. Triggers decide when to publish a pane. Ask whether readers see early results, on-time results, and revisions or only a finalized output.

An allowed-lateness horizon determines how long the system can keep state and update the window. A longer horizon catches more delayed devices but keeps more state and makes stability of results harder to promise. A sink storing the latest totals should use an output key that identifies the window and group. Appending each cumulative update and summing every version inflates totals. If the sink stores incremental deltas instead, its deduplication contract must prevent the same delta from being applied twice. Select the output model with the consumer who will read it.

### Specify the boundaries of delivery guarantees

Subscriber delivery guarantees, worker retry behavior, and external sink writes are different boundaries. Stable business IDs help keep repeated publisher retries from inflating results. Record the deduplication retention horizon; memory cannot grow indefinitely while IDs remain globally remembered forever. Use an idempotent sink or appropriate transaction mechanism for externally visible effects. Track key distribution: a single dominant grouping key can delay one stage while total utilization or throughput appears healthy. Route schema or quality failures to quarantine rather than retrying permanently invalid events forever.

A late correction path stores events outside the permitted window in a controlled destination. It should record affected windows, the reason for correction, and how updates are reconciled. Keep raw history long enough to regenerate the affected results. Compare age of the oldest unprocessed event, duplicate counts, late counts, and freshness of the served data. High events per second does not show whether a market's midnight window is complete.

The model receives an explicit watermark alongside each event and retains the highest observed value. It evicts deduplication state after the deadline, accepts an event exactly at the modeled deadline, and routes an event after it to correction. It does not implement Beam triggers, runner watermark computation, or concurrent sinks. Hold the event timestamp constant while changing only the watermark: if the event crosses the correction boundary you can explain the change in output without confusing window assignment with a publication policy.

## Interactive Lab

```figure
google-123-streaming-data-pipelines
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Lower event c's observed watermark from 93 to 90. Predict the resulting total and correction list before checking. Then change the duplicate ID and explain why transport metadata cannot detect semantic duplicates.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/stream.json`](../outputs/stream.json) outside the lesson directory. The file contains one reference scenario; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/123-streaming-data-pipelines/code/main.py
python3 -m unittest discover -s certifications/google/lessons/123-streaming-data-pipelines/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Carry the corrected result and at least one deliberate failure to the [data platform release](../../139-data-platform-capstone/docs/en.md). Name the point in the release at which the operator would use this evidence. Mark modeled observations as synthetic and distinguish them from real measurements.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/dataflow/docs/concepts/streaming-pipelines)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
