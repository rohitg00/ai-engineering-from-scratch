---
slug: how-to-use-e2b
type: guide
group: start
title: "How to Use E2B Sandboxes for AI Agent Code Execution"
description: "Install e2b-code-interpreter in Python, create an isolated cloud microVM sandbox, run untrusted LLM-generated code, and clean up safely."
updated: 2026-12-18
lessons:
  - phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust
  - phases/14-agent-engineering/29-production-runtimes
  - phases/14-agent-engineering/06-tool-use-and-function-calling
sources:
  - https://docs.e2b.dev/quickstart
  - https://github.com/e2b-dev/code-interpreter
faq:
  - q: "Why should I run LLM-generated code inside E2B instead of Python exec()?"
    a: "exec() shares your host filesystem, network, and environment secrets with untrusted model output. E2B isolates each session inside a short-lived cloud microVM."
  - q: "Does E2B keep Python variables alive across multiple run_code() calls?"
    a: "Yes. Within one Sandbox instance, E2B runs a stateful Jupyter kernel so variables, imports, and files created in one run_code() call remain available to the next."
  - q: "How do I prevent runaway sandbox costs?"
    a: "Always open sandboxes with a context manager (with Sandbox.create() as sbx:) or call sbx.kill() in a finally block, and set an explicit timeout in seconds."
  - q: "When should I use E2B instead of a local Docker container?"
    a: "Use E2B when you need fast-booting cloud microVM isolation for untrusted multi-tenant agent code without operating a container fleet yourself."
---

Use E2B when your AI agent runs untrusted LLM-generated Python or shell commands inside an isolated cloud microVM instead of your application host. Never pass model-generated code to local `exec()` or `subprocess` on a production server.

## 1. Install the E2B Code Interpreter SDK

Install `e2b-code-interpreter` in Python (or `@e2b/code-interpreter` in Node.js). Export `E2B_API_KEY` in your shell before running the script.

```bash
pip install e2b-code-interpreter
```

Keep `E2B_API_KEY` on your orchestrator host only. Do not inject host secrets into the sandbox environment unless the sandboxed task strictly needs a scoped token.

## 2. Create a sandbox and run code inside a context manager

Use `with Sandbox.create(timeout=60) as sbx:` so the microVM terminates automatically when the block exits, even if user code raises an error.

```python
from e2b_code_interpreter import Sandbox

with Sandbox.create(timeout=60) as sbx:
    execution = sbx.run_code("total = sum(range(1, 101))\ntotal")
    print("Result:", execution.text)
    print("Stdout:", execution.logs.stdout)
    if execution.error:
        print("Error:", execution.error.name, execution.error.value)
```

Because E2B keeps a stateful interpreter inside the sandbox, a second `sbx.run_code("total * 2")` call inside the same `with` block reads `total` without re-running the first snippet.

## 3. Read files and artifacts back safely

Upload input CSVs or scripts with `sbx.files.write()` and read generated outputs with `sbx.files.read()`.

```python
from e2b_code_interpreter import Sandbox

with Sandbox.create(timeout=60) as sbx:
    sbx.files.write("/tmp/numbers.txt", "10\n20\n30\n")
    execution = sbx.run_code(
        "vals = [int(x) for x in open('/tmp/numbers.txt')]\n"
        "open('/tmp/sum.txt', 'w').write(str(sum(vals)))"
    )
    if execution.error:
        raise RuntimeError(f"{execution.error.name}: {execution.error.value}")
    print("Output file:", sbx.files.read("/tmp/sum.txt"))
```

Validate or size-limit any files you read back from the sandbox before passing them into an LLM prompt or serving them to users.

## 4. Set security and cost guardrails

| Guardrail | Setting | Why it matters |
|---|---|---|
| Hard lifetime cap | `Sandbox.create(timeout=60)` | Stops abandoned sandboxes from billing indefinitely |
| Clean teardown | Always use `with Sandbox.create() as sbx:` | Terminates the microVM immediately after the turn |
| Outbound egress | Pass `allow_internet_access=False` for sensitive files | Blocks outbound network exfiltration (still inspect returned files and stdout) |
| Secret isolation | Never copy host `.env` into the sandbox | Prevents prompt injection from exfiltrating API keys |
| Output truncation | Cap `stdout` and `stderr` length before returning to the LLM | Stops infinite print loops from overflowing context |

Study agent sandboxing in the [skill permissions and sandboxes lesson](/learn/tools-and-protocols/skill-permissions-sandboxes-and-trust) and the [production runtimes lesson](/learn/agent-engineering/production-runtimes).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install e2b-code-interpreter` and `npm i @e2b/code-interpreter` | `e2b-dev/code-interpreter` README | Current docs | 2026-12-18 | Documented only |
| `Sandbox.create()`, `sbx.run_code()`, `execution.text`, `execution.logs` | E2B Quickstart | Current docs | 2026-12-18 | Documented only |
| `sbx.files.write()` and `sbx.files.read()` file I/O API | E2B Quickstart | Current docs | 2026-12-18 | Documented only |
| `E2B_API_KEY` env var and sandbox lifecycle / timeout controls | E2B Quickstart | Current docs | 2026-12-18 | Documented only |

{{faq}}
