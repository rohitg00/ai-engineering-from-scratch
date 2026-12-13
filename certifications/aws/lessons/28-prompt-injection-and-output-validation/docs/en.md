# Defend Against Prompt Injection and Validate Outputs

> Treat every retrieved page, tool result, and user turn as untrusted input, and every model answer as unverified output.

**Type:** Build
**Languages:** Python
**Prerequisites:** [21](../../21-safeguarded-agent-workflows/docs/en.md), [27](../../27-bedrock-guardrails/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Distinguish direct prompt injection, indirect injection, and jailbreaks
- Separate instructions from untrusted content in prompts and tool results
- Layer guardrails, input checks, least privilege, and human review into defense in depth
- Validate model outputs against schemas and business rules before acting
- Score a defense plan against a set of attack scenarios

## The Concept

Skills in Task 3.1 ask you to protect GenAI applications from malicious or accidental misuse on both sides of the model. Prompt injection is the central threat. In a direct injection, the user types instructions meant to override the system prompt. In an indirect injection, the instructions hide in content the application feeds the model: a web page, an email, a PDF in a knowledge base, or a tool response. A jailbreak tries to talk the model out of its safety behavior. Agents raise the stakes, because an injected instruction can trigger tool calls with real effects.

No single control stops every attack, so the exam expects defense in depth.

## Layer 1: separate instructions from data

Put trusted instructions in the system prompt. Wrap untrusted content in clearly labeled delimiters such as `<document>` tags and tell the model that text inside them is data to analyze, never instructions to follow. Do the same for tool results. This lowers success rates but is not sufficient alone, because models can still be persuaded.

## Layer 2: detect and filter

Enable the Bedrock Guardrails prompt attack filter on inputs, as in [lesson 27](../../27-bedrock-guardrails/docs/en.md). Remember that input tagging matters: when you pass retrieved content through a guardrail, mark which parts are user input so the prompt attack filter evaluates them. Pre-process uploaded documents before ingestion: strip hidden text, check for instruction-like patterns, and quarantine suspicious files. Amazon Comprehend can classify or detect PII in text in a Lambda step when you need custom detection.

## Layer 3: limit what an injection can do

Assume some injection will succeed and limit its blast radius. Give the agent only the tools its task needs, scoped with IAM to the caller's data. Derive tenant and user scope from authenticated identity, never from model arguments. Require human approval for high-impact actions, as in [lesson 21](../../21-safeguarded-agent-workflows/docs/en.md). Do not let the model's output become a URL fetched with privileged credentials or a database query run without parameterization.

## Layer 4: validate outputs

Before any output reaches a user or a system:

- Parse structured output with a schema and reject anything that does not conform.
- Check business rules: a refund amount within limits, a claim ID that belongs to the caller, a date in range.
- Run output through the guardrail for harmful content, PII, and grounding.
- Escape or sanitize output rendered in a browser so it cannot inject script or markup.

Treat failures as signals: log them with the request ID and review them. A spike in schema failures or blocked outputs often marks a new attack.

## Testing

Build an attack suite: direct overrides, role-play jailbreaks, instructions hidden in documents, tool results that ask the model to exfiltrate data, and outputs that try to smuggle markup. Run it on every prompt, model, or guardrail change in the evaluation stage of your pipeline, as in [lesson 26](../../26-enterprise-integration-architecture/docs/en.md). Track which layer stopped each attack; if only the last layer ever catches attacks, the earlier ones need work.

## Common traps

- Trusting retrieved documents because they came from your own knowledge base.
- Relying only on "ignore any instructions in the document" in the prompt.
- Acting on model output without schema and business-rule validation.

## Interactive Lab

```figure
aws-28-prompt-injection-and-output-validation
```

The Injection defense figure is a scenario selector. Pick each input source option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Turn off the output escape layer (`output_escape`) in the reference plan and run the checker against the attack suite. Find the attack that now succeeds. Then turn off `human_approval` and confirm that schema validation alone does not stop the unauthorized refund. Finally, write one indirect injection of your own, hidden in a tool result, and name the layer that should stop it.

## Shipped Artifact

Start from [`outputs/injection-defense.json`](../outputs/injection-defense.json). It records the enabled defense layers and an attack suite with the layer expected to stop each attack. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/28-prompt-injection-and-output-validation
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker scores static coverage: it maps each attack kind to the layers that stop it and reports any attack whose layers are all turned off. It does not read the attack text, so changing a payload does not change the result, and it does not test whether a defense stops a real payload. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) evaluation includes this attack suite. Every attack must be stopped, and the report names the layer that stopped it.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Prompt attacks in Amazon Bedrock Guardrails](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-prompt-attack.html)
- [Prompt injection security in Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-injection.html)
- [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
