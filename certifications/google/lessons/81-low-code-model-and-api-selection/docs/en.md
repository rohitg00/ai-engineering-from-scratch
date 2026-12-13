# Choose Low-Code Models and AI APIs

> Start with the smallest managed solution that meets the task.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Plan a Production ML Project](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F80-ml-lifecycle-and-exam-orientation&track=google-pmle)
**Time:** ~55 minutes

## Learning Objectives

- Choose among BigQuery ML, Agent Platform AutoML, and specialized APIs
- Distinguish prediction, extraction, and generation
- Evaluate base models before tuning
- Account for latency and usage when selecting Gemini models

## The Concept

A retailer has tabular sales in BigQuery, scans of supplier invoices, and a request to turn tables into prose for merchants. These are three distinct tasks. BigQuery ML supports familiar SQL-based feature preparation and models such as classification, regression, clustering, and forecasting close to the warehouse. Use a held-out period for forecasting, not random row splitting. For a tabular project with labels but no training code, Agent Platform AutoML is another option; check data format and supported objectives first. Specialized APIs can avoid maintaining a general model: Document AI handles document extraction, Vision handles suitable image-analysis tasks, and Translation handles translation.

For a generative task, compare candidates from Model Garden by modality, access, serving model, data policy, and measured response quality. Gemini can generate a narrative grounded in retrieved tables, while Imagen and Veo serve different image and video generation needs. Prompt design, output schemas, grounding, and a smaller model often solve the issue without tuning; isolate errors due to missing or stale facts before changing weights. Tuning on curated examples is better suited to stable formatting or task behavior than to facts that change daily. The guide includes Gemini tuning through BigQuery; check the official SQL documentation for supported models and regions rather than assuming every warehouse job can tune any model.

Quantify the trade-off by recording valid results per request, end-to-end tail latency, and cost per valid result for a representative set. Routing short requests to a smaller model only saves money if it meets quality and avoids costly retries. Keep the no-model baseline too: a deterministic report may be preferable for regulated figures that must match a ledger. Use representative scanned documents to test extraction, including poor lighting and multilingual fields, rather than only clean examples. A canned API response does not establish that every supplier uses a supported form or that the output is safe to import.

### Review the decision and its evidence

When comparing data-local and exported workflows, include governance in the comparison. Track required read permissions, future ingestion, where artifacts are stored, and how predictions arrive back in the workflow. A SQL solution with an expensive full scan every hour can lose a cost comparison even when the team avoids managing a server. Measure work on the intended schedule. Also decide whether the business cares about row-level output, aggregate forecasts, or extracted text with confidence and source locations; the best managed product is not interchangeable across those contracts.

The selector is a first-pass triage tool, not a product compatibility matrix. It intentionally sends unsupported managed objectives to further review: not every type accepted by BigQuery ML has a matching AutoML workflow. A recurring need to design custom labels or loss functions can change the economics of the managed approach. Record why you stopped exploring a choice, and which new requirement would put it back on the table.

## Interactive Lab

```figure
google-81-low-code
```

Use the stage control to walk the review from **Task** to **Measure**. At **Data**, name the input evidence and explain what would keep you from moving forward. Compare that answer with the last stage. A step that only checks inputs cannot by itself authorize a production change.

## Practice Lab

Classify the example requests by output and the location of their data. Change the warehouse forecasting request to use labeled exports and then remove the labels; document why the selector moves from SQL to managed training and then to a data collection decision.

Compare the cost of processing one document successfully with the cost per API request when retries are common. Explain why a lower request price alone does not settle the selection.

Run the reference scenario first. Save two variants: one that leaves the original decision intact and one that changes it. Before executing each variant, write down the expected result and why. If the output disagrees, inspect which fixture field is driving the decision; don't change the test expectation merely to get it green.

## Shipped Artifact

Use [low-code.json](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/81-low-code-model-and-api-selection/outputs/low-code.json) as a reference, and copy it to a separate file for the exercise. Keep the original unchanged. Store your expected result and the justification beside your own artifact so that a reviewer can distinguish a measured fact from a simplifying assumption.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/81-low-code-model-and-api-selection/code/main.py
python3 -m unittest discover -s certifications/google/lessons/81-low-code-model-and-api-selection/code/tests -v
```

To run your own scenario, pass its JSON file as the first argument to the script. The command prints the decision evidence as JSON. It uses local fixtures and the Python standard library: it signs no requests, sends no data, and cannot verify any live Google Cloud service or permission.

## Capstone Connection

Carry the proposed baseline and rejected alternatives into the release decision. [Continue to the release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F87-ml-release-capstone&track=google-pmle).

## Official Sources

- [Google Cloud Professional Machine Learning Engineer exam guide, June 1, 2026](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf)
- [Google Cloud product or certification documentation](https://cloud.google.com/bigquery/docs/bqml-introduction)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
