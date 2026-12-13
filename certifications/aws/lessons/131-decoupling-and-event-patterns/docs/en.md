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

An order service calls a payment service, which calls an email service, which calls a loyalty service, all synchronously. When the loyalty service slows down, checkout slows down. The customer waits on work that has nothing to do with whether the order was accepted. That is tight coupling: the caller cannot finish until every downstream component finishes.

Decoupling moves work that the caller does not need to wait for behind an asynchronous boundary. The order service still answers the customer synchronously, but it publishes an event and lets other components react on their own schedule. A failure behind the boundary no longer blocks the customer, and each consumer can retry without the caller holding a connection open.

### Pick the integration by the requirement

| Requirement | Fit | Why |
|---|---|---|
| The caller needs the result now | Synchronous API, such as API Gateway invoking Lambda | The response carries the answer |
| One consumer should absorb bursts | Amazon SQS standard queue | Messages wait until the consumer is ready |
| Order matters within a group | Amazon SQS FIFO queue with a message group ID | Ordering is kept per group |
| Several consumers react to one message | Amazon SNS topic, often with an SQS queue per subscriber | Each subscriber gets a copy; queues buffer each one |
| Route by content, schedule, or a SaaS source | Amazon EventBridge rule | Rules match event patterns and route to targets |
| Several steps with state, branching, or waits | AWS Step Functions | The workflow tracks state and retries per step |

S3 Event Notifications are another common source. An object upload can notify SQS, SNS, Lambda, or EventBridge, which lets a processor react without polling the bucket.

The table is a starting point, not a rule. A scenario may name a constraint that changes the answer. If three teams must each process every order at their own pace, a single queue is wrong because one consumer would take each message. SNS fan-out to three SQS queues gives every team its own buffer and its own retry behavior. If only orders above a threshold should reach fraud review, an EventBridge rule with a content filter avoids sending every event to a function that discards most of them.

### Count what the customer waits on

The demo models a request path as a list of hops, each `sync` or `async`. The customer waits on every component up to the first asynchronous hop. Beyond it, failures affect throughput and freshness, not the customer's response. Counting these hops gives a quick measure of how many components can slow or fail a user-facing request.

This model ignores timeouts, partial failure inside a single hop, and the fact that a queue can fill up. It also assumes that everything after an asynchronous boundary is independent of the caller, which is false if the caller later polls for a result. It is a reasoning aid, not a reliability calculation.

### Trade-offs you accept

Asynchronous paths introduce eventual consistency. The customer may see "order received" before the email is sent or the loyalty points appear. Consumers must handle duplicates, because standard queues and many event sources deliver at least once. You also need a place for messages that keep failing, such as a dead-letter queue, and an alarm that tells a person when that place fills. Lessons 132 and 136 build those pieces.

## Interactive Lab

```figure
aws-131-decoupling-and-event-patterns
```

Select each requirement and name the service you expect before you read the answer. Then explain what would break if you used a single standard queue instead. The cases are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo prints the integration chosen for three requirement dictionaries and counts the synchronous dependencies in a checkout path. Move the asynchronous hop one position earlier and confirm that the count drops. Then call `choose_integration({})`, add `"strict_order": True` to that empty requirement, and predict the new choice.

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

The default run chooses a synchronous API, an SNS topic with SQS subscriptions, and an EventBridge rule, then reports that the customer waits on two components. The tests cover FIFO ordering, workflows with state, the all-synchronous path, and a path that starts asynchronous.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone API answers synchronously and hands slow AI summarization to a queue. Record the dependency count for its request path and the queue that holds failed summaries.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.1.1: identify tightly and loosely coupled systems and decouple components
- Skill 1.1.2: choose between synchronous and asynchronous patterns
- Skill 1.1.8: implement event-driven patterns with EventBridge, S3 Event Notifications, SQS, and SNS
- Skill 4.3.3: optimize application messaging with SQS queues and SNS fan-out

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
