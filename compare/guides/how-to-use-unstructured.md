---
slug: how-to-use-unstructured
type: guide
group: retrieval
title: "How to Use Unstructured for RAG Document Partitioning"
description: "Install the open-source unstructured Python library, partition mixed file formats into typed elements, and chunk by title for RAG indexing."
updated: 2026-12-18
lessons:
  - phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://github.com/Unstructured-IO/unstructured
  - https://docs.unstructured.io/open-source/introduction/overview
faq:
  - q: "What does partition() return in Unstructured?"
    a: "partition() returns a list of typed Element objects such as Title, NarrativeText, ListItem, and Table, each carrying text plus metadata like filename and page number."
  - q: "Why do PDF and image extras require system packages?"
    a: "Full PDF layout and OCR partitioning use system binaries such as poppler and tesseract. Installing only the base package covers plain text, HTML, and Markdown without those binaries."
  - q: "How does chunk_by_title() differ from fixed-size text splitting?"
    a: "chunk_by_title() groups elements under their nearest Title heading and respects max_characters, keeping headings attached to the paragraphs they introduce."
  - q: "When should I choose Unstructured over Docling?"
    a: "Choose Unstructured when you ingest many heterogeneous formats (HTML, emails, DOCX, PPTX, PDFs) into one typed element schema. Choose Docling when your priority is high-accuracy local Markdown and table extraction from complex PDFs."
---

Use Unstructured when your RAG pipeline ingests many file formats into one typed element stream for downstream chunking. If your corpus is mostly complex PDFs and tables, compare [Docling](/how-to/use-docling).

## 1. Install Unstructured for your file types

Install the base `unstructured` package for HTML, Markdown, and plain text, or add format extras such as `pdf` or `docx` when you need office and PDF parsers.

```bash
pip install unstructured
```

For local PDF layout and OCR parsing (`pip install "unstructured[pdf]"`), install system dependencies (`poppler-utils` and `tesseract-ocr`) or run the official Docker image `downloads.unstructured.io/unstructured-io/unstructured:latest`.

## 2. Partition a document into typed elements

Call `partition()` on a local file path to automatically detect the file type and return structured `Title`, `NarrativeText`, `ListItem`, and `Table` elements.

```python
from unstructured.partition.auto import partition

elements = partition(filename="./policy.html")

for el in elements[:5]:
    print(el.category, "|", str(el)[:80])
```

Each element carries `el.metadata` (including `filename` and `page_number` when available), which you can store alongside your vector embeddings for source citations.

## 3. Group elements with chunk_by_title

Pass partitioned elements to `chunk_by_title()` to build section-aware RAG chunks without splitting mid-section unnecessarily.

```python
from unstructured.chunking.title import chunk_by_title

chunks = chunk_by_title(
    elements,
    max_characters=1000,
    combine_text_under_n_chars=200,
)

for idx, chunk in enumerate(chunks):
    print(idx, len(str(chunk)), str(chunk)[:80])
```

Setting `combine_text_under_n_chars` merges tiny standalone headings or one-line bullets into neighboring chunks so embeddings have enough context to match queries. If you require strict page-level citations, set `multipage_sections=False` and `combine_text_under_n_chars=0` (or keep each original element's `page_number`) so chunks never span two pages.

## 4. Plan ingestion performance before scaling

| Decision | Recommended practice | Why it matters |
|---|---|---|
| Strategy selection | Use `fast` for digital PDFs, `hi_res` only for scanned or layout-heavy pages | Avoids unnecessary OCR latency |
| Element filtering | Drop boilerplate `Header` and `Footer` elements before embedding | Stops repeated page headers from polluting top-k results |
| Metadata retention | Keep `filename` and `page_number` on every chunk | Enables clickable citations in RAG answers |
| Containerization | Pin the official Docker image for `pdf` + OCR jobs | Avoids OS-specific `poppler` and `tesseract` drift |

Verify your chunk boundaries in [how to chunk documents for RAG](/how-to/chunk-documents-for-rag) and test retrieval recall with [how to evaluate RAG](/how-to/evaluate-rag). Study document preparation in the [chunking strategies lesson](/learn/nlp-foundations-to-advanced/chunking-strategies-rag) and the [RAG lesson](/learn/llm-engineering/rag).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install unstructured`, format extras, and official Docker image | `Unstructured-IO/unstructured` README | Current docs | 2026-12-18 | Documented only |
| `partition(filename=...)` typed elements and metadata | Unstructured Open Source Overview | Current docs | 2026-12-18 | Documented only |
| `chunk_by_title()` with `max_characters` and `combine_text_under_n_chars` | Unstructured Open Source Overview | Current docs | 2026-12-18 | Documented only |
| `poppler` and `tesseract` prerequisites for local PDF/OCR extras | `Unstructured-IO/unstructured` README | Current docs | 2026-12-18 | Documented only |

{{faq}}
