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

The capstone is a RAG support assistant. An API Gateway `/ask` endpoint with a Cognito authorizer calls an answer function that embeds the question, retrieves passages from a vector index, calls a model on Amazon Bedrock with a guardrail, and stores the turn in DynamoDB. Uploaded manuals land in S3, an SQS queue buffers their chunks, and an embedding function indexes them. Before calling it ready, tune it with numbers, decide how to pay for inference, and collect the evidence each domain asks for.

### Concurrency

Lambda concurrency is roughly requests per second times average duration in seconds: 200 requests per second at 0.3 seconds needs about 60 concurrent executions. Regions have an account concurrency quota, shown in Service Quotas, that functions share. Reserved concurrency guarantees a function that much of the pool and also caps it there, which protects a downstream dependency from a surge. For the embedding function that dependency is the model quota: capping it keeps a bulk upload of manuals from consuming the tokens per minute that live `/ask` traffic needs. Provisioned concurrency keeps environments initialized to remove cold-start latency for a known baseline, and you pay for it while configured. See [Lambda concurrency](https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html). Outside Lambda, EC2 Auto Scaling adjusts instance counts, and thread pools in long-running services should be sized to the downstream limit, not the CPU count alone.

### Memory and compute

Lambda allocates CPU in proportion to memory, so more memory can shorten duration. Compute cost scales with memory times duration (GB-seconds). Among the settings whose measured duration meets the latency target, the cheapest is the one with the lowest memory × duration, and sometimes a larger setting wins because duration drops faster than memory rises. Measure each setting with the same workload; the demo picks from measured results.

### Inference cost

Model calls are usually the largest line on an AI application's bill. On-demand model pricing charges per input and output token, so monthly cost is requests times tokens per request times the per-token price. A dedicated GPU or accelerator instance, for example one serving a self-hosted model on ECS or a SageMaker endpoint, charges for every hour it runs, busy or idle. At low or spiky traffic, per-token pricing wins because idle hours cost nothing; at sustained high traffic, a dedicated instance can win. The demo compares both with synthetic prices; use the current pricing pages for real numbers. Before either, cut tokens: trim retrieved context to what the question needs, cache repeated answers (lesson 138), and cap output length.

### Messaging

Batch sends with `SendMessageBatch` (up to 10 messages per call) and batch receives. Long polling with `WaitTimeSeconds` up to 20 seconds cuts empty responses. For fan-out, SNS subscription filter policies deliver only matching messages to each queue, so consumers do not receive and discard the rest.

### Connections and clients

Create SDK clients and database connections outside the handler so warm invocations reuse them. For relational databases, Amazon RDS Proxy pools connections across many concurrent functions. The demo counts how many connections a handler opens with and without reuse.

### Find bottlenecks

Use CloudWatch metrics such as `Duration`, `Throttles`, `ConcurrentExecutions`, and `IteratorAge`, your token-count metrics from lesson 148, plus X-Ray, to find where time and money go before changing anything. AI tools can point at hot code paths and oversized resources; confirm each suggestion with a before-and-after measurement.

### Readiness evidence

Use the artifacts from lessons 130 to 148 as a readiness bundle. The script weights your practice results by the domain weights and lists domains below 70%. Practice scores are raw percentages, not AWS scaled scores, and no score guarantees a pass.

### Limits of the model

The concurrency estimate ignores bursts, the memory picker trusts the measurements you give it, and the cost comparison uses synthetic prices and ignores the engineering time to run a GPU fleet.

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

The demo estimates concurrency for the answer function, picks memory from four measured settings, compares batched and unbatched chunk sends, counts connections with and without reuse, compares on-demand token cost with a dedicated GPU, and scores a readiness profile. Raise the traffic to 100,000 questions a day and find where the dedicated GPU becomes cheaper. Enter your own diagnostic scores per domain and read which lessons to revisit.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [readiness bundle template](../outputs/readiness-bundle.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Concurrency estimate, reserved and provisioned settings, and why
- Memory measurements and the chosen setting
- Messaging and connection changes with before-and-after numbers
- Monthly inference cost for on-demand tokens and for a dedicated GPU, and the choice
- Evidence from each domain's lessons and the practice score per domain

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints 60 concurrent executions, 1024 MB as the cheapest setting under 400 ms, 10 versus 1 send calls for ten chunks, 3 versus 1 connections, 72 versus 720 dollars a month with on-demand tokens as the cheaper option, and a weighted readiness score with Security flagged below 70%. The tests cover each function's edge cases.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

This lesson is the capstone: the RAG support assistant described above. Complete the readiness bundle with real numbers from your offline runs, take the full mock, and revisit every lesson its references point to for missed items.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 4.3.1: apply concurrency concepts such as provisioned concurrency, Auto Scaling, thread pools, and connection pooling
- Skill 4.3.2: optimize memory and compute power
- Skill 4.3.3: optimize messaging with SQS and SNS fan-out
- Skill 4.3.5: detect performance bottlenecks with CloudWatch
- Skill 4.3.6: use AWS AI tools to identify optimization opportunities

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
