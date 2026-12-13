# Bound Agent Loops with Stops, Limits, and Human Review

> An agent that can act must also know when to stop, what it may touch, and when a person must decide.

**Type:** Build
**Languages:** Python
**Prerequisites:** [03](../../03-iam-and-temporary-credentials/docs/en.md), [20](../../20-strands-agents-and-agent-squad/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Structure reasoning and acting steps with a ReAct loop orchestrated by Step Functions
- Set stopping conditions, iteration caps, and timeouts for agent workflows
- Constrain agent actions with IAM permission boundaries and tool allowlists
- Pause high-risk actions for human approval with a task token
- Validate tool inputs and handle tool errors without crashing the loop

## The Concept

Skills 2.1.2, 2.1.3, 2.1.5, and 2.1.6 cover structured problem solving, safeguarded workflows, human review, and reliable tool integration. An agent loop alternates between reasoning ("I need the claim status") and acting (calling a tool), then observes the result and decides again. This ReAct pattern is powerful because the model chooses the steps. That same freedom is the risk: without limits a loop can run forever, spend unbounded tokens, call tools it should not, or take irreversible actions on a bad guess.

## Orchestrate the loop

Step Functions can host the loop explicitly: a state invokes the model with the conversation and tool definitions; a Choice state checks whether the model asked for a tool or produced a final answer; a Task state calls the tool's Lambda function; the result is appended and the loop repeats. Because each step is a state transition, you get a visible execution history, per-step retries, and timeouts. Frameworks such as Strands run the same loop in code; then you enforce limits in hooks and configuration.

## Stopping conditions

Set several independent stops, because any one can fail:

- **Iteration cap.** A maximum number of model turns, for example 8.
- **Timeout.** A wall-clock limit on the whole workflow (`TimeoutSeconds` on the state machine or on a Task) and on each Lambda tool.
- **Token or cost budget.** Stop when cumulative tokens exceed the budget for the request.
- **Repetition detector.** Stop when the agent calls the same tool with the same arguments twice in a row, a common sign of a stuck loop.
- **Circuit breaker.** Stop calling a tool that keeps failing, as in [lesson 13](../../13-cross-region-resilience/docs/en.md).

Each stop should end with a clear outcome: a partial answer with what is missing, or a handoff to a person.

## Least privilege for actions

The agent's execution role should allow only the tools it needs. An IAM permissions boundary on that role caps the maximum permissions even if someone later attaches a broader policy. Tool allowlists in configuration stop the agent from calling tools outside its job. Separate read tools from write tools, and treat write tools as higher risk.

## Human in the loop

For actions that are irreversible, costly, or regulated, such as issuing a refund over a limit or changing a customer's coverage, pause for approval. Step Functions supports this with the `.waitForTaskToken` integration: the workflow sends a task token to a reviewer queue or app and waits. The reviewer approves or rejects through an API Gateway endpoint that calls `SendTaskSuccess` or `SendTaskFailure`. Set a timeout on the wait so unanswered requests expire safely. Record who approved, what they saw, and when.

Human feedback also improves the system: collect reviewer corrections and turn them into evaluation cases.

## Reliable tools

Define tools with precise schemas and descriptions. In the tool's Lambda function, validate parameters again, because the model can send malformed or adversarial values. Return errors as structured results the model can read ("claim not found"), not as unhandled exceptions that crash the loop. Make write tools idempotent with a request key so a retried call does not refund twice.

## Common traps

- A single iteration cap with no timeout, so one slow tool hangs the workflow.
- A human approval step with no expiry.
- Write tools without idempotency keys, so retries duplicate actions.

## Interactive Lab

```figure
aws-21-safeguarded-agent-workflows
```

The Safeguarded agent step figure is a scenario selector. Pick each agent action option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Replay the reference trace, then add a step that calls the refund tool for an amount above the approval threshold without an approval. Predict the checker's result. Next, add a repeated identical tool call and confirm the repetition stop fires.

## Shipped Artifact

Start from [`outputs/agent-guardrails.json`](../outputs/agent-guardrails.json). It holds loop limits, the tool allowlist, approval rules, and a sample trace. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/21-safeguarded-agent-workflows
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker validates the limits and replays the trace against them. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) agent must ship with an iteration cap, timeout, and an approval rule for its write tool. Use this file as its policy.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Wait for a callback with a task token](https://docs.aws.amazon.com/step-functions/latest/dg/connect-to-resource.html)
- [IAM permissions boundaries](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
