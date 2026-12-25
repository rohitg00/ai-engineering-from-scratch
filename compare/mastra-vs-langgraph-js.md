---
slug: mastra-vs-langgraph-js
type: comparison
group: concepts
title: "Mastra vs LangGraph.js"
description: "Compare Mastra and LangGraph.js on the same job: route a ticket through two local steps. Review setup, costs, tradeoffs and switching."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/11-llm-engineering/03-structured-outputs
sources:
  - https://mastra.ai/docs/workflows/overview
  - https://mastra.ai/reference/workflows/workflow-methods/create-run
  - https://mastra.ai/reference/workflows/run-methods/start
  - https://docs.langchain.com/oss/javascript/langgraph/quickstart
  - https://docs.langchain.com/oss/javascript/langgraph/persistence
faq:
  - q: "Why no model call in the example?"
    a: "The choice is about workflow behavior, so a deterministic rule makes it easier to compare without model variance."
---

Choose Mastra if a TypeScript team wants schema-checked workflow steps in the same SDK as its agent stack. Choose LangGraph.js if an explicit graph and checkpoint-backed state are the main requirements. Switching probably isn't worth it if the path is linear and your current runtime already handles retries.

## Do the same job: route a ticket through two local steps

Prepend the shared input to either recipe:

```javascript
const input = { ticket: "I was charged twice." };
```

### Mastra

Install `@mastra/core` and `zod`. Run as an ES module on a supported Node version.

```javascript
import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";

const ticket = z.object({ ticket: z.string() });
const route = z.object({ route: z.string() });
const queue = z.object({ queue: z.string() });
const classify = createStep({
  id: "classify", inputSchema: ticket, outputSchema: route,
  execute: async ({ inputData }) => ({
    route: inputData.ticket.toLowerCase().includes("charged") ? "billing" : "technical",
  }),
});
const assign = createStep({
  id: "assign", inputSchema: route, outputSchema: queue,
  execute: async ({ inputData }) => ({ queue: "support-" + inputData.route }),
});
const workflow = createWorkflow({
  id: "triage", inputSchema: ticket, outputSchema: queue,
}).then(classify).then(assign).commit();
const run = await workflow.createRun();
const result = await run.start({ inputData: input });
if (result.status !== "success") throw new Error(result.status);
console.log(result.result.queue);
```

### LangGraph.js

Install `@langchain/langgraph`, `@langchain/core` and Zod 4. Run as an ES module.

```javascript
import { StateGraph, StateSchema, START, END } from "@langchain/langgraph";
import { z } from "zod/v4";

const State = new StateSchema({
  ticket: z.string(), route: z.string().optional(), queue: z.string().optional(),
});
const graph = new StateGraph(State)
  .addNode("classify", (state) => ({
    route: state.ticket.toLowerCase().includes("charged") ? "billing" : "technical",
  }))
  .addNode("assign", (state) => ({ queue: "support-" + state.route }))
  .addEdge(START, "classify").addEdge("classify", "assign").addEdge("assign", END)
  .compile();
console.log((await graph.invoke(input)).queue);
```

Both should print `support-billing`. The local rule isolates orchestration: neither depends on model behavior or API credentials.

## What changes the decision?

| Decision | Mastra | LangGraph.js |
| --- | --- | --- |
| Unit of composition | Steps define input and output schemas; .then connects the selected steps. | Nodes read shared state and return updates; edges define transition order. |
| Run state | A workflow run returns a result or other run status; configure storage for real recovery needs. | Compile with a checkpointer for durable state and pass a thread ID when required. |
| Local use | No hosted SDK plan for the example. | No hosted LangGraph deployment required for the example. |

## Price for the same monthly workload

One team, 10,000 executions a month, on the same existing host. Both examples make **$0 in paid inference API calls** because they run locally. Compare compute separately: for example, at an assumed $0.10 per host-hour, 10 measured host-hours would cost $1 for either path. Measure each independently before pricing a rollout; the hours and rate are scenario inputs, not vendor quotes.

## What switching involves

Keep the classification and assignment functions. Convert step output into state updates or vice versa, and replay failure after classification to verify the retry boundary. Rebuild checkpoints rather than assuming they transfer.

## Research and verification

Prepared by AI Engineering From Scratch. The examples use the documented interfaces; live performance was not measured.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Step schemas and graph construction | [Official reference](https://mastra.ai/docs/workflows/overview) | Mastra OSS | 2026-12-18 | Documented only |
| Workflow run construction | [Official reference](https://mastra.ai/reference/workflows/workflow-methods/create-run) | Mastra OSS | 2026-12-18 | Documented only |
| Workflow start and result | [Official reference](https://mastra.ai/reference/workflows/run-methods/start) | Mastra OSS | 2026-12-18 | Documented only |
| StateSchema, nodes and edges | [Official reference](https://docs.langchain.com/oss/javascript/langgraph/quickstart) | LangGraph.js OSS | 2026-12-18 | Documented only |
| Checkpointing | [Official reference](https://docs.langchain.com/oss/javascript/langgraph/persistence) | LangGraph.js OSS | 2026-12-18 | Documented only |

{{faq}}
