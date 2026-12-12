---
slug: how-to-choose-a-classification-threshold
type: guide
group: evaluation
title: "How to Choose a Classification Threshold in Python"
description: "Turn model scores into a decision. Sweep thresholds on validation data, count false alarms and missed tickets, then choose a cutoff your team can handle."
updated: 2026-12-12
lessons:
  - phases/02-ml-fundamentals/03-logistic-regression
  - phases/02-ml-fundamentals/09-model-evaluation
  - phases/02-ml-fundamentals/17-imbalanced-data
sources:
  - https://developers.google.com/machine-learning/crash-course/classification/thresholding
faq:
  - q: "Is 0.5 the best threshold for binary classification?"
    a: "Only under specific assumptions. With calibrated probabilities and equal costs for the two kinds of error, 0.5 is a reasonable decision boundary. A review budget or unequal costs can move the boundary."
  - q: "Can I tune the threshold on the test set?"
    a: "Use validation data to choose the cutoff. If you keep changing it after seeing test results, those results influence the decision and lose their value as an independent estimate."
  - q: "Does changing the threshold retrain the model?"
    a: "No. The scores and their order stay the same. The threshold changes which scores trigger an action. Save it with the model version so you can reproduce a decision."
---

A model gives a support ticket a score of 0.47. Should you wake someone up? To pick a classification threshold, decide what each mistake costs, then count those mistakes at different cutoffs on validation data.

## 1. Define what a positive prediction does

Suppose a positive prediction sends a ticket straight to an on-call engineer. A false positive interrupts them for a routine issue. A false negative leaves an urgent ticket in the ordinary queue.

For this exercise a missed urgent ticket costs five points and a false alarm costs one. Those are assumptions. If you do this at work, estimate the cost with the people who handle the queue. Use the same unit for both.

## 2. Score each distinct decision

Here are six tickets the model did not train on. Each pair holds the model score and the real label. A label of 1 means urgent. We alert when the score is **greater than or equal to** the threshold.

```python
tickets = [(0.92, 1), (0.81, 0), (0.72, 1),
           (0.55, 0), (0.47, 1), (0.21, 0)]

def evaluate(cutoff):
    alerts = sum(score >= cutoff for score, label in tickets)
    false_alarms = sum(score >= cutoff and label == 0
                       for score, label in tickets)
    misses = sum(score < cutoff and label == 1
                 for score, label in tickets)
    return alerts, false_alarms, misses, false_alarms + 5 * misses

cutoffs = {score for score, _ in tickets} | {0.50, float("inf")}
for cutoff in sorted(cutoffs, reverse=True):
    print(cutoff, *evaluate(cutoff))
```

```text
inf 0 0 3 15
0.92 1 0 2 10
0.81 2 1 2 11
0.72 3 1 1 6
0.55 4 2 1 7
0.5 4 2 1 7
0.47 5 2 0 2
0.21 6 3 0 3
```

Read each row as cutoff, alerts, false alarms, misses and total cost. The first row simulates sending no alerts. The last sends every ticket. Between two consecutive scores you can move the cutoff without changing a single decision.

## 3. Add the constraint you actually have

At 0.50 you send four alerts and miss one urgent issue. At 0.47 you send five and catch all three urgent issues for a cost of two. That is the cheapest row here.

Now give the engineer time for only three alerts in this batch. Cross out every row with more than three. The lowest cost left is six at 0.72. You changed the right answer without changing the model.

A fixed threshold cannot guarantee a hard cap tomorrow. If only three tickets can be reviewed per shift, sort within the shift, decide how to handle ties and test that policy on complete shifts.

## 4. Freeze the rule and try fresh data

Use a second, untouched sample with the mix of tickets you expect in production. Log the cutoff, alert count, misses and false alarms. Six tickets are enough to check the arithmetic. They cannot establish a reliable production threshold.

[Compare precision and recall](/compare/precision-vs-recall) to explain the decision to your team. The [model evaluation lesson](/learn/ml-fundamentals/model-evaluation) takes about 90 minutes and shows how to trace a curve across thresholds. Recheck the rule when the mix of urgent and routine tickets changes.

{{faq}}
