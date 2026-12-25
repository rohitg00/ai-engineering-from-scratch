---
slug: how-to-use-chroma
type: guide
group: retrieval
title: "How to Use Chroma for Local Vector Search"
description: "Install Chroma in Python, persist collections to disk with PersistentClient, upsert documents, run semantic queries and move to server mode."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag
sources:
  - https://docs.trychroma.com/docs/overview/getting-started
  - https://docs.trychroma.com/docs/run-chroma/clients?lang=python
  - https://docs.trychroma.com/reference/python/client
  - https://github.com/chroma-core/chroma/blob/main/chromadb/__init__.py
faq:
  - q: "Does Chroma embed my text automatically?"
    a: "Yes. When you pass documents to add or upsert without precomputed embeddings, Chroma runs its default embedding function. You can pass your own embedding function or vectors when needed."
  - q: "Why did my Chroma data disappear after my script exited?"
    a: "chromadb.Client() runs an in-memory instance that discards data on exit. Use chromadb.PersistentClient(path='./chroma-db') to save collections on disk."
  - q: "Should I use PersistentClient in production?"
    a: "Chroma's Python client reference states that PersistentClient is intended for local development and testing. For production workloads, run a server-backed Chroma instance."
  - q: "What is the difference between add and upsert in Chroma?"
    a: "add inserts new document IDs and fails or skips on duplicates. upsert inserts new IDs and updates existing ones, making repeated indexing scripts safe to rerun."
---

Use Chroma when you want to prototype a RAG pipeline in Python with zero external services and automatic default embeddings. Move to a client-server Chroma deployment, [Qdrant](/how-to/use-qdrant), or [pgvector](/how-to/use-pgvector) once multiple processes or production traffic need shared access.

## 1. Install Chroma

Install the `chromadb` package with `pip` or `uv`.

```bash
pip install chromadb
```

If you plan to run a separate local Chroma server from Node.js, you can also install `chromadb` with npm and launch it with `npx chroma run --path ./getting-started`.

## 2. Create a persistent collection and upsert documents

Use `PersistentClient` instead of the ephemeral `Client()` so your index stays on disk between runs. Call `get_or_create_collection` and `upsert` so rerunning the script stays idempotent.

```python
import chromadb

client = chromadb.PersistentClient(path="./chroma_data")
collection = client.get_or_create_collection(name="refund_policies")

collection.upsert(
    ids=["monthly", "annual", "export"],
    documents=[
        "Monthly plans allow refunds within 14 days.",
        "Annual plans allow refunds within 30 days.",
        "Data exports expire after 7 days.",
    ],
    metadatas=[
        {"plan": "monthly"},
        {"plan": "annual"},
        {"plan": "all"},
    ],
)
```

Every document requires a unique string ID. If you omit `path` in `PersistentClient()`, Chroma stores files in `./chroma` in the current directory.

## 3. Query with text and metadata filters

Pass `query_texts` to embed the question with the collection's embedding function and return the closest `n_results` passages. Without `n_results`, Chroma returns up to 10 matches.

```python
results = collection.query(
    query_texts=["How long do monthly subscribers have for a refund?"],
    n_results=2,
    where={"plan": "monthly"},
)

for doc_id, doc, dist in zip(
    results["ids"][0],
    results["documents"][0],
    results["distances"][0],
):
    print(doc_id, round(dist, 4), doc)
```

Notice that `results["documents"]` is a list of lists because `query_texts` accepts multiple queries in one call. Index `[0]` reads the matches for the first query.

## 4. Know the client modes before scaling

| Mode | Python call | Best for | Persistence |
|---|---|---|---|
| Ephemeral | `chromadb.Client()` | Unit tests and quick notebooks | None, lost on exit |
| Local persistent | `chromadb.PersistentClient(path=...)` | Single-process local development | Local folder on disk |
| Server-backed | `npx chroma run --path ...` plus HTTP client | Shared services and production | Server storage |

Avoid calling `client.reset()` outside disposable test setups because it deletes all stored collections permanently. Before tuning retrieval, verify your [chunking boundaries](/how-to/chunk-documents-for-rag) and measure recall with [how to evaluate RAG](/how-to/evaluate-rag). Build the underlying pipeline by hand in the [RAG lesson](/learn/llm-engineering/rag) and [chunking strategies lesson](/learn/nlp-foundations-to-advanced/chunking-strategies-rag).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install chromadb`, `get_or_create_collection`, `upsert`, `query` | Chroma Getting Started | Current docs | 2026-12-18 | Documented only |
| `PersistentClient` default path `./chroma` | `chroma-core/chroma` `chromadb/__init__.py` | `main` source | 2026-12-18 | Documented only |
| `heartbeat()` and `reset()` client methods | Chroma Clients (Python) | Current docs | 2026-12-18 | Documented only |
| `PersistentClient` for local dev, server-backed for production | Chroma Python Client Reference | Current docs | 2026-12-18 | Documented only |
| `npx chroma run --path ./getting-started` server command | Chroma Getting Started | Current docs | 2026-12-18 | Documented only |

{{faq}}
