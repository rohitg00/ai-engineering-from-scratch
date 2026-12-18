---
slug: how-to-use-lancedb
type: guide
group: retrieval
title: "How to Use LanceDB for Embedded Vector Search"
description: "Install LanceDB in Python, create a local Lance table, run vector and SQL-filtered queries, and add an index when collections grow."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag
sources:
  - https://docs.lancedb.com/quickstart
  - https://docs.lancedb.com/tables
  - https://docs.lancedb.com/indexing/vector-index
faq:
  - q: "Does LanceDB require a separate database server?"
    a: "No. Embedded LanceDB reads and writes Lance files directly on local disk or object storage such as S3, GCS, or Azure Blob Storage without running a server daemon."
  - q: "When do I need to build a vector index in LanceDB?"
    a: "LanceDB runs exact brute-force scans by default. Add an IVF-PQ or IVF-HNSW index only after dataset size exceeds roughly 50,000 rows or query latency crosses your target."
  - q: "Can LanceDB filter results with SQL predicates alongside vector search?"
    a: "Yes. Pass a SQL expression to .where() on a query. LanceDB applies prefiltering before vector search by default, or you can pass prefilter=False to filter after scoring."
  - q: "When should I pick LanceDB over a client-server vector database?"
    a: "Pick LanceDB when you want zero-ops embedded storage, multimodal binary columns, or direct S3 backing. Pick a dedicated server database when many writers mutate the same index at high concurrency."
---

Use LanceDB when you want persistent vector, full-text, and metadata search on local files or object storage with no database server. Move to a client-server vector database such as [Weaviate](/how-to/use-weaviate) or [Milvus](/how-to/use-milvus) when many concurrent services need low-latency transactional writes.

## 1. Install LanceDB

Install the `lancedb` Python package in a virtual environment.

```bash
pip install lancedb
```

LanceDB stores data in the open Apache Arrow-backed Lance columnar format, so tables interoperate directly with PyArrow and Pandas DataFrames.

## 2. Connect to a folder and create a table

Call `lancedb.connect()` with a local directory path. Pass a list of dictionaries containing a `vector` field and metadata columns to `create_table()`.

```python
import lancedb

db = lancedb.connect("./lancedb_data")

rows = [
    {
        "id": "monthly",
        "plan": "monthly",
        "text": "Monthly plans allow refunds within 14 days.",
        "vector": [0.1, 0.8, 0.2],
    },
    {
        "id": "annual",
        "plan": "annual",
        "text": "Annual plans allow refunds within 30 days.",
        "vector": [0.2, 0.7, 0.3],
    },
]

table = db.create_table("refund_policies", data=rows, mode="overwrite")
```

Passing `mode="overwrite"` makes local prototyping scripts repeatable. In production ingestion jobs, open an existing table with `db.open_table("refund_policies")` and append rows with `table.add(...)` or `table.merge_insert(...)`.

## 3. Run a filtered vector search

Call `table.search()` with a query vector, filter metadata with `.where()`, and limit the result count with `.limit()`.

```python
hits = (
    table.search([0.1, 0.8, 0.2])
    .where("plan = 'monthly'", prefilter=True)
    .limit(2)
    .to_list()
)

for hit in hits:
    print(hit["id"], round(hit["_distance"], 4), hit["text"])
```

`prefilter=True` (the default) applies the SQL predicate before vector scoring. `.limit(2)` caps results at two matching rows (one in this two-row sample).

## 4. Plan indexing and storage as data grows

| Stage | Recommended setup | Why it matters |
|---|---|---|
| Under 50,000 rows | Exact scan (no index) | Gives 100% recall with millisecond latency |
| Large collections | `table.create_index(...)` (IVF-PQ or IVF-HNSW) | Cuts latency on millions of vectors |
| Lexical + semantic retrieval | Full-text index plus hybrid reranking | Matches exact error codes and product SKUs |
| Multi-machine reads | Point `lancedb.connect()` at an S3 or GCS URI | Shares read-heavy datasets without a server |

Before tuning vector indexes, verify your splits in [how to chunk documents for RAG](/how-to/chunk-documents-for-rag) and test [how to evaluate RAG](/how-to/evaluate-rag). Study the retrieval math in the [embeddings lesson](/learn/llm-engineering/embeddings) and the [RAG lesson](/learn/llm-engineering/rag).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install lancedb`, `lancedb.connect()`, `create_table()`, `search()` | LanceDB Quickstart | Current docs | 2026-12-18 | Documented only |
| `mode="overwrite"`, `open_table()`, `add()`, `merge_insert()` | LanceDB Tables docs | Current docs | 2026-12-18 | Documented only |
| `.where(..., prefilter=True)` SQL filtering on vector search | LanceDB Quickstart & Filtering docs | Current docs | 2026-12-18 | Documented only |
| Exact scan default and IVF-PQ / IVF-HNSW indexing options | LanceDB Vector Index docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
