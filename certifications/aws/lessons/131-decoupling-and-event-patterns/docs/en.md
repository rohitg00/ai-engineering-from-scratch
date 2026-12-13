# Decouple Components with Queues, Topics, and Events

> The integration you pick decides who waits, who retries, and how far a failure spreads.

**Type:** Build
**Languages:** Python
**Prerequisites:** 130 Map the DVA-C03 Developer Blueprint
**Time:** ~40 minutes

## Learning Objectives

- Identify tightly coupled and loosely coupled call paths
- Choose between synchronous APIs, queues, topics, events, and workflows
- Count the dependencies a user-facing request waits on
- Describe fan-out with SNS and buffered SQS subscribers

## Build the Decision

A RAG assistant answers questions about product manuals. Its first version did everything inside the chat request: the API handler embedded the question, searched the vector index, called the model, wrote the conversation to DynamoDB, scored the answer for grounding, and emailed a weekly usage report. When the grounding scorer slowed down, every chat answer slowed down. The user waited on work that had nothing to do with the answer. That is tight coupling: the caller cannot finish until every downstream component finishes.

Decoupling moves work the caller does not need to wait for behind an asynchronous boundary. The chat API still answers synchronously, because the user needs the generated answer now, but it publishes an "answer produced" event and lets the grounding scorer, the analytics writer, and the feedback collector react on their own schedule. Document ingestion is asynchronous from the start: an upload to Amazon S3 starts chunking and embedding, and nobody holds a connection open while thousands of chunks are embedded.

### Pick the integration by the requirement

| Requirement | Fit | Why |
|---|---|---|
| The user needs the generated answer now | Synchronous API, such as API Gateway invoking Lambda | The response carries the answer |
| An embedding worker should absorb upload bursts | Amazon SQS standard queue | Chunks wait until the worker and the model quota are ready |
| Edits to one document must apply in order | Amazon SQS FIFO queue with the document ID as message group | Ordering is kept per document |
| Scorer, analytics, and feedback all react to one answer | Amazon SNS topic with an SQS queue per subscriber | Each subscriber gets a copy; queues buffer each one |
| Only low-confidence answers go to human review | Amazon EventBridge rule | Rules match event content and route to targets |
| Parse, chunk, embed, and index with state and retries | AWS Step Functions | The workflow tracks state and retries per step |

S3 Event Notifications start most ingestion pipelines. A document upload can notify SQS, SNS, Lambda, or EventBridge, which lets the chunker react without polling the bucket.

The table is a starting point, not a rule. A scenario may name a constraint that changes the answer. If the grounding scorer, the analytics writer, and the feedback collector must each process every answer at their own pace, a single queue is wrong because one consumer would take each message. SNS fan-out to three SQS queues gives every consumer its own buffer and its own retry behavior. If only answers with a low retrieval score should reach human review, an EventBridge rule with a content filter avoids invoking a reviewer function that discards most events.

A queue in front of an embedding or inference worker also protects the model quota. A bulk upload of 5,000 manuals becomes a backlog the worker drains at a rate the model endpoint accepts, instead of 5,000 concurrent calls that end in throttling errors.

### Count what the customer waits on

The demo models the chat request path as a list of hops, each `sync` or `async`. The user waits on every component up to the first asynchronous hop. Beyond it, failures affect throughput and freshness, not the chat response. Counting these hops gives a quick measure of how many components can slow or fail a user-facing request.

This model ignores timeouts, partial failure inside a single hop, and the fact that a queue can fill up. It also assumes that everything after an asynchronous boundary is independent of the caller, which is false if the caller later polls for a result. It is a reasoning aid, not a reliability calculation.

### Trade-offs you accept

Asynchronous paths introduce eventual consistency. A user may ask about a manual seconds after uploading it and get an answer that does not use it yet, because its chunks are still in the embedding queue. Consumers must handle duplicates, because standard queues and many event sources deliver at least once. You also need a place for messages that keep failing, such as a dead-letter queue, and an alarm that tells a person when that place fills. Lessons 132 and 136 build those pieces.

## Interactive Lab

```figure
aws-131-decoupling-and-event-patterns
```

Select each requirement and name the service you expect before you read the answer. Then explain what would break if the RAG assistant used a single standard queue instead. The cases are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo prints the integration chosen for five RAG assistant requirements and counts the synchronous dependencies in the chat request path. Move the asynchronous hop one position earlier and confirm that the count drops. Then call `choose_integration({})`, add `"strict_order": True` to that empty requirement, and predict the new choice.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [integration decision record template](../outputs/integration-decision.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- The requirement in one sentence, including who waits for the result
- The integration chosen and the two alternatives you rejected
- Synchronous dependency count before and after the change
- Where repeated failures land and who is alerted

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run chooses a synchronous API for chat answers, an SNS topic with SQS subscriptions for answer consumers, an EventBridge rule for low-confidence review, an SQS FIFO queue for document edits, and Step Functions for ingestion, then reports that the user waits on three components. The tests cover FIFO ordering, workflows with state, the all-synchronous path, and a path that starts asynchronous.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone RAG API answers synchronously and hands embedding and grounding checks to queues. Record the dependency count for its chat path and the queue that holds chunks that failed to embed.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.1.1: identify tightly and loosely coupled systems and decouple components
- Skill 1.1.2: choose between synchronous and asynchronous patterns
- Skill 1.1.8: implement event-driven patterns with EventBridge, S3 Event Notifications, SQS, and SNS
- Skill 4.3.3: optimize application messaging with SQS queues and SNS fan-out

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
