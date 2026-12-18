---
slug: how-to-use-mcp-python-sdk
type: guide
group: start
title: "How to Use the MCP Python SDK to Build a Server"
description: "Install the official MCP Python SDK v2, define tools and resources with MCPServer and type hints, and test locally with mcp dev."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/06-mcp-fundamentals
  - phases/13-tools-and-protocols/07-building-an-mcp-server
  - phases/13-tools-and-protocols/09-mcp-transports
sources:
  - https://py.sdk.modelcontextprotocol.io/
  - https://github.com/modelcontextprotocol/python-sdk
faq:
  - q: "Which Python version does the MCP Python SDK v2 require?"
    a: "The official MCP Python SDK v2 documentation requires Python 3.11 or newer."
  - q: "Do I need to write JSON Schema by hand for each tool?"
    a: "No. The SDK derives each tool's input schema from Python type hints and its description from the function docstring."
  - q: "Which transports does the MCP Python SDK support?"
    a: "The official docs list stdio, Streamable HTTP, and SSE transports for connecting servers and clients."
  - q: "Why does uv run mcp dev need Node.js on PATH?"
    a: "mcp dev launches the MCP Inspector web UI, which is a Node.js app invoked through npx."
---

Use the official MCP Python SDK to expose Python functions, data, and prompts to any MCP host without writing JSON-RPC or schema code. If you only need a fixed single-app HTTP endpoint without dynamic tool discovery, compare [MCP vs API](/compare/mcp-vs-api) first.

## 1. Install the SDK with the CLI extra

Make sure you have Python 3.11 or newer. In an empty folder without `pyproject.toml`, run `uv init` first, then install `mcp[cli]` for `mcp dev`, `mcp run`, and `mcp install`.

```bash
uv add "mcp[cli]"
```

You can also install with `pip install "mcp[cli]"`, or omit `[cli]` in production images that only run the server library.

## 2. Write a server with MCPServer

In MCP Python SDK v2, create an `MCPServer` instance and decorate typed Python functions with `@mcp.tool()` and `@mcp.resource()`. Save this file as `server.py`.

```python
from mcp.server import MCPServer

mcp = MCPServer("PolicyDemo")

@mcp.tool()
def refund_days(plan: str) -> int:
    """Return the refund window in days for a subscription plan."""
    windows = {"monthly": 14, "annual": 30}
    if plan not in windows:
        raise ValueError("unknown plan")
    return windows[plan]

@mcp.resource("policy://{plan}")
def read_policy(plan: str) -> str:
    """Return the policy text for a subscription plan."""
    return f"{plan} plan refund window: {refund_days(plan)} days."
```

The SDK reads `plan: str` and the docstring to build the tool schema that MCP clients display and validate.

## 3. Launch the server with MCP Inspector

Run `mcp dev` to start your server and open the interactive [MCP Inspector](/how-to/use-mcp-inspector) in your browser. Ensure `uv` and `npx` are on your `PATH`, or run `mcp dev server.py` directly inside your `pip` virtual environment.

```bash
uv run mcp dev server.py
```

In the Inspector UI, open **Tools**, call `refund_days` with `plan="monthly"`, and confirm it returns `14`. Then open **Resources** and read `policy://monthly`.

## 4. Check protocol and transport basics before deployment

| Concern | What to verify | Why it matters |
|---|---|---|
| Stdio stdout hygiene | Never print debug logs to `stdout` | Stdio transport carries JSON-RPC frames on `stdout` |
| Input validation | Reject unexpected arguments with clear errors | Models recover when tool errors explain the fix |
| Transport choice | Use `stdio` locally, Streamable HTTP remotely | Matches standard MCP host deployment |
| SDK version | v2 uses `MCPServer` (`mcp.server`) | v1 tutorials used earlier class names |

Study every JSON-RPC message in the [MCP fundamentals lesson](/learn/tools-and-protocols/mcp-fundamentals), the [building an MCP server lesson](/learn/tools-and-protocols/building-an-mcp-server), and the [MCP transports lesson](/learn/tools-and-protocols/mcp-transports).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| Python 3.11+ requirement and `uv add "mcp[cli]"` / `pip install` | MCP Python SDK docs | v2 stable | 2026-12-18 | Documented only |
| `from mcp.server import MCPServer`, `@mcp.tool()`, `@mcp.resource()` | MCP Python SDK docs | v2 stable | 2026-12-18 | Documented only |
| `uv run mcp dev server.py` opens MCP Inspector via `npx` | MCP Python SDK docs | v2 stable | 2026-12-18 | Documented only |
| Supported transports: stdio, Streamable HTTP, SSE | `modelcontextprotocol/python-sdk` README | v2 stable | 2026-12-18 | Documented only |

{{faq}}
