---
slug: how-to-build-a-rag-pipeline
type: guide
group: retrieval
title: "How to Build a RAG Pipeline in Python from Scratch"
description: "Build a small retrieval-augmented generation pipeline in Python. Retrieve a policy, cite the right sentence and test what happens when the answer is missing."
updated: 2026-12-12
lessons:
  - phases/11-llm-engineering/06-rag
  - phases/05-nlp-foundations-to-advanced/14-information-retrieval-search
  - phases/19-capstone-projects/69-end-to-end-rag-system
sources:
  - https://arxiv.org/abs/2005.11401
faq:
  - q: "Do I need a vector database for RAG?"
    a: "No. You need a way to retrieve evidence. You can scan a handful of passages in memory. Move to an index when measured latency, filtering or the size of your collection calls for one."
  - q: "Does RAG train the language model on my documents?"
    a: "The pipeline here passes text to the model with each question. The model weights stay fixed. When a policy changes, update the indexed passage and check the answer again."
  - q: "Does a citation guarantee that an answer is correct?"
    a: "A citation identifies a source. Check whether the source supports the exact claim, applies to this customer and is still in force. A citation to the annual plan can be real and still give a monthly customer the wrong deadline."
---

A customer asks how long they have to request a refund. Your handbook says 14 days in one paragraph and 30 in the next. The first thing to build is a way to see which paragraph your program chose.

## 1. Write down the answer before you build the index

Retrieval-augmented generation (RAG) finds evidence at question time and gives it to a generator. Start with one answer you can check by hand. For a monthly subscription, the answer must say **14 days** and point to the monthly policy.

Give each passage a stable ID. If two passages share the same title, the ID lets you tell which one made it into the answer. Keep the plan name on the same line as the deadline.

## 2. Retrieve a passage and generate a cited answer

Save this as `refunds.py` and run `python3 refunds.py`. The retriever counts shared words. A small template stands in for a language model so you can check the answer and its source without an API key.

```python
import re

policies = {
    "annual": "Annual plans allow refunds within 30 days.",
    "monthly": "Monthly plans allow refunds within 14 days.",
    "export": "Data exports expire after 7 days.",
}

def words(text):
    return set(re.findall(r"[a-z]+", text.lower()))

def retrieve(question):
    query = words(question)
    scores = {key: len(query & words(text))
              for key, text in policies.items()}
    best = max(scores.values(), default=0)
    hits = [key for key, score in scores.items() if score == best]
    return hits[0] if best and len(hits) == 1 else None

def generate(key, passage):
    match = re.search(r"refunds within (\d+) days", passage)
    if not match:
        return "I need more information."
    return f"You have {match[1]} days to request a refund. [{key}]"

def answer(question):
    key = retrieve(question)
    if key is None:
        return "I need more information."
    return generate(key, policies[key])

print(answer("When do monthly plans allow refunds?"))
print(answer("When do plans allow refunds?"))
print(answer("Can I pay by cheque?"))
```

```text
You have 14 days to request a refund. [monthly]
I need more information.
I need more information.
```

The second question ties. Ask which plan the customer bought. The third has no matching words. Ask for another source. Those are two different reasons to stop, even though this small program prints the same reply.

## 3. Break the first version

Try `Can I pause monthly plans?`. The monthly policy wins on two words and answers a question nobody asked. A unique match tells you which passage scored highest. It says nothing about whether the passage contains an answer.

Keep that question as a regression test. For this small application you can require a supported intent such as refunds before replying. In a wider system you need to check whether each claim has evidence.

## 4. Give a language model the same evidence

Keep `retrieve`. Pass the question into `generate` alongside the ID and passage. Replace the template with a model call using the following input. Here is the entire prompt for the first case, so you can also try it in a chat window.

```text
Answer the question using only the passage below.
If the passage leaves the question open, say "Insufficient evidence".
Quote the sentence that supports your answer and give its ID.

Passage [monthly]: Monthly plans allow refunds within 14 days.
Question: When do monthly plans allow refunds?
```

Change only the question to the one about pausing. A useful answer now says the evidence is insufficient. In code, reject invented IDs and check that the quoted sentence appears in the source. Read a sample of answers to catch real quotes attached to unrelated claims.

The [RAG lesson](/learn/llm-engineering/rag) takes about 90 minutes and connects retrieval to generation. Keep the inputs and outputs above as fixtures when you change the implementation.

## 5. Change one fact

Replace 14 with 10 in the monthly policy and rerun the first question. The answer should change. The annual answer should stay at 30. If your application still says 14, inspect the retrieved text and any cached answer before editing the prompt.

When two plans land in the same passage, [split the document at the policy boundary](/how-to/chunk-documents-for-rag). If the right passage already arrives and the answer still fails, [score retrieval and generation separately](/how-to/evaluate-rag).

{{faq}}
