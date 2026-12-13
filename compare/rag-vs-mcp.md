---
slug: rag-vs-mcp
type: comparison
title: "RAG vs MCP: What Each Does and When to Use Both"
description: "RAG is a technique for adding retrieved text to a prompt. MCP is a protocol for connecting AI apps to tools and data. How they fit, with code."
phrase: "rag vs mcp"
searches: 880
difficulty: 6
searches_date: 2026-12-04
searches_source: "DataForSEO Labs keyword_overview (US, en), pulled 2026-12-04; data last updated 2026-11-12"
updated: 2026-12-04
lessons:
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
  - phases/13-tools-and-protocols/06-mcp-fundamentals
  - phases/13-tools-and-protocols/10-mcp-resources-and-prompts
  - phases/13-tools-and-protocols/07-building-an-mcp-server
sources:
  - https://modelcontextprotocol.io/docs/getting-started/intro
  - https://modelcontextprotocol.io/docs/learn/architecture
faq:
  - q: "Does MCP replace RAG?"
    a: "No. They answer different questions. RAG is a technique: find relevant text and put it in the prompt. MCP is a protocol: a standard way for an AI application to discover and call tools and read data on a server. A retrieval pipeline can be offered through MCP as a search tool."
  - q: "Can I use RAG and MCP together?"
    a: "Yes. Put your retriever behind an MCP server as a tool, for example search_docs, or expose individual documents as resources. Any host that speaks MCP can then use your knowledge base, and the model decides when a question needs a search instead of retrieving on every request."
  - q: "Is an MCP resource the same as RAG?"
    a: "Not quite. A resource is content at a stable URI that a host, application or user chooses to read. RAG is the search step that decides which content is relevant to a question. A resource gives you something to fetch; retrieval tells you what is worth fetching."
  - q: "Which is better for giving an LLM access to company data?"
    a: "For a large body of documents where the answer is in some passage, build retrieval. For live systems, such as a ticket tracker, a database or a calendar, where the model must look something up or change it, expose tools through MCP. Most company assistants end up needing both."
  - q: "Does MCP need a vector database?"
    a: "No. MCP says nothing about how a server finds its data. A tool behind an MCP server can run a SQL query, call an API, read a file or search a vector index. A vector database is one common way to implement retrieval; it is not part of the protocol."
---

RAG and MCP are not alternatives. RAG is a technique: retrieve text and add it to the prompt. MCP is a protocol: a standard way for AI applications to call tools and read data on servers. Use RAG to ground answers in documents and MCP to connect a model to systems. A retriever can sit behind an MCP tool.

## RAG vs MCP at a glance

| | RAG | MCP |
|---|---|---|
| What it is | A technique (retrieval-augmented generation) | A protocol (Model Context Protocol) |
| Problem it solves | The model does not know your documents | Every AI app needs custom code for every system |
| What moves | Chunks of text, into the prompt | JSON-RPC 2.0 messages between a client and a server |
| What it gives the model | Knowledge to read | Tools to call, resources to read, prompts to start from |
| Can it take actions | No, it only reads | Yes, a tool can create, update or delete |
| When context is fetched | Usually on every question, by your pipeline | When the model or the host decides to call or read |
| What you build | Chunking, embeddings, an index, a retriever, a prompt template | A server that lists and executes tools, resources and prompts |
| Who can reuse it | The application you built it into | Any host that speaks MCP |
| Typical failure | The right passage is not retrieved | The model picks the wrong tool or wrong arguments |
| Standardized | No, it is a pattern with many implementations | Yes, an open standard with a published specification |

The MCP column comes from the Model Context Protocol documentation listed in this page's sources, read on 2026-12-04. It describes protocol version 2026-07-28, the version string used in the code below.

## When to choose each

### Choose RAG when

- The answers live in text you can index ahead of time: manuals, policies, a wiki, a codebase.
- The corpus is too large to paste into a prompt, and each question needs only a few passages.
- You need to show the source of an answer.
- Retrieval should happen for every question, with no decision by the model.

### Choose MCP when

- The model needs live data: the current state of a ticket, a row in a database, today's calendar.
- The model needs to act: create the ticket, send the message, run the query.
- You want one integration to work across several AI applications instead of one per app.
- Several teams' agents need the same internal systems, with access enforced in one place.

### Use both when

You have documents and systems. Three common arrangements:

1. **Retrieval as an MCP tool.** The server exposes `search_docs`. The model calls it when a question needs it. This is often called agentic RAG.
2. **Documents as MCP resources.** Each document has a URI. The host or the user attaches the ones they want.
3. **Side by side.** The application always retrieves from the knowledge base, and separately offers MCP tools for live systems.

## Code: one example per side

Both scripts use only the Python standard library.

RAG: find the most relevant document and put it in the prompt. Word overlap stands in for an embedding search.

```python
docs = {
    "refunds.md": "Refunds are issued within 14 days of purchase with a receipt.",
    "shipping.md": "Standard shipping takes 3 to 5 business days.",
    "hours.md": "Support is open Monday to Friday, 9am to 6pm.",
}


def words(text):
    return set(text.lower().replace(".", "").replace(",", "").replace("?", "").split())


def retrieve(question):
    return max(docs, key=lambda name: len(words(question) & words(docs[name])))


question = "How many days do refunds take?"
source = retrieve(question)
print(f"Context ({source}): {docs[source]}\nQuestion: {question}")
```

```text
Context (refunds.md): Refunds are issued within 14 days of purchase with a receipt.
Question: How many days do refunds take?
```

MCP: the same retriever, now reachable as a tool through MCP-shaped messages. This is an in-process sketch of the request and result, not a full server.

```python
import json

docs = {
    "refunds.md": "Refunds are issued within 14 days of purchase with a receipt.",
    "shipping.md": "Standard shipping takes 3 to 5 business days.",
    "hours.md": "Support is open Monday to Friday, 9am to 6pm.",
}
META = {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {},
}


def words(text):
    return set(text.lower().replace(".", "").replace(",", "").replace("?", "").split())


def search_docs(query):
    name = max(docs, key=lambda doc: len(words(query) & words(docs[doc])))
    return f"{name}: {docs[name]}"


def server(request):
    params = request["params"]
    if request["method"] == "tools/call" and params["name"] == "search_docs":
        text = search_docs(params["arguments"]["query"])
        result = {"resultType": "complete", "content": [{"type": "text", "text": text}]}
        return {"jsonrpc": "2.0", "id": request["id"], "result": result}
    error = {"code": -32601, "message": "Method not found"}
    return {"jsonrpc": "2.0", "id": request["id"], "error": error}


request = {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {"name": "search_docs", "arguments": {"query": "How many days do refunds take?"}, "_meta": META},
}
print(json.dumps(server(request)["result"]["content"], indent=2))
```

```text
[
  {
    "type": "text",
    "text": "refunds.md: Refunds are issued within 14 days of purchase with a receipt."
  }
]
```

The retrieval logic did not change. What changed is the interface: the first script is a function call inside one program; the second answers a `tools/call` message. It is still a message-shape sketch. Put a real MCP server and transport around `server` before an outside MCP client can reach it.

## Common mistakes

- **Asking which one to pick.** One is a technique and the other is a protocol. The real questions are "do I need retrieval?" and "do I need a standard interface to tools and data?"
- **Dumping whole documents through a tool.** An MCP tool that returns a 50-page file floods the context. Return the relevant passages, which means doing retrieval behind the tool.
- **Assuming MCP fixes retrieval quality.** If the search behind the tool is poor, the protocol delivers poor results reliably.
- **Retrieving on every turn when a tool call would do.** Greetings and follow-ups do not need a search. Letting the model call a search tool avoids wasted context.
- **Using retrieval for live data.** An index is a snapshot. For the current status of an order, call the system that owns it.
- **Treating retrieved or returned text as instructions.** Document text and tool results are data from outside. A host should not obey commands found inside them.
- **Exposing one thing as a tool, a resource and a prompt.** Pick by intent: a tool performs an operation, a resource is content at a URI, a prompt is a template a user selects.

{{faq}}

## Learn it by building

These free lessons build both from scratch:

1. [RAG (Retrieval-Augmented Generation)](/learn/llm-engineering/rag): chunking, embeddings, similarity search and prompt construction.
2. [Advanced RAG: Chunking, Reranking, Hybrid Search](/learn/llm-engineering/advanced-rag): what to add when basic retrieval is not enough.
3. [MCP Fundamentals: Stateless Requests and JSON-RPC](/learn/tools-and-protocols/mcp-fundamentals): the message format and discovery.
4. [Building an MCP Server: Stateless Python and TypeScript](/learn/tools-and-protocols/building-an-mcp-server): a working server with tools.
5. [MCP Resources and Prompts: Addressable Context for Stateless Servers](/learn/tools-and-protocols/mcp-resources-and-prompts): when content should be a resource instead of a tool.
