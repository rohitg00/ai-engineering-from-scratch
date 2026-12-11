# Evaluate Model Outputs and Design Human-in-the-Loop Controls

> Launch day is not the finish line for a generative AI system. Continuous evaluation, versioned baselines, drift monitoring, and human-in-the-loop gates keep output quality trustworthy as data and models change.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Control Model Behavior with Prompt Design, Context, and Sampling](../../02-prompts-and-context/), [Anchor Outputs in Verified Evidence with Grounding and RAG](../../03-grounding-and-retrieval/)
**Time:** ~60 minutes

## Learning Objectives

- Design repeatable output evaluation criteria covering accuracy, groundedness, completeness, safety, and audience fit.
- Define when human-in-the-loop (HITL) review is required based on decision consequence, confidence, and reversibility.
- Apply Google Cloud's continuous monitoring and evaluation practices: KPIs, versioning, performance tracking, drift monitoring, security patches, and managed model upgrades.
- Explain the role of Gemini Enterprise Agent Platform Evals, Model Monitoring, and Feature Store on Gemini Enterprise Agent Platform.
- Detect silent quality regressions caused by prompt edits, data drift, or upstream model version changes.
- Validate an evaluation and HITL release gate using deterministic offline test fixtures.

## The Problem

A regional bank launches a loan-officer briefing assistant. In initial demos on ten clean files, the summaries look accurate and concise. Three months later, loan officers stop trusting the tool.

What changed? The bank updated its commercial underwriting template, an engineer tweaked the system prompt to make summaries shorter, and no automated evaluation suite caught that debt-service-coverage ratios were being dropped in 18% of complex files. Worse, no human sign-off gate separated low-risk internal notes from regulated credit memos.

Google Cloud's exam guide treats evaluation and human review as an ongoing lifecycle discipline, not a one-time demo check.

## The Concept

### What to measure before and after launch

Reading three sample outputs by eye is not evaluation. Reliable teams build a representative evaluation dataset (covering ordinary cases, edge cases, and refusal cases) and score outputs across five dimensions:

| Dimension | Question answered | How it is verified |
|---|---|---|
| **Accuracy and groundedness** | Do all factual claims match retrieved evidence? | Citation check, rubric grading, and Gemini Enterprise Agent Platform Evals |
| **Completeness** | Did the output include every required field or caveat? | Schema validation and checklist assertions |
| **Safety and policy compliance** | Does the output avoid harmful, biased, or restricted content? | Automated safety filters plus red-team test cases |
| **Consistency and latency** | Does performance hold steady under production load? | Performance tracking (p95 latency, error rate, token cost) |
| **Business KPIs** | Does the workflow actually save time or improve customer outcomes? | Task completion rate, human edit distance, CSAT, and escalation rate |

### Human-in-the-loop (HITL) review tiers

Human review should be proportional to consequence and reversibility rather than applied blindly to every click:

- **Auto-approve (low consequence, reversible):** Internal brainstorming, draft outlines, or private search results with clickable citations where the user already verifies before acting.
- **Sampled audit (medium consequence):** High-volume customer support drafts or knowledge-base summaries where automated checks screen every response and subject-matter experts audit a weekly sample plus all flagged edge cases.
- **Mandatory HITL approval (high consequence or irreversible):** Legal notices, medical guidance, financial commitments, policy exceptions, or external customer actions where a named human owner must approve before execution.

```mermaid
flowchart LR
    O["Model Output"] --> E["Automated Eval & Grounding Check"]
    E -->|"Fails Gate"| B["Block & Escalate to Human"]
    E -->|"Passes Gate"| R{"Consequence / Risk Tier?"}
    R -->|"Low & Reversible"| A["Deliver with Citations"]
    R -->|"Medium"| S["Deliver + Sampled SME Audit"]
    R -->|"High / Irreversible"| H["Mandatory Human-in-the-Loop Approval"]
```

### Google Cloud continuous monitoring and evaluation practices

Section 3.1 of the Generative AI Leader exam guide highlights seven operational practices for keeping generative AI systems reliable over time:

1. **Versioning:** Version prompts, model snapshots, retrieval indexes, and evaluation datasets together so any regression can be traced and rolled back cleanly.
2. **Performance tracking:** Track accuracy, groundedness, latency, and cost metrics continuously against baseline targets.
3. **Drift monitoring:** Watch for data drift (inputs or documents changing shape) and quality drift (outputs degrading on recurring business queries) using Model Monitoring on Gemini Enterprise Agent Platform.
4. **Key performance indicators (KPIs):** Tie technical metrics to business outcomes such as resolution time, human acceptance rate, or rework reduction.
5. **Managed and automatic model upgrades:** Understand how Google Cloud manages model lifecycle updates and test new model versions against your evaluation suite before promoting traffic.
6. **Security patches and updates:** Keep serving runtimes, connectors, and dependencies patched on a predictable schedule.
7. **Feature Store on Gemini Enterprise Agent Platform** (formerly Vertex AI Feature Store): Serves consistent, governed, up-to-date structured features and embeddings to models and agents so training and serving features do not skew apart.

## Build It

Build an evaluation and HITL release-gate record for a production assistant:

1. Pin the prompt version, model version, and evaluation dataset version.
2. Define minimum pass thresholds for groundedness, completeness, and safety, plus maximum latency.
3. Map low, medium, and high-consequence actions to auto-approve, sampled audit, or mandatory HITL approval with a named reviewer role.
4. Configure drift-monitoring cadence and KPI targets so silent regressions trigger alerts before users lose trust.

## Interactive Lab

Adjust output confidence, decision consequence, and drift level to observe when automated delivery shifts to sampled audit or mandatory human-in-the-loop escalation.

```figure
google-04-eval-hitl-gate
```

## Practice Lab

Run the local release-gate evaluator against the shipped loan-briefing configuration, then test failure modes: drop groundedness below gate, remove mandatory HITL on a high-consequence workflow, omit version pins, or disable drift monitoring.

## Shipped Artifact

`outputs/eval-hitl-gate.json` contains a complete evaluation and HITL governance record for three bank workflows, including version pins, automated eval scores, HITL tiers, KPI targets, and drift-monitoring rules.

## Verify It

Run the deterministic validator and unit tests:

```bash
cd certifications/google/lessons/04-output-evaluation-and-human-review/code
python3 main.py
python3 -m unittest discover tests -v
```

The validator enforces version pinning, verifies all automated quality scores clear release gates, requires mandatory HITL on high-consequence workflows, and checks that drift monitoring and KPIs are active.

## Capstone Connection

In Generative AI Leader, continuous evaluation and HITL controls prove that your rollout plan can sustain business value after launch. In Professional Agentic Architect, this same discipline expands into golden agent evaluation datasets, trajectory traces, and CI regression gates.

## Use It

Run this release gate before promoting any prompt, retrieval index, or model version:

```text
Pinned versions (model / prompt / eval set):
Eval scores vs gates (groundedness / completeness / safety / p95 ms):
HITL tier by consequence (low / medium / high + named reviewer):
Drift monitoring cadence and rollback trigger:
Business KPI tracked post-launch:
```

## Exam Decision Patterns

- Questions describing high-stakes legal, financial, or clinical outputs point to **human-in-the-loop (HITL)** approval before action.
- Questions asking how to catch gradual accuracy degradation after launch point to **drift monitoring**, **performance tracking**, and **versioning**.
- Questions asking how to keep serving features and embeddings consistent across ML and gen AI workloads point to **Feature Store on Gemini Enterprise Agent Platform**.
- Questions asking how to measure whether a prompt or model upgrade improved quality point to **automated evaluation on a representative test set** (Gemini Enterprise Agent Platform Evals).

## Common Traps

- Treating a handful of informal demo prompts as a release evaluation.
- Accepting an automatic model version change in production without re-running the evaluation suite.
- Putting mandatory human approval in front of trivial low-risk tasks (creating adoption bottlenecks) while skipping HITL on irreversible external actions.
- Tracking only technical latency without measuring business KPIs or human edit rates.

## Exercises

1. Write a 10-case evaluation checklist (6 ordinary, 2 edge, 2 refusal cases) for one AI workflow on your team.
2. Classify four enterprise workflows into auto-approve, sampled audit, or mandatory HITL and defend each boundary.
3. Define three business KPIs and three technical metrics for a customer-support drafting assistant.
4. Describe how versioning prompts, retrieval indexes, and model snapshots together speeds up incident rollback.

## Key Terms

| Term | Meaning |
|---|---|
| Human-in-the-loop (HITL) | Integrating human review, approval, or feedback into AI workflows for quality and risk control |
| Groundedness | The degree to which every claim in a model's response is supported by retrieved source evidence |
| Drift monitoring | Tracking changes in input distributions or output quality over time to catch silent degradation |
| Versioning | Recording immutable identifiers for models, prompts, datasets, and indexes to enable reproducible rollback |
| Feature Store | Managed repository on Gemini Enterprise Agent Platform for storing and serving consistent ML features and embeddings |
| Key performance indicator (KPI) | A quantifiable business metric used to judge whether an AI initiative delivers real value |

## Further Reading

- [Google Cloud Generative AI Leader exam guide](https://services.google.com/fh/files/misc/generative_ai_leader_exam_guide_english.pdf)
- [Gen AI evaluation service on Gemini Enterprise Agent Platform](https://cloud.google.com/vertex-ai/generative-ai/docs/models/evaluation-overview)
- [Vertex AI to Gemini Enterprise Agent Platform name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes)
- [LLM Evaluation deep dive](../../../../../phases/11-llm-engineering/10-evaluation/)
