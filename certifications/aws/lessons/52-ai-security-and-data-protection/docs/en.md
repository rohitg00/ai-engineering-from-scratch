# Secure AI Data and Permissions

> Treat access control and content controls as separate layers.

**Type:** Learn
**Languages:** Python
**Prerequisites:** Foundation Model Selection and RAG
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [5.1: Explain methods to secure AI systems.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain5.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

IAM controls who can perform AWS actions on resources. Encryption in transit and at rest protect data in different places. Bedrock Guardrails can apply content protections including sensitive information filters, but cannot grant authorization or guarantee policy compliance. Keep sensitive input out when possible and restrict evidence by audience before it enters model context.

### Worked example

An internal assistant has access to a public handbook but should never read personnel records. Give its service role only the action-resource permissions it requires, and enforce the human caller's entitlements before selecting passages. The two layers may be different: a service can technically read a collection that a given user may not receive. Encryption protects data in storage and transit but does not authorize sharing decrypted content. A filter may intercept some sensitive strings, but should not be the only barrier between an unapproved source and the model. An AWS production design would also review logging, retention, network access, and key management under the shared responsibility model. Record who handles failed checks and which evidence can be retained without copying private source text into telemetry.

### Read the fixtures

The reasoning model is `authorize(requested_action, resource, grants, data_allowed)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Request allowed |
| --- | --- | --- |
| 1 | `"read", "public", {("read", "public")}, True` | `True` |
| 2 | `"write", "public", {("read", "public")}, True` | `False` |
| 3 | `"read", "private", {("read", "public")}, True` | `False` |
| 4 | `"read", "public", {("read", "public")}, False` | `False` |
| 5 | `"read", "public", set(), True` | `False` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-52-ai-security-and-data-protection
```

Pick a fixture and read its inputs and its displayed **Request allowed**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Give a summarizer read access to only an approved collection. Test a write request, a different collection, and disallowed source data.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Permission matrix](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/52-ai-security-and-data-protection/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Document at least one blocked action and one blocked data path in your pilot. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
