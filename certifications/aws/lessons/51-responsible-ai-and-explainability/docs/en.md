# Responsible AI, Fairness, and Explainability

> Surface outcome differences and explain what your evidence does not establish.

**Type:** Learn
**Languages:** Python
**Prerequisites:** Evaluate Foundation Model Applications
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [4.1: Explain the development of AI systems that are responsible.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain4.html)
- [4.2: Recognize the importance of transparent and explainable models.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain4.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Averages can hide poor outcomes for a small population. Compare relevant slices, inspect sample size, and investigate observed gaps without assuming their cause. SageMaker Clarify supports bias analysis and explainability; model cards document intended use and limitations. Transparent disclosure and human appeal complement, but do not replace, outcome checks.

### Worked example

A voice intake service shows ninety successes out of a hundred for a common accent and six out of ten for a smaller group. The gap calls for investigation; changing sensors, traffic patterns, or workflow can affect outcomes, and the small denominator makes its estimate noisy. Report counts with rates and collect consented representative examples where appropriate. Explanations can let a reviewer check whether irrelevant features influence a model, but feature attribution does not establish causality. Make the affected workflow and escalation process visible to users. A model card should say who the model is intended for, which conditions it was evaluated under, and what limits remain after testing. Do not extend use beyond those conditions based on a single aggregate metric or the mere existence of a model card.

### Read the fixtures

The reasoning model is `outcome_gap(a_success, a_total, b_success, b_total)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Absolute rate gap |
| --- | --- | --- |
| 1 | `90, 100, 6, 10` | `0.3` |
| 2 | `8, 10, 80, 100` | `0.0` |
| 3 | `0, 0, 6, 10` | `None` |
| 4 | `0, 10, 10, 10` | `1.0` |
| 5 | `3, 5, 2, 5` | `0.2` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-51-responsible-ai-and-explainability
```

Pick a fixture and read its inputs and its displayed **Absolute rate gap**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Compare two subgroups with equal rates but very different sizes. Identify what you would collect before reaching a fairness conclusion.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Responsible AI review](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/51-responsible-ai-and-explainability/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Include intended-use limits and identify who reviews observed differences or user appeals. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
