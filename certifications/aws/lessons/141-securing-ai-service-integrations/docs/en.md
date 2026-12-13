# Secure Applications That Call Managed AI Services

> A model call is an API call with untrusted input and sensitive output; secure both ends.

**Type:** Build
**Languages:** Python
**Prerequisites:** 06 Bedrock Fundamentals, 139 Authenticate Users and Authorize Calls to AWS, 140 Encrypt Data and Keep Secrets and PII Out of Reach
**Time:** ~50 minutes

## Learning Objectives

- Scope access to a managed AI service by model and principal
- Keep model traffic private and know how Amazon Bedrock treats inputs and outputs
- Apply input and output controls, including prompt attack filtering and PII redaction
- Authorize agent tool calls per session and require approval for sensitive actions

## Build the Decision

A support API sends customer messages to a model on Amazon Bedrock and lets an agent call two tools: look up an order and issue a refund. Every developer concern from earlier lessons still applies, and Task 2.3 adds four more: who may call which model, where the traffic flows, what goes in and comes out, and what the agent may do on a user's behalf.

### Access to AI services

Calls to Amazon Bedrock are AWS API calls signed with IAM credentials. Grant `bedrock:InvokeModel` or the Converse permissions on the specific model or inference profile ARNs the application uses, not on `*`. Some models also need to be enabled for the account before use. Review access like any other permission: one allowed model, one denied model, and a test for each.

### Privacy and private connectivity

Amazon Bedrock documents that it does not use prompts or completions to train models and does not share them with model providers. That is a property of the service, not of your application: your own logs, caches, and analytics can still leak the same data. To keep traffic off the public internet, call Bedrock through an interface VPC endpoint (AWS PrivateLink) from a VPC-attached function, as lesson 135 described for other services.

### Filter inputs and outputs

Amazon Bedrock Guardrails can apply content filters, denied topics, word filters, sensitive information filters that block or mask PII, and a prompt attack filter that detects jailbreak and prompt injection attempts. You attach an existing guardrail by ID and version to a model call or evaluate text with the `ApplyGuardrail` API. The exam guide excludes designing safety frameworks and implementing guardrails as policy; the developer task is to apply the controls the team defined and to keep retrieved documents and tool results labelled as data, never as instructions. See [Amazon Bedrock Guardrails](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html).

### Secure agent interactions

Tool-use authorization means the agent can only do what the signed-in user may do. A refund tool must check that the order belongs to the session's user, not trust an order ID that appeared in model output. Session isolation keeps one user's conversation state, memory, and credentials out of another's; Amazon Bedrock AgentCore Runtime, for example, runs each session in its own isolated microVM. Sensitive actions, such as refunds above a threshold, wait for human approval recorded outside the model. Out of scope for this exam are selecting models and engineering prompts; in scope is wiring these checks into code.

### Logs that do not leak

Model invocation logging, when enabled, records prompts and responses. Treat those logs as sensitive: redact PII before your own log statements, encrypt log groups and buckets with KMS, restrict read access, and use CloudWatch Logs data protection policies to mask values that slip through.

### Limits of the model

The fixture's injection screen is a keyword list and its redactor matches two patterns. Real protection comes from layered controls, not string matching. The fixture exists to make the authorization rules testable.

## Interactive Lab

```figure
aws-141-securing-ai-service-integrations
```

For each tool call, decide before reading the result, then name the check that decides it: ownership, session, role, or approval.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo authorizes four tool calls, screens two inputs, redacts a log line, and checks two model IDs against the allowed list. Record an approval for the refund and rerun. Then send a tool call with a session ID that belongs to another user and read the denial.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [AI integration security review template](../outputs/ai-integration-review.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Allowed model ARNs, the principal that may call them, and one denied model
- Network path to the AI service and the endpoint used
- Input and output controls applied and the guardrail version
- Each tool, its ownership check, and whether it requires approval
- What model invocation logs contain and how they are protected

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run allows the lookup, denies the cross-user refund, holds the large refund for approval, flags the injection attempt, prints a redacted log line, and denies the unlisted model. The tests cover session mismatches and approval recording.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone calls one Bedrock model through a VPC endpoint with a guardrail, and its only tool reads the caller's own records. Record the denied-model test and the approval rule.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.1.10: integrate managed AWS AI services into applications
- Skill 2.3.1 and 2.3.2: request and manage access to AI services; use data privacy controls and private connectivity
- Skill 2.3.3: filter and control model inputs and outputs
- Skill 2.3.4: secure agent interactions with tool-use authorization, session isolation, and human approval
- Skill 2.3.5: protect sensitive content in monitoring logs

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
