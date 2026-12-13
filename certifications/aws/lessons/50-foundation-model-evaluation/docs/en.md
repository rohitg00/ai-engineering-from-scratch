# Evaluate Foundation Model Applications

> Evaluate task outcomes and risk, not just output similarity.

**Type:** Learn
**Languages:** Python
**Prerequisites:** GenAI Capabilities, Limits, and Business Value, Prompt Design and Versioning
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [3.4: Describe methods to evaluate FM performance.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain3.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Offline evaluation compares versions against held-out examples and a rubric; rollout metrics show what happens in use. Include grounding, task completion, safety, latency, and cost as appropriate. Exact-match metrics help for fixed labels but miss valid paraphrases. Critical misses may block a release even when average performance is high.

### Worked example

A supplier assistant needs to return the correct eligibility for fixed classes and explain the result from approved material. Classification accuracy can cover the class labels, while a rubric covers whether the explanation is adequately supported. Checking only the final wording against a reference encourages exact phrasing and can miss unsupported but similar-looking claims. Include timeouts, retries, and cost per completed task as separate rollout measures. When reviewers disagree, capture both ratings and resolve rubric ambiguity rather than silently dropping difficult cases. During deployment, conduct a controlled comparison for the business metric and keep a stop condition. An offline win on a small set is evidence for the pilot, not proof of sustained production performance. Report quality and performance separately to show trade-offs between model versions.

### Read the fixtures

The reasoning model is `release(passed, total, critical_misses, floor)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Release gate |
| --- | --- | --- |
| 1 | `95, 100, 0, 0.95` | `True` |
| 2 | `94, 100, 0, 0.95` | `False` |
| 3 | `99, 100, 1, 0.95` | `False` |
| 4 | `0, 0, 0, 0.95` | `False` |
| 5 | `10, 10, 0, 1` | `True` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-50-foundation-model-evaluation
```

Pick a fixture and read its inputs and its displayed **Release gate**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Build a small held-out set, predefine the floor, and mark which cases count as critical before scoring.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Evaluation gate](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/50-foundation-model-evaluation/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Attach enough evaluation evidence for another person to apply the same gate. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
