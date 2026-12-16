# Transform Queries and Expose Retrieval as a Tool

> Users ask compound, vague questions, so rewrite them before search and give the model one typed way to retrieve.

**Type:** Build
**Languages:** Python
**Prerequisites:** [17](../../17-chunking-embeddings-and-hybrid-search/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Expand and decompose user queries before retrieval
- Choose between Retrieve and RetrieveAndGenerate for a design
- Define a retrieval tool with a typed input schema for function calling
- Expose the same retrieval through an MCP tool for agent clients
- Bound tool inputs so a model cannot request unlimited or unfiltered results

## The Concept

Skills 1.5.5 and 1.5.6 cover query handling and consistent access mechanisms. Users rarely ask search-ready questions. "Compare our EU and US refund rules and tell me which changed this year" is three retrievals and a comparison. A good pipeline rewrites the query, splits it into parts, retrieves each part with the right filters, and gives the model a stable interface for retrieval instead of custom glue per application.

## Query expansion and decomposition

Query expansion adds terms or rephrasings that improve recall: synonyms, product names behind abbreviations, or a hypothetical answer whose embedding sits near relevant passages. A small Bedrock model can produce expansions cheaply. Query decomposition splits a compound question into sub-queries that can each be retrieved and answered, then combined. Knowledge Bases can perform query decomposition for you in RetrieveAndGenerate through its orchestration configuration. For custom pipelines, a Lambda function can decompose with a prompt, and Step Functions can fan out the sub-queries in parallel with a Map state and gather results before generation.

Keep transformations visible. Log the original query, the rewritten queries, and the filters applied, so you can diagnose a bad answer later.

## Retrieve or RetrieveAndGenerate

The Knowledge Base `Retrieve` API returns ranked chunks with scores, source locations, and metadata. You build the prompt and call the model yourself, which gives full control over prompt format, guardrails, and model routing. `RetrieveAndGenerate` retrieves and generates in one managed call, returns citations, and can carry a session for follow-up questions. Choose RetrieveAndGenerate for the least development effort when its prompt and model options meet the requirement; choose Retrieve when you need custom prompts, multi-step reasoning, or your own routing.

## Retrieval as a tool

Agents and function-calling models need retrieval as a tool. In the Converse API, a tool is declared in `toolConfig` with a `toolSpec` containing a `name`, a `description`, and an `inputSchema` in JSON Schema. The model returns a `toolUse` block with arguments; your code validates them, runs the search, and returns a `toolResult`. The same contract can be published as an MCP tool, with a name, description, and `inputSchema`, so any MCP client, such as a Strands agent or an IDE assistant, can call it.

Design the schema defensively:

- Require the query string and bound its length.
- Bound `max_results`, for example 1 to 10, so the model cannot pull the whole index into context.
- Make access scope come from the caller's identity in your code, never from a model-supplied argument.
- Offer optional filters as enumerations or typed fields rather than free-form filter expressions.

Validate arguments on the server even when the schema looks strict. Models occasionally send values outside the schema, and a tool that trusts them becomes an injection path.

## Standard patterns

Use one retrieval API pattern across applications: same request fields, same response with chunk text, source URI, score, and metadata. When every assistant uses the same tool, you can add reranking, caching, or access logging once.

## Common traps

- Letting the model pass the tenant or access label as a tool argument.
- Retrieving with the raw compound question and getting passages for only one part.
- Building per-application retrieval glue that diverges over time.

## Interactive Lab

```figure
aws-18-query-handling-and-retrieval-access
```

The Query handling figure is a scenario selector. Pick each user query option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add a compound question of your own to the reference file with its expected sub-queries. Then add a `tenant` property to the tool's input schema and confirm the checker rejects a model-supplied access scope.

## Shipped Artifact

Start from [`outputs/retrieval-tool.json`](../outputs/retrieval-tool.json). It holds the tool specification shared by Converse function calling and MCP, plus labeled decomposition cases. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/18-query-handling-and-retrieval-access
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker validates the tool schema and replays the decomposition cases. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) MCP tool uses this schema. Its access scope comes from the caller identity that AgentCore passes, not from the model.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Query a Knowledge Base with Retrieve and RetrieveAndGenerate](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-test-retrieve.html)
- [Tool use with the Converse API](https://docs.aws.amazon.com/bedrock/latest/userguide/tool-use.html)
- [Model Context Protocol tools specification](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
