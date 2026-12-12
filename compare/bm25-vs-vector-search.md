---
slug: bm25-vs-vector-search
type: comparison
title: "BM25 vs Vector Search for RAG with Python Examples"
description: "Search the same documents with BM25 and dense vectors. See why an error code and a paraphrase behave differently, then decide whether hybrid search is worth it."
updated: 2026-12-12
lessons:
  - phases/05-nlp-foundations-to-advanced/14-information-retrieval-search
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://arxiv.org/abs/2104.08663
faq:
  - q: "Is BM25 still useful if I have embeddings?"
    a: "Try it on queries with identifiers, names and product versions. A rare token can carry most of the meaning. Inspect how your tokenizer handles punctuation before deciding whether BM25 works for those queries."
  - q: "Is vector search the same as semantic search?"
    a: "Vector search ranks vectors by a scoring rule. It can support semantic search when the vectors capture the meanings you care about. An embedding trained for a different task may rank the wrong passages highly."
  - q: "Should I add BM25 scores to cosine similarity scores?"
    a: "The scores have different scales. Start by comparing ranks or using reciprocal rank fusion. If you want a weighted sum of scores, fit and test the normalization and weights on labeled queries."
---

One user searches for `E104`. Another types `I forgot my password`. Both need the article titled “E104 account recovery.” BM25 can match the code exactly. Dense vector search can connect different words if the embedding model learned the relationship.

## What each retriever sees

| Question | BM25 | Dense vector search |
| --- | --- | --- |
| What is indexed? | Terms, frequencies and document lengths | A vector per passage |
| What drives a match? | Shared terms, with more weight on rare ones | Similarity under the model's scoring rule |
| What should you test? | Identifiers, product names, unusual spellings | Paraphrases, synonyms, natural questions |
| Where can it fail? | No shared terms after tokenization | A related topic outranks the exact item |
| What do you inspect? | Tokens and per-term scores | Nearest passages and their scores |

The BEIR study compared retrieval methods across 18 datasets. BM25 held up as a useful baseline. That makes it a sensible first experiment on your own documents.

## Run BM25 on three short titles

BM25 rewards a matching term less and less as it repeats in one document. It also adjusts for document length. This small version uses a positive inverse document frequency and scans all three titles so you can see the calculation.

```python
from math import log

titles = ["E104 account recovery", "E301 billing", "Change address"]
docs = [title.lower().split() for title in titles]
avg = sum(map(len, docs)) / len(docs)

def bm25(term, doc, k1=1.2, b=0.75):
    df = sum(term in row for row in docs)
    idf = log(1 + (len(docs) - df + 0.5) / (df + 0.5))
    tf = doc.count(term)
    scale = 1 - b + b * len(doc) / avg
    return idf * tf * (k1 + 1) / (tf + k1 * scale)

for query in ["E104", "I forgot my password"]:
    terms = query.lower().split()
    scores = [sum(bm25(t, d) for t in terms) for d in docs]
    print([round(score, 2) for score in scores])
```

```text
[0.88, 0.0, 0.0]
[0.0, 0.0, 0.0]
```

Every score for the second query is zero. If you always return the first result on a tie, you will appear to get this question right by accident. Shuffle the titles and try again.

## Run vector search on the same titles

Here the two coordinates stand for account access and billing. We assigned the vectors by hand to isolate the ranking step. A real encoder has to learn a useful representation. These numbers illustrate the arithmetic and say nothing about a particular model's quality.

```python
from math import hypot

titles = ["E104 account recovery", "E301 billing", "Change address"]
docs = [(1, 0), (0, 1), (0.4, 0.3)]

def cosine(a, b):
    return sum(x * y for x, y in zip(a, b)) / (hypot(*a) * hypot(*b))

queries = {"E104": (0.4, 0.3), "I forgot my password": (1, 0)}
for query, vector in queries.items():
    scores = [cosine(vector, doc) for doc in docs]
    print(query, titles[scores.index(max(scores))])
```

```text
E104 Change address
I forgot my password E104 account recovery
```

We deliberately gave the code a poor vector. The paraphrase works and the identifier fails. Swap in real embeddings from the [embeddings lesson](/learn/llm-engineering/embeddings) and record both rankings. Check [cosine similarity vs dot product](/compare/cosine-similarity-vs-dot-product) before choosing a scoring rule.

## When to try hybrid search

Collect questions in pairs. For each support article, write down a literal query and a second query in the customer's language. Keep the expected article ID fixed. Compare the systems at the same number of returned results and look at the misses for each group.

If each method recovers articles the other misses, merge the ranked lists. A simple option is reciprocal rank fusion. Each list contributes `1 / (c + rank)` to a document's score, counting from rank one. A missing document contributes zero. Choose a positive constant `c` and test it on validation queries.

Keep hybrid search only if it improves [retrieval on held-out questions](/how-to/evaluate-rag) enough to justify maintaining two indexes. For a known unique code, a direct lookup may already solve the problem.

{{faq}}
