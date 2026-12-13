# Plan a Production ML Project

> Turn a business decision into measurable release criteria.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~55 minutes

## Learning Objectives

- Translate a business decision into an ML task
- Choose a baseline and evaluation window
- Set separate model and service gates
- Plan a study loop around weak domains

## The Concept

The municipal bike-share system needs a daily prediction of racks likely to run empty. The prediction informs a dispatch decision; a high score is useless if it arrives after trucks leave. Frame the target as a quantity or event at a fixed horizon and say which historical information would have been visible at dispatch time. Start from the rule the dispatcher already uses; without a baseline, even a high offline metric may not justify changing the workflow. A different team might formulate the same problem as demand forecasting instead of classification. Choose the target that maps to the actual action, and specify the cost of both error types before choosing a metric.

Keep promotion criteria separate. A candidate may beat the baseline on recall and still exceed the time budget. It may perform well overall but miss events in a neighborhood the dispatcher needs covered. Define the evaluation population, a time-based holdout, the list of slices required in the report, and a minimum sample count for each. Never silently treat a missing slice as healthy. An evaluation split is not a production experiment: offline scores estimate behavior under the sampled conditions, while a controlled rollout measures impact and operations on live traffic.

Use the six guide sections as practice categories, not as isolated phases. A stale feature can show up as a serving bug, a validation failure, or a monitoring alert. Ask what evidence would separate those explanations. Take the diagnostic cold; tag mistakes as task framing, product selection, or missed constraint. Revisit the corresponding lesson and explain why a tempting distractor fails before taking the timed mock. A raw practice percentage is not a Google passing score. The exam does not directly test coding, but interpreting Python and SQL is useful; the labs make the decision rules inspectable instead of asking you to memorize product names.

### Review the decision and its evidence

Use the charter to prevent a common failure: selecting the wrong target because it is easy to measure. A short rack outage during a holiday is not necessarily the same problem as a persistent Monday shortage. Decide whether to predict any shortage, expected unmet demand, or a priority ordering under a truck capacity limit. Try an example where two racks have the same shortage probability but different consequences. If the action depends on which neighborhood is affected or how many bikes it will lose, a single undifferentiated accuracy target does not capture the decision.

The fixture encodes gains as whole percentage points to make the boundary visible. Improve a candidate by five points, not by five percent relative to the baseline, and compare with a candidate only four points better. In the release record, distinguish slice coverage from slice performance and document who will supply labels. You can provision nothing and still learn whether your plan is coherent; actual effectiveness needs operational evidence and a review of the consequences to riders.

## Interactive Lab

```figure
google-80-lifecycle
```

Use the stage control to walk the review from **Decision** to **Owner**. At **Baseline**, name the input evidence and explain what would keep you from moving forward. Compare that answer with the last stage. A step that only checks inputs cannot by itself authorize a production change.

## Practice Lab

Write a release charter for the dispatch team, then shrink the gain until it falls below the agreed minimum, increase latency above budget, and remove a required slice. Observe which gates each change trips. This exercise uses summary metrics from synthetic data, not a statistical significance test.

Compare a case that passes the quality gate but misses dispatch time with one that meets latency but has no defensible baseline. Explain which measurements must be taken over the same window.

Run the reference scenario first. Save two variants: one that leaves the original decision intact and one that changes it. Before executing each variant, write down the expected result and why. If the output disagrees, inspect which fixture field is driving the decision; don't change the test expectation merely to get it green.

## Shipped Artifact

Use [lifecycle.json](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/80-ml-lifecycle-and-exam-orientation/outputs/lifecycle.json) as a reference, and copy it to a separate file for the exercise. Keep the original unchanged. Store your expected result and the justification beside your own artifact so that a reviewer can distinguish a measured fact from a simplifying assumption.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/80-ml-lifecycle-and-exam-orientation/code/main.py
python3 -m unittest discover -s certifications/google/lessons/80-ml-lifecycle-and-exam-orientation/code/tests -v
```

To run your own scenario, pass its JSON file as the first argument to the script. The command prints the decision evidence as JSON. It uses local fixtures and the Python standard library: it signs no requests, sends no data, and cannot verify any live Google Cloud service or permission.

## Capstone Connection

Carry the baseline, decision deadline, and minimum slice quality into the release packet. [Continue to the release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F87-ml-release-capstone&track=google-pmle).

## Official Sources

- [Google Cloud Professional Machine Learning Engineer exam guide, June 1, 2026](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf)
- [Google Cloud product or certification documentation](https://cloud.google.com/learn/certification/machine-learning-engineer)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
