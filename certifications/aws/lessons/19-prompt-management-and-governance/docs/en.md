# Govern Prompts as Versioned, Tested Assets

> A prompt change can alter every answer your product gives, so version it, review it, and test it like code.

**Type:** Build
**Languages:** Python
**Prerequisites:** [06](../../06-bedrock-fundamentals/docs/en.md), [11](../../11-genai-solution-design/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Build parameterized templates with roles, structure, and output format in Bedrock Prompt Management
- Promote immutable prompt versions through an approval workflow
- Track prompt usage and access with CloudTrail and CloudWatch Logs
- Run regression tests on prompt changes before release
- Chain prompts with conditional branches in Bedrock Prompt Flows

## The Concept

Task 1.6 covers prompt engineering strategies and governance. Professional scenarios go beyond writing a good prompt: they ask how many teams share prompts, who approves changes, how you know a change did not break behavior, and how you audit which prompt version produced a given answer.

## Instruction frameworks

A production prompt has distinct parts. The role and scope define who the assistant is and what it must not do. Context blocks hold retrieved passages or tool results, clearly delimited. Task instructions say what to produce. The output specification fixes the format, often JSON with named fields or a Markdown structure, so downstream code can parse it. Few-shot examples show edge cases. Chain-of-thought instructions can improve multi-step reasoning, but if users should not see the reasoning, have the model put it in a separate field you strip before display.

Responsible AI rules belong in Amazon Bedrock Guardrails, not only in prompt text. A prompt instruction can be overridden by injected content; a guardrail evaluates inputs and outputs independently of the prompt. Use both: the prompt shapes behavior and the guardrail enforces limits.

## Prompt Management

Amazon Bedrock Prompt Management stores prompts with variables written as `{{variable}}`, model and inference settings, and optional variants for comparison. You edit a working draft and create numbered versions, which are immutable snapshots. Applications invoke a specific version by its ARN, so a draft edit never changes production. That supports an approval workflow: an author edits the draft, a test pipeline runs the regression set against it, a reviewer approves, and only then is a version created and the application configuration updated to point at it.

Teams that keep templates in Git or Amazon S3 can follow the same pattern: templates in a reviewed repository, a build step that publishes versions, and configuration that pins the version per environment. Whatever the store, record the template ID and version with every invocation log entry so you can trace an answer back to its prompt.

### Audit

AWS CloudTrail records management API calls such as creating and updating prompts and versions, which shows who changed what. CloudWatch Logs, fed by your application or by Bedrock model invocation logging, records which version was used per request. Together they answer "who changed the prompt" and "which answers did that change affect".

## Quality assurance

Every template needs a regression set: inputs with expected properties of the output, such as "returns valid JSON with `decision` and `reason`", "refuses requests about investments", or "cites at least one source". A Lambda function can check these properties automatically; Step Functions can run the edge-case suite across variants and models; CloudWatch metrics can track pass rate per version so a regression after release is visible. Iterate with feedback: when users flag a bad answer, add the input to the regression set before you fix the prompt.

## Complex prompt systems

Bedrock Prompt Flows connects prompts, Knowledge Bases, Lambda functions, and condition nodes into a flow. A classification prompt can branch to different specialized prompts, a Lambda node can pre-process input or post-process output, and the whole flow is versioned and invoked through an alias. Use flows when the sequence is known in advance; use an agent when the model must choose the steps.

Conversation state for interactive systems lives outside the prompt, often in DynamoDB keyed by session, with a clarification step (for example a Step Functions branch) when intent is ambiguous.

## Common traps

- Pointing production at the draft prompt so every edit goes live.
- Relying on prompt wording alone to block disallowed content.
- Changing a template without rerunning its regression set.

## Interactive Lab

```figure
aws-19-prompt-management-and-governance
```

The Prompt release gate figure is a scenario selector. Pick each change option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add a variable to the reference template without declaring it, then run the checker. Next, point the production alias at `DRAFT` and confirm it is blocked. Finally, write two regression cases for a refusal you care about.

## Shipped Artifact

Start from [`outputs/prompt-registry.json`](../outputs/prompt-registry.json). It records templates, declared variables, versions, approvals, guardrail links, audit settings, and regression cases. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/19-prompt-management-and-governance
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker matches variables, approvals, version pinning, audit settings, and regression coverage. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) agent's system prompt is a registered, versioned template. Its version appears in every trace you submit.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Amazon Bedrock Prompt Management](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-management.html)
- [Amazon Bedrock Flows](https://docs.aws.amazon.com/bedrock/latest/userguide/flows.html)
- [Monitor Amazon Bedrock API calls with CloudTrail](https://docs.aws.amazon.com/bedrock/latest/userguide/logging-using-cloudtrail.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
