# Training and Adapting Foundation Models

> Choose between changing context and changing model weights.

**Type:** Learn
**Languages:** Python
**Prerequisites:** Foundation Model Selection and RAG, Prompt Design and Versioning
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [3.3: Describe the training and fine-tuning process for FMs.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain3.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Pretraining learns broad patterns from a large corpus. Continued pretraining exposes the model to additional domain text; supervised fine-tuning uses demonstrations to adapt behavior. Retrieval adds fresh or private facts at request time without weight changes. Prefer a prompt or retrieval baseline before paying for training; hold back examples for evaluation.

### Worked example

A facilities team sees two separate problems: answer text cites last month's room openings, and completed reports do not follow the approved style. Supply the current openings at request time. Updating model weights whenever rooms change is expensive and does not provide a reliable source of truth or proof of permission. For the style issue, first test instructions, examples, and validation; supervised fine-tuning may be worth exploring if approved demonstrations remain available and the baseline fails systematically. A larger corpus of unpaired specialized prose is a different training input from prompt-response demonstrations. Carefully separate training and held-out documents by source to avoid inflated results, and include regressions on behaviors the base model already handles well. Plan to revert to the prior model if an adapted model underperforms.

### Read the fixtures

The reasoning model is `adapt(fresh_facts, behavior_gap, approved_examples, domain_corpus)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | First experiment |
| --- | --- | --- |
| 1 | `True, True, True, True` | `"retrieval"` |
| 2 | `False, True, True, False` | `"fine-tuning pilot"` |
| 3 | `False, False, False, True` | `"continued pretraining study"` |
| 4 | `False, True, False, False` | `"prompt first"` |
| 5 | `False, False, False, False` | `"prompt first"` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-49-foundation-model-adaptation
```

Pick a fixture and read its inputs and its displayed **First experiment**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Compare constantly changing prices with consistently wrong response style. State which improvement needs source freshness and which may justify adaptation.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Adaptation proposal](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/49-foundation-model-adaptation/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Explain why the pilot does or does not need to modify model weights. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
