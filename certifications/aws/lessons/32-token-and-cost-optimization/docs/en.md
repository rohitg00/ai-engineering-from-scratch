# Optimize Token Use and Cost

> Most GenAI cost is tokens you did not need to send: trim context, cache stable prefixes, and use the smallest model that passes.

**Type:** Build
**Languages:** Python
**Prerequisites:** [12](../../12-dynamic-model-routing-and-switching/docs/en.md), [25](../../25-model-deployment-and-capacity/docs/en.md), [31](../../31-genai-monitoring-and-observability/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Estimate request cost from input, output, and cached tokens
- Use Bedrock prompt caching for stable prompt prefixes
- Trim context with retrieval limits, conversation summarization, and output caps
- Route work to cheaper models, tiers, and batch where quality allows
- Validate a cost plan against a monthly budget

## The Concept

Task 4.1 covers cost optimization and resource efficiency. Model cost is driven by tokens: input tokens (system prompt, tools, retrieved context, history, and the user message) and output tokens, usually priced higher per token. A design that sends a 6,000-token system prompt and full conversation history on every turn can cost several times more than one that does not, with no gain in quality.

## Measure per request

Compute cost per request from the `usage` fields that the Converse API returns: input tokens, output tokens, and cache read and write tokens when caching is in use. Aggregate by feature, tenant, and model in CloudWatch, as in [lesson 31](../../31-genai-monitoring-and-observability/docs/en.md). Tag resources and use AWS Cost Explorer and AWS Budgets for account-level views and alerts.

## Prompt caching

Bedrock prompt caching stores a stable prompt prefix, such as a long system prompt, tool definitions, or a reference document, so later requests that start with the same prefix read it from the cache. Cached reads are billed at a reduced rate and also cut latency. With explicit caching you add cache checkpoints (`cachePoint` in Converse) after the static part of the prompt. Each model has a minimum number of tokens per checkpoint, and the cache has a time to live, commonly five minutes, that resets on each hit; some models offer a longer TTL. Put stable content first and variable content last; any change to the prefix causes a miss. The first request that stores a prefix pays a cache-write rate above the normal input rate, and only the tokens before the checkpoint are discounted. The checker prices both effects.

## Trim the context

- Retrieve fewer, better chunks. Reranking ([lesson 17](../../17-chunking-embeddings-and-hybrid-search/docs/en.md)) lets you send 4 strong passages instead of 15 weak ones.
- Summarize older conversation turns, or keep only the last few turns plus a running summary in memory.
- Remove unused tool definitions from requests that cannot need them.
- Cap output with `maxTokens` and ask for concise formats. Long, chatty answers cost more and are often worse.

## Choose cheaper capacity

Route simple requests to smaller models with dynamic routing ([lesson 12](../../12-dynamic-model-routing-and-switching/docs/en.md)) or Intelligent Prompt Routing. Use the Flex tier for non-interactive calls, batch inference for offline jobs, and Provisioned Throughput only for steady high volume, as in [lesson 25](../../25-model-deployment-and-capacity/docs/en.md). Cache whole answers for repeated questions, using an exact-match cache in DynamoDB or ElastiCache, or a semantic cache keyed by embedding similarity with a strict threshold and invalidation when sources change.

## Budget guardrails

Set a per-request token budget, a per-tenant daily quota, and a monthly AWS Budgets alert. For agents, cap iterations and total tokens, as in [lesson 21](../../21-safeguarded-agent-workflows/docs/en.md). Every optimization must pass the same evaluation set as before; a cheaper design that lowers quality below the threshold is not an optimization.

## Common traps

- Variable data (a timestamp, the user name) placed before the static prompt, so the cache never hits.
- Sending full chat history on every turn.
- Switching to a cheaper model without rerunning the evaluation.

## Interactive Lab

```figure
aws-32-token-and-cost-optimization
```

The Cost lever figure is a scenario selector. Pick each change option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Move the timestamp in the reference prompt layout to the front and run the checker. Then set `history_turns` to 50 and read the new monthly estimate. Finally, change the cheaper model's evaluation score below the threshold and confirm the plan is rejected.

## Shipped Artifact

Start from [`outputs/cost-plan.json`](../outputs/cost-plan.json). It holds prices, traffic, prompt layout, caching, context limits, routing, and the monthly budget. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/32-token-and-cost-optimization
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker estimates monthly cost from the plan and checks the layout, caps, and evaluation evidence. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) reports cost per turn from this model, with caching on for its system prompt and tool definitions.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Prompt caching in Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html)
- [Amazon Bedrock pricing](https://aws.amazon.com/bedrock/pricing/)
- [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
