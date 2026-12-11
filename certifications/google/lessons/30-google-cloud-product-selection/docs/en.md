# Choose the Right Google Cloud Generative AI Product Tier

> Map business requirements to Google Workspace with Gemini, NotebookLM, Gemini Enterprise, pre-trained APIs, or Gemini Enterprise Agent Platform without overbuilding.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Select the Right Google Foundation Model for the Workload](../../01-gemini-models-and-model-selection/), [Anchor Outputs in Verified Evidence with Grounding and RAG](../../03-grounding-and-retrieval/)
**Time:** ~35 min

## Learning Objectives
- Match everyday productivity, research, enterprise search, and custom engineering scenarios to the right Google Cloud generative AI offering
- Distinguish off-the-shelf SaaS applications, no-code and low-code builders, pre-trained APIs, and custom platform development
- Explain where Google Workspace with Gemini, NotebookLM, Gemini Enterprise, and Gemini Enterprise Agent Platform fit in an enterprise architecture
- Translate legacy Vertex AI product names to current Gemini Enterprise Agent Platform terminology during architecture reviews
- Validate a product-selection matrix that aligns customization needs, engineering capacity, and governance requirements

## Why Product Selection Is the Largest Exam Domain

Google Cloud's Generative AI Offerings is the single largest section of the Generative AI Leader exam (~35%). Most real-world failures come not from picking a weak model, but from picking the wrong **product tier**: either building custom pipelines when an off-the-shelf tool already solves the problem, or trying to stretch a personal productivity app into a governed production API.

```mermaid
flowchart TD
    Req["Business Requirement"] --> Q1{"Individual or team<br/>office productivity?"}
    Q1 -->|Yes| WS["Google Workspace with Gemini<br/>(Docs, Gmail, Sheets, Meet, Vids)"]
    Q1 -->|No| Q2{"Source-grounded research<br/>over uploaded docs?"}
    Q2 -->|Yes| NB["NotebookLM / NotebookLM Plus"]
    Q2 -->|No| Q3{"Enterprise search +<br/>no-code cross-app agents?"}
    Q3 -->|Yes| GE["Gemini Enterprise<br/>(Enterprise Search + Agents)"]
    Q3 -->|No| Q4{"Standard vision, speech,<br/>translation, or doc parsing?"}
    Q4 -->|Yes| API["Pre-trained Google Cloud APIs<br/>(Document AI, Vision, Speech, Translation)"]
    Q4 -->|No| AP["Gemini Enterprise Agent Platform<br/>(Agent Studio, Model Garden, RAG APIs, Agent Runtime)"]
```

## Google Cloud's Generative AI Product Tiers

| Tier | Offerings | Best Fit | Engineering Effort |
|---|---|---|---|
| **Productivity SaaS** | Google Workspace with Gemini (Docs, Sheets, Slides, Gmail, Meet, Vids) | Drafting, meeting summaries, spreadsheet formulas, email triage inside existing office tools | Minimal (admin enablement) |
| **Source-Grounded Research** | NotebookLM / NotebookLM Plus | Synthesizing uploaded briefs, policies, study decks, and audio overviews grounded strictly in user sources | Minimal |
| **Enterprise Search & No-Code Agents** | Gemini Enterprise (formerly Agentspace) | Company-wide multimodal search, grounded answers across SaaS connectors, and no-code enterprise agents with ACLs | Low (connector & IAM setup) |
| **Pre-trained Domain APIs** | Document AI, Cloud Vision, Speech-to-Text, Translation, Natural Language | High-volume structured extraction, OCR, transcription, or translation without prompt design | Low to moderate (API integration) |
| **Custom AI Platform** | Gemini Enterprise Agent Platform (formerly Vertex AI Platform: Model Garden, Agent Studio, Agent Search, RAG APIs, Agent Runtime) | Custom multimodal apps, fine-tuning, bespoke RAG, governed production APIs, and custom multi-agent systems | High (software + ML engineering) |
| **Data & Compute Foundation** | BigQuery ML, Cloud Run, GKE, Cloud TPUs and GPUs | In-warehouse SQL ML, serverless app hosting, and custom model training or self-hosted open weights (Gemma) | High (infrastructure + ML ops) |

## Translating Legacy Naming in Architecture Reviews

In 2026 Google updated Vertex AI Platform naming under **Gemini Enterprise Agent Platform** ([Vertex AI name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes), checked 2026-12-11):

- **Vertex AI Platform** -> **Gemini Enterprise Agent Platform** (Agent Platform)
- **Vertex AI Model Garden** -> **Model Garden** on Gemini Enterprise Agent Platform
- **Vertex AI Studio** -> **Agent Studio** on Gemini Enterprise Agent Platform
- **Vertex AI Search** -> **Agent Search** on Gemini Enterprise Agent Platform
- **Vertex AI Agent Engine** -> **Agent Runtime** on Gemini Enterprise Agent Platform

Leaders need to recognize both names because legacy slide decks, vendor proposals, and exam-prep notes still reference Vertex AI while current Google Cloud consoles and docs use the updated names.

## Interactive Lab

Adjust customization need and engineering capacity to see which Google Cloud generative AI product tier minimizes overbuilding while meeting governance gates.

```figure
google-30-product-selection
```

## Practice Lab

Inspect `code/main.py` and `outputs/product-selection-plan.json`. The validator checks whether each business scenario selects the Google Cloud product tier that matches its customization level, engineering capacity, and deployment boundary, rejecting overbuilt custom stacks for SaaS problems and under-governed personal tools for production APIs.

```bash
python3 certifications/google/lessons/30-google-cloud-product-selection/code/main.py
```

## Shipped Artifact

- `outputs/product-selection-plan.json`: a reusable four-scenario Google Cloud product-tier selection matrix mapping productivity, enterprise search, document extraction, and custom API workloads to the right Google Cloud offerings.

## Verify It

Run the deterministic unit test suite to verify product-tier routing, overbuilding detection, under-governance detection, and summary counts:

```bash
python3 -m unittest discover -s certifications/google/lessons/30-google-cloud-product-selection/code/tests -v
```

## Capstone Connection

In the Generative AI Leader capstone (`34-leader-rollout-strategy-capstone`), you assemble an executive rollout blueprint where every proposed initiative must justify its Google Cloud product tier before budget approval.

## Official Sources

- [Google Cloud Generative AI Leader Exam Guide](https://services.google.com/fh/files/misc/generative_ai_leader_exam_guide_english.pdf) (checked 2026-12-11)
- [Vertex AI name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes) (checked 2026-12-11)
