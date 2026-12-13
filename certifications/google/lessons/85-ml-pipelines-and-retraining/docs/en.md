# Orchestrate ML Pipelines and Retraining

> Automate candidate generation without automating bad releases.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Serve, Scale, and Roll Back Models](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F84-inference-scaling-and-rollout&track=google-pmle)
**Time:** ~55 minutes

## Learning Objectives

- Design explicit component inputs and outputs
- Validate schema and preprocessing parity
- Choose an orchestrator and retry boundaries
- Separate continuous integration, delivery, and training

## The Concept

A subscription company retrains churn prediction after enough fresh labels arrive. A repeatable pipeline should ingest a snapshot, validate schemas and coverage, transform, train, evaluate, register, and deploy only after a decision. Each component has a bounded responsibility and explicit artifact inputs and outputs. Compare Agent Platform Pipelines for a managed ML DAG with Managed Service for Apache Airflow for broader orchestration where the rest of the data workflow already lives, and Ray where distributed computation inside the workflow is appropriate. Managed orchestration does not ensure that components are correct or authorize broad access to every artifact.

A retry must not publish duplicate models or double-apply a rollout. Key deterministic work on stable versions: input snapshot, code or container, parameters, and task contract. Caching is allowed only if those keys describe all meaningful dependencies; selecting the latest data implicitly defeats the contract. Treat side effects such as traffic migration separately and make them idempotent, recording which version is currently deployed. Fit transforms only on training data, then reuse the transform artifact for validation and serving. Replay examples from both paths before deployment to catch discrepancies in units, missingness, or category handling.

Continuous integration checks code and build artifacts; continuous training produces a new model candidate from an approved trigger; continuous delivery prepares or releases artifacts when gates pass. Cloud Build can run integration checks and build pinned images; the pipeline still needs data validation and release criteria. Select triggers based on labels, fresh data, drift, or business cadence. A drift alarm may open a retraining evaluation but should not itself replace a production version. Require improvement or noninferiority on the right slice metrics, data health, owner review where needed, and a tested rollback. Backfills and retries should preserve evidence of which model was released rather than overwriting history.

### Review the decision and its evidence

Draw a pipeline with one edge for each mandatory artifact rather than one edge for each chronological event. If evaluation receives a dataset reference and a model reference, both must exist before it runs. Where parallel execution is safe, the DAG should be free to schedule it. Reserve a separate release step for operations that touch production; testing a transform and applying a traffic update need different authorization. An operator should be able to retry an individual task without simply hoping the earlier side effects did not occur.

The example run key is an identity for the pinned training inputs in this fixture, not a deployment token. If you add a configurable feature schema or container, include its immutable identity in the calculation rather than relying on a changing default. Record approval and gate outcomes independently because two reviews can reach different decisions about the same training run. A history of the evidence matters more than a log that says only that a job succeeded.

## Interactive Lab

```figure
google-85-pipeline
```

Use the stage control to walk the review from **Validate** to **Promote**. At **Train**, name the input evidence and explain what would keep you from moving forward. Compare that answer with the last stage. A step that only checks inputs cannot by itself authorize a production change.

## Practice Lab

Alter schema validation, snapshot ID, and fresh label count independently. Note which changes alter the repeatable run key and which instead change the decision to train or release.

Show how two independent pipeline runs can reuse a deterministic artifact while never repeating a traffic mutation. Contrast retraining on a valid snapshot with shipping a version trained before labels mature.

Run the reference scenario first. Save two variants: one that leaves the original decision intact and one that changes it. Before executing each variant, write down the expected result and why. If the output disagrees, inspect which fixture field is driving the decision; don't change the test expectation merely to get it green.

## Shipped Artifact

Use [pipeline.json](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/85-ml-pipelines-and-retraining/outputs/pipeline.json) as a reference, and copy it to a separate file for the exercise. Keep the original unchanged. Store your expected result and the justification beside your own artifact so that a reviewer can distinguish a measured fact from a simplifying assumption.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/85-ml-pipelines-and-retraining/code/main.py
python3 -m unittest discover -s certifications/google/lessons/85-ml-pipelines-and-retraining/code/tests -v
```

To run your own scenario, pass its JSON file as the first argument to the script. The command prints the decision evidence as JSON. It uses local fixtures and the Python standard library: it signs no requests, sends no data, and cannot verify any live Google Cloud service or permission.

## Capstone Connection

Submit the pipeline run key, validation results, and evidence of release gates to the capstone. [Continue to the release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F87-ml-release-capstone&track=google-pmle).

## Official Sources

- [Google Cloud Professional Machine Learning Engineer exam guide, June 1, 2026](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf)
- [Google Cloud product or certification documentation](https://cloud.google.com/vertex-ai/docs/pipelines/introduction)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
