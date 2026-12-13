# Reduce Latency and Raise Throughput

> Users feel time to first token; operators feel throughput. Optimize both without trading away quality.

**Type:** Build
**Languages:** Python
**Prerequisites:** [24](../../24-fm-api-integration-patterns/docs/en.md), [25](../../25-model-deployment-and-capacity/docs/en.md), [32](../../32-token-and-cost-optimization/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Break end-to-end latency into retrieval, guardrail, model, and tool time
- Cut time to first token with streaming, smaller prompts, and caching
- Run independent steps in parallel and keep the critical path short
- Raise throughput with cross-Region inference, quotas, and capacity options
- Validate a latency budget for an interactive request

## The Concept

Task 4.2 covers optimizing application performance. A GenAI request has several stages on its critical path: input guardrail, query rewrite, retrieval, reranking, generation, output guardrail, and any tool calls. Optimizing the model while retrieval takes two seconds achieves little. Measure each stage with traces first, as in [lesson 31](../../31-genai-monitoring-and-observability/docs/en.md).

## Two latency numbers

**Time to first token (TTFT)** is how long the user waits before anything appears. It depends on everything before generation plus the model's prompt processing time, which grows with input length. **Total latency** adds generation time, which grows with output length. Streaming ([lesson 24](../../24-fm-api-integration-patterns/docs/en.md)) makes TTFT the number users notice.

## Shorten the critical path

- **Parallelize.** Run the input guardrail and retrieval at the same time when the guardrail result only gates the final answer. Retrieve for decomposed sub-queries in parallel.
- **Shrink the prompt.** Fewer chunks, trimmed history, and prompt caching reduce prompt processing time as well as cost, as in [lesson 32](../../32-token-and-cost-optimization/docs/en.md).
- **Cap output.** Ask for concise answers and set `maxTokens`. Generation time scales with output length.
- **Use a faster model for simple steps.** Classification, routing, and query rewrite rarely need the largest model.
- **Cache.** Reuse answers, embeddings for repeated queries, and tool results that do not change often.
- **Pick latency features.** Some models on Bedrock offer latency-optimized inference, and the Priority tier gives preferential processing for latency-sensitive calls on supported models.

Keep warm paths warm: Lambda provisioned concurrency or SnapStart where supported removes cold starts from interactive tools, and connection reuse in SDK clients avoids repeated TLS setup.

## Throughput

Throughput is limited by Bedrock quotas on requests and tokens per minute for each model and Region. Raise effective throughput with cross-Region inference profiles, request quota increases through Service Quotas, smooth bursts with queues, and use Provisioned Throughput for steady high volume. Track `InvocationThrottles`; throttling is the signal you are at the limit. Retrieval stores have their own limits: OpenSearch Serverless capacity units, Aurora instance size, and index shard design all matter.

## A latency budget

Set a target such as "p95 TTFT under 1.5 seconds" and allocate it across stages. Every change must stay within its stage's allocation, and the sum must fit the target. When a stage overruns, fix that stage before trimming others.

## Worked example

The reference plan spends 300 ms rewriting the query and 350 ms retrieving, then 200 ms reranking. The input guardrail takes 250 ms but runs beside the rewrite, so it adds nothing to the critical path. Prompt processing for 3,000 input tokens adds 450 ms, so the first token arrives at 1,300 ms. Generating 400 tokens at 100 tokens per second adds 4 seconds, for 5.3 seconds total. The quickest wins are visible: a smaller rewrite model, fewer chunks, or a shorter answer.

## Common traps

- Running guardrail, retrieval, and rewrite in sequence when two could run in parallel.
- Measuring only average latency; p95 and p99 drive user complaints.
- Fixing latency by cutting retrieval so far that answer quality drops.

## Interactive Lab

```figure
aws-33-latency-and-throughput-optimization
```

The Latency path figure is a scenario selector. Pick each change option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Mark the guardrail and retrieval stages as sequential in the reference plan and run the checker. Then raise `max_output_tokens` to 1,500 and read how total latency changes. Find one change that brings the plan back inside budget.

## Shipped Artifact

Start from [`outputs/latency-budget.json`](../outputs/latency-budget.json). It lists pipeline stages with timing, dependencies, and the latency budget. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/33-latency-and-throughput-optimization
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker computes the critical path for TTFT and total latency and compares them with the budget. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) report includes measured TTFT and total latency for its test turns, checked against this budget.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Latency-optimized inference in Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/latency-optimized-inference.html)
- [Amazon Bedrock service tiers](https://aws.amazon.com/bedrock/service-tiers/)
- [Amazon Bedrock quotas](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
