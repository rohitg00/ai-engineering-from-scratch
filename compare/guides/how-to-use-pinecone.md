---
slug: how-to-use-pinecone
type: guide
group: retrieval
title: "How to Use Pinecone Serverless Vector Search"
description: "Install the Pinecone Python SDK, create a managed dense vector index, upsert documents into a namespace, and run top-k similarity search."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://docs.pinecone.io/guides/get-started/quickstart
  - https://github.com/pinecone-io/python-sdk
faq:
  - q: "Why should I group records into Pinecone namespaces?"
    a: "Namespaces partition vectors inside one index by tenant, environment, or document set. Querying one namespace avoids scanning unrelated vectors and keeps multi-tenant isolation clean."
  - q: "Does Pinecone require me to manage servers or shards?"
    a: "No. Managed serverless indexes scale storage and read/write units automatically, billing by read units, write units, and stored gigabytes."
  - q: "Can Pinecone run asynchronous queries in Python web services?"
    a: "Yes. Use async with AsyncPinecone() as pc:, obtain the handle with index = await pc.index(...), and wrap queries in async with index: so both connection pools close cleanly."
  - q: "When should I choose Pinecone over a local vector library like FAISS?"
    a: "Choose Pinecone when you want a managed cloud service with persistence, namespaces, metadata filtering, and zero cluster operations. Choose FAISS when you want in-memory search inside a single Python process."
---

Use Pinecone when you want a fully managed serverless vector database with namespace isolation, metadata filtering, and zero infrastructure maintenance. If you need in-memory similarity search inside one Python process with no external network calls, compare [FAISS](/how-to/use-faiss).

## 1. Install the Pinecone Python SDK

Install `pinecone` in your Python environment. Export `PINECONE_API_KEY` in your shell before running the script so credentials stay out of source code.

```bash
pip install pinecone
```

The current Python SDK provides both synchronous (`Pinecone`) and asynchronous (`AsyncPinecone`) clients.

## 2. Create a managed index and upsert documents

Instantiate `Pinecone()` (which reads `PINECONE_API_KEY` from the environment), create an index with a dense vector schema, and upsert documents into a namespace.

```python
from pinecone import Pinecone

pc = Pinecone()

if not pc.indexes.exists("policy-search"):
    pc.indexes.create(
        name="policy-search",
        schema={
            "fields": {
                "embedding": {
                    "type": "dense_vector",
                    "dimension": 3,
                    "metric": "cosine",
                }
            }
        },
        deployment={"deployment_type": "managed", "cloud": "aws", "region": "us-east-1"},
    )

index = pc.index("policy-search")
index.documents.upsert(
    namespace="refund-policies",
    documents=[
        {
            "_id": "monthly",
            "embedding": [0.1, 0.8, 0.2],
            "plan": "monthly",
            "text": "Monthly plans allow refunds within 14 days.",
        },
        {
            "_id": "annual",
            "embedding": [0.2, 0.7, 0.3],
            "plan": "annual",
            "text": "Annual plans allow refunds within 30 days.",
        },
    ],
)
```

Each document requires a unique `_id`. Every other key is either a schema-declared vector field or filterable metadata.

## 3. Run a top-k dense vector search

Query the namespace using `DenseVectorQuery` and request only the fields your application needs with `include_fields`.

```python
from pinecone import DenseVectorQuery, Pinecone

pc = Pinecone()
index = pc.index("policy-search")

results = index.documents.search(
    namespace="refund-policies",
    top_k=2,
    score_by=[DenseVectorQuery(field="embedding", values=[0.1, 0.8, 0.2])],
    include_fields=["plan", "text"],
)

for doc in results.matches:
    print(doc.id, round(doc.score, 4), doc.text)
```

Pinecone applies document upserts asynchronously, so wait briefly or retry with a short backoff if you search immediately after ingesting new records.

For async frameworks such as FastAPI, open both context managers: `async with AsyncPinecone() as pc:`, then `index = await pc.index("policy-search")`, then `async with index:` around `await index.documents.search(...)`.

## 4. Plan namespaces and retrieval hygiene

| Concern | Recommended practice | Why it matters |
|---|---|---|
| Tenant isolation | Derive one namespace per authenticated tenant on the server | A project key can access any namespace unless your app enforces tenant scoping |
| Payload size | Store chunk IDs and short metadata, not huge blobs | Keeps index storage and response latency low |
| Async web servers | Use `AsyncPinecone` with `async with` | Avoids blocking the event loop on network I/O |
| Quality checks | Track Recall@k on a small golden query set | Verifies chunking and embedding choices early |

Verify your document splits in [how to chunk documents for RAG](/how-to/chunk-documents-for-rag) and test retrieval accuracy in [how to evaluate RAG](/how-to/evaluate-rag). Study vector search foundations in the [embeddings lesson](/learn/llm-engineering/embeddings) and the [RAG lesson](/learn/llm-engineering/rag).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install pinecone`, `Pinecone()`, `PINECONE_API_KEY` env default | `pinecone-io/python-sdk` README | Current SDK | 2026-12-18 | Documented only |
| `pc.indexes.create()`, `index.documents.upsert()`, `DenseVectorQuery` | `pinecone-io/python-sdk` README | Current SDK | 2026-12-18 | Documented only |
| `AsyncPinecone` context manager and `index.documents.search()` | `pinecone-io/python-sdk` README | Current SDK | 2026-12-18 | Documented only |
| Managed serverless cloud deployment and namespace partitioning | Pinecone Quickstart | Current docs | 2026-12-18 | Documented only |

{{faq}}
