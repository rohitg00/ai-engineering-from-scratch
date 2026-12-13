# Monitor and Protect AI Solutions

> Diagnose production changes before retraining or rolling back.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Orchestrate ML Pipelines and Retraining](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F85-ml-pipelines-and-retraining&track=google-pmle)
**Time:** ~55 minutes

## Learning Objectives

- Distinguish data drift, skew, concept drift, and attribution drift
- Measure lagged label and subgroup outcomes
- Evaluate generative outputs and apply defensive controls
- Build a triage plan with owners and escalation thresholds

## The Concept

An online fraud classifier receives more requests from a new region. Data drift means the input distribution changed over time. Training-serving skew means serving inputs differ from the training baseline, often because the transformations or populations differ; replaying the exact same records helps isolate a transformation mismatch. Concept drift is a change in how inputs relate to the target, which generally needs labels or other outcome evidence. Attribution drift means the explanation distribution changed; changes to feature correlations, model version, or input distribution can alter attributions, so a change is not proof of causal importance or an automatic reason to roll back.

Use Agent Platform Model Monitoring to compare distributions against versioned baselines where supported, but also monitor outcome metrics with an explicit label delay. Log version, event time, and non-sensitive metadata so that dashboards can separate a broken release from population changes. Configure alert thresholds with minimum sample sizes and a designated response; a sparse slice with no alerts is not proof it is healthy. Track false-positive and false-negative trade-offs by cohort, consider confidence intervals, and protect access to the attributes used for evaluation. When uncertainty remains, collect evidence or limit exposure rather than inferring drift type from just one metric.

For generation, evaluate groundedness, task completion, refusal behavior, and output quality on maintained examples. Calibrate an automated judge against human-reviewed data and check that safety filters do not unintentionally remove valid outputs for a group. Treat prompts and retrieved text as untrusted; enforce data permissions before retrieval, minimize stored content, apply redaction and appropriate safety filters or Model Armor, and ensure policies are enforced outside model instructions. Assign incident owners and test responses in a synthetic setting. An unsafe data exposure warrants containment and review, not a tuning job. An alert is evidence to investigate and never a diagnosis by itself.

### Review the decision and its evidence

Create a triage matrix before the first alert. A sharp jump in timeout rate at the exact cutover to a candidate asks for a different investigation from a steady confidence change months after release. When comparing data windows, use the same population eligibility and check if instrumentation changed. Reconfirm that signs of healthy throughput or stable aggregate accuracy do not conceal a silent problem in a smaller group. If the labels are delayed, describe which proxies can be used temporarily and what they cannot establish.

The fixture uses simplified scalar distances and percentage-point drops. Real threshold calibration needs a suitable distribution comparison, multiple-testing considerations if many features are watched, and a documented data lag. A finding is only useful if someone can act on it; assign a responder, a verification step, and a closure condition. For example, a repaired preprocessing path needs identical outputs on replay and resumed dashboards for the correct versions before the incident can be closed.

## Interactive Lab

```figure
google-86-monitoring
```

Use the stage control to walk the review from **Detect** to **Respond**. At **Compare**, name the input evidence and explain what would keep you from moving forward. Compare that answer with the last stage. A step that only checks inputs cannot by itself authorize a production change.

## Practice Lab

Change the production input distance, replay mismatch flag, and size of the labeled evaluation window. Read the action order and describe why containment takes precedence over model performance diagnosis.

Draft different responses to a transformation mismatch and a shift in input mix with no mature labels. State what evidence would support retraining in the second case.

Run the reference scenario first. Save two variants: one that leaves the original decision intact and one that changes it. Before executing each variant, write down the expected result and why. If the output disagrees, inspect which fixture field is driving the decision; don't change the test expectation merely to get it green.

## Shipped Artifact

Use [monitoring.json](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/86-model-monitoring-and-responsible-ai/outputs/monitoring.json) as a reference, and copy it to a separate file for the exercise. Keep the original unchanged. Store your expected result and the justification beside your own artifact so that a reviewer can distinguish a measured fact from a simplifying assumption.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/86-model-monitoring-and-responsible-ai/code/main.py
python3 -m unittest discover -s certifications/google/lessons/86-model-monitoring-and-responsible-ai/code/tests -v
```

To run your own scenario, pass its JSON file as the first argument to the script. The command prints the decision evidence as JSON. It uses local fixtures and the Python standard library: it signs no requests, sends no data, and cannot verify any live Google Cloud service or permission.

## Capstone Connection

Give the release packet a monitoring owner, a minimum labeled sample, and a rollback trigger. [Continue to the release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F87-ml-release-capstone&track=google-pmle).

## Official Sources

- [Google Cloud Professional Machine Learning Engineer exam guide, June 1, 2026](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf)
- [Google Cloud product or certification documentation](https://cloud.google.com/vertex-ai/docs/model-monitoring/overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
