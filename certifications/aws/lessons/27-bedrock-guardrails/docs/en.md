# Configure Amazon Bedrock Guardrails

> A guardrail is a policy the model cannot talk its way around, applied to what goes in and what comes out.

**Type:** Build
**Languages:** Python
**Prerequisites:** [06](../../06-bedrock-fundamentals/docs/en.md), [19](../../19-prompt-management-and-governance/docs/en.md)
**Time:** ~65 minutes

## Learning Objectives

- Configure content filters, denied topics, word filters, and sensitive-information filters
- Use contextual grounding checks to block ungrounded or irrelevant answers
- Apply guardrails to model calls, agents, and Knowledge Bases, or independently with ApplyGuardrail
- Version guardrails and test them with labeled allowed and blocked cases
- Choose block or mask actions for personally identifiable information

## The Concept

Task 3.1 covers input and output safety controls. Amazon Bedrock Guardrails evaluates text against policies you define and can block or mask content in the user input, the model output, or both. Because it runs outside the model, an instruction hidden in a document or a clever prompt cannot switch it off. It works with models in Bedrock through Converse and InvokeModel, with Bedrock Agents and Knowledge Bases, and with any model or text through the `ApplyGuardrail` API, which lets you check content from SageMaker AI endpoints or third-party models too.

## Policies

**Content filters** detect harmful categories such as hate, insults, sexual content, violence, and misconduct, with a strength (none, low, medium, high) for inputs and outputs separately. A prompt attack filter detects jailbreaks and prompt injection in inputs.

**Denied topics** describe subjects the application must not discuss, defined in natural language with a few example phrases, such as "investment advice" for an insurance assistant.

**Word filters** block exact words or phrases, including a managed profanity list.

**Sensitive information filters** detect PII types such as names, emails, phone numbers, and account numbers, plus your own regular expressions. Each type can block the request or mask the value (for example `{EMAIL}`) so the conversation continues without exposing it.

**Contextual grounding checks** score a response for grounding (is it supported by the provided source) and relevance (does it answer the query), and block responses below your thresholds. They target hallucinations in RAG and summarization.

**Automated Reasoning checks** validate responses against formal rules derived from your policy documents, useful where answers must follow precise rules.

When content is blocked, the guardrail returns your configured blocked-input or blocked-output message instead.

## Choosing actions

Block when the content must never pass, such as a request for self-harm instructions or a credit card number in a chat that is logged. Mask when the conversation should continue but the value must not reach logs or other systems, such as an email in a support ticket summary. Grounding thresholds trade false blocks against hallucinations; set them from a labeled set, not by guess.

## Versions and testing

Like prompts, guardrails have a working draft and numbered versions. Production calls a specific version. Each version should pass a test set of allowed and blocked examples: legitimate questions that must not be blocked, and attacks and violations that must be. Measure both the block rate on bad inputs and the false-block rate on good ones; a guardrail that blocks 20% of legitimate questions fails the product even if it stops every attack.

Use guardrail traces and CloudWatch metrics to see which policy fired. Review blocked inputs regularly; they show new attack patterns and over-broad topics.

## Layering

Guardrails are one layer. Keep input validation, least-privilege tools, output schema checks, and human review for high-impact actions. Pre-processing with Lambda and Amazon Comprehend can detect PII or toxicity before text reaches the model when you need custom logic.

## Common traps

- Applying a guardrail to inputs only, so the model's output is never checked.
- Setting every filter to high without measuring false blocks.
- Pointing production at the draft guardrail.

## Interactive Lab

```figure
aws-27-bedrock-guardrails
```

The Guardrail outcome figure is a scenario selector. Pick each text checked option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Lower the grounding threshold in the reference configuration to 0.2 and run the checker against its labeled cases. Then switch the email filter from mask to block and decide which product behavior you want. Add two legitimate questions near your denied topic and confirm they pass.

## Shipped Artifact

Start from [`outputs/guardrail-config.json`](../outputs/guardrail-config.json). It holds the guardrail policies, the production version, and labeled allowed and blocked cases. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/27-bedrock-guardrails
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker validates the policies and replays the labeled cases through a deterministic guardrail simulator. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) agent applies this guardrail to every user turn and every answer, and reports its block and false-block rates.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Amazon Bedrock Guardrails components](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-components.html)
- [Use the ApplyGuardrail API](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-use-independent-api.html)
- [Contextual grounding checks](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-contextual-grounding-check.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
