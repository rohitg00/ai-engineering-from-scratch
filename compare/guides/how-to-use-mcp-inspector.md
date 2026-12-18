---
slug: how-to-use-mcp-inspector
type: guide
group: evaluation
title: "How to Use MCP Inspector to Test MCP Servers"
description: "Run @modelcontextprotocol/inspector in web, TUI, or CLI mode to probe initialize, list tools, call tools in CI and verify MCP servers."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/07-building-an-mcp-server
  - phases/13-tools-and-protocols/08-building-an-mcp-client
  - phases/13-tools-and-protocols/31-mcp-conformance-versioning-and-operations
sources:
  - https://modelcontextprotocol.io/docs/draft/tools/inspector
  - https://modelcontextprotocol.io/docs/draft/tools/inspector/cli
faq:
  - q: "Which Node.js version does MCP Inspector require?"
    a: "The official MCP Inspector docs list Node.js 22.23.4+, 24.22.1+, or 26.12.1+ and run it directly via npx with no separate install."
  - q: "Can I run MCP Inspector in CI pipelines without a browser?"
    a: "Yes. Pass --cli to run a single request such as --method tools/list or --method tools/call, print machine-readable output, and exit."
  - q: "How do I stop MCP Inspector from hanging on OAuth in CI?"
    a: "Pass --stored-auth-only so the CLI never starts interactive browser OAuth and fails immediately with auth_required if no valid token exists."
  - q: "What is the difference between --web, --cli, and --tui?"
    a: "--web opens the browser UI (default), --cli runs one scriptable request and exits, and --tui opens an interactive terminal UI. Pass at most one mode flag."
---

Use MCP Inspector to test, debug, and verify any MCP server before connecting it to an AI coding agent or production host. It provides a browser UI for interactive exploration, a terminal UI, and a scriptable CLI mode for CI checks.

## 1. Launch the web Inspector against a local server

Run `@modelcontextprotocol/inspector` directly with `npx`. Pass your local stdio server command after the package name, or launch with no target and add servers in the UI.

```bash
npx @modelcontextprotocol/inspector node path/to/server/index.js
```

The launcher prints a local URL containing a per-launch API token and opens your browser. Set `MCP_AUTO_OPEN_ENABLED=false` if you prefer to open the URL yourself.

## 2. Inspect capabilities and call tools from the CLI

Use `--cli` when you want a deterministic check in a shell script or CI job. Each CLI run connects, runs one `--method`, prints the result, and exits.

```bash
npx @modelcontextprotocol/inspector --cli node path/to/server/index.js \
  --method initialize

npx @modelcontextprotocol/inspector --cli node path/to/server/index.js \
  --method tools/list --strict
```

`initialize` prints `serverInfo`, `protocolVersion`, `capabilities`, and `instructions`. Adding `--strict` on `tools/list` turns its schema portability check into a blocking CI check.

## 3. Invoke a remote Streamable HTTP tool and parse JSON

Point `--cli` at a remote HTTP server with `--transport http`, call a specific tool with `--tool-name` and `--tool-arg`, and pipe `--format json` into `jq`.

```bash
set -o pipefail
npx @modelcontextprotocol/inspector --cli https://api.example.com/mcp \
  --transport http \
  --method tools/call \
  --tool-name get_weather \
  --tool-arg city=Boston \
  --format json | jq .result
```

Setting `set -o pipefail` ensures a failing Inspector exit code is never hidden by `jq` in CI. For headless OAuth servers in CI, add `--stored-auth-only` so missing credentials fail immediately with `auth_required` instead of waiting on a localhost browser callback.

## 4. Pick the right Inspector mode for each job

| Mode | Command | Best for |
|---|---|---|
| Web UI (default) | `npx @modelcontextprotocol/inspector ...` | Interactive form testing of tools, resources, and prompts |
| CLI | `npx @modelcontextprotocol/inspector --cli ...` | CI checks, shell pipelines, and agent verification |
| TUI | `npx @modelcontextprotocol/inspector --tui ...` | Interactive debugging over SSH or without a browser |

If you are building a Python server first, start with [how to use the MCP Python SDK](/how-to/use-mcp-python-sdk) and its `mcp dev` command. Learn how clients and conformance checks work in the [building an MCP client lesson](/learn/tools-and-protocols/building-an-mcp-client) and the [MCP conformance and operations lesson](/learn/tools-and-protocols/mcp-conformance-versioning-and-operations).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| Web, CLI, and TUI modes behind `@modelcontextprotocol/inspector` | MCP Inspector docs | Current docs | 2026-12-18 | Documented only |
| Node.js 22.23.4+, 24.22.1+, or 26.12.1+ requirement and `MCP_AUTO_OPEN_ENABLED` | MCP Inspector docs | Current docs | 2026-12-18 | Documented only |
| CLI methods `initialize`, `tools/list --strict`, `tools/call --tool-name --tool-arg` | MCP Inspector CLI docs | Current docs | 2026-12-18 | Documented only |
| `--stored-auth-only` and `--use-stored-auth` non-interactive OAuth flags | MCP Inspector CLI docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
