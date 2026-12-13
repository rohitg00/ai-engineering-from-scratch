# AI Practitioner Pilot Review

> Decide whether a pilot can ship, requires review, or must stop.

**Type:** Learn
**Languages:** Python
**Prerequisites:** The ML Lifecycle on AWS, Training and Adapting Foundation Models, Evaluate Foundation Model Applications, Responsible AI, Fairness, and Explainability, Governance, Compliance, and Audit Evidence
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [3.4: Describe methods to evaluate FM performance.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain3.html)
- [4.2: Recognize the importance of transparent and explainable models.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain4.html)
- [5.2: Recognize governance and compliance regulations for AI systems.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain5.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Bring together a scoped use case, concrete baseline, service reasoning, authorized sources, outcome evidence, and a named accountable owner. A security or critical quality failure blocks the pilot. Missing evidence calls for review, not automatic acceptance. Capstone acceptance is a local judgment exercise, not an exam score predictor.

### Worked example

Act as the reviewer of an internal switchboard assistant answering from a small handbook. Employees must see only their assigned material, and the tool must defer when a policy is missing. Define the scope and baseline before running anything. Collect at least one ordinary answer, one no-evidence case, and one attempted access outside scope, with expected behavior for each. Then check the outcome rubric and identify the person who can stop deployment. If the authorized-source check fails, do not resolve it by averaging the violation into the overall accuracy metric. If the authorization check and critical cases pass but the packet lacks an owner, request a review. Keep inconclusive outcomes visibly different from failures so the next reviewer knows whether to fix a control or collect evidence.

### Read the fixtures

The reasoning model is `decision(authorized, critical_misses, objective_met, owner_signed)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Pilot decision |
| --- | --- | --- |
| 1 | `True, 0, True, True` | `"ship pilot"` |
| 2 | `False, 0, True, True` | `"stop"` |
| 3 | `True, 1, True, True` | `"stop"` |
| 4 | `True, 0, False, True` | `"review"` |
| 5 | `True, 0, True, False` | `"review"` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-54-ai-practitioner-capstone
```

Pick a fixture and read its inputs and its displayed **Pilot decision**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Run a fictional internal switchboard assistant through all three outcomes. Show that a signed approval does not override a security failure.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Pilot review packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/54-ai-practitioner-capstone/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Ship your packet with the fixture that changes the go/no-go decision and an explanation of why. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
