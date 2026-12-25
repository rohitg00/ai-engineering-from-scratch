---
slug: vercel-ai-sdk-vs-langchain-js
type: comparison
group: concepts
title: "Vercel AI SDK vs LangChain.js"
description: "Compare Vercel AI SDK and LangChain.js for the same job: classify a synthetic ticket from Node. See the code, deployment tradeoffs and switching costs."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/17-agent-framework-tradeoffs
  - phases/13-tools-and-protocols/01-the-tool-interface
sources:
  - https://ai-sdk.dev/providers/ai-sdk-providers/openai
  - https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-text
  - https://docs.langchain.com/oss/javascript/integrations/chat/openai
  - https://docs.langchain.com/oss/javascript/langchain/messages
  - https://developers.openai.com/api/docs/models/gpt-5.4-mini
faq:
  - q: "Must I deploy to Vercel to use AI SDK Core?"
    a: "No. These examples run in Node and use provider credentials directly. Hosting, gateways, and tracing are separate decisions."
---

Choose Vercel AI SDK if a TypeScript UI needs SDK-native message streaming and React chat helpers. Choose LangChain.js if you want a JavaScript application centered on its retriever, tool and agent integrations. Switching probably isn't worth it if the current server adapter already streams correctly and your app does not need the other SDK’s integrations.

## Do the same job: classify a synthetic ticket from Node

Set `OPENAI_API_KEY`. Use this input at the top of either example:

```javascript
const prompt = 'Return only billing or technical: I was charged twice.';
```

### Vercel AI SDK

Install `ai` and `@ai-sdk/openai` with npm.

```javascript
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';

const result = await generateText({ model: openai.chat('gpt-5.4-mini'), prompt });
console.log(result.text);
```

### LangChain.js

Install `@langchain/openai` and `@langchain/core` with npm.

```javascript
import { ChatOpenAI } from '@langchain/openai';

const model = new ChatOpenAI({ model: 'gpt-5.4-mini', useResponsesApi: false });
const result = await model.invoke(prompt);
console.log(result.text);
```

Expect `billing`. Use a supported Node version and run either combined snippet as an `.mjs` file. Both intentionally use Chat Completions here; neither example exercises a browser stream. The examples were checked against documentation, not run with account credentials.

## What changes the decision?

| Decision | Vercel AI SDK | LangChain.js |
| --- | --- | --- |
| UI integration | [useChat](https://ai-sdk.dev/docs/reference/ai-sdk-ui/use-chat) manages chat UI state and streams through a transport. | [Streaming](https://docs.langchain.com/oss/javascript/langchain/streaming) exposes agent updates and messages; the client must consume the selected stream format. |
| Generation result | generateText exposes a text string on the result. | ChatOpenAI returns a message object, which has a text accessor. |
| Deploying the examples | A local run does not require Vercel hosting or AI Gateway. | A local run does not require LangSmith or a hosted agent deployment. |

## Price for the same monthly workload

Assume one team runs 10,000 jobs a month and each implementation generates 20 million uncached input tokens and 5 million billed output tokens across all model calls. At [GPT-5.4 mini standard rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini), both are **20 × $0.75 + 5 × $4.50 = $37.50** in USD inference. Neither local example requires a paid framework seat or hosted orchestration plan. Hosting and any optional tracing, persistence or tools are outside this estimate. Compare actual tokens after replay; prompt wrappers, tool loops and retrieval can change volume.

## What switching involves

Separate front-end message storage from provider request code. Map tool-call IDs, partial text and disconnects between the two stream formats before replacing production handlers. Keep provider credentials server-side.

## Research and verification

Prepared by AI Engineering From Scratch. The evidence below distinguishes documentation from live tests.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Provider factory and Chat Completions | [Official reference](https://ai-sdk.dev/providers/ai-sdk-providers/openai) | AI SDK OpenAI provider | 2026-12-18 | Documented only |
| Programmatic generation | [Official reference](https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-text) | AI SDK Core | 2026-12-18 | Documented only |
| ChatOpenAI construction | [Official reference](https://docs.langchain.com/oss/javascript/integrations/chat/openai) | LangChain.js | 2026-12-18 | Documented only |
| AIMessage text accessor | [Official reference](https://docs.langchain.com/oss/javascript/langchain/messages) | LangChain.js | 2026-12-18 | Documented only |
| OpenAI model and standard inference rates | [Official reference](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | GPT-5.4 mini | 2026-12-18 | Documented only |

{{faq}}
