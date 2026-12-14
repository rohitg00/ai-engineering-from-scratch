# Design and Maintain a Vector Store for Retrieval

> Retrieval quality depends on what you store beside each vector and how fast the index learns about changes.

**Type:** Build
**Languages:** Python
**Prerequisites:** [06](../../06-bedrock-fundamentals/docs/en.md), [15](../../15-data-validation-and-multimodal-inputs/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Choose among Knowledge Bases managed stores, OpenSearch, Aurora pgvector, and S3 Vectors
- Design a metadata framework for filtering by time, author, domain, and access
- Size OpenSearch shards and split indexes by domain for scale
- Keep a vector store current with incremental sync and change detection
- Validate a vector store design against freshness and filtering requirements

## The Concept

Task 1.4 covers vector store solutions: the architecture, the metadata around each vector, performance at scale, connectors to source systems, and maintenance. A vector store is only as useful as its filters and its freshness. A perfect embedding of last year's policy, retrievable by anyone, is a liability.

## Choose the store

Amazon Bedrock Knowledge Bases manages the ingestion pipeline (parsing, chunking, embedding, and writing) and can create a vector store for you or use one you own. Supported stores include Amazon OpenSearch Serverless, OpenSearch Service managed clusters, Amazon Aurora PostgreSQL with pgvector, Amazon Neptune Analytics, Amazon S3 Vectors, and several third-party stores. Pick by the rest of your requirements:

| Need | Good fit |
|---|---|
| Least operations, managed retrieval API | Knowledge Base with OpenSearch Serverless or S3 Vectors |
| Hybrid keyword and vector search, custom analyzers, very large scale | OpenSearch Service |
| Vectors next to relational data and transactions | Aurora PostgreSQL with pgvector |
| Low-cost storage for large, infrequently queried vector sets | S3 Vectors |
| Item metadata with millisecond key lookups | DynamoDB beside the vector store |

OpenSearch Service with the neural plugin can call Bedrock embedding models during ingestion and search, so the cluster turns text into vectors itself.

## Metadata is precision

Store metadata with every chunk: document ID, source system, last-modified timestamp, author, domain or product line, language, and an access label. In a Knowledge Base you attach metadata with a sidecar `<file>.metadata.json` next to each S3 object, then filter at query time, for example `domain = "claims" AND year >= 2025`. Filters cut noise and enforce access boundaries before ranking. For multi-tenant data, a tenant or group attribute filtered on every query is the minimum; separate indexes or data sources per tenant give stronger isolation.

### Scale

OpenSearch spreads an index across primary shards. AWS sizing guidance keeps shards for search workloads at roughly 10-30 GiB; too many tiny shards waste memory, and huge shards slow recovery. Split very different domains into separate indexes so each can have its own mapping, refresh interval, and capacity, and query them together through an alias when needed. Hierarchical indexing, with summaries at the document level and chunks below, lets a query find the right document first and then the right passage.

## Keep it current

Source systems change. When documents arrive in S3, an event notification can start a Knowledge Base ingestion job; the sync processes only added, modified, and deleted files rather than re-embedding the whole corpus. For sources without events, schedule a refresh with EventBridge Scheduler. Track the time between a source change and its availability in retrieval as a freshness metric, and alarm when it exceeds the requirement. Deleted documents must leave the index too, or users will see retracted content.

Connectors bring in content from document management systems and wikis. Knowledge Bases supports data sources such as S3, web crawlers, Confluence, SharePoint, and Salesforce; anything else can land in S3 through a Lambda or Glue job.

## Common traps

- Storing vectors without access metadata, so retrieval cannot enforce permissions.
- Re-embedding everything nightly when incremental sync would update only what changed.
- One giant index for unrelated domains with conflicting mappings.

## Interactive Lab

```figure
aws-16-vector-store-design
```

The Vector store fit figure is a scenario selector. Pick each requirement option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Extend the reference design with a second domain, HR policies, that needs its own index and an access label for employees only. Then switch the sync mode to `full-nightly` and confirm the checker flags the freshness requirement.

## Shipped Artifact

Start from [`outputs/vector-store-design.json`](../outputs/vector-store-design.json). It records the store choice, metadata schema, index layout, shard sizing, and maintenance plan. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/16-vector-store-design
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker validates filters, shard sizes, freshness, and deletion handling. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) retrieval tool reads from a store designed in this shape, with access metadata enforced on every query.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Amazon Bedrock Knowledge Bases vector stores](https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base-setup.html)
- [Knowledge Base metadata filtering](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-test-config.html)
- [OpenSearch Service shard sizing](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/bp-sharding.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
