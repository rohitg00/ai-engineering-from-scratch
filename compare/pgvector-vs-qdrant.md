---
slug: pgvector-vs-qdrant
type: comparison
group: concepts
title: "pgvector vs Qdrant for Tenant-Filtered Retrieval"
description: "Choose between vector search inside Postgres and a dedicated Qdrant service for tenant-filtered retrieval."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://github.com/pgvector/pgvector
  - https://github.com/pgvector/pgvector/releases
  - https://qdrant.tech/documentation/search/search/
  - https://qdrant.tech/documentation/concepts/payload/
  - https://github.com/qdrant/qdrant/releases
  - https://github.com/qdrant/qdrant-client
faq:
  - q: "Can I keep Postgres as the source of truth with Qdrant?"
    a: "Yes. Store canonical rows in Postgres and synchronize IDs, vectors and filter fields to Qdrant."
---

Choose pgvector if the tenant check and document read need the same Postgres transaction. Choose Qdrant if your team needs to operate the vector index independently and can handle delayed synchronization. Switching probably is not worth it if your current search meets recall, isolation and recovery goals.

## Do the same job: return one tenant-filtered match

Store three vectors: ID 1 is red at `[1,0]`, ID 2 is blue at `[0.8,0.6]`, and ID 3 is blue at `[0,1]`. Search with `[1,0]`, restrict to blue, and expect ID 2 at rank one. Use cosine distance. In a scratch Postgres database with pgvector installed, run:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TEMP TABLE pilot (id int, team text, embedding vector(2));
INSERT INTO pilot VALUES (1,'red','[1,0]'),(2,'blue','[0.8,0.6]'),(3,'blue','[0,1]');
SELECT id FROM pilot WHERE team = 'blue' ORDER BY embedding <=> '[1,0]' LIMIT 1;
```

Install `qdrant-client` and run the same query in embedded local mode. Use a Qdrant service URL in production instead of `:memory:`.

```python
from qdrant_client import QdrantClient, models as m

client = QdrantClient(":memory:")
client.create_collection("pilot", vectors_config=m.VectorParams(size=2, distance=m.Distance.COSINE))
client.upsert("pilot", points=[
    m.PointStruct(id=i, vector=v, payload={"team": team})
    for i, team, v in [(1, "red", [1., 0.]), (2, "blue", [.8, .6]), (3, "blue", [0., 1.])]
])
result = client.query_points(
    "pilot", query=[1., 0.], limit=1,
    query_filter=m.Filter(must=[m.FieldCondition(key="team", match=m.MatchValue(value="blue"))]),
)
print(result.points[0].id)
```

The Postgres steps are documented only. The Qdrant local fixture printed `2`. It does not test service persistence, networking or recovery.

## What changes the decision?

| Decision | pgvector | Qdrant |
| --- | --- | --- |
| Filter scope | [SQL predicates and joins](https://github.com/pgvector/pgvector#filtering) can use canonical relational rows. | [Payload filters](https://qdrant.tech/documentation/concepts/payload/) require relevant fields in Qdrant. |
| Exact and approximate modes | Exact without an approximate index. HNSW and IVFFlat are optional. | [Query API](https://qdrant.tech/documentation/search/search/) supports an exact search parameter and approximate search. |
| Recovery boundary | Back up vectors and metadata with Postgres. | Back up Qdrant separately or rebuild from canonical records. |

## Price for the same workload

**30 days, one operator, 100,000 vectors and 10,000 queries.** Assume one $24 VM and $4 backup storage for either isolated self-hosted pilot. Both total **$28**, with no software fee or support contract. This does not price a production replica or the incremental cost on an existing database.

## What switching involves

Export IDs, embeddings and tenant fields. Rebuild the index and map SQL conditions to payload filters, or restore typed columns when moving back. Reconnect writes and deletes. Replay authorized and forbidden tenant queries, compare recall against exact search, and test restore before moving traffic.

## Research and verification

Prepared by the AI Engineering from Scratch team. Facts checked December 18, 2026. Recheck linked docs and rerun the fixture after upgrades.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Cosine operator and filter behavior | [pgvector](https://github.com/pgvector/pgvector) | Self-hosted | 2026-12-18 | Documented only |
| Vector query and filter | [Qdrant](https://qdrant.tech/documentation/search/search/) | Python client 1.20.1 | 2026-12-18 | Firsthand in local mode |

{{faq}}
