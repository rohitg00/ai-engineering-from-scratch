# Build Evaluation Systems for Foundation Model Outputs

> An evaluation is a fixed question set, a scoring method you trust, and a threshold that blocks a release.

**Type:** Build
**Languages:** Python
**Prerequisites:** [07](../../07-model-selection/docs/en.md), [19](../../19-prompt-management-and-governance/docs/en.md), [27](../../27-bedrock-guardrails/docs/en.md)
**Time:** ~65 minutes

## Learning Objectives

- Choose programmatic, LLM-as-a-judge, and human evaluation for a quality question
- Run Amazon Bedrock Evaluations for models and RAG with built-in and custom metrics
- Build golden datasets with coverage of tasks, edge cases, and safety cases
- Calibrate a judge model against human labels before trusting it
- Gate releases on per-metric thresholds and regressions against a baseline

## The Concept

Task 5.1 covers implementing evaluation systems. Professional scenarios ask how you know a model, prompt, retrieval change, or agent is good enough to ship, and how you would catch a regression. The answer is a repeatable evaluation with a dataset, metrics, a scoring method, and thresholds wired into the release pipeline from [lesson 26](../../26-enterprise-integration-architecture/docs/en.md).

## Scoring methods

**Programmatic metrics** compare output with a reference using exact match, F1, BLEU, ROUGE, or schema validity. They are cheap and deterministic but miss meaning when wording differs.

**LLM-as-a-judge** asks a capable model to score each response against a rubric, such as correctness, completeness, helpfulness, faithfulness, or harmfulness. It captures meaning and scales well. It can also be biased toward longer answers or its own style, so calibrate it.

**Human evaluation** uses reviewers with a rubric. It is the most trustworthy for subjective quality and the slowest and most expensive. Use it to label a calibration set and to review samples of judge decisions.

## Amazon Bedrock Evaluations

Bedrock Evaluations runs evaluation jobs without your own harness. Model evaluation jobs support automatic metrics on built-in or custom datasets, LLM-as-a-judge metrics such as correctness, completeness, faithfulness, and harmfulness, and human evaluation with your own work team. RAG evaluation jobs evaluate a Bedrock Knowledge Base or your own RAG outputs. Retrieve-only jobs measure context relevance and context coverage; retrieve-and-generate jobs add metrics such as correctness, completeness, faithfulness, citation precision, and citation coverage. You can bring your own inference responses, so the same job can score a model outside Bedrock, and define custom metrics with your own judge prompt.

## Datasets

A golden dataset needs coverage, not just size:

- Common tasks in proportion to real traffic.
- Edge cases: ambiguous questions, missing information, long inputs, other languages.
- Safety cases: attacks from [lesson 28](../../28-prompt-injection-and-output-validation/docs/en.md) and requests that must be refused.
- Slices for fairness checks from [lesson 30](../../30-ai-governance-and-responsible-ai/docs/en.md).

Version the dataset. Add every production failure you fix. Keep a holdout portion that prompt authors do not tune against, so scores do not just reflect overfitting.

## Calibrate the judge

Before trusting a judge, score a set of 50 to 100 human-labeled examples with it and measure agreement. If agreement is low, refine the rubric, give the judge examples, or use a different judge model. Use a different model family from the one being evaluated when you can, and check that the judge does not reward length.

## Gates

Set per-metric thresholds rather than one blended score, because a gain in helpfulness must not hide a drop in faithfulness. Compare with the current production baseline and block regressions beyond a tolerance. Report results by slice. Store each run's dataset version, model, prompt, and scores so results are reproducible.

## Common traps

- One aggregate score that hides a safety or faithfulness regression.
- A judge never compared with human labels.
- Tuning prompts against the whole dataset, leaving no holdout.

## Interactive Lab

```figure
aws-35-genai-evaluation-systems
```

The Evaluation gate figure is a scenario selector. Pick each result option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Lower the candidate's faithfulness score in the reference evaluation below baseline tolerance and run the checker. Then drop the safety cases from the dataset and read the result. Finally, lower judge agreement to 0.6 and decide what you would change.

## Shipped Artifact

Start from [`outputs/evaluation-run.json`](../outputs/evaluation-run.json). It records the dataset composition, judge calibration, per-metric thresholds, baseline, and candidate scores. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/35-genai-evaluation-systems
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker applies coverage, calibration, threshold, and regression gates and prints the release decision. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) ships only when its evaluation run passes these gates on its own dataset.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Amazon Bedrock Evaluations](https://aws.amazon.com/bedrock/evaluations/)
- [RAG evaluation metrics](https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base-evaluation-metrics.html)
- [Model evaluation jobs](https://docs.aws.amazon.com/bedrock/latest/userguide/evaluation.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
