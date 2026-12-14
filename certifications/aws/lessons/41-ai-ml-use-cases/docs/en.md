# Choose AI and ML for a Business Task

> Start with the needed output, then decide whether a learned model belongs in the workflow.

**Type:** Learn
**Languages:** Python
**Prerequisites:** AI Practitioner Exam Orientation
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [1.2: Identify practical use cases for AI.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain1.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Classification assigns a known category, regression estimates a number, and clustering groups examples without labels. Generative AI creates new text, images, or other content. If a stable business rule already determines the exact answer, prefer that rule over a model.

### Worked example

Consider a returns team with four separate questions. The refund amount comes from policy, so the team should calculate it. The queue name is one of several known categories, so historical assigned queues can provide classification labels. Expected return volume is a number and suits a regression formulation if historical data is useful. Drafting a reply is a content generation problem; use a controlled draft reviewed against the actual policy. Do not turn these jobs into one vague requirement for an intelligent returns agent. Each split exposes a different failure cost and makes it possible to use a simpler building block. If support staff disagree on the queue, resolve the label definition before treating old tickets as training evidence. If no queues exist yet, clusters can support discovery, not substitute for the label definitions.

### Read the fixtures

The reasoning model is `approach(rule_sufficient, output, labels)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Approach |
| --- | --- | --- |
| 1 | `True, "category", True` | `"rules"` |
| 2 | `False, "category", True` | `"classification"` |
| 3 | `False, "number", True` | `"regression"` |
| 4 | `False, "groups", False` | `"clustering"` |
| 5 | `False, "draft", False` | `"generation"` |
| 6 | `False, "category", False` | `"collect labels"` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-41-ai-ml-use-cases
```

Pick a fixture and read its inputs and its displayed **Approach**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Change whether humans have labeled the support categories. Explain why discovering topic clusters does not train a router for named queues.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Use-case card](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/41-ai-ml-use-cases/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

State why a simpler non-AI baseline would or would not satisfy the business task. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
