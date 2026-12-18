---
slug: vespa-vs-elasticsearch
type: comparison
group: concepts
title: "Vespa vs Elasticsearch for Vector Ranking"
description: "Compare an exact top-hit check and decide where to maintain vector ranking and search schemas."
updated: 2026-12-18
lessons:
  - phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense
sources:
  - https://docs.vespa.ai/en/querying/nearest-neighbor-search-guide.html
  - https://docs.vespa.ai/en/basics/deploy-an-application-local.html
  - https://www.elastic.co/docs/solutions/search/vector/knn/exact-knn
  - https://github.com/vespa-engine/vespa/releases
  - https://github.com/elastic/elasticsearch/releases
faq:
  - q: "Does an identical hit prove identical latency?"
    a: "No. It checks the fixture and distance ordering, not performance or approximate recall."
---

Choose Vespa if ranking logic belongs in a versioned search application with rank profiles. Choose Elasticsearch if you already operate search indexes and want vector scoring in existing queries. Keep the current deployment if ranking and operational requirements are met.

## Do the same job: rank the same two documents

Rank A at [1, 0] and B at [0, 1] with a [1, 0] query. Use exact cosine ordering. Both responses should return A first.

**Vespa:** Start a disposable local instance with the [local deployment guide](https://docs.vespa.ai/en/basics/deploy-an-application-local.html). Use its existing `services.xml`. Add this as `schemas/pilot.sd` in the application package.

```vespa
schema pilot {
    document pilot {
        field embedding type tensor<float>(x[2]) {
            indexing: attribute
            attribute { distance-metric: angular }
        }
    }
    rank-profile vector_rank {
        inputs { query(q) tensor<float>(x[2]) }
        first-phase { expression: closeness(field, embedding) }
    }
}
```

Ensure the content cluster declares `<document type="pilot" mode="index"/>`. Deploy the application and feed the vectors.

```bash
curl -fsS -H 'Content-Type: application/json' \
  -d '{"fields":{"embedding":{"values":[1,0]}}}' \
  http://localhost:8080/document/v1/pilot/pilot/docid/A
curl -fsS -H 'Content-Type: application/json' \
  -d '{"fields":{"embedding":{"values":[0,1]}}}' \
  http://localhost:8080/document/v1/pilot/pilot/docid/B
curl -fsS -H 'Content-Type: application/json' \
  -d '{"yql":"select * from pilot where ({targetHits:2,approximate:false}nearestNeighbor(embedding,q))","input.query(q)":[1,0],"ranking":"vector_rank","hits":1}' \
  http://localhost:8080/search/
```

**Elasticsearch:** In Kibana Dev Tools, use a fresh disposable index and an account with index and search permissions. Run these requests in order.

```http
PUT pilot_vectors
{"mappings":{"properties":{"embedding":{"type":"dense_vector","dims":2,"index":false}}}}

PUT pilot_vectors/_doc/A
{"embedding":[1,0]}

PUT pilot_vectors/_doc/B?refresh=true
{"embedding":[0,1]}

GET pilot_vectors/_search
{"size":1,"query":{"script_score":{"query":{"match_all":{}},"script":{"source":"cosineSimilarity(params.q, 'embedding') + 1.0","params":{"q":[1,0]}}}}}
```

Check the first hit ID for A. Scores are not interchangeable. Delete the pilot index and stop the local Vespa container when done. Both examples are documented only.

## What changes the decision?

| Decision | Vespa | Elasticsearch |
| --- | --- | --- |
| Ranking policy | Rank profiles bind query inputs to scoring expressions. | Script scoring lives in the query for this fixture. |
| Exact search | Disable [approximate matching](https://docs.vespa.ai/en/querying/nearest-neighbor-search-guide.html) and rank both candidates. | [Score all matches](https://www.elastic.co/docs/solutions/search/vector/knn/exact-knn) in the pilot index. |
| Schema changes | Deploy an application package. | Change mappings or rebuild an index as required. |

## Price for the same workload

**One operator, 30 days, 10,000 vectors and 1,000 exact queries.** Assume a $30 compute and $5 disk allocation for each single-node pilot. Budget **$35 each** if both fit. This excludes managed service fees, replicas and support.

## What switching involves

Export document IDs, vectors and searchable fields. Rebuild schemas and rewrite ranking expressions. Reconnect ingest and client authentication. Validate filters and top results on a shared query set. Keep both indexes current until cutover can be reversed.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Retest the fixture after changing the deployment, model or package versions.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Nearest neighbor queries and rank profiles | [Vespa](https://docs.vespa.ai/en/querying/nearest-neighbor-search-guide.html) | Vespa 8 | 2026-12-18 | Documented only |
| Local package deployment | [Vespa local guide](https://docs.vespa.ai/en/basics/deploy-an-application-local.html) | Vespa 8 | 2026-12-18 | Documented only |
| Dense vectors and exact script scoring | [Elasticsearch](https://www.elastic.co/docs/solutions/search/vector/knn/exact-knn) | Self-managed | 2026-12-18 | Documented only |
| Release history | [Vespa](https://github.com/vespa-engine/vespa/releases), [Elasticsearch](https://github.com/elastic/elasticsearch/releases) | Upstream | 2026-12-18 | Documented only |

{{faq}}
