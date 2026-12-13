# Troubleshoot GenAI Applications

> Start from the symptom, read the signal that separates the causes, and fix the layer that failed.

**Type:** Build
**Languages:** Python
**Prerequisites:** [24](../../24-fm-api-integration-patterns/docs/en.md), [31](../../31-genai-monitoring-and-observability/docs/en.md), [36](../../36-rag-and-agent-evaluation/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Map Bedrock API errors to their causes and correct responses
- Diagnose context window overflows, truncated answers, and malformed outputs
- Separate retrieval failures from generation failures using traces and scores
- Troubleshoot agent loops, tool errors, and permission failures
- Apply a symptom-to-fix runbook to recorded incidents

## The Concept

Task 5.2 covers troubleshooting GenAI applications. Scenarios describe a symptom, such as errors under load, cut-off answers, wrong facts, or an agent that never finishes, and ask for the most likely cause and the right fix. Good answers use the signal that distinguishes causes rather than guessing.

## API errors

| Error | Meaning | Response |
|---|---|---|
| `ThrottlingException` (429) | Account quota exceeded | Backoff with jitter, cross-Region inference, quota increase, or provisioned capacity |
| `ServiceUnavailableException` (503) | Temporary service capacity | Backoff with jitter; cross-Region inference |
| `ModelTimeoutException` | The model took too long | Shorten input or output |
| `ValidationException` (400) | Request breaks a constraint | Fix the request; do not retry unchanged |
| `AccessDeniedException` (403) | Missing IAM permission or model access | Fix the policy or enable model access |
| `ResourceNotFoundException` | Wrong model ID, ARN, or Region | Check the identifier and Region |

Check CloudWatch `InvocationThrottles` and `InvocationServerErrors` to see whether failures are partial or total. The `Invocations` metric counts requests that Bedrock accepted for processing, including requests that later fail with a server-side or client-side error. Throttled requests are not counted. A total server-error outage can raise both `InvocationServerErrors` and `Invocations`. A total throttling outage shows missing `Invocations` data.

## Context and output problems

**Context overflow.** A `ValidationException` that mentions input length means the prompt exceeds the model's context window. Trim history, retrieve fewer chunks, or summarize, as in [lesson 32](../../32-token-and-cost-optimization/docs/en.md).

**Truncated answers.** `stopReason` of `max_tokens` means the output limit cut the answer. Raise `maxTokens` or ask for a shorter format.

**Malformed JSON.** Use a clear schema in the prompt, tool use with an input schema to force structure, validate the output, and retry once with the parse error.

## Wrong answers

Use the layered method from [lesson 36](../../36-rag-and-agent-evaluation/docs/en.md). Check the trace: did retrieval return the relevant chunk? If not, look at chunking, embeddings, filters, sync freshness, and query rewriting. If it did, look at prompt instructions, grounding checks, and model choice. A sudden drop after a release points to the prompt, model, or guardrail version in the logs.

Stale answers usually mean the knowledge base has not synced since the source changed. Check the last ingestion job and its failures. Missing documents can come from unsupported file types or files above size limits that the ingestion job skipped.

## Agent problems

- **Loops.** The agent calls the same tool repeatedly. Check tool descriptions for ambiguity, return clearer tool errors, and enforce iteration and repetition limits from [lesson 21](../../21-safeguarded-agent-workflows/docs/en.md).
- **Wrong tool.** Improve tool names and descriptions, reduce overlapping tools, and check tool selection accuracy.
- **Tool failures.** Read the tool's own logs. A Lambda timeout, a missing IAM permission on the tool role, or a gateway outbound credential error each shows a different message.
- **Guardrail blocks.** Read the guardrail trace to see which policy fired; tune it if the block is a false positive.

## A runbook

Write runbooks as symptom, signal, cause, and fix. Link each to the dashboard panel or log query that shows the signal. After an incident, add the case to the evaluation suite.

## Common traps

- Retrying `ValidationException` and `AccessDeniedException`.
- Changing the model when the trace shows retrieval missed the passage.
- Raising the iteration cap for a looping agent instead of fixing its tool contract.

## Interactive Lab

```figure
aws-37-troubleshooting-genai-applications
```

The Runbook lookup figure is a scenario selector. Pick each signal option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add two incidents of your own to the reference file: one stale answer and one looping agent. Record the signal you would check for each and run the checker. Then change one recorded fix to "switch to a larger model" and read why it is rejected.

## Shipped Artifact

Start from [`outputs/incident-runbook.json`](../outputs/incident-runbook.json). It holds recorded incidents with symptoms, signals, and the fixes the team applied. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/37-troubleshooting-genai-applications
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker diagnoses each incident from its signal and compares the recorded fix with the runbook. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) ships with a runbook entry for each failure you saw while building it.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Troubleshooting Amazon Bedrock API error codes](https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html)
- [Resolve errors from Amazon Bedrock API calls](https://repost.aws/knowledge-center/bedrock-retry-exponential-backoff-api)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
