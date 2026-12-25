---
slug: qdrant-vs-weaviate
type: comparison
group: concepts
title: "Qdrant vs Weaviate for a Filtered Search API"
description: "Compare filtered vector search on a small service that already computes embeddings. See the two APIs, hosted limits and what changes in a migration."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://qdrant.tech/documentation/quickstart/
  - https://qdrant.tech/pricing/
  - https://github.com/qdrant/qdrant/releases
  - https://docs.weaviate.io/weaviate/search/similarity
  - https://docs.weaviate.io/weaviate/installation/docker-compose
  - https://docs.weaviate.io/weaviate/manage-collections/collection-operations
  - https://docs.weaviate.io/weaviate/manage-collections/vector-config
  - https://weaviate.io/pricing
  - https://github.com/weaviate/weaviate/releases
faq:
  - q: "Do I have to use a Weaviate embedding integration?"
    a: "No. A collection can use self-provided vectors; use that configuration when replaying an existing embedding corpus."
---

Choose Qdrant if your application already sends its own embeddings and wants a collection of vectors with payload filters. Choose Weaviate if your team wants a typed object schema and expects to add its documented vectorizer integrations later. Switching probably isn’t worth it if your current API already returns the right filtered results and you are not replacing the surrounding ingestion stack.

## Do the same job: run a filtered lookup

Use vectors red `[1,0]`, blue `[0.8,0.6]`, blue `[0,1]`; query `[1,0]` for one blue result with cosine distance. Both should return the second record, `2`.

### Qdrant

Start [Qdrant locally](https://qdrant.tech/documentation/quickstart/) on loopback port 6333. Install `qdrant-client` in a virtual environment, then save and run the following in a fresh instance:

```python
from qdrant_client import QdrantClient, models as m

db = QdrantClient(url="http://127.0.0.1:6333")
db.create_collection("pilot", vectors_config=m.VectorParams(size=2, distance=m.Distance.COSINE))
db.upsert("pilot", wait=True, points=[
    m.PointStruct(id=1, vector=[1.0, 0.0], payload={"team": "red"}),
    m.PointStruct(id=2, vector=[0.8, 0.6], payload={"team": "blue"}),
    m.PointStruct(id=3, vector=[0.0, 1.0], payload={"team": "blue"}),
])
result = db.query_points("pilot", query=[1.0, 0.0], limit=1,
    query_filter=m.Filter(must=[m.FieldCondition(key="team", match=m.MatchValue(value="blue"))]))
print(result.points[0].id)
```

### Weaviate

Start a disposable [Weaviate Docker instance](https://docs.weaviate.io/weaviate/installation/docker-compose) with HTTP 8080 and gRPC 50051 on loopback. Install `weaviate-client` (Python v4), then run:

```python
import weaviate
from weaviate.classes.config import Configure, Property, DataType, Tokenization, VectorDistances
from weaviate.classes.query import Filter

with weaviate.connect_to_local() as db:
    col = db.collections.create("Pilot", properties=[
        Property(name="docId", data_type=DataType.INT),
        Property(name="team", data_type=DataType.TEXT, tokenization=Tokenization.FIELD),
    ], vector_config=Configure.Vectors.self_provided(
        vector_index_config=Configure.VectorIndex.hnsw(distance_metric=VectorDistances.COSINE)))
    for id_, team, vec in [(1, "red", [1, 0]), (2, "blue", [0.8, 0.6]), (3, "blue", [0, 1])]:
        col.data.insert({"docId": id_, "team": team}, vector=vec)
    result = col.query.near_vector(near_vector=[1, 0], limit=1,
        filters=Filter.by_property("team").equal("blue"))
    print(result.objects[0].properties["docId"])
```

The workflows are documented adaptations, not firsthand runs or benchmarks.

## What changes the decision?

| Decision | Qdrant | Weaviate |
| --- | --- | --- |
| Caller-owned embeddings | [Query vectors plus payload filters](https://qdrant.tech/documentation/quickstart/) | [near_vector plus property filters](https://docs.weaviate.io/weaviate/search/similarity) works for the same task. |
| Data contract | Points have vectors and a payload; payload field types must still be consistent with filters. | [Collections](https://docs.weaviate.io/weaviate/manage-collections/collection-operations) declare typed properties and the vectorizer configuration. |
| Hosted boundary | [Free Tier](https://qdrant.tech/pricing/) has 1 GB RAM and 4 GB disk; size a paid cluster separately. | [Flex](https://weaviate.io/pricing) has a $45/month database minimum; backups are extra. |

## Price for the same workload

**30-day pilot for one operator:** Load 10,000 three-field records and run 10,000 filtered lookups. Budget the same illustrative $20/month Linux VM per self-hosted instance, plus an assumed $2/month snapshot and no billable egress. **Qdrant: $0 OSS + $20 + $2 = $22. Weaviate: $0 OSS + $20 + $2 = $22.** No managed minimums, external vectorizer calls or paid support in this comparison. The assumed VM is a budget, not a claim it meets a latency SLO.

## What switching involves

Export stable app IDs, supplied vectors and payloads. Map Qdrant IDs to Weaviate UUIDs or store the original ID in a typed property; define tokenization and metadata types before importing. Recreate service credentials and ingestion, compare filter equality and missing values, then shadow reads and validate deletes before switching.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. Recheck the cited limits and rerun the smoke test after a release, pricing change, or hosting policy change.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Points and APIs | [Official source](https://qdrant.tech/documentation/quickstart/) | Qdrant OSS | 2026-12-18 | Documented only |
| Vector and property query | [Official source](https://docs.weaviate.io/weaviate/search/similarity) | Weaviate Python v4 | 2026-12-18 | Documented only |
| Hosted minimum and backups | [Official source](https://weaviate.io/pricing) | Weaviate Flex | 2026-12-18 | Documented only |
| Hosted cluster limits | [Official source](https://qdrant.tech/pricing/) | Qdrant Cloud Free Tier | 2026-12-18 | Documented only |

{{faq}}
