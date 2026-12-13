---
slug: how-to-chunk-documents-for-rag
type: guide
group: retrieval
title: "How to Chunk Documents for RAG and Test the Split"
description: "Split the same document two ways in Python. Find the missing condition, measure what fits in one chunk and decide when overlap earns its indexing cost."
updated: 2026-12-12
lessons:
  - phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag
  - phases/11-llm-engineering/07-advanced-rag
  - phases/19-capstone-projects/64-chunking-strategies-advanced
sources:
  - https://arxiv.org/abs/2601.14123
faq:
  - q: "What is a good chunk size for RAG?"
    a: "Start with the smallest complete unit that can answer a question, such as a policy clause with its heading. Measure its length with your embedding model's tokenizer. Compare a smaller and a larger split on the same questions and context budget."
  - q: "Should I overlap every chunk?"
    a: "Start without overlap when sections stand on their own. Add overlap where your test cases show evidence crossing boundaries. Count duplicate results as well as recovered answers."
  - q: "How do I chunk a table?"
    a: "Keep the table title, column labels and units with each group of rows. Keep each row intact. Test whether someone reading a single chunk can tell which plan, date and unit a number belongs to."
---

Read the sentence “Refunds are available within 14 days.” Can you tell which subscription it covers? If you need the previous line, your retriever probably does too.

## 1. Mark the smallest piece of evidence you need

A chunk is a piece of a document that your search system can return independently. Take a real question and underline everything you would need to defend the answer. Include the heading, conditions, units and exceptions.

For a question about a monthly refund, the evidence is the plan name **and** its deadline. A word count cannot tell you that the two belong together.

## 2. Cut the same document two ways

Run this in Python. The first splitter takes six words at a time. The second keeps each short section together. We use words so you can inspect the boundary by eye. Your model counts tokens.

```python
page = """Monthly
Refunds are available within 14 days.

Annual
Refunds are available within 30 days."""

words = page.split()
fixed = [" ".join(words[i:i+6]) for i in range(0, len(words), 6)]
sections = page.split("\n\n")
cases = [("Monthly", "14 days"), ("Annual", "30 days")]

def covered(chunks, plan, deadline):
    return any(plan in chunk and deadline in chunk for chunk in chunks)

for name, chunks in [("fixed", fixed), ("sections", sections)]:
    hits = sum(covered(chunks, *case) for case in cases)
    print(name, hits, "of", len(cases))
    print(repr(chunks[0]))
```

```text
fixed 0 of 2
'Monthly Refunds are available within 14'
sections 2 of 2
'Monthly\nRefunds are available within 14 days.'
```

The first chunk lost the unit. In the second plan the split falls **before** the number. The entire document contains both answers, yet no fixed chunk contains either complete pair.

This checks whether an answer could fit in one retrieved passage. It does not measure where a search engine ranks that passage. It can also give false credit if a long chunk mixes unrelated facts. Check that each deadline actually belongs to its heading.

## 3. Make the split work on a longer page

Start a new section at each heading. If a section exceeds the embedding model's input limit, split it at paragraphs, then at sentences. Carry the heading into each piece and count its tokens against the limit. If one sentence still exceeds the limit, split that sentence and keep its source offsets.

Store a document ID, section path and source span with each piece. When you change chunk size, the old chunk IDs disappear. The original source spans still tell you which passages cover the answer as long as the document version stays fixed.

The [chunking lesson](/learn/nlp-foundations-to-advanced/chunking-strategies-rag) takes about an hour and walks through several ways to split the same input.

## 4. Decide whether overlap earns its keep

Take ten questions where a split lost evidence. Compare the section splitter with a version that repeats the previous sentence. Hold the retriever and the number of tokens sent to the generator fixed.

Count how many answers you recovered, how many repeated passages occupied the available space and how many extra tokens you indexed. Repeating the previous sentence is expensive if it pushes the only sentence about an exception out of the prompt.

Once each answer has a fair chance to appear, [measure recall and inspect the mistakes](/how-to/evaluate-rag). If the evidence exists but never ranks, [compare keyword and vector search](/compare/bm25-vs-vector-search).

{{faq}}
