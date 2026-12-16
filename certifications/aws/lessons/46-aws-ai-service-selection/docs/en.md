# Choose an AWS AI Service

> Match the service to what the team must own and what it can delegate.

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

- [2.3: Describe AWS infrastructure and technologies for building GenAI applications.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain2.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Amazon Bedrock offers managed access to foundation models and tools for GenAI applications; Amazon SageMaker AI supports building, training, and deploying ML models. AWS also offers task-specific services such as Textract for extracting data from documents, Transcribe for speech to text, and Comprehend for natural language insights. The exam guide names Amazon Quick, labeled AWS Quick on the product page, as a managed workspace for tasks such as research and creating reports.

### Worked example

A workshop collects voice comments and scanned delivery slips. Transcribe converts recordings into text, while Textract extracts text and structure from scans. Comprehend can identify eligible natural-language insights from text; Polly synthesizes speech. When the workflow needs a generated executive summary, a Bedrock application may be useful, but it does not make the extraction and transcription outputs correct. If the team wants a managed workspace to research connected sources and draft reports, compare Quick before committing to a custom build. If the task requires training your own estimator with domain-specific data, look at SageMaker AI instead. Verify the service and model in the target Region, and compare the actual pricing unit. A document-processed rate, an audio-duration rate, and a token rate do not describe the same boundary.

### Read the fixtures

The reasoning model is `service(task)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Service fit |
| --- | --- | --- |
| 1 | `"extract document fields"` | `"Textract"` |
| 2 | `"transcribe audio"` | `"Transcribe"` |
| 3 | `"analyze sentiment"` | `"Comprehend"` |
| 4 | `"custom FM app"` | `"Bedrock"` |
| 5 | `"train custom ML"` | `"SageMaker AI"` |
| 6 | `"managed AI workspace"` | `"Quick"` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-46-aws-ai-service-selection
```

Pick a fixture and read its inputs and its displayed **Service fit**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Route a transcript-and-summary request in two steps. Explain why the best service for the first step need not generate the summary.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Service decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/46-aws-ai-service-selection/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

List the reason for each picked service rather than listing product names alone. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
