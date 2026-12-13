# Monitor and Trace GenAI Applications

> You cannot fix what you cannot see: track tokens, latency, errors, safety events, and quality per request and per step.

**Type:** Build
**Languages:** Python
**Prerequisites:** [24](../../24-fm-api-integration-patterns/docs/en.md), [29](../../29-data-security-and-privacy/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Use Bedrock CloudWatch metrics for invocations, latency, tokens, and throttles
- Enable model invocation logging with controlled access
- Trace agent and RAG steps end to end with X-Ray and AgentCore Observability
- Build alarms and dashboards on business and quality signals, not only errors
- Validate a monitoring plan for coverage of the GenAI-specific signals

## The Concept

Task 4.3 covers monitoring systems for GenAI applications. Traditional monitoring watches errors and latency. GenAI adds token consumption, cost, safety events, retrieval quality, and answer quality, all of which can degrade while every request returns HTTP 200.

## Metrics

Amazon Bedrock publishes CloudWatch metrics per model, including `Invocations`, `InvocationLatency`, `InvocationClientErrors`, `InvocationServerErrors`, `InvocationThrottles`, `InputTokenCount`, and `OutputTokenCount`. Alarm on throttles and server errors, and graph tokens over time; a sudden rise in input tokens often means retrieval is returning too much context or a conversation is not being trimmed. Guardrails publish metrics on invocations and interventions, so a spike in blocked inputs can reveal an attack campaign.

Add your own metrics with the CloudWatch embedded metric format from Lambda or containers: time to first token, retrieval hit rate on sampled queries, schema validation failures, tool error rate, and user feedback. Dimension them by model, prompt version, and tenant so you can spot which change caused a shift.

## Logs

Model invocation logging records requests, responses, and metadata to CloudWatch Logs or S3. Use CloudWatch Logs Insights to query them, for example to find the requests with the highest output tokens. Protect these logs as in [lesson 29](../../29-data-security-and-privacy/docs/en.md). Application logs should carry a request ID, session ID, model ID, prompt version, and guardrail version on every line.

## Traces

A single user turn in a RAG agent might call the model three times, query a vector store, invoke two tools, and pass through a guardrail twice. AWS X-Ray and OpenTelemetry traces show each step's latency and errors in one timeline. AgentCore Observability emits traces and spans for agents running on AgentCore, viewable in CloudWatch. With traces you can see whether a slow answer came from retrieval, a tool, or generation.

## Dashboards and alarms

Build one dashboard per application with four rows: traffic and errors, latency (time to first token and total), tokens and cost, and safety and quality (guardrail interventions, grounding failures, feedback). Alarm on:

- Throttles or server errors above a small rate.
- p95 latency above the service level objective.
- Daily token spend above budget, using CloudWatch alarms or AWS Budgets.
- Quality signals such as a drop in sampled grounding score or a rise in negative feedback.

Use anomaly detection for metrics with daily patterns, such as tokens per hour, rather than fixed thresholds that fire every morning.

## Model and quality drift

Quality can drift when users' questions change, sources age, or a model version changes. Run a scheduled evaluation over sampled production traffic and a fixed golden set, and publish the score as a metric, as in [lesson 35](../../35-genai-evaluation-systems/docs/en.md).

## Common traps

- Alarms on errors only, while hallucinations rise silently.
- Logs without prompt and model versions, so a regression cannot be attributed.
- No per-step tracing, so slow answers cannot be diagnosed.

## Interactive Lab

```figure
aws-31-genai-monitoring-and-observability
```

The GenAI monitoring signal figure is a scenario selector. Pick each observation option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Remove the token spend alarm from the reference plan and run the checker. Then drop `prompt_version` from the log fields and read the result. Add an alarm of your own on time to first token.

## Shipped Artifact

Start from [`outputs/monitoring-plan.json`](../outputs/monitoring-plan.json). It lists metrics, alarms, log fields, tracing settings, and the scheduled quality evaluation. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/31-genai-monitoring-and-observability
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker confirms coverage of errors, latency, tokens, safety, and quality, and evaluates sample datapoints against alarms. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) dashboard follows this plan, and its trace for one turn is part of the evidence packet.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Monitor Amazon Bedrock with CloudWatch](https://docs.aws.amazon.com/bedrock/latest/userguide/monitoring.html)
- [Model invocation logging](https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html)
- [AgentCore Observability](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/observability.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
