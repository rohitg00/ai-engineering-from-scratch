# Run Agents on AgentCore Runtime, Gateway, and Memory

> AgentCore gives an agent isolated sessions, governed tools, and durable memory without managing the servers underneath.

**Type:** Build
**Languages:** Python
**Prerequisites:** [03](../../03-iam-and-temporary-credentials/docs/en.md), [20](../../20-strands-agents-and-agent-squad/docs/en.md), [22](../../22-mcp-servers-on-lambda-and-ecs/docs/en.md)
**Time:** ~70 minutes

## Learning Objectives

- Deploy an agent to AgentCore Runtime with per-session isolation and lifecycle limits
- Expose tools through AgentCore Gateway with inbound and outbound authorization
- Design AgentCore Memory with short-term events and long-term strategies scoped by actor
- Connect AgentCore Identity and Observability to the agent
- Validate an AgentCore deployment plan for isolation and least privilege

## The Concept

Amazon Bedrock AgentCore is a set of modular services for building, deploying, and operating agents with any framework and any model. AWS added it to the AIP-C01 content when the standard exam replaced the beta. The services you will meet most often are Runtime, Gateway, Memory, Identity, and Observability; Code Interpreter and Browser provide sandboxed tools. Each can be used alone, so a Strands agent can run on AgentCore Runtime and call tools through Gateway while keeping its own memory, or use all of them together.

## Runtime

AgentCore Runtime is a serverless host for agents and tools. Your application invokes it with a `runtimeSessionId`. Each session gets its own microVM with isolated compute, memory, and filesystem, and the microVM is terminated and sanitized when the session stops. Sessions stop after an idle timeout (15 minutes by default) or when they reach their maximum lifetime (up to 8 hours on microVMs), and the next invocation with the same session ID provisions new compute. Data in memory or on local disk is ephemeral unless you configure session storage, so persist conversation state in AgentCore Memory or your own store.

Use one session ID per user conversation. Reusing one ID across users defeats isolation; creating a new ID for every turn loses continuity and wastes cold starts. Runtime supports agents built with Strands, LangGraph, CrewAI, and other frameworks, and protocols including MCP and A2A.

## Gateway

AgentCore Gateway turns APIs, Lambda functions, and existing services into MCP-compatible tools behind one endpoint. Targets include Lambda functions, OpenAPI and Smithy schemas, API Gateway stages, and existing MCP servers; MCP targets are aggregated so clients see one consolidated tool list. Gateway also supports semantic tool search, which helps when a gateway exposes many tools.

Every gateway has inbound authorization: OAuth with JWTs or IAM SigV4 for production, with a no-authorization option meant only for development. Outbound authorization controls how the gateway reaches each target. Support depends on the target type. A Lambda target uses only the gateway's service role. A Smithy target uses the service role or OAuth client credentials. An API Gateway stage uses the service role or an API key. OpenAPI and MCP targets can use the service role, OAuth, or an API key. Keep the gateway role scoped to exactly the functions and APIs it fronts.

## Memory

AgentCore Memory has two layers. Short-term memory stores raw events (messages and tool calls) for a session. Long-term memory runs strategies that extract durable records from those events: semantic facts, summaries, user preferences, and episodic records. Events are scoped by `actorId` and `sessionId`, and long-term records live in namespaces you define, such as `/preferences/{actorId}/`. Put the actor in every namespace that holds personal data so one user's memories never surface for another. Set an event expiry that matches your retention policy.

## Identity and Observability

AgentCore Identity manages agent identities and credentials, integrating with identity providers such as Amazon Cognito, Okta, and Microsoft Entra ID, so an agent can act on behalf of a signed-in user with scoped tokens instead of shared secrets. AgentCore Observability emits traces and metrics, with OpenTelemetry-compatible data, so you can follow each step of an agent run in CloudWatch.

## Common traps

- Sharing a `runtimeSessionId` across users.
- A memory namespace without `{actorId}`, which mixes users' records.
- A production gateway with inbound authorization turned off.

## Interactive Lab

```figure
aws-23-agentcore-runtime-gateway-memory
```

The AgentCore plan check figure is a scenario selector. Pick each configuration option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Remove `{actorId}` from the preferences namespace in the reference plan and run the checker. Then set the maximum lifetime to 12 hours and read the result. Finally, change the gateway's inbound authorization to `none` and decide which environments, if any, may use it.

## Shipped Artifact

Start from [`outputs/agentcore-plan.json`](../outputs/agentcore-plan.json). It describes the Runtime session policy, Gateway targets and authorization, Memory strategies and namespaces, and observability. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/23-agentcore-runtime-gateway-memory
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker enforces session isolation, lifecycle limits, gateway authorization, and actor-scoped memory. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) deploys to this plan. Its live path is optional and budgeted; the offline check is required.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Amazon Bedrock AgentCore overview](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html)
- [AgentCore Runtime sessions](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-sessions.html)
- [AgentCore Gateway core concepts](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-core-concepts.html)
- [AgentCore Memory types](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/memory-types.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
