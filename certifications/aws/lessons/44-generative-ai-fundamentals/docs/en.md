# Tokens, Context, and Foundation Models

> Make the input and output fit the model before tuning behavior.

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

- [2.1: Explain the basic concepts of generative AI (GenAI).](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain2.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

A token is a unit of model input or output, not necessarily a word. Embeddings are vectors used to compare representations; a foundation model can be adapted for multiple tasks. A model has finite context capacity, with limits that vary by model. The lab models one shared budget: instructions, supplied evidence, and reserved output must all fit.

### Worked example

Imagine an assistant preparing an answer from a maintenance schedule. The instructions define the task, evidence contains the schedule, and output allowance holds space for the answer. If redundant schedule sections fill the window, reducing the response allowance may harm usability but may not solve retrieval quality. Remove irrelevant input first and tell the user when required evidence cannot be supplied. Use the model's tokenizer or supported count API for sizing rather than assuming one word is one token. Embedding a schedule for retrieval and providing a tokenized passage to the generator are separate steps. Query and passage embeddings help locate useful material; they are not pasted into the prompt as a factual citation. Also distinguish a context limit from a billing estimate; pricing depends on the particular service and model.

### Read the fixtures

The reasoning model is `headroom(window, instructions, evidence, output)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Remaining tokens |
| --- | --- | --- |
| 1 | `8000, 500, 6000, 1000` | `500` |
| 2 | `8000, 500, 6500, 1000` | `0` |
| 3 | `8000, 500, 7000, 1000` | `-500` |
| 4 | `1000, 200, 0, 400` | `400` |
| 5 | `2000, 900, 800, 500` | `-200` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-44-generative-ai-fundamentals
```

Pick a fixture and read its inputs and its displayed **Remaining tokens**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Keep space for the output while trimming retrieved background. Do not remove the one passage needed to answer the question.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Context budget](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/44-generative-ai-fundamentals/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Keep a context budget in the pilot so a larger corpus does not silently crowd out output. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
