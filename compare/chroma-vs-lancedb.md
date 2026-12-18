---
slug: chroma-vs-lancedb
type: comparison
group: concepts
title: "Chroma vs LanceDB for a Local RAG Prototype"
description: "Compare local Chroma collections and LanceDB tables using the same filtered vector lookup. Budget both and preserve a portable corpus."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://docs.trychroma.com/docs/overview/getting-started
  - https://docs.trychroma.com/docs/querying-collections/metadata-filtering
  - https://www.trychroma.com/pricing
  - https://github.com/chroma-core/chroma/releases
  - https://docs.lancedb.com/quickstart
  - https://docs.lancedb.com/search/vector-search
  - https://lancedb.com/pricing
  - https://github.com/lancedb/lancedb/releases
faq:
  - q: "Will the Chroma Cloud shutdown stop the local client?"
    a: "The notice limits the shutdown to Chroma Cloud and states that open-source ChromaDB remains available."
---

Choose open-source Chroma if your prototype already speaks the collection API and wants a local persistent client. Choose LanceDB if your retrieval workflow is organized around local tables and SQL-style predicates. Switching probably isn’t worth it if your local prototype meets its needs and you already keep a portable copy of the corpus. Chroma Cloud is a separate service in wind-down, not a new deployment option.

## Do the same job: run a filtered lookup

Use a fresh directory and the same three IDs and metadata: red `[1,0]`, blue `[0.8,0.6]`, blue `[0,1]`. Query `[1,0]` with cosine distance and return one blue ID. Both should print `2`. Install `chromadb` and `lancedb` in a virtual environment.

### Chroma

```python
import chromadb

db = chromadb.PersistentClient(path="./chroma-pilot")
col = db.create_collection("pilot", configuration={"hnsw": {"space": "cosine"}})
col.add(ids=["1", "2", "3"], embeddings=[[1, 0], [0.8, 0.6], [0, 1]],
    metadatas=[{"team": "red"}, {"team": "blue"}, {"team": "blue"}])
print(col.query(query_embeddings=[[1, 0]], where={"team": "blue"}, n_results=1)["ids"][0][0])
```

### LanceDB

```python
import lancedb
from lancedb.pydantic import LanceModel, Vector

class Document(LanceModel):
    id: str
    team: str
    vector: Vector(2)

db = lancedb.connect("./lance-pilot")
table = db.create_table("pilot", [
    {"id": "1", "team": "red", "vector": [1.0, 0.0]},
    {"id": "2", "team": "blue", "vector": [0.8, 0.6]},
    {"id": "3", "team": "blue", "vector": [0.0, 1.0]},
], schema=Document)
row = table.search([1.0, 0.0]).distance_type("cosine").where("team = 'blue'").limit(1).to_list()[0]
print(row["id"])
```

Both local scripts were run on a clean directory; each printed `2`. No managed deployment or benchmark was run.

## What changes the decision?

| Decision | Chroma | LanceDB |
| --- | --- | --- |
| Storage and queries | [Collections](https://docs.trychroma.com/docs/overview/getting-started) accept vectors, document strings, and metadata. | [LanceDB tables](https://docs.lancedb.com/quickstart) are rows with a vector column; own the text and metadata schema. |
| Tenant/filter input | [Metadata filter objects](https://docs.trychroma.com/docs/querying-collections/metadata-filtering). | [Vector search](https://docs.lancedb.com/search/vector-search) supports a SQL-style filter; don't construct predicates by interpolating untrusted inputs. |
| Managed alternative | [Chroma Cloud notice](https://www.trychroma.com/pricing) says writes ended Dec 7 and reads end Dec 22, 2026; OSS remains available. | [LanceDB's managed pricing page](https://lancedb.com/pricing) directs buyers to a demo; no numeric quote used here. |

## Price for the same workload

**30 days, one developer, 10,000 records and 10,000 vector queries:** On the same existing laptop, with disk already available, **Chroma OSS: $0 + $0 hosting = $0; LanceDB OSS: $0 + $0 hosting = $0**. No managed plan, minimum, overages or embedding API calls. The budget does not include electricity, backups off-machine or sharing a central service.

## What switching involves

Export IDs, text if stored, vectors and metadata from the source and record the embedding model and distance metric. Rebuild the destination collection or table, translate filters, swap the client configuration and test nullable metadata and top-k results. If leaving Chroma Cloud, export before read access ends; validate backup files and revoke old cloud credentials after cutover.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. Recheck the cited limits and rerun the smoke test after a release, pricing change, or hosting policy change.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Collection workflow and limits of the Cloud transition | [Official source](https://www.trychroma.com/pricing) | Chroma Cloud notice; ChromaDB OSS unaffected | 2026-12-18 | Documented only |
| Local table and search | [Official source](https://docs.lancedb.com/quickstart) | LanceDB OSS Python | 2026-12-18 | Documented only |
| Local filtered lookup returned ID 2 on each side | [Chroma client](https://docs.trychroma.com/docs/overview/getting-started), [LanceDB search](https://docs.lancedb.com/search/vector-search) | chromadb 1.5.9; lancedb 0.42.1 | 2026-12-18 | Tested firsthand; fresh local directories |
| Managed buying path | [Official source](https://lancedb.com/pricing) | LanceDB managed | 2026-12-18 | Documented only |

{{faq}}
