# Route and Switch Foundation Models Without Redeploying

> Model choice is configuration: route each request to the cheapest model that meets its quality bar, and change that choice without shipping code.

**Type:** Build
**Languages:** Python
**Prerequisites:** [07](../../07-model-selection/docs/en.md), [11](../../11-genai-solution-design/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Choose candidate FMs from benchmark and evaluation evidence for a task
- Separate model identifiers from code through AWS AppConfig or a parameter store
- Build a routing table that sends each request tier to the cheapest qualified model
- Compare custom routing with Amazon Bedrock Intelligent Prompt Routing
- Validate that every routing tier has evaluation evidence and a fallback

## The Concept

Task 1.2 asks you to select and configure FMs. Two skills matter most in practice. First, choose candidates from evidence: task-specific evaluation results, context window, modality, latency, price per thousand tokens, Regional availability, and whether the model supports the features you need, such as tool use or prompt caching. Second, design for change. Model versions retire, new models arrive monthly, and the best model for one request is overkill for another. An architecture that hardcodes a model ID in Lambda code turns every change into a deployment.

## Keep model choice in configuration

Store the routing table in AWS AppConfig (or AWS Systems Manager Parameter Store for simple cases). AppConfig adds validators, staged deployment strategies, and automatic rollback on a CloudWatch alarm, which is what you want when a configuration change can alter every answer your application produces. The application reads the configuration through the AppConfig agent or SDK and caches it, so a new model reaches production through a monitored rollout instead of a code release.

A routing entry needs more than a model ID:

| Field | Why it matters |
|---|---|
| `tier` | Request class, such as `simple`, `standard`, `complex` |
| `model_id` or inference profile ID | Target for the Converse API |
| `quality` | Score on your evaluation set for this tier |
| `cost_per_1k_tokens` | Blended input and output price for projections |
| `eval_run` | Identifier of the evaluation that justified the entry |
| `fallback` | Model used when the primary is throttled or unavailable |

### Route by tier

A simple classifier, often rules plus a small model, assigns each request a tier and a minimum quality. The router picks the cheapest entry whose measured quality meets that minimum. Short FAQ answers go to a small model; multi-document analysis goes to a larger one. This is also called model cascading when the system tries a cheaper model first and escalates on low confidence. The lab implements the tier router; the escalation variant appears in [lesson 33](../../33-token-cost-optimization/docs/en.md).

### Managed alternative

Amazon Bedrock Intelligent Prompt Routing offers a managed router that chooses between models in the same family for each prompt, aiming to balance quality and cost. It is a good fit when the supported model pairs meet your needs and you do not need custom tiers. Custom routing fits when you must mix providers, enforce tenant-specific rules, or route by business logic that a managed router cannot see. On the exam, prefer the managed router when the scenario asks for the least development effort and the supported models satisfy the constraints.

### Abstract the provider

Wrap invocation behind one internal interface, usually a Lambda function or library that calls the Bedrock Converse API. The interface normalizes request and response shapes, records token usage, applies the guardrail, and reads the routing configuration. API Gateway in front of that function gives other teams one stable endpoint. When the routing table changes, callers see no contract change.

### Evidence before promotion

Every new entry should cite an evaluation run on the same dataset as the entry it replaces. A model with a higher public benchmark score can still lose on your domain. Promote through AppConfig with a gradual deployment strategy and an alarm on quality and error metrics, so a bad change rolls back automatically.

## Common traps

- Picking the model with the best public leaderboard score without testing on your own data.
- Storing the model ID in an environment variable that requires a redeploy to change.
- Routing to a model that is not available in the Region where your residency rules require you to run.

## Interactive Lab

```figure
aws-12-dynamic-model-routing-and-switching
```

The Model routing table figure is a scenario selector. Pick each request tier option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add a fourth tier, `extraction`, for structured field extraction with a minimum quality of 0.9, and give it a candidate model and evaluation run. Run the checker, then remove the `eval_run` value and confirm that the checker refuses to promote an unevaluated entry.

## Shipped Artifact

Start from [`outputs/routing-config.json`](../outputs/routing-config.json). It is shaped like an AppConfig freeform configuration profile for a model router. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/12-dynamic-model-routing-and-switching
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker validates the routing table and prints the model each sample request would use. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) agent reads its model choice from configuration in this shape, so a model change becomes a configuration rollout with an alarm.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Amazon Bedrock Intelligent Prompt Routing](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-routing.html)
- [AWS AppConfig](https://docs.aws.amazon.com/appconfig/latest/userguide/what-is-appconfig.html)
- [Amazon Bedrock Converse API](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
