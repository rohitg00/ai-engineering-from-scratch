---
slug: how-to-use-weaviate
type: guide
group: retrieval
title: "How to Use Weaviate for Hybrid Vector Search"
description: "Run Weaviate locally in Docker, install weaviate-client v4, create a collection, insert vectors and run BM25 plus vector hybrid queries."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
  - phases/05-nlp-foundations-to-advanced/14-information-retrieval-search
sources:
  - https://docs.weaviate.io/weaviate/quickstart/local
  - https://docs.weaviate.io/weaviate/search/hybrid
  - https://docs.weaviate.io/weaviate/client-libraries/python
faq:
  - q: "What does alpha control in a Weaviate hybrid query?"
    a: "alpha weights keyword (BM25) versus dense vector scores. An alpha of 0 runs pure BM25, 1 runs pure vector search, and 0.5 blends both equally."
  - q: "Which Python client version should I use with Weaviate?"
    a: "Use weaviate-client v4 with weaviate.connect_to_local() or connect_to_weaviate_cloud(). Always close the client or use a with block to release gRPC connections."
  - q: "Can I supply my own embeddings to Weaviate instead of using a vectorizer module?"
    a: "Yes. Create a collection with Configure.Vectors.self_provided() and pass your own vectors during insert and query."
  - q: "When should I choose Weaviate over an embedded store like LanceDB?"
    a: "Choose Weaviate when you want built-in BM25 plus vector hybrid search, multi-tenant isolation, and a managed or self-hosted server API."
---

Use Weaviate when your RAG application needs built-in BM25 keyword and dense vector hybrid search behind a dedicated server API. If you want an embedded file-based store with no server process, compare [LanceDB](/how-to/use-lancedb) first.

## 1. Start a local Weaviate container and install the client

Bind the local Docker container to `127.0.0.1` so ports `8080` (HTTP) and `50051` (gRPC) stay reachable only from your machine during development. Then install `weaviate-client` in Python.

```bash
docker run -d --name weaviate \
  -p 127.0.0.1:8080:8080 \
  -p 127.0.0.1:50051:50051 \
  -e AUTHENTICATION_ANONYMOUS_ACCESS_ENABLED=true \
  -e PERSISTENCE_DATA_PATH=/var/lib/weaviate \
  cr.weaviate.io/semitechnologies/weaviate:1.30.0

pip install -U weaviate-client
```

Before deploying Weaviate on a shared network, disable anonymous access, configure API-key or OIDC authentication, and place a TLS-terminating proxy ahead of it.

## 2. Create a collection and insert objects with vectors

Connect with `weaviate.connect_to_local()` inside a context manager so the client closes gRPC sockets cleanly on exit. Pass `Configure.Vectors.self_provided()` when your application computes embeddings itself.

```python
import weaviate
from weaviate.classes.config import Configure, DataType, Property

with weaviate.connect_to_local() as client:
    if client.collections.exists("PolicyChunk"):
        client.collections.delete("PolicyChunk")

    policies = client.collections.create(
        name="PolicyChunk",
        vector_config=Configure.Vectors.self_provided(),
        properties=[
            Property(name="plan", data_type=DataType.TEXT),
            Property(name="body", data_type=DataType.TEXT),
        ],
    )

    policies.data.insert(
        properties={"plan": "monthly", "body": "Monthly plans allow refunds within 14 days."},
        vector=[0.1, 0.8, 0.2],
    )
    policies.data.insert(
        properties={"plan": "annual", "body": "Annual plans allow refunds within 30 days."},
        vector=[0.2, 0.7, 0.3],
    )
```

For bulk loads, use `policies.batch.dynamic()` inside the active client context instead of single-object inserts to stream objects over gRPC.

## 3. Run a hybrid BM25 plus vector query

Call `policies.query.hybrid()` with both the text query (for BM25) and the query vector (for dense similarity). Add a metadata filter with `Filter.by_property()`.

```python
import weaviate
from weaviate.classes.query import Filter

with weaviate.connect_to_local() as client:
    policies = client.collections.get("PolicyChunk")
    response = policies.query.hybrid(
        query="monthly refund window",
        vector=[0.1, 0.8, 0.2],
        alpha=0.5,
        filters=Filter.by_property("plan").equal("monthly"),
        limit=2,
    )
    for obj in response.objects:
        print(obj.properties["plan"], obj.properties["body"])
```

Tune `alpha` on a real evaluation set rather than guessing. Start at `0.5` and test `0.25` (keyword-leaning) and `0.75` (semantic-leaning) against recall.

## 4. Check common Weaviate production settings

| Concern | Recommended practice | Why it matters |
|---|---|---|
| Connection lifecycle | Always wrap `connect_to_local()` in `with` | Prevents leaked gRPC channels |
| Hybrid fusion | Pick `RELATIVE_SCORE` or `RANKED` explicitly | Keeps score scaling predictable across queries |
| Multi-tenancy | Enable tenant isolation per customer | Separates customer data without one collection per user |
| Network security | Disable anonymous access and add TLS | Keeps unauthenticated peers off ports `8080` and `50051` |

Compare retrieval tradeoffs in [BM25 vs vector search](/compare/bm25-vs-vector-search) and measure ranking quality with [how to evaluate RAG](/how-to/evaluate-rag). Build hybrid retrieval from scratch in the [advanced RAG lesson](/learn/llm-engineering/advanced-rag) and the [information retrieval lesson](/learn/nlp-foundations-to-advanced/information-retrieval-search).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `weaviate-client` v4, `connect_to_local()`, context manager usage | Weaviate Python Client docs | v4 client docs | 2026-12-18 | Documented only |
| Local Docker ports `8080` (HTTP) and `50051` (gRPC) | Weaviate Local Quickstart | Current docs | 2026-12-18 | Documented only |
| `Configure.Vectors.self_provided()` and collection properties | Weaviate Python Client docs | v4 client docs | 2026-12-18 | Documented only |
| `query.hybrid(query=..., vector=..., alpha=0.5)` and `Filter` | Weaviate Hybrid Search docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
