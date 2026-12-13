# Protect Data and Privacy in GenAI Workloads

> Know where every prompt, document, embedding, and log goes, who can read it, and when it is deleted.

**Type:** Build
**Languages:** Python
**Prerequisites:** [03](../../03-iam-and-temporary-credentials/docs/en.md), [16](../../16-vector-store-design/docs/en.md), [26](../../26-enterprise-integration-architecture/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Encrypt GenAI data at rest and in transit with AWS KMS customer managed keys
- Find and protect PII in sources, prompts, outputs, and logs with Macie, Comprehend, and Guardrails
- Scope access to knowledge bases, vector stores, and logs with IAM and resource policies
- Set retention and deletion for invocation logs, memory, and indexes
- Validate a data protection plan for each data store in the pipeline

## The Concept

Task 3.2 covers data security and privacy controls. A GenAI application copies data into many places: source buckets, ingestion staging, vector indexes, conversation memory, invocation logs, evaluation datasets, and model customization jobs. Each copy needs encryption, access control, and a retention rule. Amazon Bedrock does not use your prompts and completions to train the base models it offers and does not share them with model providers, but data you store in your own services is your responsibility under the [shared responsibility model](../../09-shared-responsibility/docs/en.md).

## Inventory first

List every store the pipeline writes to and classify what it holds. Embeddings deserve care: they are derived from source text and can leak information about it, so treat an index with the same classification as its sources. Conversation memory and invocation logs can contain PII the user typed even when your sources contain none.

## Encryption

Use AWS KMS customer managed keys when you need control over key policy, rotation, and audit. Bedrock supports customer managed keys for resources such as knowledge bases, agents, guardrails, custom models, and model customization jobs. S3, OpenSearch Service, Aurora, DynamoDB, and CloudWatch Logs all support KMS encryption. Key policies decide who can decrypt; a role that can read the bucket but not use the key cannot read the data. TLS protects data in transit, and VPC endpoints keep it off the public internet.

## PII

Find PII at rest with Amazon Macie, which scans S3 buckets and reports sensitive data. Detect and redact PII in text flowing through a pipeline with Amazon Comprehend in a Lambda step, or with the sensitive information filters in Bedrock Guardrails at inference time. Decide early whether PII should be removed before ingestion; redacting sources is simpler than filtering every answer later.

## Access control

Use IAM policies scoped to specific knowledge base, model, and index ARNs. Add resource policies and condition keys where supported. In multi-tenant retrieval, enforce metadata filters from the caller's identity, as in [lesson 16](../../16-vector-store-design/docs/en.md). Restrict who can read invocation logs; they often hold the most sensitive data in the system.

## Logging and retention

Bedrock model invocation logging can send prompts and responses to CloudWatch Logs or S3. It is valuable for debugging and audit and dangerous if left open. Enable it with KMS encryption, restricted readers, and a retention period that matches policy. Set expiry on conversation memory, delete source documents from indexes when they are deleted upstream, and purge evaluation datasets that contain production data when they are no longer needed. Use S3 lifecycle rules and CloudWatch Logs retention settings rather than manual cleanup.

## Data residency

Keep data in approved Regions. Choose inference profiles whose routing stays in an approved geography, and confirm every store, log group, and backup sits in an approved Region.

## Common traps

- Encrypting the source bucket but not the vector index built from it.
- Invocation logs with no retention and broad read access.
- PII redacted from answers but stored unredacted in conversation memory.

## Interactive Lab

```figure
aws-29-data-security-and-privacy
```

The Data protection check figure is a scenario selector. Pick each data store option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add an evaluation dataset store to the reference plan with production prompts and no retention, then run the checker. Next, change the invocation log readers to include a broad developer role and read the result.

## Shipped Artifact

Start from [`outputs/data-protection-plan.json`](../outputs/data-protection-plan.json). It lists every data store with classification, encryption key, readers, PII handling, Region, and retention. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/29-data-security-and-privacy
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker enforces encryption, narrow readers, PII handling, approved Regions, and retention for each store. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) evidence packet includes this plan for its index, memory, and logs.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Data protection in Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html)
- [Model invocation logging](https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html)
- [What is Amazon Macie](https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
