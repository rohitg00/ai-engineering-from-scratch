---
slug: best-llm-courses
type: comparison
group: courses
title: "Best LLM Courses in 2026: Learn How LLMs Work"
description: "Eight courses that teach how LLMs work from scratch, compared on cost, length, prerequisites and what you build. Published by one of them, placed sixth."
phrase: "llm course"
searches: 480
difficulty: 36
searches_date: 2026-12-09
searches_source: "DataForSEO Labs keyword_overview (US, en), pulled 2026-12-09 via treg; data last updated 2026-11-16. The same pull measured 'llm from scratch' at 590 searches (difficulty 30) and 'best llm course' at 50 (difficulty 0). 'llm from scratch' is close to the title of the book covered on the CS336 comparison, so this page targets the course phrase."
updated: 2026-12-09
lessons:
  - phases/03-deep-learning-core/03-backpropagation
  - phases/03-deep-learning-core/10-mini-framework
  - phases/10-llms-from-scratch/02-building-a-tokenizer
  - phases/07-transformers-deep-dive/02-self-attention-from-scratch
  - phases/07-transformers-deep-dive/04-positional-encoding
  - phases/07-transformers-deep-dive/07-gpt-causal-language-modeling
  - phases/10-llms-from-scratch/04-pre-training-mini-gpt
  - phases/07-transformers-deep-dive/12-kv-cache-flash-attention
  - phases/07-transformers-deep-dive/11-mixture-of-experts
  - phases/10-llms-from-scratch/06-instruction-tuning-sft
  - phases/10-llms-from-scratch/07-rlhf
  - phases/10-llms-from-scratch/11-quantization
sources:
  - https://karpathy.ai/zero-to-hero.html
  - https://github.com/karpathy/build-nanogpt
  - https://www.manning.com/books/build-a-large-language-model-from-scratch
  - https://github.com/rasbt/LLMs-from-scratch
  - https://www.freecodecamp.org/news/code-an-llm-from-scratch-theory-to-rlhf/
  - https://cs336.stanford.edu/
  - https://www.deeplearning.ai/courses/how-transformer-llms-work
  - https://huggingface.co/learn/llm-course/chapter1/1
  - https://github.com/mlabonne/llm-course
  - https://github.com/rohitg00/ai-engineering-from-scratch
faq:
  - q: "What is the best course to learn how LLMs work from scratch?"
    a: "For most people who can already write Python, Andrej Karpathy's Neural Networks: Zero to Hero. It builds backpropagation, then a character-level language model, then a GPT and its tokenizer, in eight videos. If you prefer a book that runs on a laptop, take Sebastian Raschka's Build a Large Language Model (From Scratch). If you already know deep learning and want systems and scale, take Stanford CS336."
  - q: "Can I learn how LLMs work for free?"
    a: "Yes. Zero to Hero, build-nanogpt, the freeCodeCamp course and CS336's recordings are public videos, and the Hugging Face LLM Course says it is completely free. The Raschka book has a list price of $54.99 for the eBook, though its code repository is public. Free can still cost compute: build-nanogpt estimates about $10 of cloud GPU time, and CS336 lists GPU rental prices for self-study."
  - q: "Do I need a GPU to learn LLMs from scratch?"
    a: "Not to start. Raschka's repository says the main chapter code runs on conventional laptops, and Zero to Hero starts with micrograd and a bigram character-level model. You need a GPU later: build-nanogpt recommends a cloud GPU box to reproduce GPT-2 (124M), and CS336 recommends GPUs for the training runs and benchmarking in four of its five assignments."
  - q: "What math do I need before an LLM course?"
    a: "Less than you might think for the entry courses. Zero to Hero asks for solid Python and intro-level math, such as a derivative and a Gaussian. Hugging Face asks for good Python and suggests an introductory deep learning course first. CS336 asks for college calculus, linear algebra, probability and statistics, and a prior machine learning course."
  - q: "Should I learn how LLMs work before building LLM applications?"
    a: "It helps but is not required. Knowing how tokenization, attention and sampling work makes prompt, context and cost problems easier to reason about. DeepLearning.AI's How Transformer LLMs Work is a short option if you only want the intuition. If your goal is applications, a few weeks on internals is usually enough before moving on."
---

Andrej Karpathy's Neural Networks: Zero to Hero is the best starting point for most people who can write Python: eight public videos that build backpropagation, then a GPT and its tokenizer, from scratch in code. Choose Sebastian Raschka's Build a Large Language Model (From Scratch) if you prefer a book that runs on a laptop, and Stanford CS336 if you already know deep learning. This list is published by the maintainers of AI Engineering from Scratch, placed sixth.

## The 8 LLM courses at a glance

| # | Course | Best for | Cost | Length and format | Prerequisites | What you build |
|---|---|---|---|---|---|---|
| 1 | Neural Networks: Zero to Hero (Andrej Karpathy) | Understanding LLMs by building one, step by step | Not stated; public YouTube videos | 8 videos, 14h32m in total; the syllabus says "ongoing" | Solid Python, intro-level math | micrograd, a character-level language model, a GPT, a GPT tokenizer |
| 2 | Build a Large Language Model (From Scratch) (Sebastian Raschka) | One complete build, in a book, on a laptop | List price $54.99 eBook, $59.99 print; code public | 368 pages; a 17h15m companion video course | A strong foundation in Python | A GPT model, pretrained, then fine-tuned for classification and to follow instructions |
| 3 | Let's reproduce GPT-2 (Karpathy, build-nanogpt) | Training a real-size small model after Zero to Hero | Not stated; about $10 of cloud GPU time, per the README | One video lecture with step-by-step commits | Not stated; follows Zero to Hero | GPT-2 (124M) from an empty file; no chat fine-tuning |
| 4 | Code an LLM From Scratch: Theory to RLHF (freeCodeCamp) | Modern parts and alignment in one long video | Not stated; public YouTube video | About 6 hours; code on GitHub | Not stated | A small model with RMSNorm, RoPE, KV cache and MoE, then SFT, a reward model and RLHF with PPO |
| 5 | Stanford CS336: Language Modeling from Scratch | Systems, data and scale at graduate level | Not stated; recordings and assignments are public; GPUs rent for $4.99 to $7.49 an hour | 19 lectures and 5 assignments in Spring 2026 | Python, deep learning and systems, calculus, linear algebra, probability, a prior ML course | Tokenizer, model and optimizer; FlashAttention2 in Triton; scaling laws; data filtering; SFT and RL for reasoning |
| 6 | AI Engineering from Scratch (this site) | Written lessons that build each part, then go on to applications | Free | 24 lessons in the LLMs from Scratch phase, 16 in Transformers Deep Dive; no video | You can write code; Python helps | Tokenizer, attention, a GPT, pre-training, SFT, RLHF, DPO, quantization, in separate lessons |
| 7 | How Transformer LLMs Work (DeepLearning.AI) | A short visual explanation before or instead of building | "Enroll for Free"; graded quiz and accomplishment need Pro | 1h44m: 13 video lessons, 2 code examples | None stated; marked Beginner | Nothing from scratch; you read transformer code in Hugging Face Transformers |
| 8 | Hugging Face LLM Course | Using, fine-tuning and sharing open models | Free | 12 chapters, each about 6 to 8 hours of work | Good Python; an intro deep learning course first | Fine-tuned models and demos with the Hugging Face libraries |

Every row except row 6 comes from that course's own page, listed in this page's sources and read on 2026-12-09. The 14h32m figure is our sum of the run times on the Zero to Hero page. Manning showed a 35% discount that day, so the book price you see may be lower. The GPU prices are the ones the CS336 site lists for one B200 on 28 March 2026. Rows 1 to 5 are covered in more depth on [Zero to Hero vs fast.ai](/compare/karpathy-zero-to-hero-vs-fastai) and [CS336 vs the Raschka book](/compare/build-a-large-language-model-book-vs-cs336).

## How this list is ordered

The order is our judgment of where someone who can code, and wants to understand how LLMs work, should look first. It is not a measurement, and we publish row 6.

Rows 1 to 5 sit above our curriculum because each builds a working model in one continuous project. Zero to Hero is first because its prerequisites are the lightest. The book is second: a similar journey in print, with exercises and solutions. build-nanogpt and freeCodeCamp are follow-ons that scale up to GPT-2 size or add modern parts and RLHF. CS336 is fifth only because its prerequisites shut most beginners out; for people who meet them, it goes deepest.

Rows 7 and 8 sit below because they do not build a model from scratch. DeepLearning.AI explains the architecture in under two hours. The Hugging Face course teaches the libraries you use once you understand the model.

Maxime Labonne's LLM Course is often recommended for this question too. It is a curated roadmap of links and notebooks rather than a course you build from; its LLM Scientist track says in-depth knowledge of the transformer is not required. See [the AI engineer roadmaps compared](/compare/best-ai-engineer-roadmaps) for it.

## When to choose each

### Choose Zero to Hero when

- You can write Python and want to understand backpropagation, language modeling and attention by typing each piece yourself.
- You learn well from long videos and want one teacher from the first line of code to a GPT.

### Choose the Raschka book when

- You prefer reading, want exercises with solutions, and only have a laptop.
- You want one codebase that stays the same from chapter 2 to chapter 7.

### Choose build-nanogpt or the freeCodeCamp course when

- You finished a first build and want the next step: a full GPT-2 (124M) training run, or modern parts such as RoPE, MoE and RLHF.

### Choose CS336 when

- You already know PyTorch and deep learning and want hard assignments with minimal scaffolding. The course says you will write at least an order of magnitude more code than in other classes.

### Choose DeepLearning.AI or Hugging Face when

- You want the intuition in an afternoon (DeepLearning.AI), or you want to work with open models through libraries after the internals are clear (Hugging Face). See [fast.ai vs DeepLearning.AI vs Hugging Face](/compare/fastai-vs-deeplearning-ai-vs-hugging-face-course).

### Choose AI Engineering from Scratch when

- You want to look up one part, such as a tokenizer or the KV cache, and then continue into retrieval, agents, evaluation and serving in the same material.

## Where this curriculum is weaker

- **No single build.** Rows 1 to 5 keep one model and one codebase from start to finish. Here the same ground is split across separate lessons.
- **No video.** All seven others are video courses or come with video.
- **Authorship.** Rows 1 to 3 each have one named author, and CS336 is taught by Stanford faculty. Our lessons are written by a maintainer and community contributors.
- **No assessed work.** CS336 grades enrolled students. Here you run the code, and some lessons have a short quiz; nobody marks it.
- **Breadth over depth.** The curriculum has 542 lessons across 20 phases, so the LLM phases get less room than a course that does nothing else.

{{faq}}

## Learn it by building

If you choose this curriculum, these lessons follow the same order as the courses above:

1. [Backpropagation from Scratch](/learn/deep-learning-core/backpropagation) and [Build Your Own Mini Framework](/learn/deep-learning-core/mini-framework): the ground of Zero to Hero's first videos.
2. [Building a Tokenizer from Scratch](/learn/llms-from-scratch/building-a-tokenizer): Zero to Hero's tokenizer video and the book's chapter 2.
3. [Self-Attention from Scratch](/learn/transformers-deep-dive/self-attention-from-scratch) and [Positional Encoding: Sinusoidal, RoPE, ALiBi](/learn/transformers-deep-dive/positional-encoding): the core of every row.
4. [GPT: Causal Language Modeling](/learn/transformers-deep-dive/gpt-causal-language-modeling) and [Pre-Training a Mini GPT (124M Parameters)](/learn/llms-from-scratch/pre-training-mini-gpt): the model that rows 1 to 3 build.
5. [KV Cache, Flash Attention & Inference Optimization](/learn/transformers-deep-dive/kv-cache-flash-attention) and [Mixture of Experts (MoE)](/learn/transformers-deep-dive/mixture-of-experts): the modern parts in rows 4 and 5.
6. [Instruction Tuning (SFT)](/learn/llms-from-scratch/instruction-tuning-sft) and [RLHF: Reward Model + PPO](/learn/llms-from-scratch/rlhf): alignment, as in rows 2, 4 and 5.
7. [Quantization: Making Models Fit](/learn/llms-from-scratch/quantization): running the result on smaller hardware.
