# Handle Lambda Invocation Failures by Event Source

> Who retries a failed event depends on how the function was invoked.

**Type:** Build
**Languages:** Python
**Prerequisites:** 135 Configure Lambda Functions and Reach Private Resources, 131 Decouple Components with Queues, Topics, and Events
**Time:** ~45 minutes

## Learning Objectives

- Name who retries a failure for synchronous, asynchronous, and poll-based invocations
- Route exhausted asynchronous events to an on-failure destination or a dead-letter queue
- Return a partial batch response so only failed SQS messages are retried
- Explain why one poison record can stall a stream shard

## Build the Decision

A RAG assistant's pipeline runs the same kind of handler behind four callers, and one bug produces four different symptoms. Behind API Gateway, the chat client sees an error immediately. Behind an S3 notification for an uploaded manual, the event quietly retries and then disappears unless you configured somewhere for it to go, so the document is never indexed. Behind the SQS chunk queue, the whole batch reappears and chunks that already succeeded are embedded and billed again. Behind the Kinesis stream of inference events, the shard stops moving and the token spend dashboard goes stale. To fix failures you first need to know which invocation model is in play.

### Three invocation models

| Model | Examples | Who retries | Where exhausted failures go |
|---|---|---|---|
| Synchronous | API Gateway, SDK `Invoke` with `RequestResponse` | The caller | Back to the caller as an error |
| Asynchronous | S3 notifications, SNS, EventBridge | Lambda, with a configurable retry count and maximum event age | An on-failure destination or a dead-letter queue |
| Poll-based event source mapping | SQS, Kinesis, DynamoDB Streams | Lambda polls again | SQS: the queue's redrive policy; streams: an on-failure destination |

For asynchronous invocations Lambda retries a failed event up to two more times by default, and you can lower the retry count or the maximum event age. Configure an on-failure destination to capture the full invocation record. Supported destinations are a standard SQS queue, a standard SNS topic, an S3 bucket, another Lambda function, or an EventBridge bus, per the [Lambda destinations documentation](https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-retain-records.html). A dead-letter queue, which is a standard SQS queue or SNS topic, receives only the event content, without the response details. FIFO queues and FIFO topics are not supported destinations.

### SQS: batches and partial failure

With an SQS event source mapping, an error anywhere in a batch returns every message in that batch to the queue after the visibility timeout. To retry only the failures, enable `ReportBatchItemFailures` on the mapping and return the IDs of failed messages in `batchItemFailures`. Messages that keep failing move to the queue's own dead-letter queue after `maxReceiveCount` receives; Lambda's documentation recommends a value of at least 5. The dead-letter queue belongs to the source queue's redrive policy, not to the function.

### Streams: order blocks progress

Kinesis and DynamoDB Streams mappings read each shard in order. A failing batch is retried until it succeeds, the records expire, or the configured maximum retry attempts or record age is reached. While it retries, later records on that shard wait. Bisecting the batch on error splits it to isolate the bad record, and an on-failure destination receives metadata about records that were skipped. Partial batch responses also work for streams and report the sequence number of the first failed record.

### Integrating through code

Skill 1.2.4 also covers calling services directly from function code, such as writing to DynamoDB or publishing to SNS. A destination is configuration; an SDK call in the handler is code. Prefer destinations when you only need a record of the outcome, because they work even if the handler crashes.

### Limits of the model

The fixture reduces each model to who retries and where exhausted failures land. It does not simulate backoff timing, the maximum event age clock, or concurrency scaling for event source mappings.

## Interactive Lab

```figure
aws-136-lambda-event-sources-and-failures
```

Pick each event source in the RAG pipeline and say who retries and where a permanently failing event ends up. Then name the one setting that would make the failure visible to an operator.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo prints the failure path for each stage of the RAG pipeline and builds a partial batch response for a chunk batch with one chunk the model rejected. Add a second bad chunk and confirm both IDs appear. Then remove the on-failure destination from the asynchronous configuration and read the new outcome.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [failure path map template](../outputs/failure-path-map.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Each event source, its invocation model, and who retries
- The retry count, event age, or receive count in effect
- Where exhausted failures land and the alarm that watches that place
- Whether partial batch responses are enabled for each mapping

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run reports the caller for synchronous calls, an on-failure destination for asynchronous calls, the queue redrive policy for SQS, and a waiting shard for streams. The partial batch response lists only `chunk-2`. The tests cover discarded asynchronous events and the empty response for a clean batch.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone embedding worker reads chunks from SQS. Enable partial batch responses, set a redrive policy with a receive count of at least five, and record the alarm on the dead-letter queue depth.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.2.3: handle event lifecycles and errors with destinations and dead-letter queues
- Skill 1.2.4: integrate Lambda with services by code, event source mappings, and destinations

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
