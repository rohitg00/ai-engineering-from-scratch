# Prepare Point-in-Time Features and RAG Documents

> Build a point-in-time feature lookup before you approve a data workload.

**Type:** Build
**Languages:** Python
**Prerequisites:** [125](../../125-warehouse-and-lake-design/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Build a point-in-time feature lookup
- Separate observation time from availability time
- Preserve document provenance and permissions
- Version feature sets and indexes

## The Concept

A support team maintains both a churn-risk model and an assistant that answers questions from handbooks. The model uses records observed before a prediction. The assistant retrieves passages the employee is allowed to read. Both need provenance, but they have different correctness boundaries. A feature can look relevant yet be unavailable at prediction time, and a document can look relevant yet be outside the reader's role. Test these conditions without relying on either model's output quality as evidence of correctness.

### Build a feature snapshot as of the prediction

An event timestamp records when behavior happened. Availability time records when a pipeline could actually use it. A support ticket opened yesterday may not reach the warehouse until tomorrow. Using its historical event time alone can leak future information into training. Join feature history by entity, requiring both timestamps at or before the relevant prediction time, then select a deterministic latest eligible record. Label outcomes can arrive later by design, but features must not include the outcome or proxies that were produced after the observation boundary.

Split data in a way that reflects deployment. For time-sensitive models, train on older history and evaluate on later periods. Keep a group together across splits when repeated records would otherwise let the model memorize the same entity. Use a published split rule and freeze test definitions. Record the transformation version so that online and offline calculations can be compared without assuming identical inputs. BigQuery ML can train and evaluate various supported models over warehouse data; it does not repair a leaking feature join or choose an appropriate split automatically. Test feature availability after backfill, because an improved historical warehouse does not tell you what a live system knew then.

### Keep source history and access attached to chunks

For retrieval-augmented generation (RAG), extract and normalize document text, choose a chunking boundary and overlap suited to the document structure, and preserve a reference back to the source page or section. Keep a stable chunk identifier, document version, and visibility metadata. A source permission change or delete should be reflected in the retrieval system. Design access checks so unauthorized text never reaches the model or the caller. A tool can apply filtering or use segregated indexes depending on the retrieval backend; the key is to enforce scope before disclosing the text, regardless of vector similarity.

Version the embedding model and indexing job. Mixing representations from incompatible embedding versions makes distances unreliable, even if vector dimensions happen to match. Large chunks can dilute match relevance and spend context budget. Tiny chunks may lose definitions and qualifiers. Evaluate representative requests for retrieval accuracy, provenance, and denied access with a fixture set. Separate missing evidence from incorrect output: good citations cannot be fabricated if the correct source never made it into the allowed candidate set.

The fixture selects one eligible feature and returns which chunk IDs should be visible to a test principal. It does not train a model or compute embeddings. That separation keeps the availability and access checks deterministic. Write down how you would reproduce both results after a pipeline update and how you would withdraw a deleted document without waiting for a full rebuild if its content is no longer permitted.

## Interactive Lab

```figure
google-127-data-for-ml-and-rag
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Move prediction time from 20 to 24 and explain which feature becomes eligible. Restore the prediction time, add the support principal to the finance chunk, and show how a relevance-independent permissions regression appears.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/features-rag.json`](../outputs/features-rag.json) outside the lesson directory. The file contains one reference scenario; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/127-data-for-ml-and-rag/code/main.py
python3 -m unittest discover -s certifications/google/lessons/127-data-for-ml-and-rag/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Carry the corrected result and at least one deliberate failure to the [data platform release](../../139-data-platform-capstone/docs/en.md). Name the point in the release at which the operator would use this evidence. Mark modeled observations as synthetic and distinguish them from real measurements.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/bigquery/docs/bqml-introduction)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
