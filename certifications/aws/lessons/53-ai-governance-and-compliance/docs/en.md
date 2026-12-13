# Governance, Compliance, and Audit Evidence

> Make production approvals traceable to current controls and ownership.

**Type:** Learn
**Languages:** Python
**Prerequisites:** Secure AI Data and Permissions
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [5.2: Recognize governance and compliance regulations for AI systems.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain5.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Governance assigns owners, policies, approval gates, and review cadences. Compliance maps controls and retained evidence to obligations with the relevant stakeholders. CloudTrail can capture supported AWS API activity; AWS Config records supported resource configurations and evaluates rules. Logs do not prove every policy was followed or capture every business decision.

### Worked example

A release board has a deployment log, a source approval that expired last week, and no record naming an escalation owner. The log shows activity, not permission, and the historical source approval does not satisfy a current review. Record the expired and missing evidence separately in the register, along with who can supply it. AWS Config can show whether eligible resources satisfy configuration rules, while CloudTrail can help reconstruct eligible API calls. AWS Artifact can supply relevant AWS reports; these are not proof that your application uses the covered services or that your own controls worked. Retain links or identifiers when copying evidence into a report would expose private source material. Before accepting an approval, verify that it applies to the current model, data scope, and release window.

### Read the fixtures

The reasoning model is `missing_evidence(required, records, today)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Missing or expired |
| --- | --- | --- |
| 1 | `["owner", "review"], {"owner": 20, "review": 25}, 20` | `[]` |
| 2 | `["review"], {"review": 19}, 20` | `["review"]` |
| 3 | `["approval"], {}, 20` | `["approval"]` |
| 4 | `["b", "a"], {}, 20` | `["a", "b"]` |
| 5 | `[], {"approval": 1}, 20` | `[]` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-53-ai-governance-and-compliance
```

Pick a fixture and read its inputs and its displayed **Missing or expired**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Distinguish an absent sign-off from an expired review and collect both without copying sensitive prompts into logs.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Control evidence register](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/53-ai-governance-and-compliance/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Record the approval evidence and its next review date rather than simply asserting compliance. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
