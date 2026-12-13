# Integrate Foundation Model APIs: Sync, Streaming, and Async

> Pick the call pattern from the user's wait: stream to people, queue for batches, and retry only what is safe to retry.

**Type:** Build
**Languages:** Python
**Prerequisites:** [06](../../06-bedrock-fundamentals/docs/en.md), [13](../../13-cross-region-resilience/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Choose synchronous, streaming, or asynchronous invocation for a workload
- Stream partial responses with ConverseStream through API Gateway or WebSockets
- Buffer bursty work with Amazon SQS and process it with Lambda
- Configure SDK retries, timeouts, and throttling responses for Bedrock calls
- Validate an integration plan against latency and reliability requirements

## The Concept

Task 2.4 covers FM API integrations and Task 2.5 covers application integration patterns. Exam scenarios describe a user experience and an operational constraint, then ask which call pattern fits. The answer usually follows from one question: who is waiting for the result, and how long can they wait?

## Three call patterns

**Synchronous.** `Converse` or `InvokeModel` returns the whole response in one call. It is simple and fits short answers or service-to-service calls where the caller needs the final result before it continues, such as classification or extraction.

**Streaming.** `ConverseStream` or `InvokeModelWithResponseStream` returns tokens as they are generated. People perceive the answer as faster because the first words arrive quickly even when the full answer takes several seconds. Deliver the stream to browsers over WebSockets with API Gateway, through Lambda response streaming, or with server-sent events from a container. Measure time to first token separately from total latency.

**Asynchronous.** When no one is waiting, queue the work. An Amazon SQS queue absorbs bursts, Lambda or ECS workers pull messages at a controlled rate, and results land in S3 or DynamoDB with a notification through EventBridge or SNS. For large offline jobs, Bedrock batch inference reads JSONL input from S3 and writes results back to S3 at a lower price than on-demand calls for supported models.

## Reliability

Bedrock returns `ThrottlingException` when you exceed quotas, and transient service errors can occur. The AWS SDKs retry these with exponential backoff; choose a retry mode (`standard` or `adaptive`) and a maximum attempt count instead of writing your own tight loops. Set client timeouts that match the expected generation time, because a long answer can take tens of seconds. Do not retry `ValidationException` or `AccessDeniedException`; they will fail again until you fix the request or the permissions.

At the front door, API Gateway usage plans and throttling protect the backend, and per-tenant quotas stop one customer from consuming the whole account's tokens. A dead-letter queue catches messages that fail repeatedly so you can inspect them instead of losing them.

## Request and response hygiene

Validate inputs before you spend tokens: size limits, required fields, and allowed content types. Use the Converse API's uniform message format so you can switch models with configuration, as in [lesson 12](../../12-dynamic-model-routing-and-switching/docs/en.md). Parse structured outputs and handle the failure case where the model returns invalid JSON: retry once with a repair instruction, then fail cleanly. Record `stopReason`; `max_tokens` means the answer was cut off and may need a continuation or a higher limit.

## Developer tooling

Task 2.5 also names development tools. Amazon Q Developer helps write and review integration code. AWS Amplify can host a front end that calls your API. The AWS SDKs and the Bedrock Runtime client are the standard path from code; keep model IDs and inference settings in configuration, not scattered through source files.

## Common traps

- A synchronous 30-second call behind a front end with a shorter timeout.
- Retrying validation errors, which multiplies cost without fixing anything.
- Pushing thousands of offline documents through synchronous calls instead of a queue or batch inference.

## Interactive Lab

```figure
aws-24-fm-api-integration-patterns
```

The FM API pattern figure is a scenario selector. Pick each workload option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add a workload of your own to the reference plan: a nightly job that summarizes 40,000 support tickets. Choose a pattern and run the checker. Then mark `ValidationException` as retryable and read the result.

## Shipped Artifact

Start from [`outputs/integration-plan.json`](../outputs/integration-plan.json). It lists workloads with their waiting party and latency budget, the chosen call pattern, and retry settings. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/24-fm-api-integration-patterns
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker recommends a pattern for each workload, compares it with the plan, and checks retry and timeout settings. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) agent streams answers to the user and records time to first token in its evaluation report.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Converse and ConverseStream](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html)
- [Batch inference in Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/batch-inference.html)
- [Retry behavior in the AWS SDKs](https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
