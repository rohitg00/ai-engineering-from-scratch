# Choose a Batch or Streaming Ingestion Path

> A parcel operator wants fresh delivery estimates while keeping every original scanner event.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 08](../../08-offline-simulator-harness/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 1.1.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A parcel operator wants fresh delivery estimates while keeping every original scanner event. Depot messages arrive continuously, sometimes twice and sometimes out of order. An overnight finance export arrives as complete files. The engineer must choose an ingestion path for each source, explain how the raw events can be replayed, and keep buffering delays inside the prediction team's freshness budget.

## The Concept

Start with arrival pattern, replay, and service ownership. S3 can hold immutable raw files and versioned data snapshots for either route. Data Firehose is a managed delivery path to destinations such as S3 and buffers records before delivery. Kinesis Data Streams is a better fit when independently checkpointed consumers must process or replay the stream; a managed Flink job can maintain state for time-windowed operations. A completed nightly file can usually land in S3 without paying to invent artificial streaming.

Separate event time from the time the system received a message. Preserve event IDs and source timestamps in the raw records, so a downstream consumer can deduplicate and define late-data policy without modifying history. Use ingest date for raw partitions when incoming events can be late, then construct event-date partitions during normalization. Time-based delivery and size-based delivery can interact, so verify the effective delay with canary records rather than assuming the configured interval is an end-to-end guarantee.

In the local workload the upload and transformation already use 12 seconds of a 30-second target. The remaining variable is the number of seconds spent buffering. This intentionally excludes parse errors and backlog growth. If data never reaches S3, lower buffering does not fix a permission error; a separate canary that confirms the object and its contents makes that failure observable. Write data freshness, recoverability, and destination durability as separate requirements.

## Common Traps

Do not promise exactly-once processing merely because a delivery component is managed. Replay deliberately repeats work. Store deduplication keys and make downstream writes safe under repeated delivery. Do not replace event-time semantics with processing time just to make all messages look on time. Late events might be important for training, even when they are too old to affect the current estimate.

## Interactive Lab

```figure
aws-mla-55-batch-and-stream-ingestion
```

Adjust **Buffer seconds** and observe **seconds to availability**. The figure uses an illustrative
review limit of 30, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 15
python3 main.py 0
python3 main.py 30
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: One producer retries the same completed delivery. What should the consumer use?

A stable event ID lets repeated copies collapse to one logical delivery during processing. A clock value or a fresh label makes a repeat indistinguishable from a new event.

### Decision 2: Finance provides a closed daily extract. What is the simplest durable landing path?

Direct S3 landing keeps the original file and does not add a stream when the producer works in complete batches. A manifest and checksum can verify that the complete file arrived.

### Decision 3: The latest parcel message arrives after its event-time window. What must raw storage retain?

The original timestamp and payload let you rebuild a corrected event-time window. A checkpoint or delivery timestamp is useful operationally but cannot reconstruct late event semantics.

## Shipped Artifact

Copy [the decision card](../outputs/decision-card.md) into your own study
folder. Complete it from the evidence above, not from the final printed
decision alone. Record one rejected alternative and explain when it would
become a better fit. Name the owner who will verify the production assumption,
the metric that owner should collect, and the evidence needed to revisit the
decision. Keep example record IDs and measurements separate from production
records; this local exercise needs no account, keys, or private data.

## Verify It

```bash
python3 -m unittest discover -s tests -v
```

Check your card against your prediction and the simulator's output. An exact
match at the limit is accepted in this exercise. If your design requires
margin, document a stricter acceptance criterion rather than claiming the
simulator already enforces it. Passing the unit tests confirms only the
behavior of the supplied local model. Before implementing the decision in AWS,
verify the service-specific constraints using the linked documentation.

## Capstone Connection

Carry the completed card into lesson 79 as an example of a release decision
backed by evidence. In the capstone, distinguish locally simulated evidence
from observations measured in a deployed environment. A decision that needs
live evidence should remain pending until a responsible owner records it.

## Further Reading

- [AWS MLA-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html)
- [AWS technical documentation](https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html)
