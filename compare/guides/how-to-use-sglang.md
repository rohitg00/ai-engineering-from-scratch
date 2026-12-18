---
slug: how-to-use-sglang
type: guide
group: start
title: "How to Use SGLang for Prefix-Cached LLM Serving"
description: "Install SGLang, start sglang serve on port 30000, configure RadixAttention eviction and scheduling, and call its OpenAI-compatible API."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/06-sglang-radixattention
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
  - phases/17-infrastructure-and-production/22-load-testing-llm-apis
sources:
  - https://docs.sglang.io/
  - https://docs.sglang.io/docs/get-started/quickstart
  - https://docs.sglang.io/docs/get-started/install
  - https://docs.sglang.io/docs/advanced_features/radix_eviction_policy
  - https://docs.sglang.io/docs/advanced_features/session_radix_cache
faq:
  - q: "Which port does SGLang use by default?"
    a: "The SGLang quickstart serves the HTTP API on port 30000 by default, exposing OpenAI-compatible endpoints and an Anthropic-compatible /v1/messages endpoint."
  - q: "What is RadixAttention in SGLang?"
    a: "RadixAttention stores KV cache token sequences in a radix tree. New requests walk the tree and reuse every matching prefix node instead of recomputing them."
  - q: "Is longest-matched-prefix scheduling enabled by default in SGLang?"
    a: "No. In SGLang v1.0.0, --schedule-policy defaults to fcfs (first come, first served). Pass --schedule-policy lpm to prioritize requests by longest matched prefix."
  - q: "When should I pick SGLang over vLLM?"
    a: "Pick SGLang when agents, multi-turn chat, or RAG preambles share long prefixes and benefit from radix-tree eviction policies or session-aware caching."
---

Use SGLang when your serving traffic repeats long prompt prefixes across requests. Common fits include multi-turn agents with fixed tool schemas and RAG systems with shared preambles. For general-purpose serving with mostly unique prompts, also compare [vLLM](/how-to/use-vllm) and [SGLang vs vLLM](/compare/sglang-vs-vllm).

## 1. Install SGLang

Follow the official SGLang installation guide for your GPU platform in a clean Python environment.

```bash
uv venv
source .venv/bin/activate
uv pip install "sglang[all]"
```

Verify your CUDA driver and GPU memory capacity before loading a model checkpoint.

## 2. Start the SGLang server

Launch the server with `sglang serve`. The quickstart binds port 30000.

```bash
sglang serve Qwen/Qwen2.5-7B-Instruct \
  --host 127.0.0.1 \
  --port 30000 \
  --schedule-policy lpm
```

Binding to `127.0.0.1` keeps an unauthenticated server local. Before binding to a network interface, add an API key with TLS (`--ssl-certfile` and `--ssl-keyfile`) or place a TLS-terminating authenticating proxy in front. By default in SGLang v1.0.0, `--schedule-policy` is `fcfs`. Adding `--schedule-policy lpm` orders waiting requests by longest matched prefix so cached radix-tree nodes stay hot under concurrency.

## 3. Call the OpenAI-compatible endpoint

Send chat requests to `http://localhost:30000/v1/chat/completions`. Keep the unchanging system prompt and tool definitions at the front of every message list.

```python
import json
import urllib.request

payload = {
    "model": "Qwen/Qwen2.5-7B-Instruct",
    "messages": [
        {"role": "system", "content": "You triage support tickets into JSON with keys category and priority."},
        {"role": "user", "content": "Ticket: Invoice 4021 shows a duplicate charge."},
    ],
    "temperature": 0,
}

req = urllib.request.Request(
    "http://localhost:30000/v1/chat/completions",
    data=json.dumps(payload).encode("utf-8"),
    headers={"Content-Type": "application/json"},
)

with urllib.request.urlopen(req) as resp:
    data = json.loads(resp.read().decode("utf-8"))
    print(data["choices"][0]["message"]["content"])
```

SGLang also documents an Anthropic-compatible `/v1/messages` endpoint if your client uses the Anthropic SDK format.

## 4. Tune RadixAttention cache controls

Inspect how your workload shares prefixes before changing cache defaults. Benchmark each flag under realistic concurrent load rather than single-request runs.

| Flag | Default | Options and purpose |
|---|---|---|
| `--schedule-policy` | `fcfs` | Set `lpm` for longest-matched-prefix ordering |
| `--radix-eviction-policy` | `lru` | Also supports `lfu`, `slru`, `priority`, `tlru`, `state_cost`, `joint_lru` |
| `--enable-session-radix-cache` | Off | Keeps session-scoped KV cache state across multi-turn calls |

Never insert request IDs or timestamps before your shared system prompt, because every token after the first mismatch misses the radix cache. Study how the tree works in the [SGLang RadixAttention lesson](/learn/infrastructure-and-production/sglang-radixattention) and benchmark your setup with the [load testing LLM APIs lesson](/learn/infrastructure-and-production/load-testing-llm-apis).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `sglang serve` command and port 30000 quickstart | SGLang Quickstart | Current docs | 2026-12-18 | Documented only |
| OpenAI-compatible API and Anthropic `/v1/messages` | SGLang Docs | Current docs | 2026-12-18 | Documented only |
| `--schedule-policy` defaults to `fcfs`, with `lpm` available | SGLang v1.0.0 source / docs | v1.0.0 | 2026-12-18 | Documented only |
| `--radix-eviction-policy` values and `--enable-session-radix-cache` | SGLang Advanced Features docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
