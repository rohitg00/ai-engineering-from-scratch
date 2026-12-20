---
slug: supervised-vs-unsupervised-learning
type: comparison
title: "Supervised vs Unsupervised Learning: Key Differences"
description: "Supervised learning trains on labeled answers; unsupervised learning finds structure with no labels. Table, when to use each, code for both."
phrase: "supervised vs unsupervised learning"
searches: 4400
difficulty: 13
searches_date: 2026-12-04
searches_source: "DataForSEO Labs keyword_overview (US, en), pulled 2026-12-04; data last updated 2026-11-22"
updated: 2026-12-04
lessons:
  - phases/02-ml-fundamentals/01-what-is-machine-learning
  - phases/02-ml-fundamentals/07-unsupervised-learning
  - phases/02-ml-fundamentals/09-model-evaluation
  - phases/01-math-foundations/10-dimensionality-reduction
  - phases/02-ml-fundamentals/16-anomaly-detection
sources: []
faq:
  - q: "What is the main difference between supervised and unsupervised learning?"
    a: "Labels. Supervised learning trains on input and output pairs, so the model learns to map one to the other and you can score it against known answers. Unsupervised learning gets inputs only and looks for structure, such as groups, compact representations or unusual points, with no answer key to check against."
  - q: "Is ChatGPT supervised or unsupervised learning?"
    a: "Large language models are pretrained with self-supervised learning: the model predicts the next token, and the label is the next word in the text, so no person labels anything. The form is supervised, but the targets come from raw data. Chat models are then fine-tuned with supervised examples and human feedback."
  - q: "Is clustering supervised or unsupervised?"
    a: "Clustering is unsupervised. Algorithms such as K-Means, DBSCAN, hierarchical clustering and Gaussian mixture models group points by similarity without being told what the groups are. The groups come back as numbers, not names. A person has to look at each cluster and decide what it means."
  - q: "What is semi-supervised learning?"
    a: "It combines a small labeled set with a large unlabeled one, for example 100 labeled medical images and 100,000 unlabeled ones. Common techniques are label propagation, pseudo-labeling, where a model labels data for its own retraining, and consistency regularization, where predictions must stay stable under small changes to the input."
  - q: "Which is more common in practice, supervised or unsupervised learning?"
    a: "Most production models that make a specific prediction are supervised, because a labeled target gives you something to optimize and to test. Unsupervised methods show up around them: exploring a new dataset, compressing features, segmenting customers and flagging anomalies when nobody has labeled examples of the thing you want to find."
---

Use supervised learning when you have examples with the right answer attached and want to predict that answer for new inputs: spam or not, the price of a house. Use unsupervised learning when you have data but no answers and want to find its structure: groups, a compact representation, or outliers.

## Supervised vs unsupervised learning at a glance

| | Supervised learning | Unsupervised learning |
|---|---|---|
| Training data | Inputs with labels: input and output pairs | Inputs only |
| Goal | Learn a mapping from input to output | Find structure in the inputs |
| Main tasks | Classification, regression | Clustering, dimensionality reduction, anomaly detection |
| Example question | "Is this email spam?" "What will this house sell for?" | "What natural groups are in these customers?" |
| Typical algorithms | Linear and logistic regression, decision trees, k-nearest neighbors, neural networks | K-Means, DBSCAN, hierarchical clustering, Gaussian mixture models, PCA |
| How you evaluate it | Compare predictions with held-out labels: accuracy, precision, recall, MSE | No ground truth: inertia, silhouette score, and human judgment |
| Main cost | Getting labels | Deciding whether the structure found means anything |
| Output | A prediction you can act on directly | Groups or coordinates a person still has to interpret |
| Typical role | The model in the product | Exploration, preprocessing, segmentation |

## When to choose each

### Choose supervised learning when

- You can state the target precisely, and you have, or can afford to create, labeled examples of it.
- You need a number you can hold the model to. With labels you can keep a test set aside and report how often the model is right.
- The decision repeats many times: every incoming email, every loan application, every image.
- A wrong answer has a cost you need to measure and control, which needs known right answers.

### Choose unsupervised learning when

- Labels do not exist and would be expensive to make. A hospital may have millions of records that nobody has tagged.
- You do not yet know what the categories are. Clustering can suggest segments you had not thought of.
- You have too many features and want fewer before training something else. Dimensionality reduction does this.
- You are looking for the rare and strange: points far from every cluster, or in regions of low density, are candidate anomalies.

### The cases in between

- **Semi-supervised learning** uses a few labels and a lot of unlabeled data.
- **Self-supervised learning** makes labels from the data itself. Masked-word prediction and next-token prediction work this way, which is how language models learn from raw text.
- **Reinforcement learning** is the third main type: an agent acts, receives rewards and learns a strategy. It is neither of the two on this page.

A common pipeline uses both: cluster or compress the data first, then train a supervised model on the result.

## Code: one example per side

Both scripts use only the Python standard library and the same six points. The only difference is whether the labels are given.

Supervised: a nearest centroid classifier. It uses the labels to find each class's center, then names the class of a new point.

```python
points = [(1.0, 1.2), (1.5, 0.8), (0.8, 1.0), (5.0, 5.2), (5.5, 4.8), (4.8, 5.1)]
labels = ["small", "small", "small", "large", "large", "large"]


def mean(group):
    return tuple(sum(axis) / len(group) for axis in zip(*group))


def dist2(a, b):
    return sum((u - v) ** 2 for u, v in zip(a, b))


centroids = {
    name: mean([p for p, label in zip(points, labels) if label == name])
    for name in sorted(set(labels))
}


def predict(point):
    return min(centroids, key=lambda name: dist2(point, centroids[name]))


print(predict((1.2, 0.9)), predict((4.9, 5.0)))
```

```text
small large
```

Unsupervised: K-Means. No labels. It starts from two arbitrary points, assigns every point to the nearest center, moves each center to the mean of its points, and repeats.

```python
points = [(1.0, 1.2), (1.5, 0.8), (0.8, 1.0), (5.0, 5.2), (5.5, 4.8), (4.8, 5.1)]


def mean(group):
    return tuple(sum(axis) / len(group) for axis in zip(*group))


def dist2(a, b):
    return sum((u - v) ** 2 for u, v in zip(a, b))


centroids = [points[0], points[1]]
for _ in range(10):
    assign = [min(range(2), key=lambda k: dist2(p, centroids[k])) for p in points]
    centroids = [mean([p for p, a in zip(points, assign) if a == k]) for k in range(2)]

print(assign)
print([tuple(round(v, 2) for v in c) for c in centroids])
```

```text
[0, 0, 0, 1, 1, 1]
[(1.1, 1.0), (5.1, 5.03)]
```

K-Means found the same two groups, but it calls them 0 and 1. It cannot know that one is "small" and the other "large". Naming the groups is the part labels pay for.

## Common mistakes

- **Reaching for a model when a rule would do.** If the logic fits in a few if-statements, write the if-statements.
- **Testing a supervised model on its training data.** Keep a test set the model never sees, or the score tells you nothing about new inputs.
- **Trusting accuracy on imbalanced labels.** If 95% of examples are one class, a model that always says that class is 95% accurate and useless.
- **Assuming clusters are real categories.** K-Means returns K groups whether or not the data has K groups. Check with a silhouette score and by reading examples from each cluster.
- **Picking K by guess.** Run several values and look for the elbow in inertia, or compare silhouette scores.
- **Running K-Means once.** It finds a local minimum, so different starting centroids can give different clusters. Run it several times.
- **Using K-Means on the wrong shape.** It expects roughly round clusters and is pulled by outliers. Use DBSCAN for irregular shapes and noise.
- **Calling language models "unsupervised".** They are self-supervised: there is a prediction target, generated from the text.

{{faq}}

## Learn it by building

These free lessons build each method from scratch:

1. [What Is Machine Learning](/learn/ml-fundamentals/what-is-machine-learning): the three types of learning, classification and regression, and a first classifier.
2. [Unsupervised Learning](/learn/ml-fundamentals/unsupervised-learning): K-Means, the elbow method, silhouette score, DBSCAN and Gaussian mixture models.
3. [Dimensionality Reduction](/learn/math-foundations/dimensionality-reduction): reducing many features to a few.
4. [Model Evaluation](/learn/ml-fundamentals/model-evaluation): train, validation and test splits and the metrics for supervised models.
5. [Anomaly Detection](/learn/ml-fundamentals/anomaly-detection): finding the points that do not fit.
