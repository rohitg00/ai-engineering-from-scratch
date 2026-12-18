---
slug: how-to-use-helicone
type: guide
group: evaluation
title: "How to Use Helicone for Proxy-Based LLM Observability"
description: "Route OpenAI SDK calls through Helicone's AI gateway with two header lines to log latency, token costs, custom properties, and response caching."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/13-llm-observability
  - phases/17-infrastructure-and-production/19-ai-gateways
  - phases/11-llm-engineering/11-caching-cost
sources:
  - https://docs.helicone.ai/getting-started/quick-start
  - https://github.com/Helicone/helicone
faq:
  - q: "How does Helicone integrate without changing my application logic?"
    a: "Helicone acts as an HTTP proxy between your LLM SDK and the provider. You point base_url at the Helicone gateway and add a Helicone-Auth header, leaving your request and response code unchanged."
  - q: "Can I self-host Helicone instead of sending prompts to Helicone Cloud?"
    a: "Yes. Helicone is open source and provides a Docker Compose deployment guide for self-hosting in your own VPC when compliance rules prohibit external prompt logging."
  - q: "How do I enable response caching or custom tags on Helicone requests?"
    a: "Pass extra HTTP headers such as Helicone-Cache-Enabled: true or Helicone-Property-<Name>: <value> on the SDK client or per request."
  - q: "When should I pick Helicone over SDK-based OpenTelemetry tracing?"
    a: "Pick Helicone when you want two-line proxy setup for cost tracking, rate limits, and response caching across languages. Pick OpenTelemetry tracing when you need deep multi-step span trees across non-LLM services without routing traffic through a proxy."
---

Use Helicone for two-line HTTP proxy observability covering LLM cost tracking, latency charts, custom tags, and response caching across OpenAI or Anthropic clients.

## 1. Install the OpenAI SDK and export both API keys

Install the standard `openai` Python SDK (no proprietary tracing SDK required). Export both `OPENAI_API_KEY` and `HELICONE_API_KEY` in your shell before running the script.

```bash
pip install openai
```

If your organization cannot route prompts through a hosted proxy, follow the official Helicone Docker Compose self-hosting guide inside your own private network.

## 2. Point base_url at Helicone and add Helicone-Auth

Change `base_url` to Helicone's OpenAI proxy endpoint (`https://oai.helicone.ai/v1`) and pass your Helicone key in `default_headers`.

```python
import os
from openai import OpenAI

client = OpenAI(
    api_key=os.environ["OPENAI_API_KEY"],
    base_url="https://oai.helicone.ai/v1",
    default_headers={
        "Helicone-Auth": f"Bearer {os.environ['HELICONE_API_KEY']}",
        "Helicone-Property-Feature": "refund-assistant",
    },
)

response = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "Summarize why teams cache LLM calls."}],
    temperature=0,
)

print(response.choices[0].message.content)
```

Every request now appears in your Helicone dashboard with token counts, calculated USD cost, latency, and the `Feature=refund-assistant` filter tag.

## 3. Turn on caching and session grouping with headers

Pass Helicone control headers on individual requests to cache identical prompts or link multi-turn agent steps under one session ID.

```python
cached_response = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "List three common RAG failure modes."}],
    temperature=0,
    extra_headers={
        "Helicone-Cache-Enabled": "true",
        "Helicone-Session-Id": "session-4021",
    },
)
```

Use response caching only for deterministic (`temperature=0`) and non-personalized prompts so cached answers never leak one user's context to another.

## 4. Check proxy tradeoffs before production rollout

| Concern | Recommended practice | Why it matters |
|---|---|---|
| Privacy & PII | Enable header redaction or self-host in your VPC | Proxies see full request and response payloads |
| Cache safety | Never cache prompts containing private user data | Prevents cross-user data leaks |
| Cost attribution | Tag every request with `Helicone-Property-Feature` | Breaks down spend by product feature and team |
| Outage plan | Make `base_url` configurable via an env var | Lets you switch back to direct provider calls fast |

Study gateway and cost architecture in the [LLM observability lesson](/learn/infrastructure-and-production/llm-observability), the [AI gateways lesson](/learn/infrastructure-and-production/ai-gateways), and the [caching and cost lesson](/learn/llm-engineering/caching-cost).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `https://oai.helicone.ai/v1` proxy and `Helicone-Auth` header | Helicone Quick Start | Current docs | 2026-12-18 | Documented only |
| `Helicone-Property-*`, `Helicone-Cache-Enabled`, `Helicone-Session-Id` headers | Helicone Quick Start & README | Current docs | 2026-12-18 | Documented only |
| Cost, latency, and token tracking across 100+ models | `Helicone/helicone` README | Current docs | 2026-12-18 | Documented only |
| Open-source Docker Compose self-hosting option | `Helicone/helicone` README | Current docs | 2026-12-18 | Documented only |

{{faq}}
