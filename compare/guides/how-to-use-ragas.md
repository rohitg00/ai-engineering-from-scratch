---
slug: how-to-use-ragas
type: guide
group: evaluation
title: "How to Use Ragas to Evaluate a RAG Pipeline"
description: "Install Ragas in Python, prepare a RAG evaluation dataset with questions and retrieved contexts, run evaluate() and interpret retrieval vs faithfulness scores."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/10-evaluation
  - phases/19-capstone-projects/68-rag-eval-precision-recall
  - phases/11-llm-engineering/06-rag
sources:
  - https://docs.ragas.io/en/stable/getstarted/evals/
  - https://docs.ragas.io/en/latest/references/evaluate/
faq:
  - q: "What columns does Ragas expect for RAG evaluation?"
    a: "Standard RAG datasets include the question, the model answer, the list of retrieved contexts, and a reference ground truth when scoring recall or correctness. Use column_map if your column names differ."
  - q: "Does Ragas call an LLM to score metrics?"
    a: "Yes for LLM-based metrics such as faithfulness and answer relevancy. You can pass a custom llm and embeddings object to evaluate(), or set metric-level overrides."
  - q: "What happens if one row fails during evaluate()?"
    a: "By default raise_exceptions is False, so Ragas returns NaN for the failed row and finishes the run. Set raise_exceptions=True during local debugging."
  - q: "Should I trust Ragas scores without reading sample outputs?"
    a: "No. LLM judges can miss subtle policy errors or stale sources. Pair automated metrics with a hand-graded set of real failures."
---

Use Ragas when you want Python-native metrics that separate RAG retrieval quality from answer faithfulness across a dataset. Before automating with LLM judges, build a small hand-graded set using [how to evaluate RAG](/how-to/evaluate-rag) so you know what a good answer looks like.

## 1. Install Ragas or generate the starter project

Install `ragas` with `pip` or scaffold a complete sample project using the `ragas quickstart` command.

```bash
pip install ragas
ragas quickstart rag_eval
```

You can also run `uvx ragas quickstart rag_eval` to inspect the generated `evals.py` and `rag.py` files before adding Ragas to your main repository.

## 2. Log the four fields every RAG eval needs

For each test question, record the user question, the exact retrieved context passages, the generated answer, and the reference answer. Keep the raw retrieved text so you can replay failures later.

```python
from datasets import Dataset
from ragas import evaluate

rows = [
    {
        "question": "What is the refund window for monthly plans?",
        "answer": "Monthly plans allow refunds within 14 days.",
        "contexts": ["Monthly plans allow refunds within 14 days."],
        "ground_truth": "14 days",
    },
    {
        "question": "How long do data exports stay available?",
        "answer": "Data exports expire after 7 days.",
        "contexts": ["Data exports expire after 7 days."],
        "ground_truth": "7 days",
    },
]

dataset = Dataset.from_list(rows)
```

If your pipeline stores columns under different names such as `contexts_v1`, pass `column_map={"contexts": "contexts_v1"}` to `evaluate()` instead of rewriting your data loader.

## 3. Run evaluate() with explicit runtime controls

Export `OPENAI_API_KEY` and pass an explicit `embeddings` object (such as LangChain's `OpenAIEmbeddings`) so `answer_relevancy` has `embed_query` instead of returning `NaN`. In async services with a running event loop, call `await aevaluate(...)` with fresh metric instances per call so concurrent runs do not share metric state.

```bash
pip install langchain-openai
export OPENAI_API_KEY="sk-..."
```

```python
from langchain_openai import OpenAIEmbeddings

result = evaluate(
    dataset,
    embeddings=OpenAIEmbeddings(),
    batch_size=10,
    raise_exceptions=False,
)
print(result)
```

In a typical run, `evaluate()` returns an `EvaluationResult` containing aggregate scores such as `context_precision`, `faithfulness`, and `answer_relevancy`. Pass `experiment_name` when you want to tag runs in a tracing backend such as [Langfuse](/how-to/use-langfuse).

## 4. Diagnose which stage broke from the scores

| Score pattern | Likely failure | First fix to try |
|---|---|---|
| Low context precision, high faithfulness | Retriever returns noisy chunks | Adjust [chunking](/how-to/chunk-documents-for-rag), filters, or hybrid search |
| High context precision, low faithfulness | Generator ignores or invents facts | Tighten prompt grounding and citation checks |
| High faithfulness, wrong user answer | Indexed source is outdated | Refresh the document store and re-index |
| `NaN` rows in output | Judge timeout or rate limit | Lower `batch_size` and configure `run_config` retries |

Connect Ragas runs to the [LLM evaluation lesson](/learn/llm-engineering/evaluation) and the [RAG evaluation capstone](/learn/capstone-projects/rag-eval-precision-recall) to understand the ranking math underneath automated scores.

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install ragas` and `ragas quickstart rag_eval` / `uvx` | Ragas Getting Started (Evals) | Stable docs | 2026-12-18 | Documented only |
| `evaluate()` signature (`dataset`, `metrics`, `llm`, `embeddings`, `column_map`) | Ragas `evaluate()` Reference | Latest docs | 2026-12-18 | Documented only |
| `raise_exceptions=False` returns `np.nan`, plus `batch_size` and `allow_nest_asyncio` | Ragas `evaluate()` Reference | Latest docs | 2026-12-18 | Documented only |
| Example output keys `context_precision`, `faithfulness`, `answer_relevancy` | Ragas `evaluate()` Reference | Latest docs | 2026-12-18 | Documented only |

{{faq}}
