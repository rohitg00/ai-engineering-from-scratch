# Build Agents with Strands and Route with Agent Squad

> Start with one agent and good tools; add agents only when a role, context, or owner truly needs its own.

**Type:** Build
**Languages:** Python
**Prerequisites:** [06](../../06-bedrock-fundamentals/docs/en.md), [18](../../18-query-handling-and-retrieval-access/docs/en.md)
**Time:** ~65 minutes

## Learning Objectives

- Explain the model-driven agent loop in Strands Agents and how tools are declared
- Choose between a single agent, agents as tools, workflow, graph, and swarm patterns
- Route requests to specialist agents with an Agent Squad classifier and a default agent
- Store conversation history and agent state outside the process for production
- Coordinate several models and aggregate their results for one task

## The Concept

Skills 2.1.1, 2.1.4, and 2.5.5 name Strands Agents and AWS Agent Squad as AWS-native ways to build agents with memory, state, and multi-agent coordination. Both are open-source Python and TypeScript frameworks from AWS. Strands focuses on building an agent: a model, a system prompt, and tools, run by a loop in which the model decides which tool to call next until it can answer. Agent Squad focuses on routing: a classifier reads each user message and the conversation history and sends the request to the best specialist agent.

## Strands Agents

A Strands agent is created with a model provider (Amazon Bedrock by default), a system prompt, and a list of tools. A Python function becomes a tool with the `@tool` decorator; its type hints and docstring become the tool's name, description, and input schema, so the docstring is part of the contract the model reads. Strands can also load tools from MCP servers through an MCP client, which lets one agent use tools hosted elsewhere. Hooks let you run code before and after model and tool calls for logging, validation, or policy checks. Conversation managers control how much history stays in the context window.

Strands documents several multi-agent patterns, and its guidance is to avoid them until you need them:

| Pattern | Who decides the path | Use when |
|---|---|---|
| Single agent with tools | The model | Default starting point |
| Agents as tools | An orchestrator model calls specialists | One prompt is doing too much |
| Workflow in your code | Your application | Steps always run in the same order |
| Graph | Edges you define, with conditions and cycles | Parallel or conditional flows |
| Swarm | Agents hand off to each other | Exploratory work across specialties |

Add a second agent when one prompt is juggling roles, when a specialist needs isolated context, or when different owners need to iterate on different roles independently.

## Agent Squad

Agent Squad (formerly the Multi-Agent Orchestrator) holds a set of agents, each with a name and a description of what it handles. On every request, its classifier, by default a Bedrock model, considers the user input, the agent descriptions, and conversation history, and picks one agent. If no agent fits, the orchestrator either uses a configured default agent or returns a message asking for more information. Clear, non-overlapping agent descriptions are the main lever on routing quality: two agents described as "helps customers with accounts" will be confused.

Agent Squad stores chat history through a storage interface. The in-memory default suits development; production uses a durable store such as DynamoDB, keyed by user and session, so a new container can continue a conversation. A limit on message pairs per agent bounds context size.

## Multi-model coordination

Some tasks benefit from several models: a small model classifies and extracts, a larger one reasons, and a third checks the result. Aggregation must be explicit. For classification, majority vote across models can raise accuracy; for generation, a judge model or a rule-based validator chooses or merges outputs. Record which model produced which part so you can debug and attribute cost.

## State and memory

Agents need short-term state (the current conversation and tool results) and sometimes long-term memory (facts about the user across sessions). Keep both outside the process. DynamoDB works for conversation history; [AgentCore Memory](../../23-agentcore-runtime-gateway-memory/docs/en.md) provides managed short-term events and long-term extraction.

## Common traps

- Splitting into five agents when one agent with five tools would do.
- Vague agent descriptions that make the classifier guess.
- In-memory history in a horizontally scaled service, which loses context between requests.

## Interactive Lab

```figure
aws-20-strands-agents-and-agent-squad
```

The Agent routing figure is a scenario selector. Pick each incoming message option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add a fourth agent, `fraud`, to the reference squad with `keywords` that overlap those of `claims`, and run the checker. A claims message that now ties both agents falls back to the default agent, so read the routing failures. Change the keywords and add routing cases until every case passes again. Then copy the `claims` description into `fraud` and confirm that the checker rejects descriptions that are not distinct.

## Shipped Artifact

Start from [`outputs/agent-squad.json`](../outputs/agent-squad.json). It describes a Strands agent's tools and an Agent Squad configuration with routing cases. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/20-strands-agents-and-agent-squad
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker validates descriptions, defaults, storage, and tools, then replays routing cases through a keyword classifier stand-in. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) is a single Strands agent with an MCP tool. Justify in your design record why it does not need a squad.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Strands Agents documentation](https://strandsagents.com/docs/user-guide/sdk/multi-agent/multi-agent-patterns/)
- [Agent Squad documentation](https://awslabs.github.io/agent-squad/)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
