# Anchor Outputs in Verified Evidence with Grounding and RAG

> Grounding connects a model to verifiable external sources at request time, turning fluent guessing into auditable answers backed by current enterprise or world data.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Separate Generative AI Capabilities from Foundation Model Limits](../../00-generative-ai-and-model-limits/), [Control Model Behavior with Prompt Design, Context, and Sampling](../../02-prompts-and-context/)
**Time:** ~60 minutes

## Learning Objectives

- Define grounding in large language models and explain how retrieval-augmented generation (RAG) reduces hallucinations and bypasses knowledge cutoffs.
- Differentiate grounding with first-party enterprise data, third-party data, and world data.
- Select among Google Cloud's three grounding offerings: Pre-built RAG with Agent Search, RAG APIs, and Grounding with Google Search.
- Contrast RAG against fine-tuning so teams do not retrain models when dynamic facts or citations are the real need.
- Design citation, freshness, and access-control checks for enterprise retrieval data stores.
- Validate a grounding architecture record against source tier, freshness SLA, and citation requirements.

## The Problem

A healthcare insurer deploys a benefits assistant for customer-service agents. During pilot testing, agents ask about a new out-of-network physical therapy copay introduced three weeks ago and a federal billing rule updated yesterday.

Because the model answers solely from pre-trained weights, it quotes last year's copay table and misses yesterday's regulatory notice. Worse, it presents the outdated answer in a crisp, confident paragraph with no link to the governing policy document.

Retraining or fine-tuning a foundation model every time a policy changes is slow, expensive, and still cannot prove which paragraph produced an answer. Grounding and retrieval-augmented generation solve the freshness and verifiability problem directly at runtime.

## The Concept

### What grounding and RAG do

**Grounding** links model responses to verifiable, authoritative data sources rather than relying purely on memorized pre-training weights. **Retrieval-augmented generation (RAG)** implements grounding in three steps:

1. **Retrieve:** Search an indexed data store or live search engine for passages relevant to the user's question while enforcing the caller's permissions.
2. **Augment:** Inject the retrieved passages and their source metadata into the model's prompt context.
3. **Generate with citations:** Instruct the model to synthesize its answer strictly from the retrieved passages and return citations pointing back to the exact sources.

```mermaid
flowchart LR
    Q["User Query"] --> R["Retrieve Relevant Passages"]
    S["Authorized Data Store / Search"] --> R
    R --> A["Augment Prompt Context"]
    A --> M["Gemini Foundation Model"]
    M --> O["Grounded Answer + Citations"]
```

### Three grounding data tiers

Section 3.3 of the Generative AI Leader exam guide distinguishes three sources of grounding evidence:

| Data tier | Examples | Primary governance concern |
|---|---|---|
| **First-party enterprise data** | Internal HR handbooks, product catalogs, CRM records, BigQuery tables, SharePoint or Drive docs | Access control (ACLs), data freshness, PII protection, and document ownership |
| **Third-party data** | Licensed legal databases, clinical references, market research feeds, industry standards | Licensing terms, attribution obligations, and sync cadence |
| **World data** | Public web pages, breaking news, current regulations, public competitor announcements | Source credibility, recency, and verifying public claims |

### Google Cloud's three grounding offerings

Match the grounding offering to who owns the data and how much pipeline control the engineering team needs:

1. **Pre-built RAG with Agent Search** (Agent Search on Gemini Enterprise Agent Platform, formerly Vertex AI Search): Managed, turnkey enterprise search and RAG over first-party unstructured documents, websites, and structured records. Best when teams want fast time-to-value, built-in indexing, access-control awareness, and citations without building custom chunking or vector pipelines.
2. **RAG APIs** (RAG Engine on Gemini Enterprise Agent Platform): Modular APIs for custom ingestion, chunking strategies, embedding models, vector retrieval (such as Vector Search / Agent Retrieval), and ranking. Best when developers need fine-grained control over parsing, hybrid retrieval, or custom orchestration inside an application or agent.
3. **Grounding with Google Search:** Connects Gemini directly to live public web results with grounding metadata and citations. Best when answers depend on current world facts, public market news, or real-time events outside private enterprise systems.

### RAG versus fine-tuning

A classic exam distinction separates **knowledge** from **behavior**:

- Choose **RAG / grounding** when the facts change frequently, live in private systems with per-user permissions, or require verifiable source citations.
- Choose **fine-tuning** when you need consistent domain style, specialized output structure, or task-specific reasoning patterns that prompting alone cannot achieve.
- Combine **both** when a regulated domain requires specialized formatting or terminology *and* up-to-date cited facts.

## Build It

Build a grounding-architecture decision table for three enterprise scenarios:

1. **Internal employee policy assistant (first-party data, turnkey):** Select Pre-built RAG with Agent Search, enforce document ACLs, set daily index sync, and require inline citations.
2. **Custom financial filings analyzer (first-party + third-party data, custom parsing):** Select RAG APIs (RAG Engine) with custom table-aware chunking and verifiable page citations.
3. **Market news and regulatory tracker (world data, real-time):** Select Grounding with Google Search with freshness checks and source links.

## Interactive Lab

Adjust data ownership (private enterprise vs public web) and pipeline customization need to compare Pre-built RAG with Agent Search, RAG APIs, and Grounding with Google Search.

```figure
google-03-grounding-rag
```

## Practice Lab

Run the local grounding validator against the shipped three-scenario architecture, then break it deliberately: assign Grounding with Google Search to private HR policies, disable citation enforcement on a regulated workflow, or pick fine-tuning when dynamic daily updates are required.

## Shipped Artifact

`outputs/grounding-architecture.json` contains a validated grounding specification mapping three workloads to their data tier, Google Cloud grounding offering, freshness SLA, ACL enforcement, and citation contract.

## Verify It

Run the deterministic validator and unit tests:

```bash
cd certifications/google/lessons/03-grounding-and-retrieval/code
python3 main.py
python3 -m unittest discover tests -v
```

The validator rejects mismatches between private data and public search grounding, ensures high-customization pipelines use RAG APIs while turnkey enterprise search uses Agent Search, enforces citations, and flags stale freshness SLAs.

## Capstone Connection

In Generative AI Leader, grounding is the centerpiece of improving output quality (Section 3) and choosing Google Cloud offerings (Section 2). In Professional Agentic Architect, Agent Search and RAG APIs become governed retrieval tools invoked inside ADK agents and MCP servers.

## Use It

Answer these five questions before implementing retrieval for any AI assistant:

```text
1. Source tier: First-party enterprise, third-party licensed, or world data?
2. Offering: Pre-built RAG with Agent Search, RAG APIs, or Grounding with Google Search?
3. Freshness SLA: Real-time, hourly, daily, or weekly index refresh?
4. Access control: Must retrieval enforce per-user document ACLs?
5. Verification rule: Are inline citations and "not found" fallbacks mandatory?
```

## Exam Decision Patterns

- Questions asking for fast, managed RAG over internal company documents with minimal engineering point to **Pre-built RAG with Agent Search**.
- Questions requiring custom chunking, custom embeddings, or custom retrieval pipelines point to **RAG APIs** (RAG Engine).
- Questions requiring up-to-date public web facts and breaking news point to **Grounding with Google Search**.
- Questions asking whether to fine-tune or use RAG for rapidly changing product catalogs or policies point to **RAG**, not fine-tuning.

## Common Traps

- Attempting to solve daily policy or inventory updates by repeatedly fine-tuning a foundation model.
- Using Grounding with Google Search for confidential first-party enterprise documents.
- Indexing internal documents without preserving user-level access permissions (causing unauthorized data leakage).
- Returning grounded answers without citations or without instructing the model to refuse when retrieval returns no relevant evidence.

## Exercises

1. Classify three information sources in your organization as first-party, third-party, or world data, and assign a Google Cloud grounding offering to each.
2. Explain why a hospital policy assistant needs RAG rather than fine-tuning, and identify one sub-task where fine-tuning could complement RAG.
3. Design a retrieval freshness and stale-document retirement checklist for an Agent Search data store.
4. Trace what happens in a RAG pipeline when the retriever returns zero relevant chunks and write the fallback prompt instruction.

## Key Terms

| Term | Meaning |
|---|---|
| Grounding | Connecting LLM responses to verifiable external sources to improve accuracy and traceability |
| Retrieval-augmented generation (RAG) | Retrieving relevant external passages at query time and supplying them in context for grounded generation |
| Agent Search | Pre-built enterprise search and RAG on Gemini Enterprise Agent Platform (formerly Vertex AI Search) |
| RAG APIs | Modular retrieval, chunking, and grounding APIs (RAG Engine) for custom enterprise RAG pipelines |
| Grounding with Google Search | Real-time grounding against public web search results with verifiable citations |
| First-party enterprise data | Internal proprietary documents, databases, and records owned by the organization |

## Further Reading

- [Google Cloud Generative AI Leader exam guide](https://services.google.com/fh/files/misc/generative_ai_leader_exam_guide_english.pdf)
- [Grounding overview on Google Cloud](https://cloud.google.com/vertex-ai/generative-ai/docs/grounding/overview)
- [Vertex AI to Gemini Enterprise Agent Platform name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes)
- [RAG Pipeline deep dive](../../../../../phases/11-llm-engineering/03-rag-pipeline/)
