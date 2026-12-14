# Process Ordered Streams with Kinesis Data Streams

> A partition key decides both the order you keep and the shard you overload.

**Type:** Build
**Languages:** Python
**Prerequisites:** 131 Decouple Components with Queues, Topics, and Events
**Time:** ~40 minutes

## Learning Objectives

- Map partition keys to shards with the MD5 hash key space
- Size a provisioned stream from write throughput and record rate
- Detect a hot shard caused by a low-cardinality key
- Choose among Kinesis Data Streams, Amazon Data Firehose, and SQS

## Build the Decision

A model-serving platform emits an inference event for every chat turn: conversation ID, model name, input and output tokens, latency, and the retrieval score. Each conversation's events must be processed in order, and two teams consume the same data: one computes live token spend and latency alerts per tenant, and one replays a day of events to recompute grounding scores after fixing an evaluation bug. A queue deletes a message once a consumer processes it, so replay and multiple independent readers point to a stream.

### Shards, keys, and order

An Amazon Kinesis data stream is made of shards. Each record carries a partition key. Kinesis applies an MD5 hash to the key, producing a 128-bit integer, and each shard owns a contiguous range of that hash key space. Records with the same key land on the same shard, and records within a shard keep their sequence order. Ordering is therefore per key, not across the whole stream.

In provisioned mode, each shard supports up to 1 MB per second or 1,000 records per second of writes, and up to 2 MB per second of reads shared by standard consumers. Enhanced fan-out gives each registered consumer its own read throughput per shard. On-demand mode scales shards for you. See [Kinesis Data Streams quotas](https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html) before you size anything real.

### Hot shards

If most traffic shares one key, such as a model name with three values where one popular model serves most chats, most records hash to one shard. That shard throttles writes with `ProvisionedThroughputExceededException` even though the stream has spare capacity elsewhere. The fix is a higher-cardinality key, such as a conversation ID, which spreads load while keeping each conversation's order. Adding shards does not help a single hot key, because one key always maps to one shard.

### Consumers and failure

A Lambda event source mapping reads each shard in order. If a batch fails, Lambda retries the batch and the shard waits behind it, which is why poison records can stall a stream. Lesson 136 covers bisecting batches, maximum retry attempts, and on-failure destinations for stream sources.

### Pick the right service

| Need | Fit |
|---|---|
| Ordered per key, several independent consumers, replay within retention | Kinesis Data Streams |
| Land raw inference events in Amazon S3 for offline evaluation without writing consumer code | Amazon Data Firehose |
| Embedding jobs processed once by a pool of workers, no replay | Amazon SQS |

### Limits of the model

The fixture splits the hash key space evenly across shards, which matches a freshly created provisioned stream but not one that has been split or merged unevenly. It ignores record size limits, retention, aggregation, and the read transaction limit. It is a tool for reasoning about keys and capacity, not a sizing calculator.

## Interactive Lab

```figure
aws-134-streaming-data-with-kinesis
```

Choose each partition key for the inference event stream and predict both the load pattern and the ordering guarantee. A key that fixes load can break ordering, so name which requirement each choice gives up.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo maps sample conversation IDs to four shards, sizes the inference event stream for 3.5 MB per second, and counts records per shard when events are keyed by model name. Change the skewed keys to conversation IDs and rerun. Then compute by hand how many shards 4,500 records per second need.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [stream design note template](../outputs/stream-design-note.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Ordering requirement stated per key
- Partition key, its cardinality, and the worst-case share on one shard
- Write throughput and record rate, with the shard count they imply
- Why a stream fits better than Firehose or SQS for this workload

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints a stable shard for each key, four shards for 3.5 MB per second, and a skewed count where one shard receives most records. The tests check determinism, bounds, the record-rate sizing rule, and the service choice table.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone records an inference event with token counts and latency for every answer. Decide whether they belong on a stream or a Firehose delivery stream, and record the partition key you would use if per-tenant order matters.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.1.6: manage streaming data by using AWS services
- Skill 1.2.4: integrate Lambda with services through event source mappings

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
