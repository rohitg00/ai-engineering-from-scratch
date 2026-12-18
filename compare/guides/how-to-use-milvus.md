---
slug: how-to-use-milvus
type: guide
group: retrieval
title: "How to Use Milvus and Milvus Lite in Python"
description: "Install pymilvus, prototype locally with MilvusClient and Milvus Lite, run filtered vector searches, and scale to Milvus standalone or distributed."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://milvus.io/docs/quickstart.md
  - https://github.com/milvus-io/pymilvus
  - https://milvus.io/docs/milvus_lite.md
faq:
  - q: "What is the difference between Milvus Lite and Milvus Standalone?"
    a: "Milvus Lite runs inside your Python process and writes to a local .db file when you pass a file path to MilvusClient. Milvus Standalone runs as a Docker or Kubernetes service for multi-client production traffic."
  - q: "Does MilvusClient code change when moving from Milvus Lite to a Milvus server?"
    a: "Almost none. Replace the local file path in MilvusClient('./milvus_demo.db') with your server URI such as 'http://127.0.0.1:19530' and an auth token."
  - q: "Which PyMilvus version should I install for my Milvus server?"
    a: "Match the minor version of pymilvus to your Milvus server (for example pymilvus 2.6.x for Milvus 2.6.x, or 3.0.x for Milvus 3.0.x)."
  - q: "When should I pick Milvus over embedded vector stores?"
    a: "Pick Milvus when you expect tens of millions to billions of vectors, need GPU or disk-backed ANN indexes, or want independent scaling of query and index nodes."
---

Use Milvus when you want one client API that starts locally on Milvus Lite and scales to a distributed cluster. If you want lightweight embedded storage backed directly by S3 files, compare [LanceDB](/how-to/use-lancedb).

## 1. Install PyMilvus with Milvus Lite

Install `pymilvus` with the `milvus_lite` extra in Python 3.9 or newer on Linux or macOS so local `.db` files work with `MilvusClient`.

```bash
pip install -U "pymilvus[milvus_lite]"
```

Check the PyMilvus compatibility table against your Milvus server version when connecting to an existing standalone or cluster deployment.

## 2. Create a collection and insert vectors

Pass a local `.db` file path to `MilvusClient` to start Milvus Lite with zero external containers. Define the vector dimension once when calling `create_collection()`.

```python
from pymilvus import MilvusClient

client = MilvusClient("./milvus_demo.db")

if client.has_collection("refund_policies"):
    client.drop_collection("refund_policies")

client.create_collection(
    collection_name="refund_policies",
    dimension=3,
    metric_type="COSINE",
)

rows = [
    {
        "id": 1,
        "plan": "monthly",
        "text": "Monthly plans allow refunds within 14 days.",
        "vector": [0.1, 0.8, 0.2],
    },
    {
        "id": 2,
        "plan": "annual",
        "text": "Annual plans allow refunds within 30 days.",
        "vector": [0.2, 0.7, 0.3],
    },
]

client.insert(collection_name="refund_policies", data=rows)
```

`MilvusClient.create_collection()` enables dynamic fields by default, so extra metadata keys like `plan` and `text` are stored and filterable without declaring a rigid schema first.

## 3. Search with metadata filters

Call `client.search()` with a list of query vectors, a `filter` expression, and `output_fields` naming the metadata fields to return.

```python
results = client.search(
    collection_name="refund_policies",
    data=[[0.1, 0.8, 0.2]],
    filter='plan == "monthly"',
    limit=2,
    output_fields=["plan", "text"],
)

for hit in results[0]:
    print(hit["id"], round(hit["distance"], 4), hit["entity"]["text"])
```

`results` is a list of hit lists (one per query vector), so `results[0]` reads the matches for the first query.

## 4. Move from Milvus Lite to Milvus Standalone or Cluster

| Deployment mode | Connection URI | Best for |
|---|---|---|
| Milvus Lite | `MilvusClient("./milvus_demo.db")` | Single-process local development and tests |
| Milvus Standalone | `MilvusClient(uri="http://127.0.0.1:19530", token=...)` | Single-node production up to millions of vectors |
| Milvus Distributed | Kubernetes cluster URI with TLS and auth token | High availability and billion-scale search |

Bind local Docker Standalone instances to `127.0.0.1:19530`. Enable RBAC and TLS before exposing Milvus on a shared network. Verify recall with [how to evaluate RAG](/how-to/evaluate-rag), and study indexing in the [embeddings lesson](/learn/llm-engineering/embeddings) and [advanced RAG lesson](/learn/llm-engineering/advanced-rag).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install pymilvus` (Python 3.9+) and version compatibility matrix | `milvus-io/pymilvus` README | Current docs | 2026-12-18 | Documented only |
| `MilvusClient("./milvus_demo.db")`, `create_collection()`, `insert()`, `search()` | Milvus Quickstart & Milvus Lite docs | Current docs | 2026-12-18 | Documented only |
| Default dynamic schema and `filter` + `output_fields` parameters | Milvus Quickstart | Current docs | 2026-12-18 | Documented only |
| Local `.db` file path vs server URI transition | Milvus Lite docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
