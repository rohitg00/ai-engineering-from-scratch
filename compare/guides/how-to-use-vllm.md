---
slug: how-to-use-vllm
type: guide
group: start
title: "How to Use vLLM to Serve Open-Weight Models"
description: "Install vLLM on Linux GPUs, launch an OpenAI-compatible server with vllm serve, call it from Python and check prefix caching and batching."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/04-vllm-serving-internals
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
  - phases/17-infrastructure-and-production/08-inference-metrics-goodput
sources:
  - https://docs.vllm.ai/en/latest/
  - https://docs.vllm.ai/en/latest/getting_started/quickstart/
  - https://docs.vllm.ai/en/latest/getting_started/installation/gpu/
  - https://docs.vllm.ai/en/latest/cli/serve/
  - https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/
faq:
  - q: "How many models can one vLLM server host?"
    a: "One model at a time. The official docs state that a vLLM server currently hosts one model per server instance."
  - q: "Is Automatic Prefix Caching enabled by default in vLLM?"
    a: "Yes. In vLLM v0.34.0, Automatic Prefix Caching is on by default for models that support it. It hashes full KV cache blocks together with preceding tokens."
  - q: "Can I call vLLM with the standard OpenAI SDK?"
    a: "Yes. vLLM exposes an OpenAI-compatible HTTP API on port 8000 by default, along with an Anthropic Messages API and gRPC."
  - q: "When should I use Ollama or SGLang instead of vLLM?"
    a: "Use Ollama for single-user local development on a laptop. Consider SGLang when heavy shared prompt prefixes dominate your traffic and you want radix-tree cache controls."
---

Use vLLM when you need to serve one open-weight model to many concurrent users on GPUs with continuous batching and PagedAttention. For single-user laptop work, start with [Ollama](/how-to/use-ollama). For workloads built around long shared prompt prefixes, compare [SGLang vs vLLM](/compare/sglang-vs-vllm).

## 1. Install vLLM on a GPU machine

The vLLM quickstart lists Linux as the primary operating system, with NVIDIA and AMD GPUs supported and an Apple Silicon path via vLLM-Metal using MLX. Install vLLM in a clean Python environment with `uv`.

```bash
uv venv
source .venv/bin/activate
uv pip install vllm
```

The command above installs the default CUDA build for Linux NVIDIA GPUs. On AMD GPUs, follow the official [vLLM GPU installation guide](https://docs.vllm.ai/en/latest/getting_started/installation/gpu/) for ROCm wheels matching your ROCm runtime.

## 2. Launch the OpenAI-compatible server

Start the server with `vllm serve` and a Hugging Face model ID. By default, vLLM listens on `http://localhost:8000`.

```bash
vllm serve Qwen/Qwen2.5-7B-Instruct --host 127.0.0.1 --port 8000
```

Binding to `127.0.0.1` keeps an unauthenticated server local. Before exposing vLLM on a shared network, place a TLS-terminating authenticating proxy ahead of it. The built-in API-key check only guards selected path prefixes and leaves endpoints such as `/invocations` open. Wait until the logs report that the model weights loaded and the HTTP server is ready. For multi-GPU machines, pass `--tensor-parallel-size` to split one large model across GPUs.

## 3. Send a chat completion request

Point any OpenAI-compatible client at `http://localhost:8000/v1` and pass the exact served model name.

```python
import json
import urllib.request

payload = {
    "model": "Qwen/Qwen2.5-7B-Instruct",
    "messages": [
        {"role": "system", "content": "Answer in one short sentence."},
        {"role": "user", "content": "What does PagedAttention solve?"},
    ],
    "temperature": 0,
}

req = urllib.request.Request(
    "http://localhost:8000/v1/chat/completions",
    data=json.dumps(payload).encode("utf-8"),
    headers={"Content-Type": "application/json"},
)

with urllib.request.urlopen(req) as resp:
    data = json.loads(resp.read().decode("utf-8"))
    print(data["choices"][0]["message"]["content"])
```

Calling `/v1/chat/completions` lets you develop locally on [Ollama](/how-to/use-ollama) and deploy on vLLM by swapping only the base URL and model name.

## 4. Structure prompts for prefix caching and goodput

vLLM caches full KV blocks by hashing each block with all preceding tokens. Place static instructions, tool schemas, and fixed examples at the top of the prompt, and put timestamps or user queries last.

| Setting or behavior | Default in vLLM docs | Why it matters |
|---|---|---|
| Automatic Prefix Caching | Enabled on supported models | Reuses KV blocks across shared prompt prefixes |
| Scheduling policy (`--scheduling-policy`) | `fcfs` (also `priority`) | Controls request order under load |
| Models per server | One model | Run separate servers or a router for multi-model fleets |
| Default port | `8000` | Standard OpenAI-compatible base URL `/v1` |

Measure time to first token, inter-token latency, and goodput at your real concurrency rather than relying on single-request timings. Read [vLLM vs Ollama](/compare/vllm-vs-ollama), the [vLLM serving internals lesson](/learn/infrastructure-and-production/vllm-serving-internals), and the [inference metrics lesson](/learn/infrastructure-and-production/inference-metrics-goodput).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `uv pip install vllm`, Linux prerequisite, vLLM-Metal note | vLLM Quickstart | Current docs | 2026-12-18 | Documented only |
| `vllm serve` CLI and port 8000 default | vLLM CLI Serve docs | Current docs | 2026-12-18 | Documented only |
| Automatic Prefix Caching on by default and block hashing | vLLM Automatic Prefix Caching docs | v0.34.0 / current docs | 2026-12-18 | Documented only |
| One model per server, OpenAI, Anthropic, and gRPC APIs | vLLM Docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
