---
slug: cosine-similarity-vs-dot-product
type: comparison
title: "Cosine Similarity vs Dot Product for Vector Search"
description: "Run two vectors through both scoring rules in Python. See why the top result flips, when normalization makes the rankings agree and how to check your index."
updated: 2026-12-12
lessons:
  - phases/01-math-foundations/02-vectors-matrices-operations
  - phases/11-llm-engineering/04-embeddings
  - phases/05-nlp-foundations-to-advanced/22-embedding-models-deep-dive
sources:
  - https://developers.google.com/machine-learning/clustering/dnn-clustering/supervised-similarity
faq:
  - q: "When are cosine similarity and dot product equal?"
    a: "For unit vectors, the two scores are equal because both lengths are one. For a fixed nonzero query, equal-length nonzero document vectors also give the same ranking, even when the scores differ."
  - q: "Should I normalize just the query?"
    a: "Normalizing only the query multiplies all its dot products by the same positive constant. It leaves the ranking unchanged. To remove the influence of document length, normalize the document vectors too."
  - q: "What should I do with a zero embedding?"
    a: "Cosine similarity is undefined for a zero vector. Reject or log the entry and check for empty input or an encoding failure. Silently assigning a score of zero can rank it above valid negative matches."
---

You switch your vector index from cosine similarity to dot product. The same query returns a different top document. Check the lengths of your stored vectors before you blame the embedding model.

## The difference fits in one equation

The dot product multiplies matching coordinates and sums the results. Cosine similarity divides that sum by the product of the two vector lengths. For nonzero vectors, `dot(q, d) = length(q) × length(d) × cosine(q, d)`.

| Property | Cosine similarity | Dot product |
| --- | --- | --- |
| What counts? | Direction | Direction and magnitude |
| Possible scores | From -1 to 1 | No fixed bounds without constraints |
| Double one vector's length | Score stays the same | Score doubles |
| Both vectors have length one | Same as dot product | Same as cosine similarity |

## Watch the dot product pick B

Use the query `(1, 0)`. Document A points in exactly the same direction. Document B points away from the query at an angle, but it has more weight on the first coordinate.

```python
query = (1, 0)
docs = {"A": (1, 0), "B": (3, 4)}

for name, doc in docs.items():
    dot = sum(x * y for x, y in zip(query, doc))
    print(name, dot)
```

```text
A 1
B 3
```

B wins. Its second coordinate multiplies zero, so changing that coordinate from 4 to 400 would have no effect on this score.

## Watch cosine similarity pick A

```python
from math import hypot

query = (1, 0)
docs = {"A": (1, 0), "B": (3, 4)}

for name, doc in docs.items():
    dot = sum(x * y for x, y in zip(query, doc))
    print(name, dot / (hypot(*query) * hypot(*doc)))
```

```text
A 1.0
B 0.6
```

The length of B is five. Divide its coordinates by five and you get `(0.6, 0.8)`. Put that pair into the first program. The dot product now gives the same score as cosine similarity.

## Which one should your index use?

Check the scoring rule the model was trained and evaluated with. A model trained to use raw inner products can encode useful information in vector length. Normalizing its output can discard that signal.

Take one query and a small sample of stored vectors. Compute both scores by hand or with the two scripts. Compare the order to an exact search over that same sample before testing an approximate index. If the vectors have unit length and the exact rankings agree, investigate filters, approximation and tie handling next.

Finally check whether the index reports a similarity or a distance. An implementation that returns `1 - cosine` ranks smaller values first. A threshold of 0.8 on similarity becomes a maximum distance of 0.2 under that convention.

Use the [vector operations lesson](/learn/math-foundations/vectors-matrices-operations) to work through the geometry. Then [compare vector search with BM25](/compare/bm25-vs-vector-search) on a query where the exact words matter.

{{faq}}
