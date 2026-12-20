# Multimodal Ingestion and Structured Agent Inputs

> Process Cloud Storage video, audio, images, and PDFs into bounded, schema-validated agent inputs with provenance.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Sessions, Memory Bank, and Context Management](../../27-state-and-sessions/docs/en.md)
**Time:** ~120 minutes

## Learning Objectives

- Design multimodal ingestion pipelines from Cloud Storage for video, audio, images, and multi-page PDFs into Gemini and agentic workflows
- Apply frame-rate sampling, chunking, and token budgeting so large media files stay within latency and cost limits
- Enforce strict JSON Schema validation and defensive recovery on structured outputs extracted from unstructured media
- Attach provenance coordinates (URI, timestamp range, or page number) to every extracted claim
- Validate a multimodal ingestion specification for URI references, budget caps, provenance fields, and schema retry bounds

## The Problem

An insurance claims agent lets adjusters upload 45-minute dashcam videos, 120-page repair PDFs, and high-resolution damage photos. The initial prototype base64-encodes entire files directly into inline prompt payloads, blows past request size limits, extracts damage totals as unvalidated free text, and drops page numbers and timestamps - so auditors cannot trace where a $14,200 estimate came from.

Production multimodal agents treat media as **Cloud Storage artifacts passed by URI**, bound frame and page budgets deterministically, and extract **schema-validated JSON with provenance coordinates**.

## The Concept

### Multimodal Ingestion From Cloud Storage

Section 1.2 and Section 3.1 of the Professional Agentic Architect exam guide emphasize **ingesting and processing unstructured multimodal data** (video, audio, images, PDFs) from **Cloud Storage** into Gemini and agentic workflows:

```mermaid
flowchart LR
    GCS["Cloud Storage URI<br/>(gs://claims-media/...)"] --> B["Budget + Pre-Check<br/>(MIME, size, FPS/pages)"]
    B --> G["Gemini Multimodal<br/>(structured output schema)"]
    G --> V["Schema Validator<br/>+ Provenance Check"]
    V -->|valid| A["Downstream Agent<br/>(JSON + citations)"]
    V -->|invalid, retry <= 2| G
    V -->|exhausted| E["Escalate to Human"]
```

Key architectural patterns:

1. **Pass Cloud Storage URIs (`gs://...`) instead of inline base64 blobs**: Avoids gateway payload limits, keeps session logs lightweight, and enforces Cloud IAM permissions on bucket objects.
2. **Bound media cost before model invocation**:
   - **Video**: Sample frames (for example, 1 FPS for general inspection; higher FPS only on flagged clips) and cap duration per chunk.
   - **PDFs**: Split large documents by page range and run a cheap triage pass before deep extraction.
   - **Audio**: Cap segment duration and preserve start/end millisecond timestamps.
3. **Structured output with defensive validation**: Request a strict JSON Schema (`response_schema`), validate the parsed output in deterministic Python code, retry at most once or twice with the exact validation error, and escalate if extraction still fails.
4. **Mandatory provenance coordinates**: Every extracted fact must carry its `source_uri` plus a modality-specific locator (`page_number` for PDFs, `timestamp_range_sec` for video/audio, or `bounding_box` / `image_id` for images).

## Interactive Lab

```figure
google-28-multimodal-pipeline
```

Step through the multimodal pipeline stages above to inspect how URI handoff, budget guards, schema validation, and provenance checks protect downstream agents.

## Practice Lab

Build a multimodal ingestion specification for an insurance-claims workflow that processes dashcam video, adjuster photos, call recordings, and repair PDFs from Cloud Storage with bounded budgets, strict output schemas, and mandatory provenance locators.

## Shipped Artifact

The filled [`outputs/multimodal-pipeline-spec.json`](../outputs/multimodal-pipeline-spec.json) defines per-modality ingestion limits, Cloud Storage URI rules, strict JSON output contracts, provenance locator requirements, and bounded schema-repair retries.

## Verify It

Run the multimodal specification validator and unit tests:

```bash
cd certifications/google/lessons/28-multimodal-and-structured-agent-inputs
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Switch `transport` from `gcs_uri` to `inline_base64` or remove provenance locators and confirm the validator blocks the specification.

## Capstone Connection

The Lesson 38 capstone ingests incident screenshots and PDF runbooks by Cloud Storage URI and validates extracted findings against a strict schema before recommending actions.

## Exam Decision Patterns

- Pass large videos, audio files, images, and PDFs to Gemini via **Cloud Storage URIs (`gs://`)** rather than inline base64 strings.
- Control multimodal token cost with **frame-rate sampling, audio chunking, and page-range splitting** before calling the model.
- Pair Gemini's **structured output schema** with deterministic post-validation, a bounded repair retry, and human escalation on persistent failure.
- Require **modality-specific provenance** (page number, timestamp range, or image region) so auditors and downstream agents can verify extracted claims.

## Common Traps

### Base64-Encoding Large Media Inline in Session History

Inline base64 explodes payload size, hits request limits, and pollutes every subsequent turn in session state.

### Trusting Structured Output Without Post-Validation

Even with `response_schema`, semantic invariants (for example, line items summing to the invoice total or valid timestamp ranges) still require deterministic code checks.

### Omitting Provenance Locators

Extracting a claim amount without the PDF page or video timestamp forces human reviewers to re-read the entire file manually.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Cloud Storage URI | File link | A `gs://bucket/object` reference passed to Gemini so media stays in IAM-protected object storage |
| Provenance Locator | Citation pointer | Modality-specific coordinate (`page_number`, `timestamp_range_sec`, or `image_id`) tying an extracted fact to raw media |
| Structured Output | JSON mode | Schema-constrained model generation validated by deterministic code before downstream use |
| Frame Sampling | Video FPS cap | Controlling frames per second and clip duration to bound multimodal token cost and latency |
| Defensive Recovery | Schema retry | Bounded retry loop that feeds deterministic validation errors back once or twice before escalating |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Sections 1.2 and 3.1: Ingesting and processing unstructured multimodal data)
- [Cloud Storage documentation](https://cloud.google.com/storage/docs)
- Optional deep dive: `certifications/claude/lessons/17-structured-outputs-and-defensive-parsing`
