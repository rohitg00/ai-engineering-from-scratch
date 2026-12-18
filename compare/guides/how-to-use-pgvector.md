---
slug: how-to-use-pgvector
type: guide
group: retrieval
title: "How to Use pgvector in PostgreSQL for RAG"
description: "Enable pgvector in PostgreSQL, store embeddings, build an HNSW index, run cosine distance queries and avoid common filtered-search traps."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/05-nlp-foundations-to-advanced/14-information-retrieval-search
sources:
  - https://github.com/pgvector/pgvector/
faq:
  - q: "Which operator computes cosine distance in pgvector?"
    a: "Use <=> for cosine distance. To compute cosine similarity between -1 and 1 for normalized embeddings, select 1 - (embedding <=> query_vector)."
  - q: "Should I pick an HNSW or IVFFlat index in pgvector?"
    a: "Pick HNSW for better query speed and recall without a separate training step. Pick IVFFlat when index build time and memory budget matter more than top query speed."
  - q: "What is the dimension limit on pgvector columns?"
    a: "Columns store up to 16,000 dimensions for vector and halfvec (or 16,000 non-zero elements for sparsevec) for exact search. HNSW and IVFFlat indexes support up to 2,000 for vector, 4,000 for halfvec, and 64,000 for bit. sparsevec supports HNSW only, up to 1,000 non-zero elements."
  - q: "Why did a filtered HNSW query return fewer rows than LIMIT?"
    a: "Without iterative scans, an HNSW search stops once it exhausts its hnsw.ef_search candidate list. Iterative scans continue until hnsw.max_scan_tuples or the scan memory limit is reached. pgvector 1.0 enables them by default, 0.8.x and 0.9.x need hnsw.iterative_scan = strict_order, and 0.7 or earlier needs an upgrade."
---

Use pgvector when your application already runs on PostgreSQL and needs vector search inside the same database as users, permissions, and transactions. Skip a separate vector database until measured query latency or cluster scale proves PostgreSQL cannot hold your workload.

## 1. Enable the extension and create a table

Install the `pgvector` extension on your PostgreSQL server first via an OS package, a managed PostgreSQL service, or the `pgvector/pgvector:pg17` Docker image. Then enable `vector` once per database and define your column with the exact dimension count of your embedding model.

```sql
CREATE EXTENSION vector;

CREATE TABLE chunks (
    id bigserial PRIMARY KEY,
    plan text NOT NULL,
    content text NOT NULL,
    embedding vector(3)
);
```

Store document metadata and access-control columns in the same table or join against existing tables. Keep `NULL` and zero vectors out of cosine columns because pgvector does not index them.

## 2. Insert vectors and run exact nearest-neighbor search

Without an index, pgvector runs an exact scan with 100% recall. Start with exact search on small tables so you have a baseline before adding approximate indexing.

```sql
INSERT INTO chunks (plan, content, embedding) VALUES
    ('monthly', 'Monthly plans allow refunds within 14 days.', '[0.1, 0.8, 0.2]'),
    ('annual', 'Annual plans allow refunds within 30 days.', '[0.2, 0.7, 0.3]');

SELECT id, plan, content, 1 - (embedding <=> '[0.1, 0.8, 0.2]') AS cosine_similarity
FROM chunks
WHERE plan = 'monthly'
ORDER BY embedding <=> '[0.1, 0.8, 0.2]'
LIMIT 5;
```

pgvector provides `<->` for L2 distance, `<=>` for cosine distance, `<#>` for negative inner product, and `<+>` for L1 distance. Always match the operator in `ORDER BY` to the operator class on your index.

## 3. Add an HNSW index for larger tables

Add an HNSW index when exact scans exceed your latency target. Unlike IVFFlat, HNSW needs no pre-populated rows before creation.

```sql
CREATE INDEX ON chunks
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);
```

The default `m` is 16 connections per layer and `ef_construction` is 64. Raising `ef_construction` improves recall at the cost of slower index builds and inserts. Match `vector_cosine_ops` for `<=>`, `vector_l2_ops` for `<->`, or `vector_ip_ops` for `<#>`.

## 4. Watch iterative scans and distance filters

pgvector 1.0 enables HNSW iterative index scans by default so filtered `WHERE` clauses keep scanning until they fill `LIMIT`. If you combine an `ORDER BY` distance query with a distance threshold filter, wrap the top-k lookup in a materialized CTE so PostgreSQL does not regress.

```sql
WITH nearest AS MATERIALIZED (
    SELECT id, content, embedding <=> '[0.1, 0.8, 0.2]' AS distance
    FROM chunks
    ORDER BY distance
    LIMIT 5
)
SELECT id, content, distance
FROM nearest
WHERE distance < 0.35
ORDER BY distance;
```

| Type | Column storage limit | HNSW / IVFFlat index limit | Use case |
|---|---|---|---|
| `vector` | 16,000 dimensions | 2,000 dimensions | Standard 32-bit float embeddings |
| `halfvec` | 16,000 dimensions | 4,000 dimensions | 16-bit float storage for wider models or lower RAM |
| `bit` | No fixed 16,000 cap | 64,000 dimensions | Binary quantized vectors with Hamming or Jaccard distance |
| `sparsevec` | 16,000 non-zero elements | 1,000 non-zero elements (HNSW only) | Lexical or learned sparse retrieval |

Read [cosine similarity vs dot product](/compare/cosine-similarity-vs-dot-product) before choosing your distance operator. The [embeddings lesson](/learn/llm-engineering/embeddings) and [RAG lesson](/learn/llm-engineering/rag) teach how to build and verify the retrieval step from scratch.

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `CREATE EXTENSION vector`, distance operators, HNSW syntax | `pgvector/pgvector` README | Current docs | 2026-12-18 | Documented only |
| Type dimension limits (`vector`, `halfvec`, `bit`, `sparsevec`) | `pgvector/pgvector` README | Current docs | 2026-12-18 | Documented only |
| Default HNSW options `m = 16`, `ef_construction = 64` | `pgvector/pgvector` README | Current docs | 2026-12-18 | Documented only |
| pgvector 1.0 iterative scans default and materialized CTE workaround | `pgvector/pgvector` README | pgvector 1.0 notes | 2026-12-18 | Documented only |

{{faq}}
