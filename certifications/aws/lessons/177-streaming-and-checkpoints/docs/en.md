# Streaming, Shard Progress, and Checkpoints

> Measure progress at the durable sink, at the ordering boundary the stream actually guarantees.

**Type:** Build
**Languages:** Python
**Prerequisites:** 176-batch-ingestion-and-cdc
**Time:** ~45 minutes

## Learning Objectives

- Distinguish a stream from buffered delivery
- Use a checkpoint per ordering partition
- Separate arrival time and event time
- Select a recovery action for gaps and retention

## Build the Decision

A harbor publishes an event whenever a berth changes state. Dispatchers want several independent consumers to replay recent changes, while the planning team mostly wants inexpensive objects for retrospective queries. A retained stream such as [Kinesis Data Streams](https://docs.aws.amazon.com/streams/latest/dev/introduction.html) fits replayable consumers. Amazon MSK can fit a Kafka-based consumer ecosystem. A managed delivery pipeline such as [Amazon Data Firehose](https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html) is a separate choice: buffering and delivering into a supported destination are different requirements from exposing an arbitrary replay cursor to your own consumers. The same workload may need a stream upstream and a delivery path downstream.

### Agree on the ordering boundary

A partition key must spread load while preserving any per-key ordering your logic needs. Picking a single key for all berths constrains useful parallelism and can create a hot shard. Salting the key may improve distribution, but can split a logical key's order unless the consumer has a merge contract. Start by writing down which events actually need to be ordered. A monotonic cursor belongs to one logical shard; comparing sequence values across shards tells you nothing about which berth changed first. Event time is independent of consumer arrival time. A five-minute event-time window needs a lateness policy: emit corrections, divert late records, or accept loss within a documented bound.

### Observe a reappearance after a crash

Consumers must distinguish a duplicate already included in committed output from a record read but not committed. The local exercise models one contiguous integer checkpoint per shard. If the cursor is 4, a record labeled 5 can become the new cursor after the modeled write. Record 7 cannot move cursor 4 forward; the learner must recover the missing range. A different shard continues independently. In practice Kinesis sequence numbers are opaque positions rather than contiguous integers; use shard iterators or the documented client checkpoint protocol, never increment the service sequence number. Also model resharding and parent/child processing separately if they affect ordering assumptions.

### Retention and pressure

Measure consumer lag in time or records and compare it with stream retention and the freshness objective. A replay is only available while the relevant positions are retained. If a backlog has already outlasted retention, the recovery source is a durable landing copy or upstream snapshot, not wishful retry logic. Compare lag across shards to identify one hot key or a worker bottleneck. More polling cannot fix an overloaded destination. Bound retries and backpressure, and check whether downstream idempotency makes repeated writes safe. Record how many independent consumers need their own checkpoints and do not reuse a processing group's cursor as a substitute for another group's state.

### Model boundary

The exercise models acknowledged writes and synthetic contiguous positions. It does not implement Kinesis resharding, MSK offset groups, producer retry guarantees, or exactly-once behavior across a stream and unrelated storage. A gap action does not fetch or commit anything.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-177-streaming-and-checkpoints
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Expected next record:** `[{"a":4},[["a",5]]]` → `[{"a":5},["commit"]]`. An acknowledged write advances only its shard.
- **Redelivery after restart:** `[{"a":5},[["a",5]]]` → `[{"a":5},["replay"]]`. A committed position is not a new write.
- **Gap with healthy shard:** `[{"a":4},[["a",7],["b",1]]]` → `[{"a":4,"b":1},["gap","commit"]]`. A gap does not block the unrelated shard.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Give shard a a starting cursor of 3. Offer position 6 before 4 and 5. Explain what cursor remains and why the first offered record needs another delivery even if later inputs fill the gap. Demonstrate that shard b can advance while shard a is blocked.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/177-streaming-and-checkpoints/outputs/decision-record.md) to `learning-artifacts/aws/177-streaming-and-checkpoints-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Include a table with producer key, order boundary, cursor ownership, and recovery source. Use a failure trace to show how the last committed cursor differs from the last position a worker has seen.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

A replay leaves the committed position intact. A gap leaves it intact as well but requires a different action. A valid next record advances only its own shard.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

When a document extractor restarts, use its durable artifact and stable version keys to decide replay safety. Attach a failure trace showing ingestion progress cannot jump past missing work.
