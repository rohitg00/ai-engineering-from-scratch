# Enterprise Data and Workflow Integrations on Google Cloud

> Ground every agent query through permission-trimmed retrieval and typed integration boundaries.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Low-Code Agent Design With Workflow Builder and CX Agent Studio](../21-low-code-agent-design/)
**Time:** ~125 minutes

## Learning Objectives

- Select among Agent Search, Agent Retrieval, Vector Search, RAG Engine, BigQuery, Cloud SQL, and Firestore for agent grounding
- Enforce caller-scoped access control lists (ACLs) at query time rather than inside prompts
- Design RAG pipelines with chunking, metadata filtering, hybrid similarity scoring, and reranking
- Register managed database, internal API, and SaaS connectors through Agent Registry
- Validate an enterprise data integration manifest for freshness, provenance, and permission trimming

## The Problem

An internal finance agent connects to company PDFs in Cloud Storage, quarterly numbers in BigQuery, and open tickets in Cloud SQL. The team indexes all documents into one shared vector store and attaches a service account with broad `roles/bigquery.dataViewer` and `roles/storage.objectViewer` access.

During testing, an intern asks for payroll guidance and receives excerpts from an executive compensation memo stored in the same bucket. Later, the agent quotes a six-month-old procurement policy because the vector index was never refreshed after the source PDF changed, and a BigQuery query scans 4 TB because no partition filter was enforced by the integration layer.

Connecting enterprise data to an agent is an access-control, freshness, and query-shaping problem before it is a prompting problem.

## The Concept

### Match the Data Store and Retrieval Surface to the Query Pattern

Sections 1.2 and 3.2 of the Professional Agentic Architect exam guide cover both managed Gemini Enterprise connectors and custom RAG pipelines:

```mermaid
flowchart LR
    U["User + Caller Identity"] --> G["Agent / Integration Layer"]
    G --> S["Agent Search<br/>(managed enterprise search)"]
    G --> R["Agent Retrieval &<br/>Vector Search / RAG Engine"]
    G --> B["BigQuery / Cloud SQL /<br/>Firestore (typed tools)"]
    S --> F["ACL filter + reranker"]
    R --> F
    B --> F
    F --> C["Grounded context with<br/>source URI + timestamp"]
```

Choose the Google Cloud service that matches the data shape and operational ownership:

- **Agent Search (formerly Vertex AI Search)**: Managed enterprise search over unstructured documents, websites, and structured catalogs with built-in chunking, indexing, and ACL-aware grounding for Gemini Enterprise.
- **Agent Retrieval (formerly Vector Search 2.0) and Vector Search**: Low-latency, large-scale hybrid vector and metadata retrieval when you control embedding models, custom chunking, similarity scoring, and reranking.
- **RAG Engine**: Managed orchestration for document ingestion, chunking, indexing, and retrieval pipelines on Gemini Enterprise Agent Platform when you want managed RAG primitives without operating raw index infrastructure.
- **BigQuery**: Analytical SQL over petabyte-scale tables, always wrapped behind parameterized, partition-bounded tools rather than raw free-form SQL generation.
- **Cloud SQL and Firestore**: Transactional operational records and low-latency document state accessed through typed read/write APIs with explicit row-level or tenant-level predicates.
- **Cloud Storage**: Canonical landing zone for raw multimodal files (PDFs, images, audio, video) linked by immutable object generation and URI provenance.

### Enforce Permission Trimming Before Retrieval Returns Chunks

Never retrieve restricted chunks into the model context and rely on a system instruction to hide them. Prompt-level filtering fails under indirect prompt injection and leaks sensitive facts through summaries.

Instead, enforce **permission trimming at query time**:

1. Propagate the caller's verified identity (or scoped OAuth 2.0 / Agent Identity token) to the retrieval service.
2. Attach ACL metadata (tenant, group, classification tier) to every indexed chunk or database view.
3. Require the retrieval connector to filter candidates by caller ACL **before** reranking and before returning text to the model.
4. Return structured provenance (`source_uri`, `updated_at`, `acl_scope`) alongside every chunk so downstream validators can reject stale or unverified claims.

### Register Reusable Integration Layers in Agent Registry

When connecting agents to managed databases, internal REST/gRPC APIs, or third-party SaaS tools, place a typed integration layer (such as a Google Cloud MCP server or vetted connector) in **Agent Registry**. Centralized registration prevents teams from embedding ad-hoc credentials in agent code and ensures every tool enforces parameter validation, query limits, and audit logging.

## Interactive Lab

```figure
google-22-enterprise-data
```

Adjust knowledge freshness sensitivity and data-access strictness in the selector above to compare when Agent Search, custom RAG with Agent Retrieval, or typed SQL/API connectors fit best.

## Practice Lab

Author an enterprise integration contract connecting three Google Cloud data sources (Cloud Storage policy docs via Agent Search, product embeddings via Agent Retrieval, and billing analytics via a parameterized BigQuery tool) with query-time ACL enforcement, reranking, freshness SLAs, and scan limits.

## Shipped Artifact

The completed [`outputs/data-integration-manifest.json`](../outputs/data-integration-manifest.json) specifies three governed enterprise connectors with Agent Registry IDs, query-time ACL enforcement, reranking configuration, freshness windows, and provenance requirements.

## Verify It

Run the integration manifest validator and unit test suite locally:

```bash
cd certifications/google/lessons/22-enterprise-data-and-workflow-integrations
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Disable `query_time_acl` on any source or allow raw unparameterized SQL on the BigQuery connector and verify that the validator blocks the manifest.

## Capstone Connection

The Lesson 38 capstone connects an ADK agent to an MCP data server that applies these exact rules: caller-scoped ACL filtering, bounded query budgets, and structured provenance on every retrieved record.

## Exam Decision Patterns

- Choose **Agent Search (formerly Vertex AI Search)** for managed enterprise document grounding with minimal custom pipeline code.
- Choose **Agent Retrieval (formerly Vector Search 2.0) / Vector Search** with custom embeddings and reranking when retrieval quality requires domain-specific chunking, hybrid scoring, or strict latency tuning.
- Wrap **BigQuery and Cloud SQL** behind parameterized tools registered in **Agent Registry** with partition or row limits instead of letting agents run arbitrary queries.
- Enforce **permission trimming at the retrieval layer**, never by instructing the LLM to ignore confidential chunks.

## Common Traps

### Service-Account Over-Sharing

Indexing confidential and public folders under one shared reader account causes cross-tenant data leaks as soon as any user queries the agent.

### Ignoring Index Freshness

A high-recall vector index still fails production accuracy if source documents update weekly while ingestion runs manually.

### Unbounded Analytical Queries

Giving an agent raw BigQuery SQL access without `maximum_bytes_billed` or partition filters invites runaway costs and full-table scans.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Agent Search | Google search for docs | Managed enterprise search and grounding service on Gemini Enterprise Agent Platform (formerly Vertex AI Search) |
| Agent Retrieval | Vector DB 2.0 | Managed vector and hybrid retrieval service on Gemini Enterprise Agent Platform (formerly Vector Search 2.0) |
| RAG Engine | Managed RAG | Platform service for ingestion, chunking, indexing, and retrieval lifecycle management |
| Permission trimming | Access check | Filtering candidate documents by caller identity and ACL before chunks enter model context |
| Reranking | Sorting results | Second-stage cross-encoder or relevance scoring over top retrieval candidates to improve precision |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Sections 1.2 and 3.2)
- [Vertex AI to Gemini Enterprise Agent Platform name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes)
- Optional deep dive: `phases/11-llm-engineering/07-advanced-rag`
