---
slug: aiefs-vs-hugging-face-llm-course
type: comparison
group: courses
title: "AI Engineering from Scratch vs Hugging Face LLM Course"
description: "Decide whether to start with a Python BPE implementation or Hugging Face Tokenizers. Train both on the same tiny corpus and compare what each teaches."
updated: 2026-12-18
lessons:
  - phases/05-nlp-foundations-to-advanced/19-subword-tokenization
  - phases/10-llms-from-scratch/04-pre-training-mini-gpt
  - phases/11-llm-engineering/10-evaluation
sources:
  - https://huggingface.co/learn/llm-course/chapter1/1
  - https://huggingface.co/learn/llm-course/chapter6/5
  - https://huggingface.co/learn/llm-course/chapter6/8
  - https://huggingface.co/docs/tokenizers/v0.22.2/en/quicktour
  - https://github.com/huggingface/tokenizers/releases
faq:
  - q: "Do I need a Hugging Face account to train the sample tokenizer?"
    a: "No. Install the local Tokenizers library and use the sample corpus below. Publishing the result to the Hub is a different step and is not part of this comparison."
---

Choose AI Engineering from Scratch if you need to debug how merge rules change a tokenizer’s output before connecting it to a model. Choose the Hugging Face LLM Course if your team uses Transformers and you need to build and save a tokenizer in that ecosystem. If you already have a working Hub workflow, don't move it just for the theory: both courses explain BPE from scratch, and you can do either lesson without migrating a model.

## Do the same job: learn one BPE merge and encode a new word

**Input:** Train on `abab`, `abac` and `abad`. Limit training to the first new merged token and inspect the tokens for the held-out word `abc`.

For **AI Engineering from Scratch**, open Python in `phases/05-nlp-foundations-to-advanced/19-subword-tokenization/code` in [the curriculum repository](https://github.com/rohitg00/ai-engineering-from-scratch). The [subword tokenization lesson](/learn/nlp-foundations-to-advanced/subword-tokenization) exposes the learned merge list directly.

```python
from main import encode_bpe, train_bpe

merges, _ = train_bpe("abab abac abad", num_merges=1)
print(merges)
print(encode_bpe("abc", merges))
```

```text
[('a', 'b')]
['ab', 'c', '</w>']
```

For the **Hugging Face LLM Course**, install `tokenizers==0.22.2` in a Python environment and follow the [BPE tokenizer setup](https://huggingface.co/learn/llm-course/chapter6/8). This small adaptation uses whitespace splitting, not the course’s GPT-2 byte-level setup, so four base characters plus one unknown token and one merge give a six-token vocabulary.

```python
from tokenizers import Tokenizer, models, pre_tokenizers, trainers

tokenizer = Tokenizer(models.BPE(unk_token="[UNK]"))
tokenizer.pre_tokenizer = pre_tokenizers.WhitespaceSplit()
trainer = trainers.BpeTrainer(vocab_size=6, special_tokens=["[UNK]"])
tokenizer.train_from_iterator(["abab", "abac", "abad"], trainer)
print(tokenizer.encode("abc").tokens)
tokenizer.save("tokenizer.json")
```

```text
['ab', 'c']
```

Both learn `ab`. The curriculum toy adds an end-of-word marker; this library configuration does not. Check the exact tokens and IDs you need before assuming another configuration is equivalent.

## What changes the decision?

| Decision | AI Engineering from Scratch | Hugging Face LLM Course |
| --- | --- | --- |
| Can I inspect merge logic? | Yes: the [lesson implementation](/learn/nlp-foundations-to-advanced/subword-tokenization) exposes pair counting and ordered merges. | Yes: [chapter 6.5](https://huggingface.co/learn/llm-course/chapter6/5) also walks through merge counting in Python, including tie-breaking differences. |
| Which tools do I need? | The [Python implementation](/learn/nlp-foundations-to-advanced/subword-tokenization) uses the standard library in this exercise. | The [library exercise](https://huggingface.co/learn/llm-course/chapter6/8) uses the Python Tokenizers package; the local example needs no Hub account. |
| What can I export? | The toy yields merge pairs and tokens; the lesson functions don't write a production tokenizer file. | The [Tokenizers quicktour](https://huggingface.co/docs/tokenizers/v0.22.2/en/quicktour) shows how to save and reload a full tokenizer as JSON. |
| What about credentials? | Free learning access; [project completion certificates are self-attested](/projects), not evidence that this exercise was proctored. | The [LLM Course FAQ](https://huggingface.co/learn/llm-course/chapter1/1) says the course has no certification. That statement is about the LLM Course, not every Hugging Face course. |

## Price for the same four-week study block

One learner trains the toy tokenizer once locally and encodes 100 words on a computer they already have. **AI Engineering from Scratch: $0** ([course access](/about)). **Hugging Face LLM Course: $0** ([course FAQ](https://huggingface.co/learn/llm-course/chapter1/1)). No subscription minimum, paid add-on or per-token charge applies to either local run. Optional hosted compute is outside this comparison.

## What switching involves

Keep your raw training text and make a small regression set containing spaces, punctuation, non-ASCII text and rare words. The lesson’s merge list alone does not carry the library configuration, vocabulary IDs, normalization or special tokens. Train or implement the target tokenizer, then compare tokens, IDs and decoded text on the regression set. If a checkpoint already expects the old token IDs, keep its tokenizer with it unless you plan to retrain or adapt the model. Reconnect the tokenizer path in training and inference; the local example does not require an API integration.

## Research and verification

Prepared by the AI Engineering from Scratch site team, which publishes one of the courses. Facts checked **December 18, 2026**. Recheck the course FAQ and Tokenizers release notes when the package or lesson changes, then rerun the fixture before changing the displayed output.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Shared toy corpus learns the same first merge; the outputs use different end-of-word conventions | [Curriculum lesson](/learn/nlp-foundations-to-advanced/subword-tokenization), [Hugging Face BPE walkthrough](https://huggingface.co/learn/llm-course/chapter6/8), [Tokenizers releases](https://github.com/huggingface/tokenizers/releases) | Curriculum snapshot `ef9a9968a`; Tokenizers 0.22.2 | 2026-12-18 | Firsthand, local Python fixture; not the stock GPT-2 recipe |
| Public access, credential policy and JSON export | [Curriculum](/about), [Hugging Face course FAQ](https://huggingface.co/learn/llm-course/chapter1/1), [Tokenizers quicktour](https://huggingface.co/docs/tokenizers/v0.22.2/en/quicktour) | Public LLM Course; local package | 2026-12-18 | Documented only |

{{faq}}
