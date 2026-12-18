---
slug: how-to-use-faiss
type: guide
group: retrieval
title: "How to Use FAISS for In-Memory Vector Search"
description: "Install faiss-cpu in Python, normalize float32 embeddings for cosine search with IndexFlatIP, save indexes to disk, and pick an ANN index."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/05-nlp-foundations-to-advanced/14-information-retrieval-search
sources:
  - https://github.com/facebookresearch/faiss
  - https://github.com/facebookresearch/faiss/wiki/Getting-started
faq:
  - q: "Is FAISS a full vector database?"
    a: "No. FAISS is a C++/Python similarity search library for dense vectors. You store your document text, metadata, and ID mappings separately (for example in SQLite or Parquet)."
  - q: "How do I run cosine similarity search in FAISS?"
    a: "Convert vectors to contiguous float32 arrays, L2-normalize both index and query vectors with faiss.normalize_L2(), and add them to IndexFlatIP (inner product)."
  - q: "When should I switch from IndexFlatIP to IndexIVFFlat or IndexHNSWFlat?"
    a: "Keep exact IndexFlatIP under roughly 100,000 vectors for 100% recall. Move to IndexHNSWFlat or trained IndexIVFFlat once brute-force scan latency exceeds your target."
  - q: "When should I pick FAISS over a managed vector database like Pinecone?"
    a: "Pick FAISS for offline batch retrieval, static read-only indexes bundled inside a service, or research experiments. Pick Pinecone when you need live multi-writer updates, metadata filtering, and managed persistence."
---

Use FAISS when you want fast, zero-network, in-memory dense vector search inside a Python or C++ process for static datasets, offline evaluation, or research. If you need live metadata filtering, multi-tenant namespaces, and managed cloud persistence, compare [Pinecone](/how-to/use-pinecone).

## 1. Install faiss-cpu and NumPy

Install `faiss-cpu` and `numpy` in a virtual environment. (For CUDA GPU builds on Linux, follow the Conda GPU instructions in the official FAISS repository.)

```bash
pip install faiss-cpu numpy
```

FAISS expects contiguous 2D `np.float32` matrices of shape `(num_vectors, dimension)`.

## 2. Build an exact cosine similarity index

L2-normalize your `float32` vectors with `faiss.normalize_L2()` before adding them to `faiss.IndexFlatIP(dim)`. On unit vectors, inner product equals cosine similarity.

```python
import faiss
import numpy as np

docs = [
    "Monthly plans allow refunds within 14 days.",
    "Annual plans allow refunds within 30 days.",
    "Enterprise plans use custom contract terms.",
]

vectors = np.array(
    [
        [0.1, 0.8, 0.2],
        [0.2, 0.7, 0.3],
        [0.9, 0.1, 0.1],
    ],
    dtype="float32",
)
faiss.normalize_L2(vectors)

index = faiss.IndexFlatIP(vectors.shape[1])
index.add(vectors)

query = np.array([[0.1, 0.8, 0.2]], dtype="float32")
faiss.normalize_L2(query)

scores, indices = index.search(query, k=2)
for score, idx in zip(scores[0], indices[0]):
    print(int(idx), round(float(score), 4), docs[idx])
```

Keep a parallel list or SQLite table mapping each integer row position back to your document ID and text, because `IndexFlatIP` stores only raw vectors.

## 3. Persist and reload an index from disk

Write a built index with `faiss.write_index()` so your application loads it at startup instead of re-embedding or rebuilding on every restart.

```python
faiss.write_index(index, "policies.faiss")
loaded = faiss.read_index("policies.faiss")
print("Loaded vector count:", loaded.ntotal)
```

Only load `.faiss` files that your own pipeline produced, because index files are binary C++ structures rather than sandboxed interchange formats.

## 4. Choose the right FAISS index type

| Index class | Training required | Best for |
|---|---|---|
| `IndexFlatIP` / `IndexFlatL2` | No | Exact search under ~100k vectors and recall baselines |
| `IndexHNSWFlat` | No | Low-latency RAM-resident approximate search |
| `IndexIVFFlat` | Yes (`index.train(...)`) | Faster scans on millions of vectors with tunable `nprobe` |
| `IndexIVFPQ` | Yes (`index.train(...)`) | Memory-constrained collections using product quantization |

Measure recall loss whenever you move from `IndexFlatIP` to an approximate index using [how to evaluate RAG](/how-to/evaluate-rag). Study the math behind dense retrieval in the [embeddings lesson](/learn/llm-engineering/embeddings) and the [information retrieval lesson](/learn/nlp-foundations-to-advanced/information-retrieval-search).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `faiss-cpu` Python usage and `float32` 2D NumPy matrix format | `facebookresearch/faiss` Getting Started | Current wiki | 2026-12-18 | Documented only |
| `IndexFlatIP`, `IndexFlatL2`, `index.add()`, `index.search()` | `facebookresearch/faiss` Getting Started | Current wiki | 2026-12-18 | Documented only |
| `faiss.normalize_L2()` for cosine similarity over inner product | `facebookresearch/faiss` repo & wiki | Current docs | 2026-12-18 | Documented only |
| `faiss.write_index()` / `faiss.read_index()` and IVF/HNSW index families | `facebookresearch/faiss` repo & wiki | Current docs | 2026-12-18 | Documented only |

{{faq}}
