# GenAI Capabilities, Limits, and Business Value

> Measure useful work, including the effort required to check the model.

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

- [2.2: Understand the capabilities and limitations of GenAI for solving business problems.](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain2.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Generation can speed drafting, transformation, and summarization, but fluent output can be wrong and does not prove a business case. Compare against a human baseline and count review time and rework. A high-stakes workflow may need review even if a pilot shows savings. A deterministic calculation or authoritative lookup is a better baseline when the answer must be exact.

### Worked example

Suppose a shift lead writes a handover in thirty minutes. A model drafts it in five minutes; review takes ten and corrections take three. Twelve minutes are saved only if the released handover still meets the same quality requirements. If drafting is fast but inventory codes are often wrong, a separate deterministic lookup or stricter review may improve the workflow more than a better-sounding model. Count cases that were refused or routed to a person when comparing total effort. A pilot could stop when the safety-related correction rate exceeds a predeclared limit, even when the average time saved is positive. Written summaries, customer replies, and images also have different intellectual property and review concerns. Before calling a workflow a success, test errors that were costly in the old workflow as well as new failure modes.

### Read the fixtures

The reasoning model is `minutes_saved(manual, drafting, review, rework)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Minutes saved |
| --- | --- | --- |
| 1 | `30, 5, 10, 3` | `12` |
| 2 | `15, 5, 10, 0` | `0` |
| 3 | `10, 2, 6, 5` | `-3` |
| 4 | `12, 0, 4, 0` | `8` |
| 5 | `20, 4, 3, 13` | `0` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-45-genai-value-and-limits
```

Pick a fixture and read its inputs and its displayed **Minutes saved**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Vary rework time until the pilot no longer saves time. Record which errors force escalation even when the net time remains positive.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Value measure](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/45-genai-value-and-limits/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Report net benefit and a quality floor separately; neither can substitute for the other. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
