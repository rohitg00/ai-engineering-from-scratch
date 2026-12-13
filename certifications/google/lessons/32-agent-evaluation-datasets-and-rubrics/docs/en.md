# Agent Evaluation Datasets, Trajectories, and Rubrics

> Measure both final answer quality and tool-call trajectories using golden datasets, deterministic assertions, and calibrated rubrics.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Deploying Custom Agents and MCP Servers on Cloud Run](../../31-cloud-run-deployment/docs/en.md)
**Time:** ~125 minutes

## Learning Objectives

- Design evaluation suites for Google Cloud agents using Gen AI Evaluation Service alongside deterministic Python assertions
- Evaluate both **final output quality** and **agent trajectories** (tool selection, argument validity, and step order)
- Combine golden human-labeled datasets, adversarial edge cases, and synthetic variations without overfitting
- Calibrate LLM-as-a-judge rubrics against human ground truth and require explicit pass thresholds before release
- Validate an agent evaluation suite specification for trajectory coverage, adversarial cases, rubric calibration, and CI gating

## The Problem

A support team upgrades its ADK agent's prompt and model version after manually testing five happy-path questions in a notebook. Everything looks fine until production traffic hits: the agent starts skipping `verify_customer` before issuing credits, calls an expensive BigQuery tool twice per turn, and hallucinates policy exceptions on ambiguous questions. Because the team only graded final prose on five easy examples, nobody saw the broken tool trajectory.

Section 4.1 of the Professional Agentic Architect exam guide centers on **evaluating agentic systems** across both **trajectory** (how the agent acted) and **final response** (what it produced), gated by **Gen AI Evaluation Service** and deterministic tests.

## The Concept

### Trajectory Evaluation vs. Final-Response Evaluation

An agent can produce a polite final answer while taking a dangerous or wasteful path. Production evaluation grades two layers:

```mermaid
flowchart LR
    D["Golden + Adversarial<br/>Eval Dataset"] --> R["Agent Run<br/>(ADK / Staging)"]
    R --> T["Trajectory Check<br/>(tool order, args, budget)"]
    R --> F["Final Response Check<br/>(groundedness, schema, rubric)"]
    T --> G["Release Gate<br/>(Gen AI Eval Service)"]
    F --> G
```

1. **Deterministic trajectory checks**: Verify exact tool-call invariants - did `verify_customer` run before `issue_credit`? Were required schema fields populated? Did tool calls stay within the step budget?
2. **Final-response checks**:
   - **Deterministic assertions** for JSON schema validity, required citations, and forbidden PII patterns.
   - **Model-based rubric grading** (Gen AI Evaluation Service autoraters) for groundedness, helpfulness, and policy adherence, calibrated against a human-labeled validation set.
3. **Dataset hygiene**:
   - Maintain a **golden dataset** covering normal workflows, boundary cases, and **adversarial / prompt-injection** cases.
   - Keep a held-out evaluation split untouched during prompt iteration so prompt tuning does not overfit the test set.
   - Require explicit minimum pass thresholds (for example, 100% on safety/trajectory invariants, >= 90% on rubric quality) before promoting a revision.

## Interactive Lab

```figure
google-32-eval-rubric
```

Compare how deterministic trajectory assertions, autorater rubrics, and human calibration catch different classes of agent failure.

## Practice Lab

Author an evaluation suite specification for a customer-credit ADK agent that pairs deterministic trajectory assertions with calibrated Gen AI Evaluation Service rubrics, adversarial test cases, a held-out split, and hard release thresholds.

## Shipped Artifact

The filled [`outputs/eval-suite-spec.json`](../outputs/eval-suite-spec.json) defines dataset splits, adversarial coverage, trajectory invariants, calibrated rubric metrics, and promotion gate thresholds.

## Verify It

Run the evaluation suite validator and unit tests:

```bash
cd certifications/google/lessons/32-agent-evaluation-datasets-and-rubrics
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove trajectory assertions or lower the safety threshold below `1.0` and verify the validator blocks release readiness.

## Capstone Connection

The Lesson 38 capstone runs this exact evaluation suite structure to verify its ADK + MCP incident agent before deployment promotion.

## Exam Decision Patterns

- Grade **tool trajectories** (tool choice, call order, argument accuracy) separately from **final text quality** so dangerous shortcuts cannot hide behind polite answers.
- Use **deterministic assertions** for hard invariants (safety, schemas, required tool order) and **Gen AI Evaluation Service rubrics** for nuanced prose quality.
- Always **calibrate LLM-as-a-judge rubrics** against human labels and keep a **held-out test split** separate from prompt-tuning examples.
- Require **100% pass rates on safety and authorization invariants** even when quality rubrics use a percentage threshold like 90%.

## Common Traps

### Evaluating Only Final Text Responses

A prompt edit can skip a mandatory verification tool while still generating fluent prose; only trajectory evaluation catches the missing call.

### Tuning Prompts Directly on the Sole Eval Dataset

Iterating prompts against the same small dataset without a held-out split inflates scores while failing on real production phrasing.

### Using Uncalibrated LLM Judges as the Only Gate

Uncalibrated autoraters can exhibit verbosity or self-preference bias unless validated against human-scored ground truth.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Trajectory Evaluation | Tool path grading | Measuring whether an agent chose the right tools, arguments, and execution order to reach its answer |
| Gen AI Evaluation Service | Google eval platform | Managed Gemini Enterprise Agent Platform service for rubric-based, pointwise, and pairwise agent evaluation |
| Golden Dataset | Benchmark set | Curated, versioned set of representative and edge-case inputs with expected trajectories and reference criteria |
| Rubric Calibration | Judge alignment | Measuring agreement between an LLM autorater and human raters before trusting automated scores |
| Held-Out Split | Unseen test set | Evaluation subset reserved for final release gating and never used during prompt iteration |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 4.1: Evaluating agentic systems)
- [Gen AI Evaluation Service overview](https://cloud.google.com/vertex-ai/generative-ai/docs/models/evaluation-overview)
- Optional deep dive: `certifications/claude/lessons/22-evaluation-datasets-and-rubrics`
