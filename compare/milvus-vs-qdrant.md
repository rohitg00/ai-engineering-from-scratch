---
slug: milvus-vs-qdrant
type: comparison
group: concepts
title: "Milvus vs Qdrant for a Local Vector Search Pilot"
description: "Compare a file-backed Milvus Lite pilot with a local Qdrant service using the same filtered query, with a plan for moving data later."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://milvus.io/docs/milvus_lite.md
  - https://milvus.io/docs/quickstart.md
  - https://github.com/milvus-io/milvus/releases
  - https://qdrant.tech/documentation/quickstart/
  - https://qdrant.tech/pricing/
  - https://github.com/qdrant/qdrant/releases
  - https://api.qdrant.tech/api-reference/points/scroll-points
faq:
  - q: "Is Milvus Lite a benchmark for a distributed Milvus cluster?"
    a: "No. It validates application inputs and query behavior, not network, replication or throughput properties of a cluster."
---

Choose Milvus Lite if an analyst needs a local Python experiment with no separate service and a documented path to import into Milvus. Choose Qdrant if multiple application processes need to exercise a shared local HTTP service from the start. Switching probably isn’t worth it if your current deployment matches your integration needs and the corpus already fits its operational limits.

## Do the same job: run a filtered lookup

Use three vectors: red `[1,0]`, blue `[0.8,0.6]`, blue `[0,1]`; return one blue result for query `[1,0]` using cosine similarity. Both should print `2`.

### Milvus Lite

In a fresh directory, follow the [Lite install instructions](https://milvus.io/docs/milvus_lite.md). Use Python 3.10 or newer and the compatible PyMilvus/Lite pair in the quickstart:

```python
from pymilvus import MilvusClient

db = MilvusClient("./pilot.db")
db.create_collection(collection_name="pilot", dimension=2, metric_type="COSINE")
db.insert(collection_name="pilot", data=[
    {"id": 1, "vector": [1.0, 0.0], "team": "red"},
    {"id": 2, "vector": [0.8, 0.6], "team": "blue"},
    {"id": 3, "vector": [0.0, 1.0], "team": "blue"},
])
result = db.search(collection_name="pilot", data=[[1.0, 0.0]],
    filter='team == "blue"', limit=1)
print(result[0][0]["id"])
```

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

The Milvus Lite script ran in a fresh directory and printed `2`. The Qdrant side is documented only. Neither path was benchmarked.

## What changes the decision?

| Decision | Milvus | Qdrant |
| --- | --- | --- |
| Deployment | [Lite opens local storage](https://milvus.io/docs/milvus_lite.md) through PyMilvus; use a server for shared access. | [Local Docker quickstart](https://qdrant.tech/documentation/quickstart/) exposes HTTP and gRPC; secure a shared deployment. |
| Filter surface | [Milvus Lite](https://milvus.io/docs/milvus_lite.md) uses an expression string. | [Qdrant](https://qdrant.tech/documentation/quickstart/) takes structured filter conditions. |
| Portability | [Lite dump](https://milvus.io/docs/milvus_lite.md) exports BulkWriter JSON for Milvus; Lite 3.x cannot directly open old Lite 2.x storage. | Use the [scroll API](https://api.qdrant.tech/api-reference/points/scroll-points) to page through payloads and request vectors for a neutral export. |

## Price for the same workload

**30 days, one developer, 10,000 precomputed vectors and 10,000 searches on an existing workstation:** Milvus Lite $0 package fee + $0 incremental hosting = **$0**; Qdrant OSS $0 package fee + $0 incremental hosting = **$0**. No subscription minimum, usage overages, support or GPU expected. This excludes electricity and staff time; a shared or managed server is a different deployment and is not priced here.

## What switching involves

Export IDs, vectors and payloads, not native files. Rebuild indexes and rewrite query filters and connection config. Keep the old local database or collection until a replay verifies exact-match filters, missing attributes, deletes, dimensions and top-k overlap. A successful Lite import does not exercise a production Milvus cluster's failure modes.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. Recheck the cited limits and rerun the smoke test after a release, pricing change, or hosting policy change.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Embedded storage, query and export | [Official source](https://milvus.io/docs/milvus_lite.md) | Milvus Lite 3.x | 2026-12-18 | Documented only |
| Local filter returned ID 2 | [Local setup](https://milvus.io/docs/milvus_lite.md) | pymilvus 3.0.4; milvus-lite 3.2.2 | 2026-12-18 | Tested firsthand; fresh local directory |
| Shared-service request and limits outside local pilot | [Official source](https://qdrant.tech/documentation/quickstart/) | Qdrant OSS | 2026-12-18 | Documented only |
| Portable extraction | [Official source](https://api.qdrant.tech/api-reference/points/scroll-points) | Qdrant scroll API | 2026-12-18 | Documented only |

{{faq}}
