# Prepare ML Data and Track Experiments

> Make training snapshots and model comparisons reproducible.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Choose Low-Code Models and AI APIs](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F81-low-code-model-and-api-selection&track=google-pmle)
**Time:** ~55 minutes

## Learning Objectives

- Choose a preprocessing engine for scale and data shape
- Construct point-in-time features
- Govern notebooks and sensitive data
- Track experiments, metrics, and lineage

## The Concept

A fleet model predicts a late maintenance visit as soon as a job is booked. The completed visit outcome is a target, but its closeout note is not an input available at booking. For each label row, use the last feature value known at the prediction cutoff, not the latest value in today's source table. Event time matters, and so does availability time: a late-arriving correction cannot be used before it landed. Use a time-based split, with groups isolated where near-duplicate records or the same subject would distort the intended generalization. Verify input types, missing values, ranges, units, and population changes before fitting a model.

Use BigQuery SQL for relational transforms close to warehouse data, Dataflow for Beam processing or event-time streams, Spark if existing Spark transforms and data justify distributed execution, and in-memory Python for small exploratory slices. Store large image or text objects separately with a governed manifest where appropriate. Agent Platform Feature Store can serve features consistently online; it does not make historical joins point-in-time correct for you. Choose freshness and null-handling policies and measure online and offline parity using the same input examples.

Use Workbench or Colab Enterprise for governed interactive prototypes. Keep collaborators on least-privilege identities, avoid production credentials in notebooks, and mask or exclude PII rather than copying it into shared outputs. Move stateful notebook steps into repeatable code with a versioned environment. Track dataset snapshot, split, source revision, params, and artifact location in Agent Platform Experiments; use ML Metadata to trace relationships between artifacts and executions. For predictive models compare appropriate performance and slices; for generated outputs calibrate an LLM judge against human-reviewed examples, freeze its rubric, and account for judge variability and bias. An experiment without the exact evaluation slice does not establish a fair comparison even when its headline metric looks better.

### Review the decision and its evidence

To investigate a suspicious feature, compare what was present at booking, what entered the warehouse later, and what could be fetched from the online store at prediction time. Start with one entity and trace its records manually. Duplicate timestamps require a stable source tie-breaker in a production dataset; the fixture assumes a single entity and distinct event-and-availability pairs. A no-match case should remain explicit rather than silently using the current value, because that replacement can both leak and change the input population.

Write a reproducibility record a second engineer could follow without messaging the original author. List the exact source revision and environment separately from the model artifact. Include which examples were scored, how the score was computed, and where to find the applied feature definitions. Access to the lineage record does not imply access to raw examples. Share run metadata first, then authorize source access independently if investigations require it.

## Interactive Lab

```figure
google-82-data-lineage
```

Use the stage control to walk the review from **Ingest** to **Record**. At **Join**, name the input evidence and explain what would keep you from moving forward. Compare that answer with the last stage. A step that only checks inputs cannot by itself authorize a production change.

## Practice Lab

Read the feature candidates by availability time, choose the most recent event that was actually available, and record the run identifiers. Add a correction received after prediction time and verify that it is ignored.

Explain which storage or processing choice changes when a nightly warehouse join becomes a low-latency stream, and which feature definition still needs to stay invariant.

Run the reference scenario first. Save two variants: one that leaves the original decision intact and one that changes it. Before executing each variant, write down the expected result and why. If the output disagrees, inspect which fixture field is driving the decision; don't change the test expectation merely to get it green.

## Shipped Artifact

Use [data-lineage.json](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/82-data-features-and-experiments/outputs/data-lineage.json) as a reference, and copy it to a separate file for the exercise. Keep the original unchanged. Store your expected result and the justification beside your own artifact so that a reviewer can distinguish a measured fact from a simplifying assumption.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/82-data-features-and-experiments/code/main.py
python3 -m unittest discover -s certifications/google/lessons/82-data-features-and-experiments/code/tests -v
```

To run your own scenario, pass its JSON file as the first argument to the script. The command prints the decision evidence as JSON. It uses local fixtures and the Python standard library: it signs no requests, sends no data, and cannot verify any live Google Cloud service or permission.

## Capstone Connection

Supply the time cutoff, feature values, and lineage fields as evidence for the capstone. [Continue to the release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F87-ml-release-capstone&track=google-pmle).

## Official Sources

- [Google Cloud Professional Machine Learning Engineer exam guide, June 1, 2026](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf)
- [Google Cloud product or certification documentation](https://cloud.google.com/vertex-ai/docs/experiments/intro-vertex-ai-experiments)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
