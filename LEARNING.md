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
| 0 | Setup & Tooling | Skip | Optional | 4 | Only Docker, data management, and Python for AI |
| 1 | Math Foundations | Done | Required | 11 | Selected lessons only; see below |
| 2 | ML Fundamentals | Done | Required | 26 | All 21 lessons |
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

## Practice projects (interleave policy)

Decided 2026-12-15: **one project stage per session**, run at the start of
each tutoring session before the lesson (~30–60 min). Lessons stay the spine;
projects are the spaced-retrieval and portfolio layer. Use the `build-project`
skill (predict → build → test → reflect, log to `PROJECTS-LEARNING.md`).

| Order | Project | Why now | Est. |
|---:|---|---|---|
| 1 | Dataset Split Auditor | Re-drives the parked 02/08+02/15 leakage cards in *code*, not quiz form | ~8h |
| 2 | Local Model Evaluation Harness | Re-drives the parked "95% can lie" pair (wrong metric vs contaminated ruler) | ~8h |
| 3 | Dataset Contract Gate | Training-serving skew; pairs with 02/13+02/21 material | ~8h |
| 4+ | Retrieval Evaluation Lab → Phase 19 capstones 08 + 11 | The RAG portfolio system from the mission | — |

Milestone projects (Phase 19 capstones 07/08/11) come after Phase 11, per the
Path table. Track B deep-builds (30–41) are where Phase 1 math + Phase 3
backprop get practised end-to-end — after Phase 7.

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
| 2026-12-05 | 01/10 | 2/2 | Did a full PCA by hand (means `[3,4]`, `C=[[4,4],[4,4]]`, `λ=[8,0]`, `v1=[1,1]/√2`, `v2=[1,-1]/√2`) and correctly predicted 1 component = 100% variance. Got kernel PCA right first time. Corrections: computed `C` where `X_cᵀX_c` was asked (conflated scatter and covariance); called the covariance off-diagonal "variance" instead of "how the features move together"; proposed `[0,0]` as an eigenvector, so the eigenvector operational check is not yet automatic. On judgment questions: answered "reconstruction error" where the retrieval-safe answer is recall@k on a golden set (noted that recon error and explained variance are the same fact for PCA), and described t-SNE's failure as "it's for visualization" rather than the blocker — no out-of-sample `transform()`. Understood the flat-spectrum caveat: PCA only fixes distance concentration when the eigenvalue spectrum is steep. |
| 2026-12-05 | 01/03 | 2/2 | Detour review (not in the required slice). Closed the eigenvector gap from 01/10: verified `B@[1,-1]=[2,-2]=2·[1,-1]` component by component, learned that only the *candidate* vector gets tested, and that triangular matrices read eigenvalues off the diagonal. |
| 2026-12-05 | 01/12 | 2/2 | Owned einsum (read `bhtd,bhsd->bhts` correctly as a contraction over `d`) and diagnosed the (128,1) silent broadcast bug — no error, computed a per-token offset instead of a per-feature bias. Main correction: gave `(8,4,1)` as the post-transpose strides of `(2,3,4)`, which is the stride set of a *copied* contiguous tensor; the transpose keeps `(4,12,1)` and permutes strides rather than recomputing them. Also needed the direct-reshape-merge failure made explicit: reshaping `(B,H,T,D)` → `(B,T,E)` re-chunks flat memory as `h→t→d`, so a "token" ends up holding several tokens of one head. |
| 2026-12-07 | 01/15 | 1/2 | Strong on Bessel's correction (mean 2.5, SS 5, `5/4=1.25`, `5/3=1.667` — wrote 1.6, a truncation) and correctly read a 3.3pp gap on 30 items as undetectable against `SE = 7.3pp`. Correctly diagnosed a p=0.04 winner among 20 configs as selection-on-noise. Missed the multiple-comparison math: answered `0.05` where `1-0.95^20 = 0.64` and the corrected threshold is `0.0025` (conclusion "does not survive" was right by accident). Post quiz miss: gave the frequentist CI trap — "the probability the true value lies in this interval" — where the correct answer is that 95% of intervals built this way contain it, and this one either does or does not. Note: their paired-bootstrap run showed the honest limit — 3 discordant items yields a CI of −6.7 to +16.7pp, so the bottleneck is discriminating items, not the analysis. |
| 2026-12-07 | 00/07 | 2/2 | First lesson in the Phase 0 Review slice. Ran real builds against Docker 29.10.1: layer ordering took a rebuild from `49.1s → 1.3s` (`RUN pip install` CACHED), and the `COPY . .`-first anti-pattern put it back to `9.2s` on a one-line edit. Demonstrated volume persistence (`/data/proof.txt` survived a new container, `/tmp/scratch.txt` did not) and Compose service-name DNS (`http://server:8000`, no IP). Corrections: read "which RUN executes on rebuild" as a CMD-vs-build question (correct fact, wrong question — answer is *none*, it's cached); explained the bad ordering as "different order" rather than that cache invalidation cascades through every later layer; and thought merging `COPY requirements.txt` into `COPY . .` would *fail* when it would merely destroy cache granularity. |
| 2026-12-07 | 02/01 | 3/3 | Phase 2 opener. Classified all four learning types correctly (self-supervised, clustering, RL, supervised classification) and gave good ML-vs-formula examples (interest = exact formula, ripe/raw produce = no writable rule + cheap labels). Key refinement absorbed: "a formula exists" is not the test — the test is whether the formula is *exact* and captures all latent variables, which is why calorie prediction (Mifflin-St Jeor is ±10%) is borderline ML-worthy while compound interest is not. Also noted that a probability output is a score, not a decision — the threshold comes from error costs, which is exactly Project 2's requirement. |
| 2026-12-07 | 02/02 | 3/3 | Derived `dMSE/db = (2/n)Σ(ŷ-y)` correctly and got all three post questions right (negative R², scaling → conditioning, degree-10 polynomial → regularize). Correctly chose the normal equation for 10M rows × 12 features and identified collinearity as the singular-`XᵀX` cause. Two corrections: (1) said zero gradient means `ŷ_i = y_i` — it means the *sum* of residuals is zero and they are orthogonal to `X`; 7 of 8 residuals were nonzero at the optimum and the line only passes through the centroid. (2) Said standardized weights are "in different units" — backwards, standardization is exactly what makes them comparable; the real errors in reading them are association≠causation and collinearity-unstable credit splits. Measured the scaling claim: condition number `5.3e7 → 1.16`, convergence `364M steps → 5`, and OLS optimum identical before/after (verified by converting standardized weights back to raw units, max diff `0.0`). |
| 2026-12-08 | 02/03 | 2/3 | Logistic regression. Correct on convexity (MSE+sigmoid → non-convex) and softmax-sum-to-1. Computed the wrong-side BCE loss consistently in log₁₀ (`2` and `0.00436` instead of `4.605` and `0.01005`) — arithmetic right, base wrong; and gave `p-y = -0.99` for `y=0, p=0.99` (it is `+0.99`), though the update direction he described was correct. Missed the precision/recall reading: chose "95% of all emails are correctly classified" (accuracy) for precision `0.95`, recall `0.60`. Carded. |
| 2026-12-08 | 02/04 | 3/3 | Decision trees and forests. Computed Gini `0.42` and entropy `0.8816` for a 7/3 node without help, and both quiz computations correct. Clear on diversity-vs-averaging (`bagging` + feature subsets decorrelate, averaging multiplies), on depth sweeps showing `train 1.000 / test 0.850`, and on MDI's high-cardinality bias. No corrections needed. |
| 2026-12-09 | 02/05 | 3/3 | Support vector machines. Correct on `\|\|w\|\|=5`, margin `0.4`, point `[1,1]` at distance `1.4` outside the margin; diagnosed `C=1000` overfitting and both `C` questions; clear that moving a non-support-vector does nothing while moving a support vector changes the boundary. Three corrections: (1) said scaling `w` by 2 **moves** the boundary and shrinks the physical margin — both false, `\|w·x+b\|/\|\|w\|\|` is scale-invariant (`dist=1.400000` for `w`, `2w`, `10w`), and the constraint `y(w·x+b)>=1` exists only to pin the otherwise-free scale; (2) described the kernel trick as avoiding "full matrix multiplication" — it still forms the `n²` Gram matrix, what it avoids is constructing `φ(x)` at all; (3) got the `gamma` **direction** right but the mechanism inverted — lower `gamma` **widens** each point's reach (radius `21.5` at `0.01` vs `0.7` at `10`), it does not narrow it. |
| 2026-12-09 | 02/06 | 3/3 | KNN and distances. Computed `L1=7`, `L2=5`, `cosine=0.007722` for `a=[1,2], b=[4,6]` correctly and read them well ("L2 measures the straight-line gap, cosine only the direction"). All three post questions right (curse of dimensionality, cosine for TF-IDF, `K` → majority class). Main correction, and a costly one: claimed **cosine escapes the curse of dimensionality** — it does not; measured cosine `max/min = 1.14` at `d=3000`, so direction concentrates just like distance. RAG works because embeddings have low *intrinsic* dimension (measured: rank-20 signal gives effective dim ~19 and top-20 explains 99.95%), not because of the metric. Second correction: proposed hand-picking "features I think are important" (subjective, leakage-prone) and assumed PCA would fix it — on 500 independent noise dims top-1 explains 0.44% and effective dim is ~400, so PCA has no structure to compress. Third: the `#1` answer was muddled — the ranking survives; what dies is that the gaps between ranks shrink to noise, so the order is unstable rather than "weighted wrong." |
| 2026-12-09 | 02/07 | 3/3 | Unsupervised learning. Traced K-Means by hand correctly (centroids `2` and `11`, converged, inertia `4`) and got all three post questions right. Main correction, and the one that matters: said inertia would be **larger** with `K=3` — it is always **smaller** (measured `4.00 → 2.50 → 1.00 → 0.50 → 0.00` at `K=n`), because a `K=3` solution contains every `K=2` solution. Consequence: inertia monotonically rewards more clusters and can never select `K`; only the *drop* (elbow) or a different criterion can. Second: asked to critique "silhouette 0.55 > 0.42 so K-Means won," answered about `K`/`eps` tuning instead of what silhouette measures. Demonstrated the real answer on synthetic moons: K-Means silhouette `0.5025` / purity `0.755`, DBSCAN silhouette `0.3220` / purity `1.000` — silhouette ranks them backwards because it rewards compact convex groups and punishes elongated interlocking ones, which is K-Means's own objective refereeing the match. |
| 2026-12-10 | 02/12 | 3/3 | Hyperparameter tuning. Correct on grid `36` evaluations for `2×3×3×2` and correctly named the key waste: all 36 evals see only **2 distinct `learning_rate` values**, the axis that matters (vs 36 for random). Right on the boundary tell: best `lr` at the max of the range → widen it upward on a log scale, because the optimum may be outside; interior best (run's `0.1335` / `0.3`) means the range contained the answer. All three post questions right (low effective dimensionality; acquisition balances exploration/exploitation; tuning on test = optimistic and won't generalize). Card 02/11 half-tested: stated correctly that **boosting reduces bias not variance because it never averages** (no `σ²/N` cancellation) and gave the right train-error diagnostic (high train error = bias, low = variance), but on the blind-retrieval of the *knob combination* answered "the residual" instead of naming the poles — few trees + small lr = bias (train `0.6115`), many trees + large lr = variance (train `0.0000`, gap `+0.394`). Card remains open. |
| 2026-12-10 | 02/11 | 2/3 | Ensemble methods. Right on AdaBoost weight-up for misclassified points and on the RF tree-count plateau (variance reduction asymptotes; RF never overfits with more trees). Missed Q3: said gradient boosting fits "the predictions of the previous tree" — it fits the **residuals** `y − F(x)` of the current ensemble, whose output is then *added* as `F += lr·tree`; fitting a previous model's predictions is stacking, not GBM. Two pause corrections: (1) diagnosed "large lr, few trees" as bias because "test and training error decreases" — measured train MSE `0.0894` proves it's variance (gap `+0.287` vs balanced `+0.245`); the pure bias pole is few trees + small steps (`0.1/20`: train `0.6115`), the pure variance pole is many trees + big steps (`0.5/500`: train `0.0000`, gap `+0.394`). `n_trees` = how far you get (too few → bias), `lr` = how aggressively you step (too big → variance). (2) On `p<0.5` committees said "they're not diverse" — diversity is the assumption, not the failure; majority vote **amplifies the majority direction**, so independent 49% voters converge toward 0% and 51% toward 100%. Also warm-up: gave the irreducible floor as `0.5` instead of `σ²=0.25`. |
| 2026-12-10 | 02/10 | 3/3 | Bias-variance tradeoff. Read the decomposition table correctly on first pass: degree 1 = bias-dominated underfit (fix: more capacity), degree 15 = variance `685.42` of `688.28`, and named label noise as irreducible with the right floor-vs-ceiling reading (floor on error = ceiling on accuracy). Both diagnosis drills right (flat-both-high = high bias → bigger model; train 2%/test 25% = high variance → simplify or regularize). All three post questions right (L2 trade pays when variance drop > bias increase; 2%/25% = high variance; wild predictions across 50 retrains = variance by definition). One refinement: in the "still-shrinking gap" scenario named only simplify/regularize and passed on **more data** — the still-descending validation curve is exactly the case where more data is licensed; also on the warm-up, conflated K-fold's once-only invariant with stratification (two separate mechanisms: every point validated once = mean covers all n; class ratios per fold = stratification). |
| 2026-12-10 | 02/09 | 3/3 | Model evaluation. Computed the full metric set from `TP=30, FP=5, FN=10, TN=55` with no help: accuracy `0.85`, precision `0.8571`, recall `0.75`, F1 `0.8000`, and read the shape correctly (precision > recall = conservative model, misses 10 of 40 positives). All three post questions right (K-fold validates each point exactly once; train `0.95`/val `0.60` flat = high variance → simpler model or regularization, not more data; AUC `0.5` = random ranking, explicitly not "50% accuracy"). No corrections needed. Also clear earlier in the session: warm-up on 02/08 leakage stated the right direction (test labels enter the features via the encoding function, so the test set stops being independent evidence and the inflated score is the symptom). |
| 2026-12-09 | 02/08 | 3/3 | Feature engineering and selection. Named all three leaks in a full-dataset `fit_transform` scenario (target encoder, scaler, imputer) and correctly identified that a singleton category's target encoding *is* its own label ("memorizes, not learns") and that a linear correlation filter misses `x2 = x1^2` while mutual information catches it. All three post questions right. Main correction: framed the leakage consequence backwards — said the pipeline gives the model "the weight that will make it perform in its best form to test after split" as if that were the point. The point is the opposite: **the test set stops being independent evidence**, so a higher score is the symptom of the bug, not a benefit. Also needed the two target-encoding failures kept distinct (global leak = test labels in features; self-leak = singleton encodes its own label) and the train/test mismatch named: with 8,000 categories and 4,000 singletons, test is full of *unseen* cities with no mean to look up, so the feature's meaning changes between train and test. |
| 2026-12-11 | 02/13 | 3/3 | ML pipelines. All three post questions right (`fit_transform` vs `transform`, ColumnTransformer routing, unseen-category fallback). Correctly diagnosed the `pipe.fit(X, y)`-on-full-data leak with the right mechanism (mean/std written from all rows, split happens downstream of the damage) and — notably — restated the leakage consequence correctly this time ("test data is fresh data"), fixing the 02/08 backwards framing unprompted. Assigned all four reproducibility tools correctly in the "0.91 → 0.87, which change broke it" drill: git = code, DVC = data, MLflow = params/metrics, Registry = which version serves. Refinement: he framed all four as *forensics*; they're equally prevention — the four legs turn "which change broke it?" from an investigation into a lookup, and the drill's real point is that a model's identity is the tuple (code, data, config, artifact), not a filename. Also built the one-hot vs target-encoding unseen-category asymmetry on request: zeros are structural (no claim about y), global mean is a stored bet on y that's indistinguishable from real data — silent vs detectable failure. |
| 2026-12-11 | 02/14 | 3/3 | Naive Bayes. All three post questions right (ranking-over-calibration, variant selection by feature type, log-space score with counts as exponents). Correct on Q1: log space fixes underflow (problem A), Laplace fixes the zero (problem B), and `log(0) = -∞` so the zero failure survives the log transform — two fixes, no overlap. Reconstructed the shrinkage family correctly on request: pulled the Laplace identity apart into `w*(count/total) + (1-w)*(1/V)` with `w = total/(total+alpha*V)` — uniform `1/V` is the prior, not the class probability (he initially named the class prior as the smoothing prior; corrected: NB has TWO priors, `P(class)` measured vs `1/V` chosen). **Weak spot carded: bias/variance budget attribution reversed TWICE in one lesson.** First attempt: "n=200 bias dominates, n=20k variance dominates" (backwards — deciding terms are LR's variance at small n, NB's bias at large n). Second attempt (follow-up b): said NB's bias is "small for both" and NB's variance is "large at n=20k" (both wrong — NB's budget is LARGE-fixed bias / small variance at *both* sizes; nothing about NB changes with n). Conclusions were right both times (NB wins small-n, LR wins large-n) and the final explanation was correct (independence assumption → wrong P(X|Y) → more data converges precisely to the wrong thing → bias is a structural floor only a different model removes). So: verdicts retained, bookkeeping of *which term* fails under load — same cross-boundary pattern as the bridge check. Also misdiagnosed the imbalance drill as "smoothing prior swamping class prior" (priors don't compete; it's class prior vs likelihood) — and the tutor's scenario had the counts flipped (10000/100 favors spam by 4.595 nats, so the likelihood was the culprit); corrected scenario 100/10000 answered correctly with `log(99) = 4.595` nats. |
| 2026-12-11 | 02/15 | 3/3 | Time series. All three post questions right (differencing removes trend, lag-3 = `y[t-3]`, walk-forward prevents lookahead bias). Correct on the self-leakage drill — immediately named it and reached back to 02/08's singleton encoding unprompted ("the answer is sitting in the question"), which is the cross-boundary reflex the bridge check called for. Main refinement: on the random-split question gave the right verdict (leakage, future in training, inflated score) but only the abstract mechanism; supplied the missing piece — **autocorrelation converts forecasting into interpolation**: a random split puts each test row's near-twin in training, so the model copies instead of extrapolating, and the 95%-vs-55% gap measures a *different task*, not just a dishonest one (Thread 2 stacked on Thread 3). Second refinement on the trees-vs-linear question: bias/variance assignment was right (linear = high bias on drifting mean, tree = high variance), but the "why" was half-built — the issue isn't shape complexity ("exponential is hard"), it's that a *moving mean* has no correct fixed coefficient set; also added that trees handle trend *within* the observed range but **cannot extrapolate past it** (predictions flatten at the top split), and differencing converts "model a moving level" into "model constant changes" where fixed coefficients finally become correct. |
| 2026-12-11 | 02/16 | 3/3 | Anomaly detection. All three post questions right (z-score failure modes incl. contaminated statistics, isolation vs distance-based, unsupervised for novel patterns). Mechanism for masking correct on first pass: attacks shift the mean and inflate `std`, so future attacks' z-scores shrink — detector absorbs what it hunts. On the contamination question correctly stated both halves (threshold only, scores identical; value comes from the cost ratio) — third appearance of 02/01's "score is not the decision." Two refinements: (1) asked which *detector* is structurally immune to training contamination and he answered with a *setup* (semi-supervised, fit on clean data — a valid fix, but not the question); the estimator answer is **IQR** — Q1/Q3 are order statistics, an extreme point can't move a quartile without crossing half the data, unlike mean/std which every point drags. Hold the distinction: change-the-setup vs change-the-estimator. (2) On the depth-flip question, isolation-forest half right, 02/04 half forgotten ("many trees = complex rules" — drifted from depth to count); supplied the precise contrast (02/04: greedy splits, depth *chosen* by the algorithm to maximize purity, deep = memorize = variance; iForest: random splits, depth *not chosen*, path length is a density *measurement*, not a complexity budget) and rebuilt the Gini point from definition (Gini measures purity of a *labeled* split; no y in unsupervised → no purity to compute → splits must be random — randomness is forced by missing labels, and greedy splitting can't overfit what it isn't fitting). |
| 2026-12-12 | 02/17 | 3/3 | Imbalanced data. All three post questions right (SMOTE interpolation, threshold→precision/recall tradeoff direction, AUPRC baseline = positive rate vs ROC's 0.5). Correct on the SMOTE-leakage drill: identified that full-dataset `fit_resample` before splitting feeds test-derived minority points into synthetic training data, named the fix (SMOTE inside training, and per-fold inside CV), and correctly called it a copy of the 02/08/02/13 fit-on-train rule — the fourth form of the same rule, this time with no test *label* crossing the split, only test *feature positions* influencing where synthetic points land. Correct on threshold-tuning substance (test-set sweep = optimistic score); needed the vocabulary supplied: the threshold *is* a hyperparameter, so sweeping it on test is 02/12's "tuning on test" and also 01/15's **selection on noise** (max F1 over ~91 thresholds on the same small test set). On class-weights-vs-SMOTE got the risk attribution right (SMOTE carries it) with the mechanism sharpened: class weights change only the OBJECTIVE (fix the systematic majority-ignoring miss = bias; same data, same capacity, variance untouched) while SMOTE is a variance lever *in both directions* (intended: more minority coverage → variance down; risk: synthetic boundary points placed in majority territory with a minority label → fits mislabeled noise → variance up). Correction: the lesson's table gives *random oversampling* the overfitting risk (duplicates → memorization); SMOTE's specific risk is boundary noise — a traded risk, not the same one. Also noted neither lever touches capacity — in 02/10's strict vocabulary the variance knobs are complexity/regularization. |
| 2026-12-14 | 02/18 | 3/3 | Feature selection. All three post questions right (MI catches nonlinear, L1 drives weights to exactly zero, RFE's iterative removal accounts for changing importances). Rebuilt the L1/L2 geometry unprompted and correctly: diamond `|w1|+|w2|<=t` has corners on the axes so the loss contour lands on a corner → a coordinate is exactly 0; circle `w1²+w2²<=t` is round → tangency is generic → weights shrink but never zero; and stated the correlated-feature consequence cleanly (L1 picks one and zeros the rest, Ridge spreads). Correct on the permutation-importance drill: ID column wins MDI because ~n split points = max gain over many chances (selection-on-noise *inside* every tree, same structure as 01/15's p=0.04-among-20), while permutation asks whether the fitted model's score *depends* on the feature (opportunity vs dependence). **Correction, and it's a recall miss on 02/08 material: graded full-dataset `mutual_info_classif(X, y)` before splitting as a MILD leak — it is SEVERE.** 02/08's severity ranking explicitly lists feature selection (MI ranking, correlation filter, RFE on full data) in the top tier because the carrier touches `y`: MI's input *is* `I(feature; y)` computed over test rows, same category as target encoding, not the same as a scaler's mean. Placement answer was right (after split, inside each fold). Rule to hold: **any step that reads `y` before the split is severe, however innocent the code looks** — selection looks like preprocessing but is supervised. |
| 2026-12-14 | 02/21 | 2/2 (posts) | Feature stores and training-serving skew — **Phase 2 complete, 21/21.** Both post questions right (fresh compute 83% = freshness is a distribution change, not a bug; backfill leak fixed by created-timestamp check — when the value was *true* vs when the system *knew* it). Checks 3/3 (PIT join day 17 at TTL 7; different-defaults skew; registry versions because deployed models pin `spend_30d@1`). Four refinements from the pause drills: (1) warm-up Q1 described the *legitimate* walk-forward structure (past→future) instead of the violation — the naive join copies **future into past**: the day-28 snapshot's window overlaps the label window (days 17–46), so the feature contains the quiet period the label measures; the label became the feature because the windows overlap and the join admitted post-label rows. Same defect as 02/15's random split, applied per-row instead of at one split point. (2) On the leak's severity: verdict SEVERE ✓ but named "MI test" as the deciding criterion — MI was an *instance* in 02/18, the criterion is the **carrier test** (does the carrier touch `y`? here the future snapshot computes from the label's own events). Also gave the rule effect as "unstable" instead of the measured threshold shift **19 → 53 idle days** — verdict vs mechanism again. (3) On fix-snapshots-vs-freshness: right verdict (model needs snapshot-age values; evidence = online-vs-training 0.0% vs fresh-vs-training 83.0%) but didn't name the 02/13 asymmetry — supplied: it fails **silently because fresh looks *better***, the stored-bet kind (like target encoding's global mean, indistinguishable from real data) vs the structural kind (one-hot zeros, visibly wrong). (4) On the 365-vs-**-1** default mismatch: both readers named correctly but graded it "silent" — it's the **detectable** one: -1 is impossible for "days since last purchase" (range check flags it; skew check caught it at 5.5% mismatch, mean abs diff 20.07), while training's 365 is the *silent* half (indistinguishable from a genuinely 365-days-idle user — can't even tell which training rows are defaulted). Both kinds in one scenario, opposite sides. Ran the demo (stdlib, exits 0): 7475 backfill rows, naive join post-label for 100% of rows, three-block skew isolation (0% / 83% / 5.5% — system clean, staleness, code differences by subtraction). |
| 2026-12-14 | 02/20 | 2/2 (posts) | Model monitoring and drift. Both post questions right (KS at n=10⁶: D=0.004 → warning not page, p-value conflates effect size with sample size; inputs quiet + accuracy 0.95→0.78 = concept drift → collect recent labels, retraining on old data relearns the old concept). Check questions 2/3: **missed the taxonomy under recognition load — answered "prior drift" for "same features, different risk."** He had stated the concept-drift definition correctly in the pause table minutes earlier; the bare `P(y)` symbol won over the semantics. Discriminator supplied: ask which moved — the *proportion* of positives (prior) or the *meaning* of the features (concept); prior = "more positives but a positive still looks like a positive," concept = "same basket, different risk." PSI bin math right first try: `(0.30-0.10)·ln(3) = 0.22`, and correctly read A as direction-without-magnitude and D as magnitude-without-direction (sign makes PSI symmetric). False-alarm arithmetic right (50×24×0.05 = 60/day) with the correct reading that α protects one test, not the family. Three pause refinements: (1) warm-up **reversed the 02/16 robustness card** — said mean/std are the trustworthy drift estimators because "quartiles identify outliers"; corrected: mean/std are dragged by every extreme point (squared in std), so a drift event *of* extremes shifts the reference and current windows together and the gap shrinks — masking; quartiles hold still *because* an extreme can't move a quartile without crossing half the data. (2) Delay accounting gave only the label delay (500 of 1000 events); supplied the rest: window fill + persistence k=2 — the same rule that suppresses false alarms costs detection latency, you can't have both cheap. (3) On retraining he merged three rows of the action table (keep-watching = covariate row, collect-labels = concept row, recalibrate = prior row) and gave the covariate row's "sparse regions" mechanism for concept drift; supplied: old labels encode `P_old(y|x)`, so retraining relearns the old concept — wrong labels for the current rule, not missing coverage of new regions. Ran the demo (stdlib, exits 0): covariate alert 3500, resolves 5500, accuracy never moves; concept alert 7500, never resolves, inputs `ok/ok` throughout; noted the clean-period chi2 p=8.9e-4 held to warn-not-alert by Cramér's V (rule 2 catching a false alarm live). |
| 2026-12-14 | 02/19 | 2/2 (posts) | ML system design. Both post questions right (blocked-payments feedback loop = labels removed from own training data; shadow = live traffic scored, output unused). Three check questions also right first try (guardrail = must-not-get-worse metric; 30-min staleness vs 1h job → batch infeasible, need online; lift = 0.10 against the *strongest* baseline, not 0.56 against majority). Three refinements from the pause drills: (1) **AUC-vs-decision mismatch gave no mechanism** — restated the setup instead of explaining it; supplied: AUC = P(random positive ranks above random negative), a global average over ALL thresholds where every pair contributes, while the decision is ONE operating point (the 95th-percentile cut) — errors clustered at the cut barely move AUC but *are* the decision. Purest Thread 2 yet. (2) On the infeasibility drill, verdict right (1h job can't meet 30-min staleness) but said the toolkit "returns the previous score" — it returns **`None`** (redesign: change budgets or go online); conflated *infeasible design* (never works, design doc) with *failed run at runtime* (serve last good scores then the rule, incident plan). (3) On the feedback loop, holdout right but mechanism unstated and "retrain so the new behavior can be trained" restated the bug as the fix; supplied: **the label is censored by your own action** — observed "no churn" is the outcome *under intervention*, the counterfactual is never observed, so training on it teaches "risk features → loyalty"; fix = random never-treated group + log score and decision per example; `02/17` analogy = labeled anomalies used for evaluation only, never training — a small preserved clean set whose job is to measure honestly, not fit. |
| 2026-12-15 | 03/01 The Perceptron | 3/3 | **Phase 3 opener.** All three post questions right (XOR not linearly separable; error=0 → zero update; OR+NAND+AND in two layers). Code run live: AND/OR converged in 4 epochs, NOT in 3, single perceptron on XOR failed after 1000 epochs *the instructive way* (found a line valid for 2 of 4 points — non-convergence as proof), hand-wired 3-neuron net 4/4, trained 2-layer net error 1.2164 → 0.0003 with sigmoid outputs 0.9923/0.0074 (rounding needed). Refinements: (1) asked why `w −= lr·error·x` vs the lesson's `w += ...` — answered his own question correctly once prompted (sign convention: `y−ŷ` inside → add, `ŷ−y` inside → subtract; both lessons' forms identical) — self-correcting on conventions, a good instinct to name. (2) Warm-up on the pending quartiles half-card: partial — right that balanced extremes cancel in the *mean* and one-sided extremes drag it, but said balanced extremes don't move `std` (**wrong: std squares deviations, so balanced extremes inflate it — and a bigger denominator shrinks every z-score, which is exactly the masking mechanism**) and didn't reach quartiles-as-order-statistics. Card stays open. (3) Pause 1 XOR nonlinearity: first answer restated the problem (no line separates XOR) instead of the mechanism — supplied: `step()`'s output isn't a linear function of input; linear→threshold→linear composes to a piecewise boundary, and without the threshold two linear layers collapse into one line (holds for Lesson 04's "why not linear everywhere"). (4) P2.3 "why is hand-wiring a dead end" got "real problems are more complex" — sharpened: hand-wiring **requires knowing the solution before you start** (the XOR decomposition was solved on paper first); complexity is the symptom, requiring the answer in advance is the disease. (5) P2.1 and P2.2 correct (see-saw/zero-update-on-correct mechanism; gain gradient, lose crispness). |
| 2026-12-15 | 03/02 Multi-Layer Networks | 3/3 | All three post questions right (W shape `(3,2)`, UAT = one hidden layer enough neurons ≈ any continuous function, sigmoid smooth → gradients exist). Code run: hand-tuned 2-2-1 XOR 4/4 with outputs `0.000045/0.999955` (large-but-finite `±20` weights → sigmoid close to step, never exact); hidden states visible as non-linear re-representations (`[0,1] → [0.999955, 0.999955]`); circle 2-8-1 random weights scored **35/200 = 17.5%** — predicted almost surely "inside" for everything (all 35 insides right, all 165 outides wrong), worse than the 82.5% majority baseline — architecture-vs-weights distinction in numbers; parameter counts 9 / 33 / 235,146 (MNIST) / 567,434. Pause refinements: (1) bridge warm-up B1 on *why* no-activation collapses: got the right conclusion ("otherwise it's a linear line") but attributed it to sigmoid's [0,1] range — supplied the algebraic reason: affine∘affine = affine, `W2(W1x+b1)+b2 = (W2W1)x + const`, matrices collapse into one; range is irrelevant (a line can output [0,1]), the activation's job is to be a **non-polynomial** so composition can't collapse — holds for lesson 04. (2) P1.1 dimension trace: 3/4 right, wrote bias as `(4,1)` instead of `(4,)` — biases are 1-D vectors; input layer has no weights at all. Dimension discipline flagged as the lesson's core skill. (3) P1.2 represent-vs-express: first clause wrong (said perceptron architecture could handle circles) but second half right — architecture = hypothesis class, weights = which member; random init samples an arbitrary member. (4) P2.1 parameter cascade: total `468,874` correct *including* the subtle layer-2 cascade (256 more inputs × 128 neurons = +32,768), but labeled the whole `233,728` as "first layer alone" — first layer alone = `256×785 = 200,960`; caught the propagation, missed the attribution. (5) P2.2 picked F1 ✓ (inside-class F1 ≈ 0.30: recall 1.0, precision 0.175) but also offered a non-existent "Bayesian metric (BYC)" — not from this course. (6) P2.3 forward-pass-freezes-weights correct. |

| Lesson | Weak spot | Added | Status |
|--------|-----------|-------|--------|
| 01/03 Matrix Transformations & Eigenvalues | Skipped on 2026-12-02 as "already known", but proposed `[0,0]` as an eigenvector on 2026-12-05. Re-derived `Av = λv` and checked it by multiplication. | 2026-12-05 | Resolved 2026-12-05 |
| 01/10 Dimensionality Reduction | Keep one card: "reconstruction error = dropped eigenvalues / n_features" and "PCA is unsupervised, variance ≠ task relevance". | 2026-12-05 | Resolved 2026-12-07 (variance ≠ relevance answered correctly on phase quiz Q2) |
| 01/12 Tensor Operations | Keep one card: "transpose permutes strides, it does not recompute them" and the contiguity test `stride[i] == stride[i+1] * shape[i+1]`. | 2026-12-05 | Resolved 2026-12-07 (head-merge order answered correctly on phase quiz Q5) |
| 01/15 Statistics for ML | Two cards: `1-(1-α)^m` for the family-wise error rate (`0.05/20 = 0.0025` corrected threshold) and the frequentist CI reading — "95% of intervals built this way contain the true value", never "95% probability this one does". | 2026-12-07 | Resolved 2026-12-07 (both answered correctly on phase quiz Q1 and Q7) |
| 02/02 Linear Regression | One card: "zero gradient ≠ zero residual." At the optimum `sum(e) = 0` and `sum(e·x) = 0` — the residuals cancel and are orthogonal to `X`, but individual residuals are nonzero and the line passes through the centroid. Two equations, `n` residuals. | 2026-12-07 | Resolved 2026-12-08 (stated `Σe = 0` and that the line doesn't pass through every point; addendum: the second equation `Σe·x = 0` is what pins the slope) |
| 02/03 Logistic Regression | One card: **precision ≠ accuracy.** Precision `TP/(TP+FP)` is conditioned on the *prediction* ("of the ones I flagged, how many were right"); recall `TP/(TP+FN)` is conditioned on *reality* ("of the real positives, how many did I catch"). "95% of all emails correctly classified" is *accuracy* and answers neither. Second half-card: BCE is natural log — `y=0, p=0.99` costs `4.605`, not `2`. | 2026-12-08 | Resolved 2026-12-08 (read precision as "of what I flagged" and recall as "of what was there" without prompting) | **REOPENED 2026-12-15** — the 12-08 resolution was non-blind (lesson re-taught minutes earlier, exactly the caveat its review-log entry carried). On the gap retake the learner labeled **recall as precision**: chose `0.60` (`6/10` = "of the real spam caught") for a `precision = 6/20 = 0.30` question — the identical error as the original miss. Denominator reflex still missing: precision conditions on the **flagged** set ("of what I flagged"), recall on **reality** ("of what was there"). Test it blind only, with the numbers changed, days from now. |
| 02/05 Support Vector Machines | One card: **`gamma` is a radius, not a weight.** `K(x,z)=exp(-gamma*‖x-z‖²)`, so *large* `gamma` = short reach (tight bubble, wiggly boundary, overfit) and *small* `gamma` = long reach (smooth boundary, underfit). Direction was right, stated mechanism was inverted. Also keep: scaling `(w,b)` never moves the hyperplane, and `C` is *inverse* regularization. | 2026-12-09 | Resolved 2026-12-09 (blind retrieval: reach shrinks with large gamma, wiggly boundary, lower gamma to fix — mechanism stated correctly, not just direction) |
| 02/06 KNN & Distances | One card: **the metric does not repeal the curse of dimensionality.** Cosine concentrates too (`max/min = 1.14` at `d=3000`). What saves embedding search is low *intrinsic* dimension (`top-20` of a rank-20 signal explains `99.95%`), not the choice of cosine. Companion fact: PCA cannot compress independent noise — on 500 noise dims `top-1` explains `0.44%`. If the signal isn't there, no compression invents it. | 2026-12-09 | Resolved 2026-12-09 (blind retrieval: colleague wrong, training puts similar items in similar directions, PCA-on-noise mostly right — sharpened from "PCA reduces but loses signal" to "PCA found nothing to compress, ~400/500 components needed"; also sharpened 1.14 from "vectors far apart" to "score gaps collapse") |
| 02/07 Unsupervised Learning | Two cards. (1) **Inertia is monotone decreasing in `K` and hits `0` at `K=n`** — it can never choose `K`; read the *drops* (elbow) or use a different criterion. (2) **Silhouette scores geometry, not usefulness.** It rewards compact convex groups, so it ranks a correct DBSCAN crescent split (`purity 1.000`, silhouette `0.32`) below a wrong K-Means cut (`purity 0.755`, silhouette `0.50`). Never let an internal metric adjudicate between algorithms. | 2026-12-09 | Resolved 2026-12-09 (blind retrieval: all three stated unprompted — inertia shrinks to 0 at K=n, K=n argument carried to conclusion, silhouette rewards compact/convex and must not adjudicate) |
| 02/02 + 02/05 cross-lesson | One card: **`C` is not Ridge's knob.** Ridge (02/02) regularizes with `lambda` (sklearn: alpha) — larger lambda = more shrinkage. Logistic/SVM (03/05) use `C = 1/lambda` — larger C = *less* shrinkage. Opposite directions because they're inverses. Rule for overfitting: lambda ↑, C ↓, gamma ↓, depth ↓, K ↑, smoothing ↑. Companion: in bagging, *more* trees never overfit (error converges) — the forest's complexity knobs are depth and max_features, not the tree count. | 2026-12-11 | Resolved 2026-12-15 (assessment Q2: all four knob directions correct in one set — `lambda↑ C↓ gamma↓ depth↓`) |
| 02/08 target encoding | One card: **count and smoothing control different regimes, not the same thing.** `weight = count/(count+smoothing)`: for a singleton `count=1` never varies, so *smoothing* alone sets its weight (`1/11 ≈ 0.09` at smoothing=10); *count* alone drives frequent categories to `weight → 1`. `weight = 0.5` exactly when `count = smoothing` — smoothing is "how much evidence before you're allowed to trust a category." Ridge equivalence: `w ↔ category mean`, `prior 0 ↔ global mean`, `lambda ↔ smoothing`. | 2026-12-11 | Resolved 2026-12-15 (assessment Q4: computed `1/(1+10) = 0.091` and stated unprompted that for a singleton `count` can't vary so smoothing alone sets the weight) |
| 02/11 Ensemble Methods | Two cards. (1) **GBM fits residuals, not previous predictions.** Each new tree fits `rᵢ = yᵢ − F(xᵢ)` (what the ensemble got wrong), then adds `F += lr·tree`; fitting a previous model's *predictions* is stacking. (2) **`n_trees` and `lr` are two halves of one budget.** Too few trees → bias (train error high); too-large `lr` → variance (train error low, gap wide). And for committees: majority vote *amplifies the majority direction* — `p<0.5` independent voters converge toward 0%, so the theorem needs `p>0.5` regardless of diversity. | 2026-12-10 | Resolved 2026-12-10 (blind retrieval, second attempt: both poles named unprompted — few trees + small lr = bias, many trees + large lr = variance; train-error diagnostic stated correctly on first attempt) |
| 02/11 bagging tree-count | One card: **more trees never overfits a forest** — bootstrap + feature-subset diversity means error *converges* as trees are added (test flat from 100 → 1,000); the plateau is diminishing variance reduction, not overfitting and not identical trees. The forest's complexity knobs are `max_depth` and `max_features`, never the count. Contrast: in **boosting** extra rounds *can* overfit (02/11's bias side). Missed 12-15 gap retake: chose "the trees are identical, so averaging adds nothing" — the exact opposite of bagging's premise. | 2026-12-15 | Open |
| 02/10 + 02/14 cross-lesson | One card: **the error budget is per-model and fixed in structure, not reassigned by outcome.** Write the table before reasoning: NB = LARGE bias (independence assumption, never shrinks with n) + small variance (counts are stable) at *both* n=200 and n=20k; LR = small bias + HUGE variance at n=200 → small variance at n=20k. Deciding term at small n = **LR's variance**; deciding term at large n = **NB's bias**. He reversed this twice in one lesson (conclusions right both times, term attribution wrong both times): "bias dominates at n=200" and "NB's variance is large at n=20k". Rule: name the model AND the term before saying which dominates. Companion: NB has TWO priors — `P(class)` (measured, e.g. 0.99/0.01 → a 4.595-nat head start) and the smoothing prior `1/V` (chosen). Priors never compete with each other; the contest is prior vs likelihood sum. | 2026-12-11 | Resolved 2026-12-15 (assessment Q3: both deciding terms correct first try — LR's variance at small n, NB's bias at large n) |
| 02/08 + 02/18 leakage severity | One card: **severity is decided by whether the leak's carrier touches `y`.** SEVERE = reads the target before the split: target encoding, **feature selection** (MI ranking, correlation filter, RFE on full data) — `mutual_info_classif(X, y)` on all data is top-tier, not mild, because MI's input *is* `I(feature; y)` over test rows. MODERATE = test *features* enter: vocabulary/TF-IDF, binning edges. MILD = test features shift a statistic: imputer, scaler. Rule: any step that reads `y` before the split is severe, however innocent the code looks — selection *looks* like preprocessing but is supervised. Placement is always: after split, inside each CV fold (fit selector on k-1 folds, transform the held-out fold). | 2026-12-14 | Resolved 2026-12-15 (assessment Q5: severity + carrier mechanism both correct — MI's input *is* `I(feature; y)` over test rows, same category as target encoding) |
| 02/20 drift taxonomy + robustness | Two cards. (1) **Concept vs prior drift, decided by what moved.** Prior: `P(y)` changes, `P(x\|y)` doesn't — "more positives, but a positive still looks like a positive" (fraud rate doubles, fraud looks the same) → monitor with predictions/outcomes, fix = recalibrate or move the threshold. Concept: `P(y\|x)` changes — "same features, different risk" (fraudsters change tactics) → outcomes only, fix = collect fresh labels FIRST; retraining on old labels relearns `P_old(y|x)`. He answered "prior drift" for the concept wording minutes after stating the definition correctly in his own table — hold the discriminator: **proportion of positives moved → prior; meaning of the features moved → concept.** (2) **Recurrence of the 02/16 robustness card: for drift/contamination detection trust quartiles, not mean/std.** mean = every point drags it, std squares the drag, so a drift event *of extremes* shifts reference and current together and the gap shrinks (masking — the detector absorbs what it hunts); Q1/Q3 are order statistics and cannot move without crossing half the data. "Quartiles are for outliers" and "quartiles are unmoved by outliers" are one property, two sides. | 2026-12-14 | Half-resolved 2026-12-15: prior-drift discriminator passed on a *new* churn scenario (gap retake Q1) — but it failed twice earlier the same day, so keep it in warm-ups. Quartiles-vs-mean/std half still pending retest. |
| 02/09 + 02/15 assessment misses | Two cards. (1) **Two structurally different reasons 95% accuracy can lie — missed twice** (12-11 bridge check, 12-15 assessment): *wrong metric* (class balance — always-majority scores 95%) vs *dishonest measurement* (leakage — test set stopped being independent evidence). Ruler measures the wrong thing vs ruler was contaminated; Thread 2 vs Thread 3. (2) **The `0.95`-vs-`0.55` time-series gap is autocorrelation → interpolation**, not scaler leakage: a random split puts each test row's near-twin in training, so the model copies instead of extrapolates — the gap measures a *different task*. Verdict was right on 12-11 with the mechanism supplied; recall failed on 12-15. **Missed a THIRD time on the 12-15 gap retake** (both re-explained minutes earlier the same day): Q2 collapsed wrong-metric-vs-contaminated-measurement into "both leakage, bigger test set"; Q3 read the lag-feature diagnostic as "proves stationarity" instead of "the gap was copying via near-twins (interpolation), and lag gives the same information without breaking time order." Explanation has stopped working for these two — needs spaced retrieval, days apart, new scenarios. | 2026-12-15 | Open |

### Review log

| Date | Lesson | Quiz | Outcome |
|------|--------|------|---------|
| 2026-12-05 | 01/03 Matrix Transformations & Eigenvalues | 2/2 | **Resolved.** Recovered `lambda` from one component and verified the other for `B=[[3,1],[0,2]]`, `v=[1,-1]` → `B@v=[2,-2]=2v`. Learned to test only the *candidate*, not every vector, and that triangular matrices read their eigenvalues off the diagonal. |
| 2026-12-09 | 02/03 Logistic Regression | 3/3 | Re-take, and it covered the `2/3` from 2026-12-08. Answered convexity (D), precision/recall (B), and softmax-sum-to-1 (C) all correctly, and stated unprompted that precision and recall have different denominators (`TP/(TP+FP)` vs `TP/(TP+FN)`). **Caveat: not blind retrieval** — the session had re-taught the lesson minutes earlier after a stale-context error, so this confirms the material landed but does not prove durable recall. Note for the tutor: read `LEARNING.md` at session start and trust it over any checkpoint summary. |
| 2026-12-09 | 02/05 + 02/06 + 02/07 | 3/3 | **Blind retrieval check, no options given, same session as learning** (so it tests immediate recall, not multi-day retention — re-check these if they're still weak after a week). All three cards answered correctly unprompted: gamma reach/boundary/direction; cosine is not immune + embeddings work via trained semantic directions + PCA-on-noise; inertia shrinks to 0 at K=n + silhouette rewards compact convex. Two sharpenings accepted in the moment: the `1.14` cosine fact is about *collapsed score gaps*, not vectors being far apart; and PCA on 500 noise dims found *nothing to compress* (~400/500 components needed), not "reduces but loses signal." All three cards Resolved. |
| 2026-12-09 | 01/15 Statistics for ML | n/a | Warm-up only, both correct: Bessel's correction (`n-1` corrects for using the sample mean) and `1-0.95^20 ≈ 0.64`. |
| 2026-12-11 | 02/01–02/08 integration check | 1/3 then 1/2 | **Bridge check — lesson-scoped quizzes said 3/3 across the board, cross-lesson questions did not.** Prompted by learner's own report: "I am not confident I feel like I haven't connected all of the points together" — the gut call was correct and the check proved it. Gave the full Phase 2 map first (shared skeleton, knob table, three threads), then three questions each requiring two lessons. **Bridge 1 (overfitting knobs):** partial — named only SVM knobs despite being asked for three lessons; called `C` "Ridge regularization" (it's logistic/SVM; Ridge uses `lambda`/alpha, `C = 1/lambda`, opposite directions); said *increase* `C` for overfitting — wrong direction, though he had correctly diagnosed `C=1000` as overfitting in 02/05. Knowledge present in isolation, failed under load. **Bridge 2 (Ridge = target encoding):** formula forgotten on first pass; on blind follow-up reconstructed `weight*target + (1-weight)*mean` correctly — structure retained, recall of the written form not. But blurred the roles: for a singleton `count=1` never varies, so *smoothing* alone controls rare categories (weight `1/11` at smoothing=10) while *count* alone controls saturated ones (weight → 1); `weight = 0.5` exactly when `count = smoothing`. **Bridge 3 (two reasons 95% accuracy is wrong):** gave the class-imbalance reason (02/03, correct, textbook) but did not reach for a second lesson; needed leakage (02/08) — wrong metric vs dishonest measurement, Thread 2 vs Thread 3. **Follow-up A (two knobs, two taught lessons):** failed cross-lesson requirement again — gave three tree-family knobs (estimators, depth, learning rate); learning rate is boosting, not yet taught. Also: decreasing estimators is the wrong direction in bagging (more trees never overfit, error converges; the forest variance knobs are depth/max_features). Correct set across four taught lessons: lambda ↑, depth ↓, K ↑, smoothing ↑ — all one sentence: trust the prior more, data less. **Follow-up B: passed.** What's retained vs failing: formulas as structure, within-lesson directions, metric critiques = retained; cross-lesson vocabulary (C vs lambda, knob names by lesson) and reaching for a second lesson when prompted = failing. Next: more bridge/crossing drills, not more new lessons. |
| 2026-12-15 | Gap retake: failed/untested material only (02/03, 02/06, 02/07, 02/09+08, 02/11, 02/15, 02/19, 02/20) | 4/8 | **Passed (4):** prior-drift with a new scenario (02/20 card — explanation from earlier today stuck), cosine/intrinsic-dim and inertia/silhouette **6-day blind rechecks both passed** (the 12-09 "recheck after a week" note), AUC-vs-decision mechanism recalled (supplied 12-19). **Failed (4), all items explained-but-not-yet-retrieved:** wrong-metric-vs-contaminated-measurement (3rd miss), time-series interpolation (3rd miss — read lag-feature evidence as "proves stationarity"), precision-vs-recall (**the 02/03 card, reopened** — labeled recall `6/10` as precision, identical to the original 12-08 miss, proving the non-blind resolution never landed), RF tree-count plateau (new card — chose "trees are identical"). **Pattern:** spaced retrieval passes, same-day re-explanation fails twice over — park these four and re-retrieve in 2–3 days; no more exposition. |

### Phase assessments

| Date | Phase | Score | Outcome |
|------|-------|------:|---------|
| 2026-12-15 | 2 ML Fundamentals | 8/8 | **Mastered — Phase 2 `Done`.** Fresh 8 questions covering the 8 lessons the first attempt never tested (01, 03, 04, 06, 10, 11+12, 16, 19+21): ML-vs-formula judgment, BCE `4.605` with correct gradient direction (the 02/03 card held), Gini `0.42` + MDI high-cardinality bias, cosine-doesn't-escape-the-curse rebuttal, variance-vs-bias across 50 retrains, edge-winner + `lr`/trees-budget pair, IQR order-statistic resistance, impossible-default detection. **Caveat: the three misses from the first attempt were intentionally not retested** (different lesson coverage) — their cards stay open and get blind-retrieval warm-ups in Phase 3, days later, which is the retention test that matters. |
| 2026-12-15 | 2 ML Fundamentals | 5/8 | **Almost — first attempt; prompted the three drill areas.** Mixed 8-question assessment across all 21 lessons. Passed: overfit-knob directions (02/02+02/05 card held), NB error-budget attribution (02/10+02/14 card recovered — reversed twice on 12-11, correct now), target-encoding smoothing weight, leakage carrier test, inertia-monotone. **Three misses, all mechanism not verdict:** (1) gave *concept* drift for a prior-drift scenario (`P(y)` doubled, `P(x|y)` frozen) — second direction-reversal of this discriminator in 3 days; (2) on the two-reasons-95%-is-wrong question chose the metric-type pair instead of **wrong metric (imbalance) vs dishonest measurement (leakage)** — same question missed in the 12-11 bridge check, missed twice now; (3) attributed the `0.95`-vs-`0.55` time-series gap to scaler leakage instead of **autocorrelation → interpolation** (verdict right on 12-11 with mechanism supplied, not retained). Explained same session, retested via retake's different-lesson coverage, full blind retrieval deferred to Phase 3 warm-ups. |
| 2026-12-07 | 1 Math Foundations | 8/8 | **Mastered.** Covered CI interpretation, PCA-vs-task-relevance, PDFs above 1, reverse-mode autodiff cost, head-merge reshape order, divergence → lower lr, multiple comparisons, and the `nn.Linear` weight convention. All three open review cards passed under quiz conditions. Ready for Phase 2. |
