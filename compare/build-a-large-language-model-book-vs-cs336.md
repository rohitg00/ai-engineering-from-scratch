---
slug: build-a-large-language-model-book-vs-cs336
type: comparison
group: courses
title: "CS336 vs Build a Large Language Model From Scratch (2026)"
description: "Stanford CS336, Raschka's Build a Large Language Model (From Scratch) and AI Engineering from Scratch compared: cost, prerequisites, scope and hardware."
phrase: "cs336"
searches: 3600
difficulty: 39
searches_date: 2026-12-04
searches_source: "DataForSEO Labs keyword_overview (US, en), pulled 2026-12-04 via treg; data last updated 2026-11-19. The book's title phrase (1,300 searches) is reserved for a separate guide, so this page targets the course name."
updated: 2026-12-09
lessons:
  - phases/07-transformers-deep-dive/02-self-attention-from-scratch
  - phases/07-transformers-deep-dive/07-gpt-causal-language-modeling
  - phases/07-transformers-deep-dive/12-kv-cache-flash-attention
  - phases/07-transformers-deep-dive/13-scaling-laws
  - phases/10-llms-from-scratch/02-building-a-tokenizer
  - phases/10-llms-from-scratch/03-data-pipelines
  - phases/10-llms-from-scratch/04-pre-training-mini-gpt
  - phases/10-llms-from-scratch/05-scaling-distributed
  - phases/10-llms-from-scratch/06-instruction-tuning-sft
  - phases/10-llms-from-scratch/08-dpo
  - phases/10-llms-from-scratch/10-evaluation
  - phases/11-llm-engineering/08-fine-tuning-lora
sources:
  - https://cs336.stanford.edu/
  - https://www.manning.com/books/build-a-large-language-model-from-scratch
  - https://github.com/rasbt/LLMs-from-scratch
  - https://github.com/rohitg00/ai-engineering-from-scratch
faq:
  - q: "Is Stanford CS336 free to follow?"
    a: "The course site states no price. It publishes lecture materials, links a YouTube playlist of recordings and links the assignment code, and it has a section on GPU compute for people following along at home. As we read the site, graded submission through Gradescope, office hours and the five units of credit are for enrolled Stanford students."
  - q: "How much does Build a Large Language Model (From Scratch) cost?"
    a: "On Manning's page on 4 December 2026 the list price was $54.99 for the eBook and $59.99 for print, which includes the eBook. A 35% discount was showing that day, and the book is included with a Manning subscription. The code repository on GitHub is public."
  - q: "Do I need a GPU for CS336 or for the book?"
    a: "For the book, no: its repository says the main chapter code is designed to run on conventional laptops. For CS336, yes for parts of it. The course recommends debugging on CPU first, then using GPUs for the training runs in assignments 1, 4 and 5 and the benchmarking in assignment 2."
  - q: "Which is harder, CS336 or the book?"
    a: "CS336 asks for much more. It expects proficiency in Python, experience with deep learning and systems optimization, college calculus and linear algebra, probability, and a prior machine learning course, and says students get minimal scaffolding. The book's repository names a strong foundation in Python, Manning's page adds some machine learning knowledge, and an appendix introduces PyTorch."
  - q: "Can I use all three together?"
    a: "Yes. A workable order is the book first for a complete small model on a laptop, then CS336's assignments for systems, data and scaling work at a harder level. AI Engineering from Scratch, which publishes this page, has lessons that can serve as a written reference on single topics, and as the next step when you move to building applications."
---

Read Sebastian Raschka's Build a Large Language Model (From Scratch) if you want one guided project that runs on a laptop. Follow Stanford CS336 if you already know deep learning and want graduate-level assignments with little scaffolding, including systems and data work. AI Engineering from Scratch covers the same core in free written lessons and continues into applications.

This page is written by the maintainers of AI Engineering from Scratch.

## CS336 vs the book vs AI Engineering from Scratch at a glance

| | Build a Large Language Model (From Scratch) | Stanford CS336: Language Modeling from Scratch | AI Engineering from Scratch |
|---|---|---|---|
| Best for | A first complete LLM build, alone, on a laptop | Engineers with deep learning experience who want hard, open-ended assignments | Readers who want the LLM core plus the application work after it |
| What it is | A 368-page book by Sebastian Raschka (Manning, September 2024) with a public code repository | A 5-unit Stanford course; the Spring 2026 offering lists 19 lectures and 5 assignments | A written curriculum: 542 lessons in 20 phases, 24 of them in the LLMs from Scratch phase |
| Price | List price $54.99 eBook, $59.99 print with eBook. Code repository is public | Not stated. Lecture materials, recordings and assignment code are linked publicly | Free |
| Prerequisites | A strong foundation in Python (repository); Manning's page adds some knowledge of machine learning. PyTorch basics useful, not required | Proficient Python, deep learning and systems experience, calculus, linear algebra, probability, a prior ML course | You can write code; Python helps |
| Scope | Text data, attention, a GPT model, pretraining, fine-tuning for classification and for instructions; LoRA in an appendix | Tokenizer, model and optimizer; profiling and a Triton FlashAttention2; scaling laws; Common Crawl data filtering; fine-tuning and reinforcement learning for reasoning | Tokenizers, data pipelines, pre-training a small GPT, distributed training, instruction tuning, RLHF, DPO, evaluation, quantization, inference |
| Hardware | Main chapter code runs on conventional laptops | GPUs for some assignments; the site lists cloud prices of $4.99 to $7.49 an hour for one B200 | Not stated as a single requirement; it varies by lesson |
| Video | A 17-hour 15-minute companion video course | Lecture recordings in a YouTube playlist | None |
| Exercises | Exercises in each chapter with solutions; a free 170-page Test Yourself PDF | Five assignments with minimal scaffolding | Runnable code in every lesson and a short quiz in most (392 of 542 on 4 December 2026) |
| Credit or certificate | Not stated | 5 units; as we read the site, for enrolled Stanford students | No course certificate. Each graded project offers a completion certificate you download after your own local grader report passes every stage; it is self-attested, not proctored or independently verified |
| Language and library | Python and PyTorch, with no external LLM libraries | Mostly Python, with PyTorch | Python with NumPy and PyTorch; many lessons add TypeScript, and some add Rust, Julia or Go |

Rows for the book and the course come from their own pages, listed in this page's sources and read on 2026-12-04. Manning showed a 35% discount that day, so the price you see may be lower. The GPU prices are the ones the CS336 site lists as public pricing on 28 March 2026. This page is written by the maintainers of AI Engineering from Scratch, so read the third column as a publisher describing its own work.

## When to choose each

### Choose the book when

- You want one project from the first page to the last. Manning describes it as coding a base model, turning it into a text classifier, and then into a chatbot that follows instructions.
- You only have a laptop. The repository says the main chapters are designed to run on one in a reasonable time.
- You want an author's single voice and a fixed text. The repository says its main code is kept in line with the print book.
- You want to check yourself. Each chapter has exercises with solutions, and Manning offers a free PDF of about 30 quiz questions per chapter.
- You are new to PyTorch. Appendix A is an introduction to it.

### Choose CS336 when

- You already meet its prerequisites: deep learning, PyTorch, and systems ideas such as the memory hierarchy.
- You want the parts a small build skips: profiling, a custom attention kernel, distributed training, fitting a scaling law, and turning raw Common Crawl dumps into training data.
- You want difficulty. The course site says students will write at least an order of magnitude more code than in other classes.
- You want lectures by Stanford faculty. The Spring 2026 instructors are Tatsunori Hashimoto and Percy Liang.
- You are a Stanford student and want the units.

### Choose AI Engineering from Scratch when

- You want the material free and in the browser, with no purchase.
- You want to look up one topic, such as byte pair encoding or DPO, without committing to a whole book or quarter.
- You also need what happens after the model exists: retrieval, tool use, agents, evaluation and serving are separate phases in the same curriculum.
- You want some of the code in a language other than Python.

## Where this curriculum is weaker

- **Depth on one build.** The book spends 368 pages on a single model and keeps one codebase from start to finish. Here the same ground is split across separate lessons.
- **Systems work at scale.** CS336's assignments have you write a Triton FlashAttention2, build distributed training and process Common Crawl data. This curriculum has lessons on those topics, not assignments of that size.
- **No lectures.** The book has a companion video course and CS336 has recordings. This curriculum has none.
- **No credit and no printed text.** There are no units, no course certificate and no physical book. Graded projects offer only a self-attested completion certificate, which is not proctored or independently verified.
- **No assessed work.** CS336 grades enrolled students' assignments. Here you run the code and take a short quiz; nobody marks it.
- **Authorship.** The book is by one named author and CS336 by a university course staff. This curriculum is written by a maintainer and community contributors.

## How the three line up

The book and CS336 share a starting point: tokenizer, attention, a transformer language model, a training loop. They differ in what comes next. The book goes to fine-tuning a small model for two tasks. CS336 goes to systems, scaling, data and alignment. This curriculum's LLMs from Scratch phase covers a similar list at lesson size and then hands over to phases on applications. For video courses on similar ground, see [Karpathy Zero to Hero vs fast.ai](/compare/karpathy-zero-to-hero-vs-fastai).

{{faq}}

## Learn it by building

These lessons in this curriculum cover the same topics as the book's chapters and the course's assignments:

1. [Building a Tokenizer from Scratch](/learn/llms-from-scratch/building-a-tokenizer): book chapter 2; CS336 assignment 1.
2. [Self-Attention from Scratch](/learn/transformers-deep-dive/self-attention-from-scratch): book chapter 3.
3. [GPT — Causal Language Modeling](/learn/transformers-deep-dive/gpt-causal-language-modeling): book chapter 4.
4. [Pre-Training a Mini GPT (124M Parameters)](/learn/llms-from-scratch/pre-training-mini-gpt): book chapter 5; CS336 assignment 1.
5. [KV Cache, Flash Attention & Inference Optimization](/learn/transformers-deep-dive/kv-cache-flash-attention) and [Scaling: Distributed Training, FSDP, DeepSpeed](/learn/llms-from-scratch/scaling-distributed): the topics of CS336 assignment 2.
6. [Scaling Laws](/learn/transformers-deep-dive/scaling-laws): CS336 assignment 3.
7. [Data Pipelines for Pre-Training](/learn/llms-from-scratch/data-pipelines): CS336 assignment 4.
8. [Instruction Tuning (SFT)](/learn/llms-from-scratch/instruction-tuning-sft) and [DPO: Direct Preference Optimization](/learn/llms-from-scratch/dpo): book chapter 7; CS336 assignment 5.
9. [Fine-Tuning with LoRA & QLoRA](/learn/llm-engineering/fine-tuning-lora): book appendix E.
10. [Evaluation: Benchmarks, Evals, LM Harness](/learn/llms-from-scratch/evaluation): the subject of a CS336 lecture.
