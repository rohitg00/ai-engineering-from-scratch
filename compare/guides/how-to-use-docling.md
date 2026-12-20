---
slug: how-to-use-docling
type: guide
group: retrieval
title: "How to Use Docling to Parse PDFs for RAG"
description: "Install Docling in Python, convert PDFs and DOCX files into structured Markdown or JSON with DocumentConverter, and preserve tables for chunking."
updated: 2026-12-18
lessons:
  - phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
sources:
  - https://github.com/docling-project/docling
  - https://docling-project.github.io/docling/
faq:
  - q: "What file formats can Docling convert?"
    a: "Docling parses PDF, DOCX, PPTX, XLSX, HTML, Markdown, AsciiDoc, and image formats into a unified DoclingDocument representation that exports to Markdown, JSON, or HTML."
  - q: "Does Docling run locally without calling a paid document API?"
    a: "Yes. Docling runs its layout and table recognition models locally on CPU or GPU, downloading model weights on the first run."
  - q: "How does Docling help RAG quality compared to basic PDF text extractors?"
    a: "Basic PDF extractors flatten multi-column layouts and scramble table cells. Docling preserves reading order, headings, and Markdown tables so downstream chunkers split on real sections."
  - q: "When should I pick Docling over Unstructured?"
    a: "Pick Docling when your corpus is heavy on complex PDFs, multi-column research papers, and tables that you want parsed locally into clean Markdown. Pick Unstructured when you need broad enterprise format coverage and hosted ETL connectors."
---

Use Docling when your RAG pipeline ingests complex PDFs, financial reports, or multi-column papers where preserving reading order, headings, and tables locally matters. If you need broad enterprise connector integrations across email, Slack, and office formats, compare [Unstructured](/how-to/use-unstructured).

## 1. Install Docling

Install `docling` in a Python virtual environment. The first conversion downloads layout and table recognition weights to your local cache.

```bash
pip install docling
```

You can also test single files from the terminal with the `docling` CLI right after installation.

```bash
docling ./report.pdf
```

## 2. Convert a local PDF or URL to Markdown in Python

Use `DocumentConverter().convert()` with a local path or HTTPS URL, then call `export_to_markdown()` for clean section headings and Markdown tables.

```python
from docling.document_converter import DocumentConverter

converter = DocumentConverter()
result = converter.convert("./report.pdf")

markdown = result.document.export_to_markdown()
print(markdown[:1000])
```

For downstream metadata extraction or custom chunking, call `result.document.export_to_dict()` to inspect structured headings, paragraphs, and table cells directly.

## 3. Chunk parsed output by section before embedding

Once Docling converts a PDF to structured Markdown, split on heading boundaries rather than fixed character counts so table rows stay attached to their headers.

| Ingestion step | Recommended practice | Why it matters |
|---|---|---|
| Layout parsing | Run `DocumentConverter` offline in batch jobs | Keeps slow PDF parsing off the request path |
| Table handling | Keep Markdown tables intact inside one chunk | Split tables lose column headers during retrieval |
| OCR control | Enable OCR only for scanned PDFs | Saves CPU and GPU time on digital-text PDFs |
| Caching | Save parsed Markdown alongside source hashes | Re-chunk without re-parsing unchanged PDFs |

Test your downstream splits using [how to chunk documents for RAG](/how-to/chunk-documents-for-rag) and measure retrieval recall with [how to evaluate RAG](/how-to/evaluate-rag). Study chunking tradeoffs in the [chunking strategies lesson](/learn/nlp-foundations-to-advanced/chunking-strategies-rag) and the [RAG lesson](/learn/llm-engineering/rag).

## 4. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install docling` and `docling <source>` CLI usage | `docling-project/docling` README | Current docs | 2026-12-18 | Documented only |
| `DocumentConverter().convert()` and `export_to_markdown()` | `docling-project/docling` README | Current docs | 2026-12-18 | Documented only |
| Supported formats (PDF, DOCX, PPTX, XLSX, HTML, images) | Docling official docs | Current docs | 2026-12-18 | Documented only |
| Local layout and table structure recognition models | `docling-project/docling` README | Current docs | 2026-12-18 | Documented only |

{{faq}}
