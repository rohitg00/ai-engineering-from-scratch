# Choose Model Deployment and Capacity Options

> On-demand, service tiers, provisioned throughput, batch, and SageMaker endpoints each trade cost, latency, and commitment differently.

**Type:** Build
**Languages:** Python
**Prerequisites:** [07](../../07-model-selection/docs/en.md), [14](../../14-custom-model-lifecycle/docs/en.md), [24](../../24-fm-api-integration-patterns/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Compare Bedrock on-demand, Priority and Flex tiers, batch, and Provisioned Throughput
- Know when a custom model needs Provisioned Throughput or SageMaker AI hosting
- Size capacity from traffic shape and choose commitment terms
- Deploy smaller or distilled models for latency-sensitive paths
- Validate a capacity plan against traffic, latency, and budget

## The Concept

Task 2.2 covers model deployment strategies. The exam expects you to read a traffic and latency profile and select the cheapest option that meets it, including when to move off pay-per-token pricing.

## Options in Amazon Bedrock

**On-demand, Standard tier.** Pay per input and output token with no commitment. It suits most new and variable workloads. Throughput is limited by account quotas per model and Region; cross-Region inference profiles raise effective capacity, as in [lesson 13](../../13-cross-region-resilience/docs/en.md).

**Priority and Flex tiers.** Bedrock offers service tiers on supported models. Priority costs more and gets preferential processing for latency-sensitive, customer-facing calls. Flex costs less and accepts longer latency, which suits evaluations, summarization, and agent steps no one is watching. All tiers are synchronous calls; you choose per request.

**Batch inference.** Submit a JSONL file in S3 and collect results later, at a discount to on-demand for supported models. It fits large offline jobs where hours of turnaround are acceptable.

**Provisioned Throughput.** Buy model units that give a fixed throughput for one model, with no-commitment, one-month, or six-month terms; longer commitments cost less per hour. You pay for the units whether or not you use them, so it fits steady, high-volume traffic that needs guaranteed capacity. Many custom models in Bedrock, such as fine-tuned or continued-pretraining models, are served through Provisioned Throughput, though some customization types also support on-demand inference. Check the current documentation for the model you customize.

## Options in SageMaker AI

When you host open-weight or self-trained models, SageMaker AI real-time endpoints give you control over instance type, auto scaling, and containers. Serverless inference fits intermittent traffic with tolerance for cold starts. Asynchronous inference queues large or long requests. Inference components let several models share one endpoint's instances. Choose SageMaker AI when you need a model Bedrock does not offer, a custom serving stack, or GPU-level control. You own more of the operations in exchange.

## Sizing

Start from the traffic shape: average and peak requests per minute, tokens per request, and how much of the day is busy. If traffic is spiky with long idle periods, pay-per-token wins. If it is high and flat for most of the day, compute the break-even: provisioned hourly cost times hours per month against on-demand token cost at your volume. Leave headroom for peaks; a plan that runs at 100% of provisioned capacity will throttle on the first spike.

## Smaller models for latency

Not every step needs the largest model. A smaller or distilled model often handles classification, routing, and extraction with lower latency and cost. Bedrock Model Distillation trains a smaller student model from a larger teacher's outputs on your prompts. Validate the smaller model against the same evaluation set before switching, as in [lesson 07](../../07-model-selection/docs/en.md).

## Common traps

- Buying Provisioned Throughput for a pilot with unpredictable traffic.
- Using Priority tier for background jobs, paying a premium no user benefits from.
- Sizing provisioned capacity to the average, so peaks throttle.

## Interactive Lab

```figure
aws-25-model-deployment-and-capacity
```

The Capacity choice figure is a scenario selector. Pick each traffic profile option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Change the reference `support-chat` workload to run only four busy hours a day and rerun the checker. Read why Provisioned Throughput no longer pays off. Then add a custom fine-tuned model and choose how to serve it.

## Shipped Artifact

Start from [`outputs/capacity-plan.json`](../outputs/capacity-plan.json). It lists workloads with traffic, latency needs, and the chosen deployment option and commitment. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/25-model-deployment-and-capacity
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker recommends an option for each workload, checks provisioned headroom, and compares costs. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) records which tier each step uses: Standard for the user turn and Flex for its offline evaluation runs.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Amazon Bedrock service tiers](https://aws.amazon.com/bedrock/service-tiers/)
- [Provisioned Throughput in Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/prov-throughput.html)
- [SageMaker AI inference options](https://docs.aws.amazon.com/sagemaker/latest/dg/deploy-model.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
