---
slug: how-to-use-llama-cpp
type: guide
group: start
title: "How to Use llama.cpp and llama-server Locally"
description: "Install llama.cpp, launch llama-server with a quantized GGUF model on CPU or GPU, and call its OpenAI-compatible API locally."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/09-production-quantization
  - phases/17-infrastructure-and-production/12-edge-inference
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
sources:
  - https://github.com/ggml-org/llama.cpp
  - https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md
faq:
  - q: "What model file format does llama.cpp run?"
    a: "llama.cpp runs GGUF model files, supporting F16 and integer quantization formats such as Q4_K_M and Q8_0 across CPUs, Apple Metal, CUDA, Vulkan, and ROCm."
  - q: "Does llama-server expose an OpenAI-compatible API?"
    a: "Yes. llama-server exposes OpenAI-compatible chat completions, responses, and embeddings endpoints, plus an Anthropic Messages API compatible endpoint and a reranking endpoint."
  - q: "How do I offload model layers to my GPU in llama-server?"
    a: "Leave -ngl unset (its auto default) so llama-server fits layers to available VRAM, or pass an explicit integer such as -ngl 32 to cap GPU layers manually."
  - q: "When should I use llama.cpp instead of vLLM?"
    a: "Use llama.cpp for edge devices, laptops, CPU-only servers, or low-level control over GGUF quantization and grammars. Use vLLM for high-concurrency multi-user GPU clusters."
---

Use llama.cpp when you want direct C/C++ control over quantized GGUF models on laptops, CPU servers, or edge devices with no Python runtime required. For multi-user datacenter GPU clusters, compare [vLLM vs Ollama](/compare/vllm-vs-ollama) and [SGLang vs vLLM](/compare/sglang-vs-vllm).

## 1. Install llama.cpp

Install prebuilt binaries with Homebrew on macOS or Linux. You can also download a GitHub release build matching your GPU backend (CUDA, Metal, Vulkan, or ROCm).

```bash
brew install llama.cpp
```

Verify that `llama-server` is available by running `llama-server --version`. On Linux without Homebrew, build from source with CMake and enable your GPU flag such as `-DGGML_CUDA=ON`.

## 2. Start llama-server on localhost with a GGUF model

Launch `llama-server` bound to `127.0.0.1` so the unauthenticated HTTP server stays local. Pass `-hf` to pull a GGUF checkpoint from Hugging Face (or `-m /path/to/model.gguf` for a local file).

```bash
llama-server \
  -hf Qwen/Qwen2.5-7B-Instruct-GGUF:Q4_K_M \
  --host 127.0.0.1 \
  --port 8080 \
  -c 8192
```

Before exposing `llama-server` on a shared network, pass `--api-key` and place a TLS-terminating authenticating proxy ahead of it. Open `http://127.0.0.1:8080` in your browser to test the built-in Llama Chat UI.

## 3. Call the OpenAI-compatible chat endpoint

Send requests to `http://127.0.0.1:8080/v1/chat/completions` with any HTTP client or OpenAI SDK.

```python
import json
import urllib.request

payload = {
    "model": "qwen2.5-7b",
    "messages": [
        {"role": "system", "content": "Answer in one short sentence."},
        {"role": "user", "content": "Why do teams quantize weights to 4-bit GGUF?"},
    ],
    "temperature": 0,
}

req = urllib.request.Request(
    "http://127.0.0.1:8080/v1/chat/completions",
    data=json.dumps(payload).encode("utf-8"),
    headers={"Content-Type": "application/json"},
)

with urllib.request.urlopen(req) as resp:
    data = json.loads(resp.read().decode("utf-8"))
    print(data["choices"][0]["message"]["content"])
```

`llama-server` also supports JSON Schema constrained outputs, tool calls, embeddings, and continuous batching for parallel slots.

## 4. Tune key llama-server flags for your hardware

| Flag | Purpose | Practical starting point |
|---|---|---|
| `-c` / `--ctx-size` | Total context window across parallel slots | `8192` for single-user chat |
| `-ngl` / `--n-gpu-layers` | Maximum transformer layers placed on GPU | Leave unset (`auto`) to fit free VRAM, or pass an explicit layer count |
| `-np` / `--parallel` | Number of concurrent request slots | `1` locally, `2` to `4` for small shared servers |
| `-t` / `--threads` | CPU threads used during token generation | Match physical performance cores |

Remember that `-c` is shared across `-np` parallel slots, so increasing `--parallel` shrinks per-slot context unless you raise `-c` too. Study weight compression in the [production quantization lesson](/learn/infrastructure-and-production/production-quantization) and the [edge inference lesson](/learn/infrastructure-and-production/edge-inference).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `llama-server` OpenAI, Anthropic, embeddings, and reranking endpoints | `ggml-org/llama.cpp` server README | `master` docs | 2026-12-18 | Documented only |
| Continuous batching, JSON Schema constraints, and built-in Llama Chat UI | `ggml-org/llama.cpp` server README | `master` docs | 2026-12-18 | Documented only |
| Common server flags (`-t`, `-c`, `-ngl`, `--host`, `--port`) | `ggml-org/llama.cpp` server README | `master` docs | 2026-12-18 | Documented only |
| Homebrew installation and CMake build backends | `ggml-org/llama.cpp` README | `master` docs | 2026-12-18 | Documented only |

{{faq}}
