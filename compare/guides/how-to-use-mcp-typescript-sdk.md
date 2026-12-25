---
slug: how-to-use-mcp-typescript-sdk
type: guide
group: start
title: "How to Use the MCP TypeScript SDK to Build a Server"
description: "Install the MCP TypeScript SDK v2 (@modelcontextprotocol/server), register typed tools with Zod v4, and connect over stdio or Streamable HTTP."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/06-mcp-fundamentals
  - phases/13-tools-and-protocols/07-building-an-mcp-server
  - phases/13-tools-and-protocols/09-mcp-transports
sources:
  - https://github.com/modelcontextprotocol/typescript-sdk
  - https://ts.sdk.modelcontextprotocol.io/v2/
faq:
  - q: "What changed between MCP TypeScript SDK v1 and v2?"
    a: "v2 splits the single @modelcontextprotocol/sdk package into @modelcontextprotocol/server and @modelcontextprotocol/client, implements the 2026-07-28 MCP spec, and accepts any Standard Schema library such as Zod v4, Valibot, or ArkType."
  - q: "Which JavaScript runtimes does the MCP TypeScript SDK support?"
    a: "The official repository states that it runs on Node.js, Bun, and Deno, with optional thin middleware packages for Express, Fastify, Hono, and Node.js HTTP."
  - q: "Can I use console.log() inside a stdio MCP server?"
    a: "No. Stdio transport carries JSON-RPC frames over stdout, so write diagnostic logs to stderr with console.error() instead."
  - q: "When should I expose an MCP server instead of a plain REST API?"
    a: "Use MCP when AI hosts need dynamic tool discovery and standardized tool schemas across clients. Compare MCP vs API before wrapping fixed internal endpoints."
---

Use the official MCP TypeScript SDK v2 (`@modelcontextprotocol/server`) when you want to expose TypeScript tools, resources, and prompts to MCP hosts on Node.js, Bun, or Deno. If you only need a fixed single-app HTTP endpoint without dynamic tool discovery, compare [MCP vs API](/compare/mcp-vs-api) first.

## 1. Install the v2 server package and a schema library

Initialize a Node.js project if you are starting in an empty folder (`npm init -y`), then install `@modelcontextprotocol/server` and `zod` (v4) plus `tsx` to run TypeScript directly.

```bash
npm install @modelcontextprotocol/server zod
npm install -D tsx
```

If you are maintaining an older v1 project using `@modelcontextprotocol/sdk`, check the official v2 upgrade guide before switching imports.

## 2. Register a typed tool on McpServer

Save the following server as `server.ts`. Define `inputSchema` with `zod/v4` (or any Standard Schema library) so `McpServer` validates inputs and publishes JSON Schema to connected hosts.

```typescript
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

const server = new McpServer({
  name: 'policy-server',
  version: '1.0.0',
});

server.registerTool(
  'refund_days',
  {
    description: 'Return the refund window in days for a subscription plan',
    inputSchema: z.object({
      plan: z.enum(['monthly', 'annual']),
    }),
  },
  async ({ plan }) => {
    const days = plan === 'monthly' ? 14 : 30;
    return {
      content: [{ type: 'text', text: `${plan} plan refund window: ${days} days.` }],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

Notice that error logging uses `console.error`, keeping `stdout` clean for JSON-RPC messages on the stdio transport.

## 3. Run locally and add HTTP middleware when needed

Run the stdio server with `npx tsx server.ts` or connect an MCP host or inspector client to that command.

```bash
npx tsx server.ts
```

For remote Streamable HTTP deployments, install one of the official runtime adapters such as `@modelcontextprotocol/node`, `@modelcontextprotocol/express`, `@modelcontextprotocol/fastify`, or `@modelcontextprotocol/hono`. Those adapters include Host header validation defaults for safer HTTP hosting.

## 4. Verify v2 package boundaries before deployment

| Package | Role | When to install |
|---|---|---|
| `@modelcontextprotocol/server` | Core MCP server, stdio, Streamable HTTP | Every TypeScript MCP server |
| `@modelcontextprotocol/client` | Core MCP client and OAuth helpers | Apps or agents consuming MCP servers |
| `@modelcontextprotocol/node` | Node.js `IncomingMessage` / `ServerResponse` adapter | Custom Node HTTP Streamable servers |
| `@modelcontextprotocol/express` / `fastify` / `hono` | Framework adapters with Host validation | Mounting MCP inside an existing web app |

Study the protocol internals in the [MCP fundamentals lesson](/learn/tools-and-protocols/mcp-fundamentals), the [building an MCP server lesson](/learn/tools-and-protocols/building-an-mcp-server), and the [MCP transports lesson](/learn/tools-and-protocols/mcp-transports).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| v2 split packages `@modelcontextprotocol/server` and `@modelcontextprotocol/client` | `modelcontextprotocol/typescript-sdk` README | v2 (`main`, 2026-07-28 spec) | 2026-12-18 | Documented only |
| `McpServer`, `StdioServerTransport`, `server.registerTool()`, `zod/v4` | `modelcontextprotocol/typescript-sdk` README | v2 (`main`) | 2026-12-18 | Documented only |
| Node.js, Bun, Deno support and Standard Schema compatibility | `modelcontextprotocol/typescript-sdk` README | v2 (`main`) | 2026-12-18 | Documented only |
| Optional middleware adapters (`node`, `express`, `fastify`, `hono`) | `modelcontextprotocol/typescript-sdk` README | v2 (`main`) | 2026-12-18 | Documented only |

{{faq}}
