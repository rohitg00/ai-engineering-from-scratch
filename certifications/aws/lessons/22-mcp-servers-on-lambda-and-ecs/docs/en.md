# Host MCP Tools on Lambda and Amazon ECS

> Put each MCP tool where its runtime shape fits: short stateless calls on Lambda, long or stateful work on containers.

**Type:** Build
**Languages:** Python
**Prerequisites:** [18](../../18-query-handling-and-retrieval-access/docs/en.md), [21](../../21-safeguarded-agent-workflows/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Describe MCP servers, clients, tools, and the streamable HTTP transport
- Decide whether a tool belongs on Lambda or on Amazon ECS with Fargate
- Authenticate MCP clients and authorize each tool call
- Return tool errors as MCP results instead of transport failures
- Validate an MCP hosting plan against Lambda and container limits

## The Concept

Skill 2.1.7 asks you to build MCP server extensions, using Lambda for lightweight tools and Amazon ECS for complex tools, and to connect them through MCP client libraries. The Model Context Protocol defines how a client (an agent or an assistant) discovers and calls capabilities on a server. A server exposes tools, each with a name, a description, and a JSON Schema for its input. The client calls `tools/list` to discover them and `tools/call` to invoke one. Remote servers typically use the streamable HTTP transport: the client sends JSON-RPC messages over HTTP POST, and the server can answer with a single JSON response or stream events.

## Lambda or containers

Match the tool to the runtime.

| Tool shape | Lambda | ECS with Fargate |
|---|---|---|
| Short, stateless lookup or calculation | Good fit | Works, but idle cost |
| Runs longer than 30 minutes | Not possible (30-minute maximum) | Good fit |
| Holds sessions, caches, or open connections | Awkward | Good fit |
| Large dependencies or custom binaries | Limited (10 GB image) | Good fit |
| Needs a GPU | Not possible | Not supported on Fargate; use Amazon ECS on GPU-capable EC2 instances |
| Spiky, low average traffic | Scales to zero | Needs minimum tasks |

A Lambda-hosted MCP server usually sits behind API Gateway or a Lambda function URL and runs stateless: each request carries everything it needs. That works well for tools such as "get claim status" or "convert currency". A server that keeps per-session state, streams long results, or runs a headless browser belongs on ECS, often behind an Application Load Balancer, with service auto scaling. [AgentCore Runtime](../../23-agentcore-runtime-gateway-memory/docs/en.md) can also host MCP servers with session isolation, and AgentCore Gateway can turn existing Lambda functions and APIs into MCP tools without writing a server.

## Security

Treat a remote MCP server as an API exposed to a semi-trusted caller, the model. Authenticate the client with OAuth or IAM (SigV4) at the edge; never run a production remote server without authentication. Authorize each tool call using the authenticated identity, not values the model puts into arguments. Give the server's execution role access only to what its tools need. Validate every argument against the schema on the server, and bound result sizes so one call cannot flood the model's context.

## Errors

MCP separates protocol errors from tool errors. If the tool runs but fails, for example "claim not found", return a normal result with `isError: true` and a readable message so the model can adapt. Reserve JSON-RPC errors for protocol problems such as an unknown tool or malformed request. Log both with a request ID that ties the call to the agent trace.

## Clients

Agents connect through MCP client libraries. Strands Agents includes an MCP client that loads a server's tools into an agent's tool list. Keep tool lists small and role-specific; a client that loads every tool from every server confuses the model and widens its permissions.

## Operations

Version tool schemas. Adding an optional field is safe; renaming or removing one breaks clients. Publish deprecations before removal. Track per-tool latency, error rate, and call volume in CloudWatch so you can see which tools the agent actually uses.

## Common traps

- Putting a tool with 20-minute jobs on Lambda.
- Running a remote MCP server with no authentication because "only the agent calls it".
- Throwing exceptions for business errors, so the client sees a protocol failure instead of a usable message.

## Interactive Lab

```figure
aws-22-mcp-servers-on-lambda-and-ecs
```

The MCP server hosting figure is a scenario selector. Pick each tool workload option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add a `render_report` tool that runs for 25 minutes and holds a browser session. Place it on Lambda and run the checker; then move it to ECS and confirm it passes. Finally, set the server's auth to `none` and read the result.

## Shipped Artifact

Start from [`outputs/mcp-hosting-plan.json`](../outputs/mcp-hosting-plan.json). It lists each MCP tool, its runtime profile, the chosen host, and server security settings. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/22-mcp-servers-on-lambda-and-ecs
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker compares each placement with Lambda limits and checks authentication, error handling, and result bounds. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) MCP tool is placed with this checker. Keep the plan and its passing output in your evidence packet.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Model Context Protocol tools](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)
- [Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)
- [Amazon ECS on AWS Fargate](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
