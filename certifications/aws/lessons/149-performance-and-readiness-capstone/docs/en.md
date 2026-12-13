# Tune Concurrency and Performance, Then Prove Readiness

> Measure before you tune, and prove readiness with evidence, not a feeling.

**Type:** Build
**Languages:** Python
**Prerequisites:** 148 Instrument Logs, Metrics, Traces, and Health Checks, 138 Cache Reads and Expire Data on Purpose, 141 Secure Applications That Call Managed AI Services, 146 Shift Traffic Safely and Roll Back Automatically
**Time:** ~60 minutes

## Learning Objectives

- Estimate Lambda concurrency and choose reserved or provisioned concurrency
- Pick the memory setting that meets a latency target at the lowest compute cost
- Reduce messaging overhead with batching, long polling, and filter policies
- Reuse connections and clients across invocations
- Map evidence from every lesson to the four DVA-C03 domains

## Build the Decision

The capstone service summarizes support requests: an API takes a request, a queue buffers it, a function calls a model on Amazon Bedrock, and results land in DynamoDB. Before calling it ready, tune it with numbers and collect the evidence each domain asks for.

### Concurrency

Lambda concurrency is roughly requests per second times average duration in seconds: 200 requests per second at 0.3 seconds needs about 60 concurrent executions. Regions have an account concurrency quota, shown in Service Quotas, that functions share. Reserved concurrency guarantees a function that much of the pool and also caps it there, which protects a downstream database from a surge. Provisioned concurrency keeps environments initialized to remove cold-start latency for a known baseline, and you pay for it while configured. See [Lambda concurrency](https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html). Outside Lambda, EC2 Auto Scaling adjusts instance counts, and thread pools in long-running services should be sized to the downstream limit, not the CPU count alone.

### Memory and compute

Lambda allocates CPU in proportion to memory, so more memory can shorten duration. Compute cost scales with memory times duration (GB-seconds). Among the settings whose measured duration meets the latency target, the cheapest is the one with the lowest memory × duration, and sometimes a larger setting wins because duration drops faster than memory rises. Measure each setting with the same workload; the demo picks from measured results.

### Messaging

Batch sends with `SendMessageBatch` (up to 10 messages per call) and batch receives. Long polling with `WaitTimeSeconds` up to 20 seconds cuts empty responses. For fan-out, SNS subscription filter policies deliver only matching messages to each queue, so consumers do not receive and discard the rest.

### Connections and clients

Create SDK clients and database connections outside the handler so warm invocations reuse them. For relational databases, Amazon RDS Proxy pools connections across many concurrent functions. The demo counts how many connections a handler opens with and without reuse.

### Find bottlenecks

Use CloudWatch metrics such as `Duration`, `Throttles`, `ConcurrentExecutions`, and `IteratorAge`, plus X-Ray, to find where time goes before changing anything. AI tools can point at hot code paths and oversized resources; confirm each suggestion with a before-and-after measurement.

### Readiness evidence

Use the artifacts from lessons 130 to 148 as a readiness bundle. The script weights your practice results by the domain weights and lists domains below 70%. Practice scores are raw percentages, not AWS scaled scores, and no score guarantees a pass.

### Limits of the model

The concurrency estimate ignores bursts, and the memory picker trusts the measurements you give it.

## Interactive Lab

```figure
aws-149-performance-and-readiness-capstone
```

For each measurement, decide the change before reading it, then name the metric you would watch to confirm the change helped.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo estimates concurrency, picks memory from four measured settings, compares batched and unbatched send calls, counts connections with and without reuse, and scores a readiness profile. Enter your own diagnostic scores per domain and read which lessons to revisit.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [readiness bundle template](../outputs/readiness-bundle.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Concurrency estimate, reserved and provisioned settings, and why
- Memory measurements and the chosen setting
- Messaging and connection changes with before-and-after numbers
- Evidence from each domain's lessons and the practice score per domain

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints 60 concurrent executions, 1024 MB as the cheapest setting under 400 ms, 10 versus 1 send calls for ten messages, 3 versus 1 connections, and a weighted readiness score with Security flagged below 70%. The tests cover each function's edge cases.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

This lesson is the capstone. Complete the readiness bundle with real numbers from your offline runs, take the full mock, and revisit every lesson its references point to for missed items.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 4.3.1: apply concurrency concepts such as provisioned concurrency, Auto Scaling, thread pools, and connection pooling
- Skill 4.3.2: optimize memory and compute power
- Skill 4.3.3: optimize messaging with SQS and SNS fan-out
- Skill 4.3.5: detect performance bottlenecks with CloudWatch
- Skill 4.3.6: use AWS AI tools to identify optimization opportunities

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
