---
slug: redis-vs-pgvector
type: comparison
group: concepts
title: "Redis vs pgvector for Vector Search"
description: "Compare exact cosine search in Redis and PostgreSQL using the same vectors and a local pilot."
updated: 2026-12-18
lessons:
  - phases/19-capstone-projects/65-hybrid-retrieval-bm25-dense
sources:
  - https://redis.io/docs/latest/develop/clients/redis-py/vecsearch/
  - https://github.com/pgvector/pgvector
  - https://github.com/redis/redis/releases
  - https://github.com/pgvector/pgvector/releases
faq:
  - q: "Can both return the same top hit?"
    a: "Yes for this fixture. The application must still map item IDs and use the same distance metric."
---

Choose Redis if your application already writes indexed hashes and can maintain that copy of its data. Choose pgvector if vectors belong with transactional rows and SQL filters. Switching probably is not worth it if your current store passes recall and operational checks.

## Do the same job: find the closest vector

Run this in empty, disposable local instances. Put item A at [1, 0] and B at [0, 1]. Both searches use [1, 0] and should return A.

**Redis:** Use Redis 8 with Search enabled and install the Python `redis` client. Run once per empty instance. The index uses exact FLAT search.

```python
import struct

from redis import Redis
from redis.commands.search.field import VectorField
from redis.commands.search.index_definition import IndexDefinition, IndexType
from redis.commands.search.query import Query

r = Redis()
idx = r.ft("pilot_vectors")
idx.create_index(
    [VectorField("v", "FLAT", {"TYPE": "FLOAT32", "DIM": 2, "DISTANCE_METRIC": "COSINE"})],
    definition=IndexDefinition(prefix=["pilot:"], index_type=IndexType.HASH),
)
for key, vec in [("A", (1, 0)), ("B", (0, 1))]:
    r.hset("pilot:" + key, "v", struct.pack("<2f", *vec))
q = Query("*=>[KNN 1 @v $vec]").no_content().dialect(2)
print(idx.search(q, query_params={"vec": struct.pack("<2f", 1, 0)}).docs[0].id)
```

**pgvector:** Use a PostgreSQL database with pgvector installed and enabled. Run this in `psql`.

```sql
BEGIN;
CREATE TEMP TABLE pilot_vectors (id text, v vector(2));
INSERT INTO pilot_vectors VALUES ('A', '[1,0]'), ('B', '[0,1]');
SELECT id FROM pilot_vectors ORDER BY v <=> '[1,0]' LIMIT 1;
ROLLBACK;
```

Expect `pilot:A` in Redis and `A` in PostgreSQL. Stop the disposable Redis instance after the check. These steps are documented only.

## What changes the decision?

| Decision | Redis | pgvector |
| --- | --- | --- |
| Data you index | Redis hashes store packed float32 values. | SQL rows store typed vectors. |
| Exact baseline | [FLAT](https://redis.io/docs/latest/develop/clients/redis-py/vecsearch/) scans vectors without an approximate graph. | [pgvector](https://github.com/pgvector/pgvector) uses exact search without an ANN index. |
| Application filters | Recreate filters with indexed Redis fields. | Apply SQL predicates to tables and joins. |

## Price for the same workload

**One operator, 30 days, 100,000 two-dimensional vectors and 10,000 searches.** Assume each fits on an existing host with $20 allocated compute and $2 disk. Budget **$22 each** for the self-managed pilot. Exclude managed tiers and replicas. Verify Redis memory and PostgreSQL disk use before sizing full embeddings.

## What switching involves

Export IDs, vectors and filter values from the source. Rebuild the index and change filter syntax. Reconnect writes and test delete propagation. Compare both systems against exact top results before enabling approximate search. Keep the prior read path and write stream during rollback.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Retest the fixture after changing the deployment, model or package versions.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Hash input and exact FLAT queries | [Redis Python guide](https://redis.io/docs/latest/develop/clients/redis-py/vecsearch/) | Redis 8 | 2026-12-18 | Documented only |
| Cosine distance and exact search | [pgvector](https://github.com/pgvector/pgvector) | PostgreSQL extension | 2026-12-18 | Documented only |
| Release history | [Redis](https://github.com/redis/redis/releases), [pgvector](https://github.com/pgvector/pgvector/releases) | Upstream | 2026-12-18 | Documented only |

{{faq}}
