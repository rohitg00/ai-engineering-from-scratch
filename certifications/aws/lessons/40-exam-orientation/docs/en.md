# AI Practitioner Exam Orientation

> Use the blueprint to spend review time where it can help most.

**Type:** Learn
**Languages:** Python
**Prerequisites:** None
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [1.1: Explain basic AI concepts and terminologies.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain1.html)

New to AWS? Read the [Cloud Practitioner bridge](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/CLOUD_PRACTITIONER_BRIDGE.md) before the rest of the route. CLF-C02 is optional and is not a prerequisite. Keep the [service glossary](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/SERVICE_GLOSSARY.md) nearby for exam shorthand.

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

The exam validates recognition and judgment, not model implementation. Rank gaps by the fraction missed within a domain multiplied by its scored weight. This estimates review priority, not scaled score. A weak result from one question is not as stable as a gap measured across a full set.

### Worked example

A team misses three out of seven questions in FM applications and one out of five in AI/ML basics. The weighted gaps are twelve and four points, respectively. FM applications are the first review target, but the result says nothing about how the actual scaled score is calculated. Retest with different questions, and record whether the difficulty came from selecting a tool, misreading a requirement, or incorrectly recalling a concept. If the team has not attempted responsible AI at all, schedule a first baseline instead of treating it as a perfect result. The AWS guide describes 50 scored items and 15 unidentified unscored items. Practice treats every original question as scored and is not equivalent to the AWS scale. An incorrect or blank answer does not earn points; AWS does not deduct extra points for guessing.

### Read the fixtures

The reasoning model is `priority(weight, correct, attempts)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Weighted gap |
| --- | --- | --- |
| 1 | `28, 4, 7` | `12.0` |
| 2 | `20, 4, 5` | `4.0` |
| 3 | `14, 0, 2` | `14.0` |
| 4 | `24, 6, 6` | `0.0` |
| 5 | `14, 0, 0` | `None` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-40-exam-orientation
```

Pick a fixture and read its inputs and its displayed **Weighted gap**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Compare a high-weight domain with a small gap to a lower-weight domain with a large gap. Leave an unattempted domain in the unknown column.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Review plan](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/40-exam-orientation/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Include the weighted gap and its sample size in your final packet so the next reviewer can judge confidence. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
