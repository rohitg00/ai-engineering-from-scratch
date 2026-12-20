---
slug: how-to-use-litellm
type: guide
group: start
title: "How to Use LiteLLM as a Multi-Provider LLM Gateway"
description: "Install LiteLLM, call multiple LLM providers through one Python interface, run the LiteLLM proxy on localhost, and configure model routing."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/19-ai-gateways
  - phases/17-infrastructure-and-production/16-model-routing
  - phases/13-tools-and-protocols/21-llm-routing-layer
sources:
  - https://docs.litellm.ai/docs/
  - https://docs.litellm.ai/docs/proxy/quick_start
  - https://docs.litellm.ai/docs/proxy/configs
faq:
  - q: "Should I use the LiteLLM Python SDK or the LiteLLM Proxy server?"
    a: "Use the Python SDK when one Python app wants a single completion() call across providers. Use the Proxy server when multiple services, languages, or teams need centralized keys, spend limits, and routing."
  - q: "Why do the LiteLLM docs recommend uv tool install for the proxy?"
    a: "The official quickstart notes that uv tool install 'litellm[proxy]' provisions a compatible Python version automatically, whereas a bare pip install on an older Python interpreter can silently resolve an outdated release."
  - q: "How do I protect a shared LiteLLM Proxy server?"
    a: "Set general_settings.master_key in config.yaml (loaded from an environment variable), issue scoped virtual keys per service, and put a TLS-terminating reverse proxy ahead of it."
  - q: "Does LiteLLM add latency compared to calling a provider directly?"
    a: "Yes, a small amount of overhead per request for request translation, routing, and logging. Measure p95 latency in your own deployment to verify it stays within your budget."
---

Use LiteLLM when you want one OpenAI-compatible interface to call, route, and budget across hosted providers and local servers without rewriting client code. If you only serve one self-hosted open-weight model, call [llama.cpp](/how-to/use-llama-cpp) or vLLM directly instead.

## 1. Install the LiteLLM SDK or Proxy

Install `litellm` for direct Python calls, or use `uv tool install` for the standalone proxy CLI as recommended in the official quickstart.

```bash
pip install litellm
uv tool install 'litellm[proxy]'
```

Export the provider API key for each backend you configure (such as `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`) before starting your app or proxy.

## 2. Call multiple providers from one Python function

Pass `provider/model` to `litellm.completion()` to switch models without changing your message format or response parsing.

```python
from litellm import completion

response = completion(
    model="openai/gpt-4o-mini",
    messages=[
        {"role": "user", "content": "Explain semantic caching in two short sentences."}
    ],
    temperature=0,
)

print(response.choices[0].message.content)
```

For production services that handle retries across multiple deployments or providers, instantiate `litellm.Router(model_list=...)` instead of calling a single provider directly.

## 3. Run the LiteLLM Proxy locally with config.yaml

Define virtual model aliases in `config.yaml` and read real keys from environment variables with `os.environ/...` so credentials stay out of version control.

```yaml
model_list:
  - model_name: fast-chat
    litellm_params:
      model: openai/gpt-4o-mini
      api_key: os.environ/OPENAI_API_KEY
  - model_name: fast-chat
    litellm_params:
      model: anthropic/claude-haiku-4-5-20251001
      api_key: os.environ/ANTHROPIC_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Bind the proxy to `127.0.0.1` for local development. Export `LITELLM_MASTER_KEY` and your provider keys first, then launch the server.

```bash
litellm --config config.yaml --host 127.0.0.1 --port 4000
```

Before exposing the proxy on a shared network, place a TLS-terminating reverse proxy ahead of it. Issue scoped virtual keys rather than sharing the master key with client apps.

## 4. Plan gateway controls before team rollout

| Control | How LiteLLM handles it | Why it matters |
|---|---|---|
| Credential isolation | Client apps send virtual keys, not vendor keys | Rotates vendor keys in one place |
| Model aliases | Map `fast-chat` to one or more backend models | Swaps providers without redeploying clients |
| Retries and routing | `Router` spreads load across deployments | Keeps services up during single-region outages |
| Spend tracking | Per-key and per-team budgets in the proxy DB | Stops runaway agent loops from spiking bills |

Study gateway architecture in the [AI gateways lesson](/learn/infrastructure-and-production/ai-gateways), the [model routing lesson](/learn/infrastructure-and-production/model-routing), and the [LLM routing layer lesson](/learn/tools-and-protocols/llm-routing-layer).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `uv tool install 'litellm[proxy]'` recommendation vs plain `pip` | LiteLLM Proxy Quickstart | Current docs | 2026-12-18 | Documented only |
| `litellm --config config.yaml` and `litellm --model` CLI | LiteLLM Proxy Quickstart | Current docs | 2026-12-18 | Documented only |
| `model_list`, `os.environ/...` key syntax, `general_settings.master_key` | LiteLLM Proxy Configs docs | Current docs | 2026-12-18 | Documented only |
| `litellm.completion()` unified provider/model syntax | LiteLLM Docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
