# Prioritize High-Value Generative AI Use Cases and Workflows

> Score candidate AI initiatives on business impact, data readiness, feasibility, and risk so teams ship quick wins before taking on high-risk bets.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Separate Generative AI Capabilities from Foundation Model Limits](../../00-generative-ai-and-model-limits/), [Choose the Right Google Cloud Generative AI Product Tier](../../30-google-cloud-product-selection/)
**Time:** ~30 min

## Learning Objectives
- Categorize enterprise generative AI opportunities across content creation, summarization, discovery, automation, and customer engagement
- Evaluate candidate workflows using business impact, data readiness, technical feasibility, and risk tier
- Separate quick wins, strategic bets, deferred initiatives, and tasks better served by deterministic software or traditional ML
- Identify data-readiness and compliance blockers before committing engineering budget
- Validate a prioritized AI use-case portfolio with an automated scoring script

## Moving From AI Ideas to a Prioritized Portfolio

Organizations rarely suffer from a shortage of generative AI ideas; they suffer from starting with the flashiest idea instead of the most viable one. A disciplined prioritization framework evaluates every candidate across four dimensions:

| Dimension | Question to Ask | Red Flag |
|---|---|---|
| **Business Impact** | Does this measurably cut cycle time, reduce cost, grow revenue, or improve customer satisfaction? | Vague "innovation" goal with no baseline KPI |
| **Data Readiness** | Are the required documents clean, current, accessible, and governed with clear access controls? | Unowned, stale, or restricted data with no ACL plan |
| **Technical Feasibility** | Can an existing Google Cloud tier (Workspace, Gemini Enterprise, pre-trained API, or Agent Platform) deliver it reliably? | Requires zero-error determinism where rules or SQL fit better |
| **Risk & Compliance Tier** | What is the blast radius of a wrong answer, and is human review practical? | High-consequence autonomous action with no HITL owner |

```mermaid
quadrantChart
    title Use-Case Prioritization Matrix
    x-axis Low Feasibility / Data Readiness --> High Feasibility / Data Readiness
    y-axis Low Business Impact --> High Business Impact
    quadrant-1 Quick Wins (Ship First)
    quadrant-2 Strategic Bets (Stage & Fund)
    quadrant-3 Deprioritize / Skip
    quadrant-4 Fill-In Productivity Gains
    "Support Draft Assist": [0.85, 0.82]
    "Policy Search (RAG)": [0.78, 0.74]
    "Autonomous Underwriting": [0.28, 0.88]
    "Novelty Mascot Bot": [0.68, 0.20]
```

## When NOT to Use Generative AI

Generative AI is a poor fit when:
1. **Exact deterministic rules govern the answer** (tax tables, payroll math, strict schema validation): use conventional code.
2. **Tabular numeric prediction is the goal** (churn probability, demand forecasting): use supervised ML such as BigQuery ML.
3. **Required source data does not exist or cannot legally be accessed**: fix data governance before building a model.

## Worked Portfolio Walkthrough

Consider four real-world proposals submitted during quarterly planning at a mid-sized enterprise:

1. **Support reply drafting (Quick Win):** Support agents spend 9.4 minutes per ticket searching policies and writing standard responses. Clean, owned policy docs already exist, Gemini Enterprise handles ACL-aware retrieval, and agents review every draft before sending. High impact, high data readiness, low engineering effort, and medium risk make this a Wave 1 quick win.
2. **Contract clause review (Strategic Bet):** Legal counsel spends 4.2 days redlining supplier agreements. Documents are well-structured, and value is high, but legal accuracy requirements are strict and error consequences are high. Fund this in Wave 2 with custom evaluation suites and mandatory Associate General Counsel sign-off rather than rushing autonomous output.
3. **Legacy archive Q&A (Fix Data First):** Analysts want instant answers from ten years of regional project memos, yet files are duplicated across unowned shared drives with stale versions and missing access labels. Launching RAG on dirty data guarantees hallucinated or unauthorized answers. Assign data ownership, deduplicate records, and enforce IAM/ACL boundaries before starting the AI build.
4. **Regional sales tax calculation (Use Deterministic Software):** Finance proposes prompting an LLM over statutory tax PDFs to calculate invoice tax. Because tax rates are deterministic legal rules requiring 100% arithmetic precision, a rules engine or tax API beats generative AI on accuracy, auditability, and cost.

## Common Exam Traps

- **Confusing executive enthusiasm with feasibility:** A loudly sponsored project with unowned or stale data is still a data-remediation project first, not a quick win.
- **Skipping baseline KPIs:** Without recording pre-launch cycle time, deflection, or error rates, teams cannot prove ROI after deployment.
- **Forcing generative AI onto tabular or deterministic tasks:** If the problem is numeric forecasting on structured tables or exact rule calculation, choose BigQuery ML or deterministic code.

## Interactive Lab

Adjust business impact and data readiness to see how a candidate workflow is classified into Quick Win, Fix Data First, or Defer / Non-GenAI.

```figure
google-31-use-case-priority
```

## Practice Lab

Inspect `code/main.py` and `outputs/use-case-portfolio.json`. The validator computes weighted priority scores, verifies that every quick win clears data-readiness gates, confirms high-risk workflows include HITL controls, and rejects deterministic-only tasks routed to generative AI.

```bash
python3 certifications/google/lessons/31-use-case-and-workflow-prioritization/code/main.py
```

## Shipped Artifact

- `outputs/use-case-portfolio.json`: a four-initiative scored portfolio classifying quick wins, strategic bets, data-blocked initiatives, and non-gen-AI redirects.

## Verify It

Run the unit test suite to verify portfolio scoring, data-readiness gating, risk checks, and bucket classification:

```bash
python3 -m unittest discover -s certifications/google/lessons/31-use-case-and-workflow-prioritization/code/tests -v
```

## Capstone Connection

In the Generative AI Leader capstone (`34-leader-rollout-strategy-capstone`), you sequence a multi-quarter rollout starting with verified quick wins before funding complex platform builds.

## Official Sources

- [Google Cloud Generative AI Leader Exam Guide](https://services.google.com/fh/files/misc/generative_ai_leader_exam_guide_english.pdf) (checked 2026-12-11)
