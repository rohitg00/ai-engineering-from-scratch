---
slug: openai-realtime-api-vs-gemini-live-api
type: comparison
group: concepts
title: "OpenAI Realtime API vs Gemini Live API"
description: "Compare setup, costs and switching for this job: send one text turn and receive spoken audio over a server connection."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/27-finops-llms
sources:
  - https://developers.openai.com/api/docs/guides/realtime-conversations
  - https://developers.openai.com/api/docs/pricing
  - https://aistudio.google.com/api-reference/live/bidi-generate-content
  - https://ai.google.dev/gemini-api/docs/pricing
  - https://github.com/googleapis/python-genai#optional-using-environment-variables
faq:
  - q: "Can I reuse the same WebSocket event parser?"
    a: "No. The two server protocols define different events and audio envelopes."
---

Choose OpenAI Realtime if its event protocol and audio formats fit your existing voice stack. Choose Gemini Live if you want the Google Gen AI Live session and its binary audio stream. Switching probably isn't worth it if your current voice session handles interruption, reconnection and usage within budget.

## Do the same job: send one text turn and receive spoken audio over a server connection

Prepend this input to either example:

```python
prompt = "Say one short welcome sentence for a support line."
```

### OpenAI Realtime API

Install `openai[realtime]`; set `OPENAI_API_KEY`. This server-side WebSocket example writes raw PCM.

```python
import asyncio
import base64
import os
from pathlib import Path
from openai import AsyncOpenAI

async def main():
    audio = bytearray()
    async with AsyncOpenAI(api_key=os.environ["OPENAI_API_KEY"],
                           base_url="https://api.openai.com/v1",
                           websocket_base_url="wss://api.openai.com/v1") as client:
        async with client.realtime.connect(model="gpt-realtime-2.1-mini") as connection:
            await connection.session.update(session={"type": "realtime", "output_modalities": ["audio"]})
            await connection.conversation.item.create(item={
                "type": "message", "role": "user",
                "content": [{"type": "input_text", "text": prompt}],
            })
            await connection.response.create()
            async for event in connection:
                if event.type == "error":
                    raise RuntimeError(str(event.error))
                if event.type == "response.output_audio.delta":
                    audio.extend(base64.b64decode(event.delta))
                if event.type == "response.done":
                    if event.response.status != "completed":
                        raise RuntimeError(str(event.response.status))
                    break
    if not audio:
        raise RuntimeError("No audio returned")
    Path("welcome-openai.pcm").write_bytes(audio)

asyncio.run(asyncio.wait_for(main(), timeout=60))
```

### Gemini Live API

Install `google-genai`; set `GEMINI_API_KEY`. Use the Developer API Live endpoint.

```python
import os
from google import genai
from google.genai import types

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"], vertexai=False,
                      http_options=types.HttpOptions(
                          base_url="https://generativelanguage.googleapis.com", api_version="v1beta",
                      ))
import asyncio
from pathlib import Path

async def main():
    audio = bytearray()
    async with client.aio as async_client:
        async with async_client.live.connect(
            model="gemini-3.8-live", config=types.LiveConnectConfig(response_modalities=["AUDIO"]),
        ) as session:
            await session.send_realtime_input(text=prompt)
            async for message in session.receive():
                if message.data:
                    audio.extend(message.data)
    if not audio:
        raise RuntimeError("No audio returned")
    Path("welcome-gemini.pcm").write_bytes(audio)

asyncio.run(asyncio.wait_for(main(), timeout=60))
```

Expect a nonempty raw audio file on each route, not a transcript or WAV container. Listen to equivalent audio before comparing quality; the snippets do not test interruption.

## What changes the decision?

| Decision | OpenAI Realtime API | Gemini Live API |
| --- | --- | --- |
| Turn input | Create a user conversation item, then explicitly request a response. | Send a realtime text input to the open session. |
| Audio delivery | Accumulate base64 audio delta events until the response completes. | Read binary audio data across the turn; session.receive ends after the turn. |
| Browser integration | OpenAI recommends WebRTC for browser audio playback. | Use Live session authentication appropriate for the client; do not expose a long-lived server key. |

## Price for the same monthly workload

One month, 10,000 short mixed-media turns totaling 1 million uncached text input and 2 million billed audio output tokens. OpenAI Realtime 2.1 mini: **1 × $0.60 + 2 × $20 = $40.60**. Gemini 3.8 Live paid tier: **1 × $0.75 + 2 × $12 = $24.75**. These estimates exclude optional transcriptions, any separately metered text or thinking, and repeated session context. Check actual billable token categories; equal bytes or minutes do not imply equal tokens.

## What switching involves

Keep the capture/playback components where formats match. Replace session setup, turn markers, error and audio parsing; reconnect with new credentials and test barge-in and incomplete turns separately.

## Research and verification

Prepared by AI Engineering From Scratch. The recipes follow documented interfaces; observed latency, quality and account-specific quotas are not claimed.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| OpenAI turn, events and PCM output | [Official reference](https://developers.openai.com/api/docs/guides/realtime-conversations) | Realtime WebSocket | 2026-12-18 | Documented only |
| OpenAI Realtime rates | [Official reference](https://developers.openai.com/api/docs/pricing) | Realtime 2.1 mini | 2026-12-18 | Documented only |
| Gemini live input and receive contract | [Official reference](https://aistudio.google.com/api-reference/live/bidi-generate-content) | Gemini 3.8 Live | 2026-12-18 | Documented only |
| Gemini live rates | [Official reference](https://ai.google.dev/gemini-api/docs/pricing) | Paid Live | 2026-12-18 | Documented only |
| Developer API selection | [Official reference](https://github.com/googleapis/python-genai#optional-using-environment-variables) | Google Gen AI SDK | 2026-12-18 | Documented only |

{{faq}}
