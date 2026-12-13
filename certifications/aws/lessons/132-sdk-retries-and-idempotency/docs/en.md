# Retry SDK Calls Safely with Backoff and Idempotency

> A retry is only safe when repeating the request cannot repeat its side effect.

**Type:** Build
**Languages:** Python
**Prerequisites:** 131 Decouple Components with Queues, Topics, and Events, 08 Offline Simulator Harness
**Time:** ~40 minutes

## Learning Objectives

- Separate retryable errors from errors that need a code or permission fix
- Compute capped exponential backoff with full jitter
- Make a write idempotent with a client-supplied key
- Serialize SDK values such as decimals and timestamps without losing meaning

## Build the Decision

A RAG assistant's answer function calls a model through the Amazon Bedrock Runtime `InvokeModel` API, then writes the answer and its token counts to DynamoDB. During a traffic spike the model call returns `ThrottlingException`, and later the DynamoDB write times out. Did the write happen? From the caller's view, it is unknown. Retrying blindly can store a second answer and bill a second set of tokens; not retrying can drop the first. The resilient answer combines three ideas: retry only errors that a retry can fix, wait longer between attempts, and make the operation safe to repeat.

### Which errors deserve a retry

Throttling errors, such as `ThrottlingException` from a model invocation quota or `ProvisionedThroughputExceededException` from a table, mean the service is protecting itself; trying again later can succeed. Transient server errors, `ModelNotReadyException` while a model is being prepared, and timeouts can also clear. A `ValidationException` because the prompt exceeds the model's context window, `AccessDeniedException` because the role lacks model access, and missing resources will fail the same way every time. Retrying them wastes capacity and delays the real fix: a code change, a permission, or a configuration value.

The AWS SDKs already retry many transient errors. The standard retry mode uses exponential backoff with jitter and a default of three total attempts, and the adaptive mode adds client-side rate limiting. See the [AWS SDKs and Tools retry behavior reference](https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html). Adding your own loop around an SDK call multiplies attempts, so check the SDK setting before you write one.

### Backoff with full jitter

Exponential backoff doubles the delay ceiling after each attempt: base, 2 times base, 4 times base, up to a cap. Full jitter picks a random delay between zero and that ceiling. Without jitter, many clients that failed together retry together and collide again. The demo takes the random fractions as input so the schedule is deterministic in tests.

### Idempotency makes repeats harmless

An idempotency key is a client-generated value, such as a chat request ID or a document chunk ID, sent with the request. The server records the first result for each key and returns the stored result on a repeat. If the same key arrives with a different payload, that is a client bug, and the handler should reject it rather than silently return a result for the wrong request. Powertools for AWS Lambda offers an idempotency utility that stores keys in DynamoDB; DynamoDB condition expressions can also prevent duplicate inserts. Graceful degradation is the companion idea: when a dependency stays down after retries, return a reduced but honest response, instead of failing the whole request. For a model call, that can be a retrieval-only answer that lists the matching passages with a note that generation is temporarily unavailable.

### Serialization at the SDK boundary

Skill 1.1.7 covers serializing and deserializing data for AWS services. Two common traps: DynamoDB numbers come back as `Decimal` in the Python SDK resource layer, and `json.dumps` rejects them; timestamps need a stated format such as ISO 8601 in UTC. The demo encodes decimals as strings and sorts keys so that the same record always produces the same bytes, which also makes it usable as a stable hash input.

### What this model leaves out

The fixture does not model SDK retry quotas, clock skew, connection pooling, or partial writes inside a batch call. It treats the idempotency store as an in-memory dictionary that never expires. A real store needs an expiry window and must survive the function's execution environment being recycled.

## Interactive Lab

```figure
aws-132-sdk-retries-and-idempotency
```

For each error, predict whether a retry can succeed and whether it is safe. The two questions are separate: model throttling is retryable, but a non-idempotent request can still store two answers and pay for the tokens twice.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo prints a backoff schedule for a throttled model call, three retry decisions, and the result of submitting the same chat request ID twice. Raise the cap to 400 ms and recompute the fourth delay by hand before you run it. Then submit the key with a changed question and read the conflict message.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [retry policy template](../outputs/retry-policy.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Operation name, its side effect, and the idempotency key you chose
- Errors you retry and errors you surface, with the reason for each
- Base delay, cap, attempt limit, and where the SDK already retries
- The degraded response the caller sees when retries are exhausted

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default schedule with base 100 ms, cap 800 ms, and fractions 0.5, 0.5, 1.0, 0.25 prints 50, 100, 400, and 200. Model throttling on an idempotent call retries; access denied and an oversized prompt do not. The repeated request ID returns the stored answer and the model runs once.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone writes each request to a table before calling the model. Use the request ID as the idempotency key so that a retried API call cannot create a second record or a second model charge.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.1.3: create fault-tolerant applications with retry, backoff, and graceful degradation
- Skill 1.1.5: develop code that interacts with AWS services through APIs and SDKs
- Skill 1.1.7: serialize and deserialize data to integrate with AWS services

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
