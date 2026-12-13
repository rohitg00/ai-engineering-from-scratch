---
slug: how-to-build-an-ai-agent
type: guide
title: "How to Build an AI Agent from Scratch in Python"
description: "Build an AI agent in 10 steps: the loop, tools, a real model, memory, safety, evals and a harness. Each step names a free lesson and its time."
phrase: "how to build an ai agent"
searches: 3600
difficulty: 36
searches_date: 2026-12-04
searches_source: "DataForSEO Labs keyword_overview (US, en), pulled 2026-12-04; data last updated 2026-11-21"
updated: 2026-12-04
lessons:
  - phases/14-agent-engineering/12-anthropic-workflow-patterns
  - phases/14-agent-engineering/01-the-agent-loop
  - phases/13-tools-and-protocols/01-the-tool-interface
  - phases/13-tools-and-protocols/05-tool-schema-design
  - phases/14-agent-engineering/06-tool-use-and-function-calling
  - phases/13-tools-and-protocols/02-function-calling-deep-dive
  - phases/14-agent-engineering/07-memory-virtual-context-memgpt
  - phases/14-agent-engineering/26-failure-modes-agentic
  - phases/14-agent-engineering/27-prompt-injection-defense
  - phases/14-agent-engineering/30-eval-driven-agent-development
  - phases/14-agent-engineering/23-otel-genai-conventions
  - phases/14-agent-engineering/38-verification-gates
  - phases/19-capstone-projects/20-agent-harness-loop-contract
  - phases/19-capstone-projects/29-end-to-end-coding-task-demo
  - phases/14-agent-engineering/28-orchestration-patterns
  - phases/13-tools-and-protocols/07-building-an-mcp-server
  - phases/14-agent-engineering/13-langgraph-stateful-graphs
sources: []
faq:
  - q: "What is an AI agent, in one sentence?"
    a: "An AI agent is a program that runs a language model in a loop: the model chooses a tool to call, the program runs it and returns the result, and this repeats until the model gives a final answer or a budget runs out. Everything else is scaffolding around that loop."
  - q: "Do I need a framework to build an AI agent?"
    a: "No. The core loop is about a dozen lines of Python with no dependencies, as the code on this page shows. Frameworks add things around the loop, such as checkpointing, tracing and role templates. Build the loop by hand once so you know what a framework is doing for you."
  - q: "Which language should I use to build an AI agent?"
    a: "Python is the common choice and the one this guide uses, because model SDKs and examples are plentiful. TypeScript works equally well and several of the linked lessons ship both. The loop itself is language-neutral: a list of messages, a table of tools and a for loop with a cap."
  - q: "How long does it take to build an AI agent?"
    a: "The minimal agent on this page takes minutes to run and modify. The fourteen lessons named in the ten steps state about 15 hours of study time in total, 910 minutes by their own estimates. A production agent takes longer, mostly in evaluation, safety and operations, not in the loop."
  - q: "What is the hardest part of building an agent?"
    a: "Reliability across many steps. Errors compound: a model that is right 99% of the time on each step, independently of the others, finishes a 70-step task correctly only about half the time. The work is in tool design, treating tool output as untrusted, measuring whole runs, and refusing to let the agent mark its own work done."
---

To build an AI agent, write a loop that sends the conversation to a language model, runs the tool the model asks for, appends the result, and repeats until the model answers or a turn limit is reached. Then add, in order: well-described tools, a real model, memory, safety checks, evaluation and a harness.

Each step below names the free lesson that teaches it. This guide is written by the maintainers of AI Engineering from Scratch, and the lessons it links are ours. Times are the estimates stated on each lesson; this guide adds none of its own.

## The whole agent in one file

This runs offline with the Python standard library. The model is a scripted stand-in so you can see the loop work before spending anything on an API.

```python
import ast
import json
import operator

NOTES = {"q3-revenue": "Q3 revenue was 1200 thousand dollars.", "q2-revenue": "Q2 revenue was 1000 thousand dollars."}
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}


def read_note(name):
    return NOTES[name]


def evaluate(node):
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        value = node.value
    elif isinstance(node, ast.BinOp) and type(node.op) in OPS:
        value = OPS[type(node.op)](evaluate(node.left), evaluate(node.right))
    elif isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        value = -evaluate(node.operand)
    else:
        raise ValueError("only numbers, + - * / and parentheses are allowed")
    if abs(value) > 1e12:
        raise ValueError("number is too large")
    return value


def calculator(expression):
    if len(expression) > 100:
        raise ValueError("expression is too long")
    return str(evaluate(ast.parse(expression, mode="eval").body))


TOOLS = {
    "read_note": {"run": read_note, "description": "Read a note by name", "parameters": {"name": "string"}},
    "calculator": {"run": calculator, "description": "Evaluate arithmetic", "parameters": {"expression": "string"}},
}


def scripted_model(messages):
    step = sum(1 for message in messages if message["role"] == "tool")
    plan = [
        {"tool": "read_note", "arguments": {"name": "q3-revenue"}},
        {"tool": "read_note", "arguments": {"name": "q2"}},
        {"tool": "read_note", "arguments": {"name": "q2-revenue"}},
        {"tool": "calculator", "arguments": {"expression": "(1200 - 1000) / 1000 * 100"}},
    ]
    if step < len(plan):
        return plan[step]
    return {"final": f"Revenue grew {messages[-1]['content']}% from Q2 to Q3."}


def run_agent(goal, model, max_turns=8):
    messages = [{"role": "user", "content": goal}]
    for turn in range(max_turns):
        reply = model(messages)
        if "final" in reply:
            return reply["final"], messages
        messages.append({"role": "assistant", "content": json.dumps(reply)})
        try:
            result = TOOLS[reply["tool"]]["run"](**reply["arguments"])
        except Exception as error:
            result = f"error: {type(error).__name__}: {error}"
        messages.append({"role": "tool", "content": result})
    return "stopped: turn budget used up", messages


answer, trace = run_agent("How much did revenue grow from Q2 to Q3?", scripted_model)
for message in trace:
    print(f"{message['role']:>9}: {message['content']}")
print(f"    final: {answer}")
```

```text
     user: How much did revenue grow from Q2 to Q3?
assistant: {"tool": "read_note", "arguments": {"name": "q3-revenue"}}
     tool: Q3 revenue was 1200 thousand dollars.
assistant: {"tool": "read_note", "arguments": {"name": "q2"}}
     tool: error: KeyError: 'q2'
assistant: {"tool": "read_note", "arguments": {"name": "q2-revenue"}}
     tool: Q2 revenue was 1000 thousand dollars.
assistant: {"tool": "calculator", "arguments": {"expression": "(1200 - 1000) / 1000 * 100"}}
     tool: 20.0
    final: Revenue grew 20.0% from Q2 to Q3.
```

Notice the fifth line of the trace. The second tool call failed, and the failure went back to the model as an observation instead of crashing the program. That one `try` block is what lets an agent recover.

The calculator parses the arithmetic itself and never calls `eval`: it accepts numbers, `+ - * /` and parentheses, rejects `**`, caps the expression at 100 characters and stops when a number passes `1e12`.

To make it a real agent, replace `scripted_model` with a function that sends `messages` and the tool descriptions to a model API and returns the tool call it chooses. `run_agent` does not change.

## The steps

1. **Check that you need an agent.** If you can list the steps in advance, write a workflow: a fixed chain of model calls. Use an agent only when the next step depends on what the last one returned. Lesson: [Anthropic's Workflow Patterns: Simple Over Complex](/learn/agent-engineering/anthropic-workflow-patterns) (~60 minutes).

2. **Write the loop.** Five parts: a message list that grows, a tool registry, a stop condition, a turn budget and a formatter that turns every tool result, including errors, into text the model can read. Lesson: [The Agent Loop: Observe, Think, Act](/learn/agent-engineering/the-agent-loop) (~60 minutes).

3. **Design the tools.** Give each tool a clear name, a description that says when to use it, and typed parameters. Split tools into read-only ones and consequential ones that change state, spend money or touch user data, which need a gate. A read-only label is not enough to call a tool freely: a read can expose private records or send query text to an outside system, so check authorization and where the data goes first. Lessons: [The Tool Interface](/learn/tools-and-protocols/the-tool-interface) (~45 minutes), [Tool Schema Design](/learn/tools-and-protocols/tool-schema-design) (~45 minutes) and [Tool Use and Function Calling](/learn/agent-engineering/tool-use-and-function-calling) (~60 minutes).

4. **Connect a real model.** Providers share the same loop but differ in field names and in how tool calls and results are matched. Learn the differences once so your agent is not tied to one provider. Lesson: [Function Calling Deep Dive: OpenAI, Anthropic, Gemini](/learn/tools-and-protocols/function-calling-deep-dive) (~75 minutes).

5. **Add memory.** The context window is finite and a long run is not. Keep the working context small and page older material in and out of an external store. Lesson: [Agent Memory: Virtual Context and Memory Paging](/learn/agent-engineering/memory-virtual-context-memgpt) (~75 minutes).

6. **Plan for failure and attack.** Agents invent actions, drift from the goal, cascade one error into many and misuse tools. Text the agent retrieves can also carry instructions planted by someone else; treat all retrieved content as untrusted. Lessons: [Failure Modes: Why Agents Break](/learn/agent-engineering/failure-modes-agentic) (~60 minutes) and [Prompt Injection and the PVE Defense](/learn/agent-engineering/prompt-injection-defense) (~75 minutes).

7. **Evaluate and trace.** Write a small set of tasks with known good outcomes before you tune anything, and re-run it after every change. Record each model call and tool call as a trace so you can find the step where a run went wrong. Lessons: [Eval-Driven Agent Development](/learn/agent-engineering/eval-driven-agent-development) (~60 minutes) and [OpenTelemetry GenAI Semantic Conventions](/learn/agent-engineering/otel-genai-conventions) (~60 minutes).

8. **Add a verification gate.** The agent does not decide that it is finished. A separate check, such as tests passing or a rule report coming back clean, decides. Lesson: [Verification Gates](/learn/agent-engineering/verification-gates) (~55 minutes).

9. **Wrap it in a harness.** Turn the loop into a state machine with named states, hooks before and after each tool call, and budgets for turns, tool calls and wall-clock time. After this, changing the model or a policy is a registration call, not a rewrite. Lesson: [Agent Harness Loop Contract](/learn/capstone-projects/agent-harness-loop-contract) (~90 minutes).

10. **Run it on a real task.** Put the harness, a sandbox, the gates, the eval set and the traces together and have the agent fix a small bug in a multi-file project. Lesson: [End-to-End Coding Agent on the Harness](/learn/capstone-projects/end-to-end-coding-task-demo) (~90 minutes).

The fourteen lessons above state 910 minutes in total, about 15 hours. Steps 1 to 4 give you a working agent; steps 5 to 10 make it one you can trust.

## Common mistakes

- **Starting with a framework.** You will not know which problems are yours and which are the framework's. Write the loop first.
- **No turn budget.** A loop without a cap runs, and bills, until someone notices.
- **Crashing on tool errors.** Return the error to the model as an observation. It can often fix its own call.
- **Vague tool descriptions.** The model picks tools by reading their names and descriptions. Ambiguity there shows up as wrong calls.
- **Too many tools.** Every description takes context and adds a way to choose wrongly. Start with the few the task needs.
- **Obeying retrieved text.** A web page or file is data. Only the user's instructions are instructions.
- **Judging by one good demo.** Run the eval set. A single success says little about a system whose errors compound over steps.
- **Letting the agent grade itself.** "Done" should come from a check outside the model.

{{faq}}

## Where to go next

- For orchestrating several agents, see [Orchestration Patterns: Supervisor, Swarm, Hierarchical](/learn/agent-engineering/orchestration-patterns).
- To give your agent tools through a standard protocol, see [Building an MCP Server](/learn/tools-and-protocols/building-an-mcp-server).
- To compare graph-based frameworks once the loop is clear, see [Stateful Graph Orchestration](/learn/agent-engineering/langgraph-stateful-graphs).
