# Tune Chunking, Embeddings, and Hybrid Search

> Most retrieval misses are decided before the query runs: by how you split documents and which signals you rank on.

**Type:** Build
**Languages:** Python
**Prerequisites:** [16](../../16-vector-store-design/docs/en.md)
**Time:** ~65 minutes

## Learning Objectives

- Choose fixed-size, hierarchical, semantic, or custom chunking for a corpus
- Pick an embedding model and dimension from domain fit, cost, and storage
- Combine keyword and vector scores in hybrid search
- Add a reranker when the first-stage ranking is close but not precise
- Measure chunking changes against fixed queries with known answers

## The Concept

Skills 1.5.1 through 1.5.4 cover document segmentation, embedding selection, vector search deployment, and advanced search architectures. Each choice changes which passages reach the prompt. Treat them as parameters you tune against a fixed set of queries with known relevant passages, not as defaults you accept once.

## Chunking

Amazon Bedrock Knowledge Bases offers several strategies. Default chunking splits text into chunks of roughly 300 tokens while honoring sentence boundaries. Fixed-size chunking lets you set the maximum tokens per chunk and an overlap percentage. Hierarchical chunking creates large parent chunks and small child chunks; search matches the precise child but returns the parent for context. Semantic chunking uses an embedding model to split where meaning shifts, which costs extra model calls at ingestion. You can also choose no chunking when each file is already one retrievable unit, or attach a Lambda transformation for custom logic such as splitting on contract clause numbers.

Guidelines that hold across corpora:

- Small chunks retrieve precisely but lose surrounding context; large chunks keep context but dilute the embedding and cost more tokens per prompt.
- Overlap of about 10-20% protects facts that straddle a boundary. Much more wastes storage and duplicates results.
- Structure beats size. If the document has headings, clauses, or FAQ pairs, split on them.

## Embeddings

Choose an embedding model by language and domain fit, maximum input length, output dimension, and price. Amazon Titan Text Embeddings V2 supports output dimensions of 256, 512, or 1,024. Lower dimensions reduce storage and speed up search with some loss of accuracy; test on your own queries before choosing the smallest. Cohere Embed models on Bedrock are another option, with strong multilingual support. Every chunk and every query must use the same model and dimension; changing either means re-embedding the corpus. For large backfills, generate embeddings in batches (batch inference or a Lambda fan-out) rather than one synchronous call per chunk.

## Hybrid search and reranking

Vector search finds passages with similar meaning even when words differ. Keyword search (BM25) finds exact identifiers such as product codes, error numbers, and names that embeddings blur. Hybrid search runs both and combines the scores, often as a weighted sum of normalized scores or by rank fusion. Knowledge Bases can run hybrid search on supported stores such as OpenSearch Serverless, and OpenSearch Service supports hybrid queries with a normalization pipeline.

A reranker reorders a first-stage candidate list using a model that reads the query and each passage together. Amazon Bedrock offers reranker models, such as Amazon Rerank and Cohere Rerank, which you can apply in Knowledge Base retrieval. Retrieve more candidates than you need, for example 20, rerank, and keep the best 5. Reranking costs latency and money, so add it when your evaluation shows the right passage is usually in the top 20 but not in the top 3.

## Measure, do not guess

Build a small labeled set: each query lists the chunk IDs that answer it. After every change, measure whether each relevant chunk lands in the top k; in production you would also track hit rate at k and mean reciprocal rank. The lab checks top-k membership and prints the ranked IDs, using a deterministic keyword-plus-vector simulator over a fixture corpus.

## Common traps

- Chunking a table row by row so headers never travel with values.
- Querying with a different embedding dimension than the index.
- Relying on vector search alone for queries dominated by exact codes.

## Interactive Lab

```figure
aws-17-chunking-embeddings-and-hybrid-search
```

The Chunking and hybrid search figure is a scenario selector. Pick each corpus or query option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Set `keyword_weight` to 0 in the reference config and run the checker. The weight guard blocks the plan, and query `q4` misses its chunk: without the keyword signal, the word "refund" pulls the vector ranking to the policy chunk instead of the chunk that explains error code `CLM-4471`. Then add a query of your own that only keyword search can answer, label its chunk, and tune the weight until every query passes.

## Shipped Artifact

Start from [`outputs/retrieval-config.json`](../outputs/retrieval-config.json). It holds the chunking, embedding, and hybrid settings with a fixture corpus and labeled queries. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/17-chunking-embeddings-and-hybrid-search
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker chunks the fixture, ranks it with the hybrid scorer, and checks each labeled query. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) retrieval tool uses the settings you tune here. Keep the labeled queries; they become part of its evaluation set.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Knowledge Base chunking strategies](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-chunking.html)
- [Amazon Titan Text Embeddings](https://docs.aws.amazon.com/bedrock/latest/userguide/titan-embedding-models.html)
- [Reranker models in Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/rerank.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
