# My AI Engineering Path
<!-- Managed by the ai-engineering-from-scratch learning skills.
     Repo: https://github.com/rohitg00/ai-engineering-from-scratch -->

## Mission

Become job-ready as an AI Engineer first, then deepen into ML Engineer work.
Build two portfolio systems that survive real questions: a production RAG
assistant with a real evaluation harness, and an end-to-end ML service with
training, deployment, and drift monitoring. Use `microlearning-ai` only as a
15-20 minute daily spaced-review layer. Skip the rest of the curriculum for now.

## Source policy

| Source | Tag | Use |
|---|---|---|
| `ai-engineering-from-scratch` | **Required** | Primary curriculum, code, projects, and evidence |
| `microlearning-ai` | **Optional** | 15–20 min/day FSRS review only; use 3 book courses, not all 9 |

## Placement

- Date: 2026-12-01
- Score: `self-selected` — prior full-stack experience and some ML library use; placement quiz not run
- Entry point: Phase 1: Math Foundations (fast review), then Phase 2 as the real start
- Pace: ~15 hours/week, 14 weeks, ~214 hours including portfolio work

## Path

Tags: **Required** = needed for the first AI Engineer / ML Engineer role.
**Optional** = useful specialization, do later or when a project needs it.
`Status` follows the course contract: `Skip`, `Review`, `Do`, `Done`.

| Phase | Name | Status | Tag | Plan hours | What to do |
|---|---|---|---:|---:|---|
| 0 | Setup & Tooling | Review | Optional | 4 | Only Docker, data management, and Python for AI |
| 1 | Math Foundations | Do | Required | 11 | Selected lessons only; see below |
| 2 | ML Fundamentals | Do | Required | 26 | All 21 lessons |
| 3 | Deep Learning Core | Do | Required | 15 | All 13 lessons |
| 4 | Computer Vision | Skip | Optional | 0 | Later specialization |
| 5 | NLP — Foundations to Advanced | Skip | Optional | 0 | Embeddings and evaluation are covered in Phase 11 |
| 6 | Speech & Audio | Skip | Optional | 0 | Later specialization |
| 7 | Transformers Deep Dive | Do | Required | 16 | All 16 lessons |
| 8 | Generative AI | Skip | Optional | 0 | Later specialization |
| 9 | Reinforcement Learning | Skip | Optional | 0 | Not needed for the first role |
| 10 | LLMs from Scratch | Do | Required | 16 | Lessons 01–13 only |
| 11 | LLM Engineering | Do | Required | 19 | All 17 lessons |
| 12 | Multimodal AI | Skip | Optional | 0 | Later specialization |
| 13 | Tools & Protocols | Review | Optional | 6 | MCP fundamentals and server/client basics only |
| 14 | Agent Engineering | Do | Required | 11 | Selected agent-loop and production lessons |
| 15 | Autonomous Systems | Skip | Optional | 0 | Later specialization |
| 16 | Multi-Agent & Swarms | Skip | Optional | 0 | Later specialization |
| 17 | Infrastructure & Production | Do | Required | 10 | Selected serving, observability, and release lessons |
| 18 | Ethics, Safety & Alignment | Review | Optional | 2 | Skim the safety basics; prompt injection is in Phase 14 |
| 19 | Capstone Projects | Do | Required | 60 | Two portfolio projects, not the full 620-hour phase |

**Plan total:** ~196 hours of lessons and projects + ~18 hours buffer = ~214 hours.
The `Plan hours` column is the selected slice, not the full phase estimate.

**Tutor note:** `learn` walks phases in order and teaches every lesson in a
`Do` or `Review` phase. This is a curated slice, so use `learn` for the full
phases (2, 3, 7, 11) and use the required list below for the selected lessons
in Phases 1, 10, 14, and 17. If the tutor starts at Phase 0, say "skip to
Phase 2."

---

## Required core

### Phase 0 — selected required

- 07 Docker for AI
- 09 Data Management
- 13 Python for AI Engineering

### Phase 1 — selected required

- 01 Linear Algebra Intuition
- 02 Vectors, Matrices & Operations
- 04 Calculus for ML — Derivatives & Gradients
- 05 Chain Rule & Automatic Differentiation
- 06 Probability & Distributions
- 08 Optimization — Gradient Descent Family
- 10 Dimensionality Reduction — PCA, t-SNE, UMAP
- 12 Tensor Operations
- 15 Statistics for ML

### Phase 2 — all required

All 21 lessons. Do not skip model evaluation, bias/variance, pipelines,
ML system design, monitoring, or feature stores. These are the lessons ML
Engineer interviews actually test.

### Phase 3 — all required

All 13 lessons. Build backprop and the mini framework before using PyTorch.

### Phase 7 — all required

All 16 lessons. Self-attention, multi-head attention, the full transformer,
and the transformer capstone are non-negotiable.

### Phase 10 — selected required

- 01 Tokenizers
- 02 Building a Tokenizer
- 03 Data Pipelines for Pre-Training
- 04 Pre-Training a Mini GPT (124M)
- 05 Scaling — Distributed Training, FSDP, DeepSpeed
- 06 Instruction Tuning — SFT
- 07 RLHF — Reward Model + PPO Training
- 08 DPO — Direct Preference Optimization
- 09 Constitutional AI & Self-Improvement
- 10 Evaluation — Benchmarks, Evals, LM Harness
- 11 Quantization — INT8, GPTQ, AWQ, GGUF
- 12 Inference Optimization
- 13 Building a Complete LLM Pipeline

### Phase 11 — all required

All 17 lessons. RAG, advanced RAG, LoRA/QLoRA, function calling,
evaluation, guardrails, and the production app are the AI Engineer core.

### Phase 14 — selected required

- 01 The Agent Loop
- 06 Tool Use and Function Calling
- 07 Agent Memory — Virtual Context and Memory Paging
- 13 Stateful Graph Orchestration — Durable Execution and Checkpoints
- 16 OpenAI Agents SDK — Handoffs, Guardrails, Tracing
- 26 Failure Modes — Why Agents Break
- 27 Prompt Injection and the PVE Defense
- 28 Orchestration Patterns — Supervisor, Swarm, Hierarchical
- 29 Production Runtimes — Queue, Event, Cron
- 30 Eval-Driven Agent Development

### Phase 17 — selected required

- 04 Serving Engine Internals — PagedAttention, Continuous Batching, Chunked Prefill
- 08 Inference Metrics — TTFT, TPOT, ITL, Goodput, P99
- 09 Production Quantization — AWQ, GPTQ, GGUF, FP8, NVFP4
- 13 LLM Observability Stack Selection
- 14 Prompt Caching and Semantic Caching Economics
- 19 AI Gateways — LiteLLM, Portkey, Kong, Bifrost
- 20 Shadow, Canary, and Progressive Deployment
- 21 A/B Testing LLM Features — GrowthBook and Statsig
- 22 Load Testing LLM APIs — k6, LLMPerf, GenAI-Perf

### Phase 19 — selected required projects

- `projects/doc-qa-with-citations` — citations, source spans, abstention
- `projects/retrieval-evaluation-lab` — retrieval metrics and regression checks
- A custom end-to-end ML service — data contract, split audit, baseline,
  tree ensemble, calibration, MLflow, FastAPI, Docker, drift monitoring
- A small LoRA fine-tune — 0.5B–1.5B model, before/after eval, model card

Do **not** run capstone 07 as written (35 hours, 8B model, multi-GPU).
Use the scaled-down LoRA version instead.

---

## Optional and skip list

### Phase 0 — optional

01 Dev Environment, 02 Git & Collaboration, 03 GPU Setup & Cloud,
04 APIs & Keys, 05 Jupyter Notebooks, 06 Python Environments,
08 Editor Setup, 10 Terminal & Shell, 11 Linux for AI,
12 Debugging & Profiling. Use these only if a gap blocks you.

### Phase 1 — optional

03 Matrix Transformations, 07 Bayes' Theorem, 09 Information Theory,
11 SVD, 13 Numerical Stability, 14 Norms & Distances, 16 Sampling,
17 Linear Systems, 18 Convex Optimization, 19 Complex Numbers,
20 Fourier Transform, 21 Graph Theory, 22 Stochastic Processes.

### Phase 13 — optional

06 MCP Fundamentals, 07 Building an MCP Server, 08 Building an MCP Client,
09 MCP Transports. Everything else in Phase 13 is a later specialization.

### Phase 18 — optional

Skim the safety and alignment framing. The practical defense you need now is
Phase 14 lesson 27 (prompt injection) and Phase 11 lesson 12 (guardrails).

### Skipped for now

Phase 4 (Computer Vision), Phase 5 (NLP), Phase 6 (Speech & Audio),
Phase 8 (Generative AI), Phase 9 (Reinforcement Learning),
Phase 12 (Multimodal AI), Phase 15 (Autonomous Systems),
Phase 16 (Multi-Agent & Swarms).

These are good specializations after you have shipped your first two systems.
They are not on the shortest path to an AI Engineer or ML Engineer role.

---

## 14-week schedule

| Week | Focus | Hours | Deliverable |
|---|---|---:|---|
| 1–2 | Phase 1 selected + all of Phase 2 | 37 | Notebook: regression, classification, tree ensemble, evaluation |
| 3–4 | All of Phase 3 + all of Phase 7 | 31 | Backprop, mini framework, transformer from scratch |
| 5–6 | Phase 10 lessons 01–13 + Phase 11 lessons 01–08 | 26 | BPE tokenizer, mini-GPT run, RAG prototype, LoRA fine-tune |
| 7–8 | Phase 11 lessons 09–17 + selected Phase 17 + selected Phase 14 | 30 | Deployed LLM app with evals, guardrails, tracing, canary |
| 9–10 | AI Engineer portfolio: RAG assistant with evaluation | 30 | Citations, golden set, recall@k, refusal, cost/latency, API |
| 11–13 | ML Engineer portfolio: tabular ML service + small LoRA fine-tune | 45 | Training pipeline, MLflow, FastAPI, Docker, drift monitoring, model card |
| 14 | Package, deploy, document, interview prep | 15 | Two strong repos, demo, READMEs, resume bullets |

If you already know Phase 1 or Phase 2, skip ahead with the placement quiz.
If you have 20 hours/week, compress to ~10–11 weeks. If you have 10 hours/week,
stretch to ~5 months. Do not compress by skipping the two portfolio projects.

---

## Portfolio definition of done

### Project 1 — AI Engineer

A RAG assistant with ingestion, stable chunk IDs, source metadata, hybrid
retrieval, reranking, citations, and a refusal path when evidence is missing.
It must include a fixed 20–50 question evaluation set, retrieval recall@k,
answer correctness, citation validity, refusal accuracy, latency, cost per
query, and a prompt-injection smoke test. It must start with one documented
command and expose a health check.

### Project 2 — ML Engineer

A tabular prediction service with a defined prediction time and label window,
a sealed test set, leakage-free preprocessing inside cross-validation, a
baseline, a regularized linear model, a tree ensemble, calibration, a chosen
threshold based on error cost, MLflow tracking, FastAPI serving, Docker, and
data/concept drift monitoring. Include a decision memo that states intended
use, population, failure modes, and what would need to be true to deploy.

### Project 3 — LLM depth

A LoRA fine-tune of a small open model on a task-specific dataset, with a
before/after evaluation on the same held-out set, a model card, and the
serving cost. This is the bridge from AI Engineer to ML Engineer.

---

## Progress log

| Date | Lesson | Quiz | Note |
|------|--------|------|------|
| 2026-12-02 | 01/01 | 2/2 | Correct on dot product, matrix shape, and projection; initially missed the first entry of `W @ x` |
| 2026-12-02 | 01/02 | 2/2 | Solid on shapes and matmul; initially computed the top-left of `A @ B` as 17 instead of 19 |
| 2026-12-02 | 01/03 | skipped | Already knows eigenvalues and eigenvectors; optional in this plan |
| 2026-12-02 | 01/04 | 2/2 | Correct on gradients and chain rule; initially used `3x` for the derivative of `x²`, corrected to `2x` |
| 2026-12-02 | 01/05 | 2/2 | Built autograd from scratch; correct on graph gradients and `+=` accumulation; used `ln(u)·u'` instead of `u'/u` for `d/dx ln(u)` |
| 2026-12-03 | 01/06 | 2/2 | Strong on underflow, log-softmax, and `Var(X+Y)`; two corrections — thought a logit vector becomes a PMF by integrating (that is a PDF move, the fix is softmax), and thought `+1000` on every logit would raise the loss (softmax is shift-invariant, only the naive implementation overflows); computed `E[X]=4.5` for a fair die instead of 3.5, caught by the negative-variance check |
| 2026-12-03 | 01/08 | 2/2 | Computed the `x²` descent steps correctly (`3 → 2.4 → 1.92`) and nailed the Adam step ratio (≈1:1); explained the Adam mechanism as memory rather than the `m/√v` cancellation — clarified Adam ≈ `lr·sign(grad)`, which is why it drifts near the minimum; saw the `lr=0.005 → nan` divergence and momentum escaping the saddle |

## Review queue

Empty for now. Add lessons here when a quiz exposes a weak spot.
