---
slug: how-to-use-qdrant
type: guide
group: retrieval
title: "How to Use Qdrant for Vector Search in Python"
description: "Run Qdrant locally with Docker or in-memory Python, create a collection, upsert vectors with payloads, filter queries and check production limits."
updated: 2026-12-18
lessons:
  - phases/05-nlp-foundations-to-advanced/14-information-retrieval-search
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://qdrant.tech/documentation/quickstart/
  - https://qdrant.tech/documentation/tutorials-develop/hybrid-search-fastembed/
  - https://github.com/qdrant/qdrant-client
faq:
  - q: "Can I test Qdrant without running Docker?"
    a: "Yes. The Python client supports a local mode with QdrantClient(':memory:') or QdrantClient(path='path/to/db'). Switch to a server URL when you need concurrent clients or production scale."
  - q: "Which ports does a local Qdrant server expose?"
    a: "By default Qdrant serves the REST API and web dashboard on port 6333 and the gRPC API on port 6334. Open http://localhost:6333/dashboard to inspect collections."
  - q: "Why are payloads missing from my query_points results?"
    a: "Set with_payload=True when you need stored metadata back. The quickstart example passes with_payload=False, which omits payload fields from each returned point."
  - q: "When should I pick Qdrant over pgvector?"
    a: "Pick Qdrant when you want a dedicated vector engine with built-in hybrid prefetch fusion and payload filtering. Stay on pgvector if your team already runs PostgreSQL and needs relational joins."
---

Use Qdrant when your RAG system needs fast filtered vector search or hybrid dense and sparse retrieval in a dedicated engine. If you only have a few thousand passages or already store documents in PostgreSQL, start with an in-memory scan or [pgvector](/how-to/use-pgvector) instead.

## 1. Install the client and start Qdrant

Install the Python SDK in your environment. You can run Qdrant in memory for tests or start a local Docker container for persistent multi-client work.

```bash
pip install qdrant-client
docker pull qdrant/qdrant
docker run -p 127.0.0.1:6333:6333 -p 127.0.0.1:6334:6334 \
  -v "$(pwd)/qdrant_storage:/qdrant/storage:z" \
  qdrant/qdrant
```

The container binds to `127.0.0.1` and mounts `./qdrant_storage` to `/qdrant/storage` so collections stay local and survive restarts. Port 6333 serves REST and the web dashboard at `http://localhost:6333/dashboard`. Port 6334 serves gRPC.

## 2. Create a collection and upsert points

Connect with `QdrantClient`. For quick tests without Docker, pass `":memory:"` or a local folder path. Define the vector size and distance metric once when creating the collection.

```python
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams

client = QdrantClient(url="http://localhost:6333")

client.create_collection(
    collection_name="policies",
    vectors_config=VectorParams(size=4, distance=Distance.COSINE),
)

client.upsert(
    collection_name="policies",
    wait=True,
    points=[
        PointStruct(
            id=1,
            vector=[0.10, 0.85, 0.20, 0.15],
            payload={"plan": "monthly", "text": "Monthly plans allow refunds within 14 days."},
        ),
        PointStruct(
            id=2,
            vector=[0.12, 0.82, 0.25, 0.18],
            payload={"plan": "annual", "text": "Annual plans allow refunds within 30 days."},
        ),
    ],
)
```

Pass `wait=True` during ingestion tests so the write completes before your next query runs. Every point carries a unique ID, a vector, and an optional JSON payload for filtering and citations.

## 3. Run filtered vector search with query_points

Use `query_points` with a payload filter so metadata rules narrow candidates before ranking. Always check both the returned score and the payload text.

```python
from qdrant_client.models import FieldCondition, Filter, MatchValue

hits = client.query_points(
    collection_name="policies",
    query=[0.11, 0.84, 0.22, 0.16],
    query_filter=Filter(
        must=[FieldCondition(key="plan", match=MatchValue(value="monthly"))]
    ),
    with_payload=True,
    limit=3,
).points

for point in hits:
    print(point.id, round(point.score, 4), point.payload["text"])
```

Qdrant also supports hybrid search by pairing named dense and sparse vectors with `prefetch` stages and a fusion step inside `query_points`. Use that pattern when exact error codes or product names matter alongside semantic similarity. See [BM25 vs vector search](/compare/bm25-vs-vector-search) to decide when lexical matching helps.

## 4. Check common defects before production

| Symptom | Cause | What to check |
|---|---|---|
| Dimension error on upsert | Vector length mismatches collection config | Verify `VectorParams(size=...)` matches your embedding model output |
| Empty payload in results | Default or disabled payload return | Pass `with_payload=True` in `query_points` |
| Stale read right after write | Asynchronous indexing still running | Pass `wait=True` on test upserts or poll operation status |
| Slow filtered queries | Missing payload index on filter field | Add a payload index for fields used in `Filter` conditions |

Pair Qdrant with a labeled retrieval test set before tuning index parameters. Follow [how to evaluate RAG](/how-to/evaluate-rag) to measure recall@k separately from generation. The [information retrieval lesson](/learn/nlp-foundations-to-advanced/information-retrieval-search) and [advanced RAG lesson](/learn/llm-engineering/advanced-rag) explain the math behind ranking and hybrid fusion.

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| Docker run command, ports 6333 and 6334, dashboard URL | Qdrant Local Quickstart | Current docs | 2026-12-18 | Documented only |
| `QdrantClient`, `create_collection`, `upsert`, `query_points` | Qdrant Local Quickstart | Current docs | 2026-12-18 | Documented only |
| Local mode `:memory:` and `path` in Python client | `qdrant/qdrant-client` README | Current docs | 2026-12-18 | Documented only |
| Hybrid search uses `query_points` with `prefetch` fusion | Qdrant Hybrid Search Tutorial | Current docs | 2026-12-18 | Documented only |

{{faq}}
