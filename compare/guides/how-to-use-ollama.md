---
slug: how-to-use-ollama
type: guide
group: start
title: "How to Use Ollama to Run Local LLMs"
description: "Install Ollama on macOS, Linux or Windows, pull a model, call the local OpenAI-compatible API on port 11434 and control concurrency."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
  - phases/17-infrastructure-and-production/09-production-quantization
  - phases/17-infrastructure-and-production/12-edge-inference
sources:
  - https://docs.ollama.com/
  - https://docs.ollama.com/quickstart
  - https://docs.ollama.com/faq
  - https://docs.ollama.com/api/openai-compatibility
  - https://docs.ollama.com/context-length
faq:
  - q: "Which port does Ollama listen on by default?"
    a: "Ollama serves its local API at http://localhost:11434. Its OpenAI-compatible endpoint sits at http://localhost:11434/v1."
  - q: "How long does Ollama keep a model loaded in memory?"
    a: "By default Ollama unloads idle models after 5 minutes to free GPU and system RAM. You can override this per request or with environment settings."
  - q: "Can Ollama handle parallel requests?"
    a: "Yes, up to OLLAMA_NUM_PARALLEL per model, which defaults to 1 except on the MLX backend on Apple hardware. Extra requests queue up to 512 before returning HTTP 503."
  - q: "Can I prototype on Ollama and deploy on vLLM?"
    a: "Yes. Keep your client on the /v1/chat/completions endpoint so only the base URL and model name change. Always rerun your eval suite on vLLM because quantization differs."
---

Use Ollama to run open-weight models on your own laptop or workstation with one install and one command. It manages downloads, quantization, and memory unloading automatically. When you need to serve many concurrent users on dedicated GPUs, switch to [vLLM](/how-to/use-vllm) or [SGLang](/how-to/use-sglang).

## 1. Install Ollama and pull a model

Download the Ollama app for macOS, Windows, or Linux from the official site. Once the daemon is running, pull a model and test it in the terminal.

```bash
ollama pull qwen2.5:7b
ollama run qwen2.5:7b "Summarize RAG in two sentences."
```

Ollama supports NVIDIA and AMD Radeon GPUs, Apple GPUs through Metal, and Vulkan. When a model does not fit entirely in GPU memory, Ollama can split layers across GPU and CPU RAM.

## 2. Call Ollama from Python over its OpenAI-compatible API

Ollama serves both its native API and a subset of the OpenAI API on `http://localhost:11434`. Calling `/v1/chat/completions` keeps your application code portable to hosted APIs or [vLLM](/how-to/use-vllm).

```python
import json
import urllib.request

payload = {
    "model": "qwen2.5:7b",
    "messages": [
        {"role": "system", "content": "Be concise."},
        {"role": "user", "content": "Give three failure modes of RAG."},
    ],
    "temperature": 0,
}

req = urllib.request.Request(
    "http://localhost:11434/v1/chat/completions",
    data=json.dumps(payload).encode("utf-8"),
    headers={"Content-Type": "application/json"},
)

with urllib.request.urlopen(req) as resp:
    data = json.loads(resp.read().decode("utf-8"))
    print(data["choices"][0]["message"]["content"])
```

Ollama also documents an Anthropic-compatible API if your tooling targets the Anthropic Messages format.

## 3. Control context length and concurrency

Ollama sets a default context window smaller than some models' maximum to save memory. Check the context length setting when long prompts truncate silently.

| Setting | Default documented behavior | Effect |
|---|---|---|
| Local server URL | `http://localhost:11434` | Native API and `/v1` OpenAI-compatible routes |
| Idle unload timer | 5 minutes | Frees VRAM after inactivity |
| `OLLAMA_NUM_PARALLEL` | 1 (except MLX on Apple hardware) | Parallel requests processed per loaded model |
| Request queue limit | 512 | Returns HTTP 503 when full |

You can also import local GGUF or Safetensors weights using a `Modelfile` when a model is not in the Ollama library.

## 4. Know when to move off Ollama

Ollama is built for local development, desktop apps, and coding agents. Compare [vLLM vs Ollama](/compare/vllm-vs-ollama) before putting Ollama behind shared production traffic. Read the [self-hosted serving selection lesson](/learn/infrastructure-and-production/self-hosted-serving-selection) and [production quantization lesson](/learn/infrastructure-and-production/production-quantization) to see how quantization affects accuracy and memory.

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `ollama pull`, `ollama run`, port 11434 | Ollama Quickstart | Current docs | 2026-12-18 | Documented only |
| OpenAI-compatible subset and Anthropic-compatible API | Ollama OpenAI Compatibility docs | Current docs | 2026-12-18 | Documented only |
| 5-minute idle unload, `OLLAMA_NUM_PARALLEL`, 512 queue limit, 503 | Ollama FAQ | Current docs | 2026-12-18 | Documented only |
| Context length configuration and GPU/CPU layer splitting | Ollama Context Length & GPU docs | Current docs | 2026-12-18 | Documented only |

## Further Reading

- [Kubesimplify: 7 Days of Local LLM](https://blog.kubesimplify.com/series/7-days-of-dgx-spark) — a DGX Spark series on model fit, quantization, and choosing a local inference engine.
- [Kubesimplify: Local LLM Glossary](https://blog.kubesimplify.com/local-llm-glossary) — look up prefill, decode, memory formats, and common Ollama and llama.cpp flags as you run models locally.

{{faq}}
