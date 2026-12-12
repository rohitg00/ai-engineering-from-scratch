---
slug: precision-vs-recall
type: comparison
title: "Precision vs Recall with a Worked Python Example"
description: "A classifier flags 10 tickets and finds 8 urgent ones. Calculate precision and recall from the same confusion matrix, then decide which error to reduce."
updated: 2026-12-12
lessons:
  - phases/02-ml-fundamentals/09-model-evaluation
  - phases/02-ml-fundamentals/17-imbalanced-data
  - phases/19-capstone-projects/68-rag-eval-precision-recall
sources:
  - https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall
faq:
  - q: "What is the easiest way to remember precision and recall?"
    a: "Start with the list you would open. For precision, open the alerts and count which ones were right. For recall, open the list of all real incidents and count which ones triggered an alert."
  - q: "Can precision and recall both improve?"
    a: "Yes. A model that ranks more genuine positives above negatives can improve both. Moving a threshold on a fixed set of scores changes which cases you accept. It cannot fix their order."
  - q: "What if my model predicts no positives?"
    a: "Precision has a zero denominator. Report it as undefined or document the convention your evaluation uses. Recall is zero if positives exist and the model found none."
---

Precision asks how many of your alerts were right. Recall asks how many real incidents you caught. They share a numerator. The difference is the list you divide by.

## Read the same confusion matrix twice

Your support queue received 100 tickets yesterday. A reviewer labeled 20 urgent. Your model flagged ten, eight of which were urgent.

| Model decision | Actually urgent | Actually routine |
| --- | --- | --- |
| Sent an alert | 8 true positives | 2 false positives |
| Stayed quiet | 12 false negatives | 78 true negatives |

Read across the first row for precision. Read down the first column for recall. The 78 routine tickets that stayed quiet appear in neither calculation.

## Precision measures the quality of the alerts

```python
true_positives = 8
false_positives = 2
alerts = true_positives + false_positives
print(f"Precision: {true_positives / alerts:.0%}")
```

```text
Precision: 80%
```

This is the number the engineer on call feels. Of the ten interruptions, two were unnecessary. A busy team may ask you to increase precision. Ask how many urgent cases you can afford to miss before you change anything.

## Recall measures coverage of the real incidents

```python
true_positives = 8
false_negatives = 12
urgent = true_positives + false_negatives
print(f"Recall: {true_positives / urgent:.0%}")
```

```text
Recall: 40%
```

Twelve urgent tickets sat in the ordinary queue. You could review every alert the model sent and never discover these misses. To estimate recall you also need labels for tickets the system left alone. Sample that group when reviewing the entire queue is expensive, and weight the sample to reflect the queue.

## Which metric should you improve first?

| Constraint | First measure | Also check |
| --- | --- | --- |
| Every alert interrupts a person | Precision | How many urgent tickets waited? |
| Every missed incident delays a response | Recall | Can the team handle the extra alerts? |
| You can review exactly ten tickets | Precision among the top ten | What fraction of all urgent tickets fit there? |

This classifier has 86% accuracy. A rule that never raises an alert gets 80% accuracy and misses every urgent ticket. Accuracy alone cannot tell you whether either system earns a place in your queue.

The F1 score combines precision and recall using their harmonic mean. Here it is about 0.53. That single number loses the distinction between two false alarms and twelve missed tickets. If you can put a cost on each mistake, [choose a classification threshold](/how-to/choose-a-classification-threshold) using the actual counts.

## How this changes for search

For one query, call a returned passage a positive prediction. Suppose three of the first five results are relevant and you know of six relevant passages in total. Precision@5 is 3/5. Recall@5 is 3/6. Your denominator now depends on the completeness of your relevance labels.

[Evaluate a RAG system](/how-to/evaluate-rag) to see why a high retrieval score can still leave a question unanswered.

{{faq}}
