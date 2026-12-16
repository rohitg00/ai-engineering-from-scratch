---
slug: how-to-evaluate-rag
type: guide
group: retrieval
title: "How to Evaluate RAG with a Small Test Set in Python"
description: "Find out whether retrieval or generation broke. Calculate recall@k, check each answer against its evidence and catch questions your RAG system should decline."
updated: 2026-12-12
lessons:
  - phases/11-llm-engineering/10-evaluation
  - phases/19-capstone-projects/68-rag-eval-precision-recall
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://arxiv.org/abs/2309.15217
faq:
  - q: "What is the difference between hit rate and recall@k?"
    a: "Hit rate counts questions with at least one relevant result in the first k. Recall@k measures how much of the relevant set you recovered. If a question needs two passages and you get one, that is a hit with 50% recall."
  - q: "Can I evaluate RAG without an LLM judge?"
    a: "Yes. Label relevant evidence, score the retrieved IDs in code and review the claims in a small set of answers yourself. Save the cases that caused disagreement before automating the review."
  - q: "Can a faithful RAG answer still be wrong?"
    a: "Yes. The model can quote an expired policy perfectly. Check the version of the source and compare the result with a current reference answer as a separate test."
---

Your RAG app tells a monthly customer they have 30 days to ask for a refund. The policy says 14. Save the exact passages the model saw. That one record tells you which experiment to run next.

## 1. Make a test set you can grade by hand

Start with questions people actually ask. Label the evidence before you look at your system's ranking. In this example the monthly and annual plans live in separate passages. You need both to compare them.

| Question | Required evidence IDs | Acceptable answer |
| --- | --- | --- |
| What is the monthly deadline? | monthly | 14 days |
| How do the two plans differ? | monthly, annual | 14 days vs 30 days |
| Can I pause a plan? | None | The policies do not say |

Save the source version and the text span behind each label. If you later [change chunk boundaries](/how-to/chunk-documents-for-rag), map those spans to the new IDs before comparing scores.

## 2. Score retrieval before reading the answers

Recall@k is the fraction of relevant items that appear in the first k results. Replace the rankings in this script with your own logged passage IDs. Each question with known evidence gets one vote in the average.

```python
cases = [
    ("monthly", {"monthly"}, ["annual", "monthly"]),
    ("compare", {"monthly", "annual"}, ["monthly", "export"]),
    ("pause", set(), ["monthly", "annual"]),
]

for k in (1, 2):
    scores = []
    for question, gold, ranked in cases:
        if not gold:
            continue
        found = gold.intersection(ranked[:k])
        scores.append(len(found) / len(gold))
    print(f"Recall@{k}: {sum(scores) / len(scores):.0%}")
```

```text
Recall@1: 25%
Recall@2: 75%
```

At rank one the first question gets zero and the second gets half. At rank two the first gets full credit and the second still gets half. The average improved, but the system still cannot compare the plans from the evidence it retrieved.

We excluded the pause question because there are zero relevant passages. Keep a separate count of how often your system correctly declines those questions. Also track refusals on answerable questions so a system that always declines cannot pass.

## 3. Replay the answer with the right passage

For each failure, keep the question, instructions and model fixed. Substitute the evidence you labeled. Now compare the original answer to the replay.

| What you observe | What to inspect next |
| --- | --- |
| The replay fixes the deadline | Look for the monthly clause in the index and then in the ranked list. |
| Search finds the clause but the model never sees it | Check filtering, reranking and prompt truncation. |
| The model sees 14 days and still answers 30 | Inspect conflicting examples in the prompt and check which plan the answer names. |
| It makes up a pause policy | Check the fallback for questions with insufficient evidence. |

A single replay is a clue. Repeat uncertain cases, especially if the model sometimes answers correctly with identical input.

## 4. Grade claims separately from coverage

Suppose the answer says the monthly plan allows refunds within 14 days and there is no processing fee. The first claim is supported. The second has no evidence. Mark the unsupported fee even though the answer contains the string `14 days`.

Now try an answer that gives only the monthly deadline when the user asked for a comparison. Every claim can be faithful and the answer can still be incomplete.

The [LLM evaluation lesson](/learn/llm-engineering/evaluation) takes about 45 minutes. The [RAG evaluation capstone](/learn/capstone-projects/rag-eval-precision-recall) adds ranking metrics and a repeatable test harness. Keep a second set of untouched questions for the final check after tuning.

{{faq}}
