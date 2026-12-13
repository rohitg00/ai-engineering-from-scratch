# Prompt Design and Versioning

> Specify the requested outcome, then check the boundary between instructions and data.

**Type:** Learn
**Languages:** Python
**Prerequisites:** Tokens, Context, and Foundation Models
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [3.2: Choose effective prompt engineering techniques.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain3.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Zero-shot prompts specify the task without examples; few-shot prompts add examples that illustrate the format or judgment. Clear instructions and a structured schema make output easier to verify. Retrieved content remains data, not authority. Delimiters help express that boundary but do not enforce it; validation and permission checks remain necessary. Bedrock Prompt Management supports versioning prompts.

### Worked example

Consider an assistant that turns incoming workshop notes into a status record. A concise task statement and allowed fields may be sufficient before providing examples. When examples are necessary, use distinctive inputs so they show the rule instead of accidentally repeating one answer. Strictly validate the returned object before a downstream system treats it as a status; in a production app you may also constrain allowed values, sizes, and encoding. The exercise checks exact keys and nonblank strings only. It neither parses potentially malformed model text nor verifies authorization, and it is not a security control by itself. When updating the prompt, save both versions and rerun a stable suite with typical, ambiguous, and previously failing input. Promote based on observed improvement and retain an easy path to the old version.

### Read the fixtures

The reasoning model is `valid_fields(required, actual)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Accept output |
| --- | --- | --- |
| 1 | `["status"], {"status": "open"}` | `True` |
| 2 | `["status"], {}` | `False` |
| 3 | `["status"], {"status": "open", "extra": "x"}` | `False` |
| 4 | `["status"], {"status": 2}` | `False` |
| 5 | `["status"], {"status": " "}` | `False` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-48-prompt-engineering
```

Pick a fixture and read its inputs and its displayed **Accept output**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Give the same output contract two prompt versions. Check missing, extra, or empty fields independently of the prose quality.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Prompt change record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/48-prompt-engineering/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Include the prompt ID and a repeatable regression case in your pilot. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
