---
slug: elasticsearch-vs-opensearch
type: comparison
group: concepts
title: "Elasticsearch vs OpenSearch for Vector Search"
description: "Decide where to add filtered vector retrieval when your team already operates a search cluster."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://www.elastic.co/docs/solutions/search/vector/knn
  - https://docs.opensearch.org/latest/vector-search/filter-search-knn/efficient-knn-filtering/
  - https://docs.opensearch.org/latest/query-dsl/specialized/k-nn/index/
  - https://www.elastic.co/subscriptions
  - https://opensearch.org/faq/
  - https://github.com/elastic/elasticsearch/releases
  - https://github.com/opensearch-project/OpenSearch/releases
faq:
  - q: "Can I reuse an index snapshot between these engines?"
    a: "Plan to reindex source records into the destination mapping. Do not assume vector snapshots or scores are portable."
---

Choose Elasticsearch if Elastic already runs your search pipeline and you want to add vectors without moving it. Choose OpenSearch if your team already builds on OpenSearch and needs its k-NN mappings and filters. Switching probably is not worth it until the target solves a measured search or operating problem.

## Do the same job: add filtered nearest-neighbor search

Store three vectors: ID 1 is red at `[1,0]`, ID 2 is blue at `[0.8,0.6]`, and ID 3 is blue at `[0,1]`. Search with `[1,0]`, restrict to blue, and expect ID 2 at rank one. Start a local copy of each engine using its own installation instructions. Use Kibana Console for Elasticsearch and OpenSearch Dashboards Dev Tools for OpenSearch. Run each set of requests against a fresh index.

**Elasticsearch:** Map an indexed cosine `dense_vector` and submit a search with a kNN prefilter.

```http
PUT pilot
{"mappings":{"properties":{"team":{"type":"keyword"},"v":{"type":"dense_vector","dims":2,"index":true,"similarity":"cosine"}}}}
POST pilot/_bulk?refresh=wait_for
{"index":{"_id":"1"}}
{"team":"red","v":[1,0]}
{"index":{"_id":"2"}}
{"team":"blue","v":[0.8,0.6]}
{"index":{"_id":"3"}}
{"team":"blue","v":[0,1]}
GET pilot/_search
{"size":1,"knn":{"field":"v","query_vector":[1,0],"k":1,"num_candidates":3,"filter":{"term":{"team":"blue"}}}}
```

**OpenSearch:** Set `index.knn` and map a Lucene HNSW `knn_vector`. Use the filter inside the vector query.

```http
PUT pilot
{"settings":{"index.knn":true},"mappings":{"properties":{"team":{"type":"keyword"},"v":{"type":"knn_vector","dimension":2,"method":{"name":"hnsw","engine":"lucene","space_type":"cosinesimil"}}}}}
POST pilot/_bulk?refresh=wait_for
{"index":{"_id":"1"}}
{"team":"red","v":[1,0]}
{"index":{"_id":"2"}}
{"team":"blue","v":[0.8,0.6]}
{"index":{"_id":"3"}}
{"team":"blue","v":[0,1]}
GET pilot/_search
{"size":1,"query":{"knn":{"v":{"vector":[1,0],"k":1,"filter":{"term":{"team":"blue"}}}}}}
```

Inspect `hits.hits[0]._id` on each. These documented examples do not measure either engine's recall or latency.

## What changes the decision?

| Decision | Elasticsearch | OpenSearch |
| --- | --- | --- |
| Field type | [Indexed dense_vector](https://www.elastic.co/docs/solutions/search/vector/knn) with dimensions and similarity. | [knn_vector](https://docs.opensearch.org/latest/vector-search/filter-search-knn/efficient-knn-filtering/) with a method, engine and distance space. |
| Filter behavior | The `knn.filter` prefilter restricts eligible hits. | [Efficient filter](https://docs.opensearch.org/latest/vector-search/filter-search-knn/efficient-knn-filtering/) inside `knn` works with Lucene or Faiss, depending on the index method. |
| Self-managed pricing | [Basic](https://www.elastic.co/subscriptions) is free. Paid subscription features are separate. | [Apache 2.0](https://opensearch.org/faq/) project. Managed hosting and support are separate. |

## Price for the same workload

**30 days, one operator, 100,000 two-field records, 10,000 filtered queries.** Assume one $40 VM and $5 backup storage for either self-managed node. Budget **$45 each**, with no paid features, support, replica or egress. Size real clusters against memory, ingestion and recall targets.

## What switching involves

Export original vectors, document IDs and filter fields. Recreate mappings, analyzers and aliases. Reconnect ingestion and rewrite vector requests. Check permissions, missing fields, filtered recall, freshness, score thresholds and recovery before changing the read alias.

## Research and verification

Prepared by the AI Engineering from Scratch team. Facts checked December 18, 2026. Recheck linked docs and rerun the fixture after upgrades.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Vector mapping and filter | [Elastic](https://www.elastic.co/docs/solutions/search/vector/knn) | Self-managed Elasticsearch | 2026-12-18 | Documented only |
| Lucene efficient filter | [OpenSearch](https://docs.opensearch.org/latest/vector-search/filter-search-knn/efficient-knn-filtering/) | Self-managed OpenSearch | 2026-12-18 | Documented only |
| Base software fee | [Elastic](https://www.elastic.co/subscriptions), [OpenSearch](https://opensearch.org/faq/) | Basic, Apache 2.0 | 2026-12-18 | Documented only |

{{faq}}
