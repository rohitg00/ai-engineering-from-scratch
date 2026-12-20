# Data, Labels, and Learning Paradigms

> Separate historical evidence from the evidence you reserve for evaluation.

**Type:** Learn
**Languages:** Python
**Prerequisites:** Choose AI and ML for a Business Task
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [1.1: Explain basic AI concepts and terminologies.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain1.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Supervised learning fits examples with known targets; unsupervised learning seeks structure; reinforcement learning learns through rewards from interactions. Whenever records belonging to the same entity or time window are correlated, randomly splitting rows can leak patterns into the evaluation set. Keep all views of the same entity together when evaluating generalization to unseen entities.

### Worked example

A bicycle refurbishment shop photographs each frame from several angles and wants to recognize defects on frames it has never seen. Assigning photos to validation independently could let one angle train the model and another angle test it. A random split then measures recognition partly on familiar objects. Split by frame or by delivery batch, depending on the deployment question. If forecasting the next month, consider a time split and do not build features with measurements that arrived after the prediction date. Choosing a split is about simulating what production knows, not about maximizing validation accuracy. A policy that labels a frame damaged only after teardown also introduces delayed outcomes. Record how labels are assigned and when they become available before deciding whether training and evaluation observations are comparable.

### Read the fixtures

The reasoning model is `leaked_entities(train_ids, test_ids)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Leaked entities |
| --- | --- | --- |
| 1 | `["a", "b"], ["c"]` | `[]` |
| 2 | `["a", "b"], ["a"]` | `["a"]` |
| 3 | `["a", "a"], ["a"]` | `["a"]` |
| 4 | `[], ["x"]` | `[]` |
| 5 | `["b", "a"], ["a", "b"]` | `["a", "b"]` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-42-ml-data-and-learning
```

Pick a fixture and read its inputs and its displayed **Leaked entities**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Split a small set of deliveries by customer ID, holding every delivery from evaluation customers outside training.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Data split record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/42-ml-data-and-learning/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Preserve the data split record alongside your evaluation so a reviewer can reproduce it. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
