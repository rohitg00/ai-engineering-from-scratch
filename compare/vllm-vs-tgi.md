---
slug: vllm-vs-tgi
type: comparison
group: concepts
title: "vLLM vs TGI for an Existing Chat Endpoint"
description: "Compare vLLM and Hugging Face TGI for a small self-hosted chat API, including TGI’s maintenance status and a staged migration."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/04-vllm-serving-internals
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
  - phases/17-infrastructure-and-production/08-inference-metrics-goodput
sources:
  - https://docs.vllm.ai/en/latest/serving/openai_compatible_server/
  - https://github.com/vllm-project/vllm/releases
  - https://github.com/huggingface/text-generation-inference
  - https://api.github.com/repos/huggingface/text-generation-inference
  - https://huggingface.co/docs/text-generation-inference/en/messages_api
  - https://github.com/huggingface/text-generation-inference/releases
  - https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct
  - https://docs.vllm.ai/en/latest/getting_started/quickstart/
faq:
  - q: "Is TGI shut down?"
    a: "The upstream repository is archived. That does not stop an existing self-hosted container from running, but do not count on upstream patches or treat historical documentation as a support commitment."
---

Choose vLLM if you are starting a self-hosted OpenAI-style chat endpoint and want a project accepting ongoing serving development. Choose to keep TGI if your current TGI image is pinned, monitored and meets your support and compatibility requirements. Switching probably isn’t worth it just to change servers if the existing endpoint meets its SLO and security policy. The TGI README announces maintenance mode, and GitHub now marks the upstream repository archived.

## Do the same job: serve one OpenAI-style chat request

Use the same [Qwen checkpoint](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) and prompt. Start one server at a time on loopback port 8000, wait for readiness and send the request below. A successful response contains `choices[0].message.content`; check that it reads `blue` after normalization. This is a compatibility smoke test, not a guarantee of exact generation. Run `GET /v1/models` and use the reported ID if the server registers a different alias.

**vLLM:** In a compatible GPU environment, install vLLM using its [quickstart](https://docs.vllm.ai/en/latest/getting_started/quickstart/) and start it with `vllm serve Qwen/Qwen2.5-1.5B-Instruct --host 127.0.0.1 --port 8000`.

**TGI:** On an NVIDIA GPU host with the NVIDIA Container Toolkit, use the image from a pinned [TGI release](https://github.com/huggingface/text-generation-inference/releases). Substitute that image tag for `VERSION`.

```bash
mkdir -p "$HOME/tgi-pilot-cache"
docker run --rm --gpus all --shm-size 1g -p 127.0.0.1:8000:80 \
  -v "$HOME/tgi-pilot-cache:/data" ghcr.io/huggingface/text-generation-inference:VERSION \
  --model-id Qwen/Qwen2.5-1.5B-Instruct
```

**Same request:**

```bash
curl -fsS http://127.0.0.1:8000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model":"Qwen/Qwen2.5-1.5B-Instruct","messages":[{"role":"user","content":"Reply with one word: blue."}],"temperature":0,"max_tokens":8}'
```

The walkthroughs are documented adaptations and the output is expected, not a firsthand serving run.

## What changes the decision?

| Decision | vLLM | TGI |
| --- | --- | --- |
| Chat client | [OpenAI-style chat](https://docs.vllm.ai/en/latest/serving/openai_compatible_server/) with a compatible model chat template. | [Messages API](https://huggingface.co/docs/text-generation-inference/en/messages_api) supports chat completions from TGI 1.4.0 when the model has a chat template. |
| Operations | [vLLM releases](https://github.com/vllm-project/vllm/releases) publish versioned changes; pin the wheel or image with CUDA dependencies. | The [README](https://github.com/huggingface/text-generation-inference) describes maintenance mode, but [GitHub's repository metadata](https://api.github.com/repos/huggingface/text-generation-inference) marks it archived. Do not assume a patch stream. |
| Limits | Set context and concurrency based on your GPU and model; no hosted tier in this pilot. | Pin batch, total token and concurrency settings for your tested release; no hosted tier in this pilot. |

## Price for the same workload

**30 days; one operator, 10,000 requests, the same model and 100 total GPU-instance hours.** Budget an assumed $1 per GPU-instance hour and $5 for persistent model storage. **vLLM: $0 separate runtime fee + $100 compute + $5 storage = $105. TGI: $0 separate runtime fee + $100 compute + $5 storage = $105.** No managed subscription minimum, hosted endpoint, enterprise support, or billable egress in this self-hosted scenario. Equal instance-hours are a budgeting assumption, not a throughput claim.

## What switching involves

Keep the model revision, tokenizer, chat template and request fixtures. Rewrite TGI-native `/generate` clients or keep an adapter; map limit and monitoring settings rather than copying flags. Reconnect ingress, auth and metrics. Replay streamed and non-streamed requests, errors, cancellation and time-to-first-token at load; switch traffic by canary and preserve the pinned TGI deployment for rollback.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. Review release notes and rerun the smoke test when runtime, model or platform support changes.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Local serving contract | [Official source](https://docs.vllm.ai/en/latest/serving/openai_compatible_server/) | vLLM self-hosted | 2026-12-18 | Documented only |
| Maintenance notice and archive status | [Hugging Face README](https://github.com/huggingface/text-generation-inference), [GitHub metadata](https://api.github.com/repos/huggingface/text-generation-inference) | TGI upstream repository | 2026-12-18 | Documented only |
| Chat API | [Official source](https://huggingface.co/docs/text-generation-inference/en/messages_api) | TGI ≥1.4.0 | 2026-12-18 | Documented only |

{{faq}}
