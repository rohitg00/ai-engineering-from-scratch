# The ML Lifecycle on AWS

> Recognize what happens before and after an ML model is deployed.

**Type:** Learn
**Languages:** Python
**Prerequisites:** Data, Labels, and Learning Paradigms
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [1.3: Describe the AI/ML development lifecycle.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain1.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

The lifecycle begins with a measurable business objective and prepared data, continues through training and evaluation, and proceeds to deployment only when the acceptance criteria are met. Monitor production inputs for drift and verify outcomes before retraining or rolling back. Amazon SageMaker AI supports the managed ML lifecycle; not every project needs to build its own model.

### Worked example

A cold-storage operator wants to estimate next-day demand. Establish the error tolerance and an acceptable fallback before training. Data preparation includes checking missing orders and documenting any transformations; deployment is not the first moment those decisions matter. A batch scoring job can produce forecasts every evening, while an interactive application may need real-time inference. After a change in customer ordering hours, monitor the distribution of timestamps alongside actual forecast error once order totals arrive. A drift signal is a reason to investigate rather than proof of degradation. Comparing a candidate to the existing version and a simple baseline gives the release owner evidence for a rollback or retraining decision. The fixture describes a stage gate; retries, feature stores, model registries, and orchestration are implementation choices rather than exam prerequisites.

### Read the fixtures

The reasoning model is `next_stage(data_ready, trained, accepted, deployed, drift)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Next stage |
| --- | --- | --- |
| 1 | `False, False, False, False, False` | `"prepare data"` |
| 2 | `True, False, False, False, False` | `"train"` |
| 3 | `True, True, False, False, False` | `"evaluate"` |
| 4 | `True, True, True, False, False` | `"deploy"` |
| 5 | `True, True, True, True, False` | `"monitor"` |
| 6 | `True, True, True, True, True` | `"investigate drift"` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-43-ml-lifecycle
```

Pick a fixture and read its inputs and its displayed **Next stage**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Find the earliest unmet lifecycle requirement, then describe what evidence would allow work to progress.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Lifecycle checkpoint](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/43-ml-lifecycle/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Record which lifecycle stage your pilot is in and what evidence is still missing. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
