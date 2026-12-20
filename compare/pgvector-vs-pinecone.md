---
slug: pgvector-vs-pinecone
type: comparison
group: concepts
title: "pgvector vs Pinecone for an Existing Postgres App"
description: "Decide whether to keep document vectors next to Postgres rows or run a separate Pinecone index. Try the same filtered search and budget a small pilot."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://github.com/pgvector/pgvector
  - https://github.com/pgvector/pgvector/releases
  - https://www.pinecone.io/pricing/
  - https://docs.pinecone.io/guides/indexes/create-an-index
  - https://docs.pinecone.io/guides/index-data/check-data-freshness
  - https://docs.pinecone.io/guides/search/filter-by-metadata
  - https://docs.pinecone.io/reference/api/2026-10/data-plane/upsert
  - https://docs.pinecone.io/reference/api/2026-10/data-plane/query
  - https://docs.pinecone.io/release-notes/2026
faq:
  - q: "Does moving require re-embedding?"
    a: "Not if you can export the original vectors and keep the same model, dimensions and metric. Rebuild the index and check ranking."
---

Choose pgvector if a small team already runs Postgres and needs search results governed by the same transactional data as the app. Choose Pinecone if the vector index should be a separately managed service and your application can tolerate synchronizing it. Switching probably isn’t worth it if the current system already meets retrieval and recovery targets and the extra service or database load solves no operational problem.

## Do the same job: run a filtered lookup

Use query vector `[1,0]` and three document vectors: red `[1,0]`, blue `[0.8,0.6]` and blue `[0,1]`, in that order. Return the nearest blue document by cosine similarity. The expected ID is `2` on both; this is a filtering smoke test, not a performance comparison.

### pgvector

Enable the [extension](https://github.com/pgvector/pgvector) in a disposable database and run in `psql`:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TEMP TABLE pilot (id text, team text, embedding vector(2));
INSERT INTO pilot VALUES ('1','red','[1,0]'), ('2','blue','[0.8,0.6]'), ('3','blue','[0,1]');
SELECT id FROM pilot WHERE team = 'blue'
ORDER BY embedding <=> '[1,0]'::vector LIMIT 1;
```

### Pinecone

Create a fresh [dense serverless index](https://docs.pinecone.io/guides/indexes/create-an-index) with dimension 2 and cosine metric; set `PINECONE_API_KEY` and `PINECONE_INDEX_HOST` (just the host name). Run the upsert first. If the first query doesn't see the new data, repeat it after [checking freshness](https://docs.pinecone.io/guides/index-data/check-data-freshness).

```bash
curl -fsS "https://$PINECONE_INDEX_HOST/vectors/upsert" \
  -H "Api-Key: $PINECONE_API_KEY" -H "X-Pinecone-Api-Version: 2026-10" \
  -H 'Content-Type: application/json' \
  -d '{"namespace":"pilot","vectors":[
    {"id":"1","values":[1,0],"metadata":{"team":"red"}},
    {"id":"2","values":[0.8,0.6],"metadata":{"team":"blue"}},
    {"id":"3","values":[0,1],"metadata":{"team":"blue"}}]}'

# Inspect matches[0].id after the upsert is queryable.
curl -fsS "https://$PINECONE_INDEX_HOST/query" \
  -H "Api-Key: $PINECONE_API_KEY" -H "X-Pinecone-Api-Version: 2026-10" \
  -H 'Content-Type: application/json' \
  -d '{"namespace":"pilot","vector":[1,0],"topK":1,"filter":{"team":{"$eq":"blue"}}}'
```

The workflows are documented adaptations, not firsthand runs or benchmarks.

## What changes the decision?

| Decision | pgvector | Pinecone |
| --- | --- | --- |
| Filters | [SQL WHERE and vector distance](https://github.com/pgvector/pgvector); the same query can join application tables. | [Metadata filters](https://docs.pinecone.io/guides/search/filter-by-metadata) apply to indexed vector records; copy the necessary filter fields. |
| Operations | You own extension upgrades and Postgres capacity; check your host offers the extension. | [Database plans](https://www.pinecone.io/pricing/) cover managed serverless operation; Starter has fixed quotas. |
| Write visibility | The query follows Postgres transaction visibility. | [Writes are eventually consistent](https://docs.pinecone.io/guides/index-data/check-data-freshness); check freshness before cutting over. |

## Price for the same workload

**30-day pilot, one operator:** 10,000 precomputed vector writes and 10,000 lookups; namespace under 1 GB, at most 100,000 write units, 10,000 read units and 100 MB egress. **pgvector: $0 incremental** if the existing Postgres host and backups have spare capacity; no extension subscription, but extra capacity is billed by your host. **Pinecone Starter: $0** within its [2 GB storage, 2M write units, 1M read units and 1 GB egress allowances](https://www.pinecone.io/pricing/); no paid add-on or embedding calls. If the workload needs Standard, its $50 monthly usage minimum applies and usage above it is metered. Neither estimate includes the shared app or embedding generation.

## What switching involves

Export IDs, float vectors, embedding model/version, and allowed metadata from Postgres; put relational filters that truly need joins behind the app rather than copying private rows wholesale. Rebuild target index and job credentials. Replay deletions and updates, verify tenant isolation and top-k recall against a snapshot, then switch reads behind a flag; keep Postgres authoritative until replays and lag checks pass.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. Recheck the cited limits and rerun the smoke test after a release, pricing change, or hosting policy change.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Extension and cosine queries | [Official source](https://github.com/pgvector/pgvector) | pgvector 1.x docs | 2026-12-18 | Documented only |
| Managed quotas and billing | [Official source](https://www.pinecone.io/pricing/) | Pinecone Starter / Standard | 2026-12-18 | Documented only |
| Serverless setup and write visibility | [Official source](https://docs.pinecone.io/guides/index-data/check-data-freshness) | Pinecone serverless | 2026-12-18 | Documented only |
| REST upsert and query | [Upsert](https://docs.pinecone.io/reference/api/2026-10/data-plane/upsert), [query](https://docs.pinecone.io/reference/api/2026-10/data-plane/query) | Pinecone API 2026-10 | 2026-12-18 | Documented only |

{{faq}}
