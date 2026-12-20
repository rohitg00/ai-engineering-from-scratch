# Tune Retrieval and Pipeline Performance

> Retrieval is often the slowest and least measured stage, so tune the index, the query, and the filters with numbers.

**Type:** Build
**Languages:** Python
**Prerequisites:** [16](../../16-vector-store-design/docs/en.md), [17](../../17-chunking-embeddings-and-hybrid-search/docs/en.md), [33](../../33-latency-and-throughput-optimization/docs/en.md)
**Time:** ~50 minutes

## Learning Objectives

- Measure retrieval latency and recall at k on a labeled query set
- Tune approximate nearest neighbor parameters for the recall and latency trade-off
- Apply metadata pre-filtering to shrink the search space
- Cache embeddings and retrieval results for repeated queries
- Choose index and capacity changes from measured bottlenecks

## The Concept

Task 4.2 includes optimizing retrieval performance and FM-augmented pipelines. Vector search uses approximate nearest neighbor (ANN) indexes because exact search over millions of vectors is too slow. ANN trades a little recall for a lot of speed, and its parameters decide how much. Tune them on your own labeled queries instead of accepting defaults.

## HNSW parameters

Many vector engines, including OpenSearch and pgvector, offer HNSW (hierarchical navigable small world) graphs. Three parameters matter:

- **m**: links per node. Higher values raise recall and memory use.
- **ef_construction**: candidate list size when building. Higher values build a better graph more slowly.
- **ef_search**: candidate list size at query time. Higher values raise recall and query latency.

Raise `ef_search` until recall at k meets the target, then stop; past that point you pay latency for little gain. IVF-style indexes have similar knobs (number of lists and probes). Quantization, such as byte or binary vectors, reduces memory and speeds search at some recall cost, and lower embedding dimensions have a similar effect, as in [lesson 17](../../17-chunking-embeddings-and-hybrid-search/docs/en.md).

## Filter first

Metadata filters on tenant, domain, date, or access label reduce the number of candidates. Engines that apply filters during the ANN search keep both speed and recall; post-filtering after retrieving the top k can return too few results when the filter is selective. Check how your store applies filters and test selective filters explicitly.

## Cache

Cache query embeddings for repeated queries, and cache retrieval results keyed by normalized query and filter with a short TTL, invalidated when the index syncs. Popular queries often follow a long-tail distribution, so a small cache can absorb a large share of traffic.

## Scale the store

When latency is high under load, check the store's own metrics. OpenSearch Serverless scales compute in OpenSearch Compute Units; managed OpenSearch domains need correctly sized shards and enough data nodes, as in [lesson 16](../../16-vector-store-design/docs/en.md); Aurora with pgvector depends on instance memory holding the index. Add replicas for read throughput. Split very different content into separate indexes so each query searches only what it needs.

## Measure, change one thing, measure again

Hold a labeled query set fixed. For each change, record recall at k and p95 latency. Accept the change only when recall stays at or above target and latency improves, or when recall improves within the latency budget from [lesson 33](../../33-latency-and-throughput-optimization/docs/en.md).

## Worked example

In the reference sweep, `ef_search` 64 is fast but misses the 0.95 recall target. The value 128 reaches 0.96 at 81 ms, inside the 120 ms budget. The value 256 adds one point of recall but takes 140 ms, which breaks the budget. The checker therefore selects 128. Rerun the sweep whenever the corpus grows substantially, because recall at a fixed setting tends to fall as the graph gets larger.

## Common traps

- Raising `ef_search` without limit, trading large latency for tiny recall gains.
- Post-filtering with selective filters and returning empty results.
- Tuning on synthetic queries that do not resemble real traffic.

## Interactive Lab

```figure
aws-34-retrieval-and-pipeline-performance
```

The ANN tuning figure is a scenario selector. Pick each ef_search setting option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add a setting with `ef_search` at 512 to the reference sweep and run the checker; read why it is not chosen. Then switch the filter mode to post-filter and see which query returns too few results.

## Shipped Artifact

Start from [`outputs/retrieval-tuning.json`](../outputs/retrieval-tuning.json). It holds a parameter sweep with measured recall and latency, the selected setting, filter mode, and cache settings. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/34-retrieval-and-pipeline-performance
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker selects the smallest setting that meets the recall target within the latency budget and compares it with your choice. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) retrieval tool uses the setting chosen here, and its tuning sweep is part of the evidence packet.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [k-NN search in Amazon OpenSearch Service](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/knn.html)
- [Vector search collections in OpenSearch Serverless](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/serverless-vector-search.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
