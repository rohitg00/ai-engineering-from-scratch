---
slug: pinecone-vs-turbopuffer
type: comparison
group: concepts
title: "Pinecone vs turbopuffer for a Small Vector Index"
description: "Compare two managed vector services for a small filtered-retrieval workload with the same data and monthly usage."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://www.pinecone.io/pricing/
  - https://docs.pinecone.io/reference/api/2026-10/data-plane/query
  - https://docs.pinecone.io/reference/api/2026-10/data-plane/upsert
  - https://docs.pinecone.io/release-notes/2026
  - https://turbopuffer.com/pricing
  - https://turbopuffer.com/docs/quickstart
  - https://turbopuffer.com/docs/query
  - https://turbopuffer.com/docs/changelog
faq:
  - q: "Does a namespace make filters unnecessary?"
    a: "Use a namespace to choose the data partition. Use a filter to restrict which records inside it can match."
---

Choose Pinecone if a one-region prototype fits Starter and you want no monthly minimum. Choose turbopuffer if you need its namespace-level query API for vectors and text and can budget its Launch minimum. Switching probably is not worth it if your index fits its plan and you have no unmet retrieval requirement.

## Do the same job: search inside a namespace

Store three vectors: ID 1 is red at `[1,0]`, ID 2 is blue at `[0.8,0.6]`, and ID 3 is blue at `[0,1]`. Search with `[1,0]`, restrict to blue, and expect ID 2 at rank one.

**Pinecone:** Create a two-dimensional cosine index. Set `PINECONE_INDEX_HOST` and `PINECONE_API_KEY`. Run the upsert, wait for it to become queryable, then run the query.

```bash
curl -fsS "https://$PINECONE_INDEX_HOST/vectors/upsert" \
  -H "Api-Key: $PINECONE_API_KEY" -H 'X-Pinecone-Api-Version: 2026-10' \
  -H 'Content-Type: application/json' \
  -d '{"namespace":"pilot","vectors":[{"id":"1","values":[1,0],"metadata":{"team":"red"}},{"id":"2","values":[0.8,0.6],"metadata":{"team":"blue"}},{"id":"3","values":[0,1],"metadata":{"team":"blue"}}]}'
curl -fsS "https://$PINECONE_INDEX_HOST/query" \
  -H "Api-Key: $PINECONE_API_KEY" -H 'X-Pinecone-Api-Version: 2026-10' \
  -H 'Content-Type: application/json' \
  -d '{"namespace":"pilot","vector":[1,0],"topK":1,"filter":{"team":{"$eq":"blue"}}}'
```

Read `matches[0].id`.

**turbopuffer:** Install `turbopuffer`. Set `TURBOPUFFER_API_KEY` and `TPUF_REGION` to the key and region from your account. Use a fresh namespace in that region.

```python
import os
from turbopuffer import Turbopuffer

client = Turbopuffer(region=os.environ["TPUF_REGION"])
ns = client.namespace("pilot")
ns.write(upsert_rows=[
    {"id": 1, "vector": [1, 0], "team": "red"},
    {"id": 2, "vector": [.8, .6], "team": "blue"},
    {"id": 3, "vector": [0, 1], "team": "blue"},
], distance_metric="cosine_distance")
print(ns.query(rank_by=("vector", "ANN", [1, 0]),
               filters=("team", "Eq", "blue"), limit=1).rows[0].id)
```

These are documented walkthroughs. Neither hosted endpoint was called.

## What changes the decision?

| Decision | Pinecone | turbopuffer |
| --- | --- | --- |
| Data layout | Index fixes vector dimension and metric. Queries target one namespace. | Namespace is created on first write. [Query API](https://turbopuffer.com/docs/query) ranks records inside it. |
| Filter | [Vector query](https://docs.pinecone.io/reference/api/2026-10/data-plane/query) accepts a metadata predicate. | [Query API](https://turbopuffer.com/docs/query) accepts an attribute filter and a vector or text ranking expression. |
| Billing floor | [Starter](https://www.pinecone.io/pricing/) includes 2 GB storage, 1M read units and 2M write units per month. Usage is capped. | [Launch](https://turbopuffer.com/pricing) has a $16 monthly usage minimum. Query billing uses namespace bytes and returned bytes, with a minimum query size. |

## Price for the same workload

**30 days, one operator, 100 MB logical data, 100 MB batched writes and 10,000 top-one queries.**

Assume one namespace, 100 write batches, at most 1 KB returned per request, and no paid embeddings or support. Pinecone uses about 2,500 read units at the minimum and about 100,000 write units before request-floor effects. Budget **$0 on Starter**, within allowances. On turbopuffer Launch, 10,000 queries at the 1.28 GB floor scan about 0.013 PB. Storage and writes at its listed upper rates add under $1, so budget **$16**. Above the minimum, turbopuffer bills actual usage. Check region availability and meter rounding before committing.

## What switching involves

Export IDs, raw embeddings and filter attributes from the source of truth. Rebuild namespaces and translate predicates. Reconnect ingest, delete and query calls. Compare filtered recall, freshness and billing meters on a replay before moving traffic.

## Research and verification

Prepared by the AI Engineering from Scratch team. Facts checked December 18, 2026. Recheck linked docs and rerun the fixture after upgrades.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Vector query and upsert | [Pinecone API](https://docs.pinecone.io/reference/api/2026-10/data-plane/query) | REST 2026-10 | 2026-12-18 | Documented only |
| Namespace ranking and filtering | [turbopuffer API](https://turbopuffer.com/docs/query) | v2 | 2026-12-18 | Documented only |
| Allowances and minimum | [Pinecone](https://www.pinecone.io/pricing/), [turbopuffer](https://turbopuffer.com/pricing) | Starter, Launch | 2026-12-18 | Documented only |

{{faq}}
