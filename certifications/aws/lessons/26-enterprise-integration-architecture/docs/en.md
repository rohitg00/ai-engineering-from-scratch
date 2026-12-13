# Connect GenAI Services to Enterprise Systems

> A GenAI feature is only as safe as its seams: events, APIs, networks, identity, and the release pipeline that changes them.

**Type:** Build
**Languages:** Python
**Prerequisites:** [03](../../03-iam-and-temporary-credentials/docs/en.md), [24](../../24-fm-api-integration-patterns/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Connect GenAI components to enterprise systems with API Gateway and EventBridge
- Keep traffic private with VPC endpoints and AWS PrivateLink
- Integrate with on-premises data and identity in hybrid architectures
- Release GenAI components through a CI/CD pipeline with evaluation gates
- Validate an integration architecture for loose coupling and least privilege

## The Concept

Task 2.3 covers enterprise integration architectures. Exam scenarios place a GenAI capability inside an existing estate: a CRM that raises events, a data center that holds records, a corporate identity provider, and a release process with change control. Your design must connect them without tight coupling, public exposure, or manual deployments.

## APIs and events

Expose GenAI capabilities through Amazon API Gateway with authentication (IAM, Amazon Cognito, or a Lambda authorizer), request validation, throttling, and logging. Callers depend on a stable API contract rather than on a model ID or prompt, so you can change models behind it.

Use Amazon EventBridge when systems should react to changes without calling each other directly. A "claim submitted" event can trigger summarization, classification, and notification as independent rules and targets. Each consumer can fail and retry without blocking the others. Archive and replay let you reprocess events after a bug fix. Step Functions coordinates multi-step work that must run in order, such as extract, validate, summarize, and file.

## Private connectivity

Regulated workloads often forbid traffic to public endpoints. Interface VPC endpoints powered by AWS PrivateLink let resources in a VPC call Amazon Bedrock, Bedrock Runtime, and Bedrock Agent Runtime privately. Attach an endpoint policy that allows only the needed actions and models. Gateway endpoints give private access to S3 and DynamoDB. Combine them with security groups and no internet gateway in the subnets that run the workload.

## Hybrid

For data that stays on premises, connect through AWS Direct Connect or Site-to-Site VPN. Ingest copies into S3 on a schedule or with change events when policy allows, or call on-premises APIs from a tool with strict timeouts and caching when it does not. Federate workforce identity through IAM Identity Center or the corporate IdP so access decisions use the same groups people already have.

## CI/CD for GenAI

Prompts, guardrail configurations, retrieval settings, agent definitions, and infrastructure are all deployable artifacts. Keep them in version control and release them through AWS CodePipeline or another pipeline:

1. Build and unit-test code and infrastructure (CloudFormation or CDK).
2. Deploy to a test environment.
3. Run the evaluation suite: quality thresholds, safety tests, and regression cases.
4. Require approval for production when the change touches safety controls.
5. Deploy gradually and watch alarms; roll back automatically on breach.

The evaluation gate is what makes this a GenAI pipeline rather than an ordinary one. A prompt change can pass every unit test and still lower answer quality.

## Multi-account and tenancy

Separate development, test, and production into different accounts with AWS Organizations and service control policies. For SaaS, decide whether tenants share a knowledge base with access filters or get dedicated resources, and make the tenant ID come from authenticated context.

## Common traps

- Front ends calling Bedrock directly with long-lived credentials.
- Point-to-point calls among five systems where an event bus would decouple them.
- A pipeline that deploys prompt changes without running evaluations.

## Interactive Lab

```figure
aws-26-enterprise-integration-architecture
```

The Integration pattern figure is a scenario selector. Pick each requirement option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Remove the Bedrock Runtime VPC endpoint from the reference architecture and run the checker. Then delete the evaluation stage from the pipeline and read the result. Add one more event consumer and confirm it needs no change to the producer.

## Shipped Artifact

Start from [`outputs/integration-architecture.json`](../outputs/integration-architecture.json). It describes APIs, event rules, network endpoints, identity, and pipeline stages. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/26-enterprise-integration-architecture
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker enforces authenticated APIs, decoupled consumers, private endpoints, and an evaluation gate before production. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) ships with a pipeline definition whose evaluation stage runs your test set before deployment.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Use interface VPC endpoints with Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html)
- [Amazon EventBridge event buses](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-bus.html)
- [AWS CodePipeline concepts](https://docs.aws.amazon.com/codepipeline/latest/userguide/concepts.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
