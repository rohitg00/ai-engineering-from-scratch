# Foundation Model Selection and RAG

> Choose how the model receives the facts it needs for a specific request.

**Type:** Learn
**Languages:** Python
**Prerequisites:** Tokens, Context, and Foundation Models, Choose an AWS AI Service
**Time:** ~25 minutes

## Learning Objectives

- Explain the decision in the context of the public exam task.
- Predict the outcome of the offline examples before running them.
- Analyze a boundary case by changing one input at a time.
- Document a decision another reviewer can reproduce.

## Exam scope

This lesson prepares for AWS Certified AI Practitioner (AIF-C01), guide 1.2, published October 29, 2026 and verified December 13, 2026.

- [3.1: Describe design considerations for applications that use foundation models (FMs).](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01-domain3.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. It does not issue AWS credentials. Its practice questions are original. Its raw practice percentages are not AWS scaled scores and do not predict a pass.

## The decision

Compare modality, quality, latency, cost, and support for required features before choosing a model. Retrieval-augmented generation (RAG) retrieves external material and adds it to the input instead of updating weights. Amazon Bedrock Knowledge Bases can manage retrieval for an application. Use authorized, relevant sources and abstain when available evidence is insufficient.

### Worked example

Suppose a warranty assistant can answer from signed policy pages and draft memos. The draft may be topically more similar to a question but not approved for the audience. Test retrieval as its own step: did it select a relevant, current, accessible passage? Next test generation: did its answer actually follow from that passage? Correct retrieval does not guarantee a grounded answer, and a confident answer does not verify access. A system with no eligible result should return a clear limitation or send the question to the policy owner rather than synthesize a policy. Model selection also includes comparing modality support, typical latency, usage cost, context capacity, and operational constraints under the same workload. A larger model does not help if the needed records never reached the request.

### Read the fixtures

The reasoning model is `retrieve(records, query, allowed)`. In the table, inputs appear in the same order as the function parameters. The result column records what the toy rule returns, not a promise about the corresponding AWS service.

| Fixture | Inputs | Eligible evidence |
| --- | --- | --- |
| 1 | `[("policy", "Return window", "staff")], "return", {"staff"}` | `["policy"]` |
| 2 | `[("policy", "Return window", "staff")], "return", {"guest"}` | `[]` |
| 3 | `[("policy", "Return window", "staff")], "billing", {"staff"}` | `[]` |
| 4 | `[], "return", {"staff"}` | `[]` |
| 5 | `[("draft", "return", "private"), ("current", "return", "staff")], "return", {"staff"}` | `["current"]` |

Trace the first two rows by hand. Circle the inputs that differ, then explain why the result did or did not change. Compare the edge case in the last row with the first, and identify whether it exercises the same branch. Where multiple inputs change together, make an additional row that holds all but one constant so you can isolate the decision. A changed input is useful evidence only when you know what else was held constant.

## Interactive Lab

```figure
aws-47-foundation-model-design-and-rag
```

Pick a fixture and read its inputs and its displayed **Eligible evidence**. Before selecting another, predict what will happen based on the rule above. Use the interactive view to compare the inputs with the output, then verify the comparison independently with the Python tests. The browser illustrates fixed cases; it does not connect to an AWS service or accept production data.

## Practice Lab

Withhold the policy from one audience. Observe why a relevant document is not necessarily eligible evidence. This fixture uses keyword matching, not a vector index.

Run the demo from this lesson's `code/` directory:

```bash
python3 main.py
```

The demo prints the result of the first fixture; the tests cover the remaining cases. Copy a fixture into a test under a new name and modify one input. Write down the expected result first. If your prediction differs from the actual result, distinguish an incorrect expectation from a case the simplified rule does not model. Explain the difference before changing the rule. If you need values not in the table, use fictional records rather than copying a real customer case.

No AWS account or credentials are required. A live AWS experiment is optional and outside this lab; use a sandbox, set an owner, a spending limit for the experiment, and a teardown checklist before creating resources.

## Shipped Artifact

Copy the [Grounding contract](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/47-foundation-model-design-and-rag/outputs/worksheet.md) into your learner-owned work. Record the input evidence and the expected result for your new fixture, plus an alternative you rejected and why. Do not write only the service you chose or the function output. A reviewer needs to know what would change your decision, who can verify the inputs, and when the assumptions expire. Where a value is not known, mark it as unknown and identify the person or source that can resolve it.

## Verify It

From the lesson's `code/` directory run:

```bash
python3 -m unittest discover tests -v
```

Identify one case that changes the recommendation and one that should leave it unchanged. The check is complete when you can name the condition that explains both outcomes, the tests pass with your added example, and your worksheet names the evidence that would be required for the same decision in production. Passing local fixtures tests the simplified rule only; it does not establish model quality, service availability, or compliance.

## Capstone Connection

Demonstrate a missing-source or inaccessible-source case, not just a happy path. Explain which part of the final review this lesson informs and identify a dependency on another reviewer, source, or control. If the input changes after sign-off, record what must be retested instead of silently carrying the old result forward.
