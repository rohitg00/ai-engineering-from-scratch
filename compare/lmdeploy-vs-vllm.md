---
slug: lmdeploy-vs-vllm
type: comparison
group: concepts
title: "LMDeploy vs vLLM for GPU Chat Serving"
description: "Compare the same Qwen checkpoint and chat request on two self-hosted GPU serving runtimes."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/04-vllm-serving-internals
sources:
  - https://lmdeploy.readthedocs.io/en/latest/llm/api_server.html
  - https://lmdeploy.readthedocs.io/en/stable/supported_models/supported_models.html
  - https://docs.vllm.ai/en/latest/serving/openai_compatible_server/
  - https://docs.vllm.ai/en/latest/models/supported_models/
  - https://github.com/InternLM/lmdeploy/releases
  - https://github.com/vllm-project/vllm/releases
faq:
  - q: "Can I keep the chat client?"
    a: "You can keep the route and basic message shape shown here. Retest any options the application relies on."
---

Choose LMDeploy if you need its supported model and TurboMind deployment path. Choose vLLM if your serving platform already uses its deployment and monitoring interfaces. Do not switch solely because both accept the same chat request.

## Do the same job: serve one local Qwen checkpoint

Use one Linux CUDA host with a supported NVIDIA GPU and separate environments for the two runtimes. Install each runtime per its documentation. Download access to the public checkpoint is required on the first run.

**LMDeploy:** Run this in the LMDeploy environment.

```bash
lmdeploy serve api_server Qwen/Qwen2.5-0.5B-Instruct \
  --backend turbomind --server-name 127.0.0.1 --server-port 23333
```

**vLLM:** Stop LMDeploy first if they share a GPU. Run this in the vLLM environment.

```bash
vllm serve Qwen/Qwen2.5-0.5B-Instruct --host 127.0.0.1 --port 8000
```

After each server is ready, run the same request against its port. Model IDs come from the server rather than an assumed alias.

```bash
probe() {
  local base="http://127.0.0.1:$1" model
  model=$(curl -fsS "$base/v1/models" | jq -er '.data[0].id') || return
  jq -n --arg model "$model" \
    '{model:$model,messages:[{role:"user",content:"Name one primary color."}],max_tokens:16,temperature:0}' \
  | curl -fsS "$base/v1/chat/completions" -H 'Content-Type: application/json' -d @- \
  | jq -er '.choices[0].message.content | select(length>0)'
}
probe 23333  # Run while LMDeploy is up.
# Run probe 8000 instead while vLLM is up.
```

Expect nonempty chat content, not byte-for-byte equality. Stop each server after the probe. Release any rented GPU host when done. Both runs are documented only.

## What changes the decision?

| Decision | LMDeploy | vLLM |
| --- | --- | --- |
| Model artifact | [LMDeploy lists Qwen2.5](https://lmdeploy.readthedocs.io/en/stable/supported_models/supported_models.html). | [vLLM lists the Qwen2 architecture](https://docs.vllm.ai/en/latest/models/supported_models/). |
| Client surface | The server lists models and accepts chat messages. | The same two routes support this check. |
| Deployment tuning | Verify TurboMind settings on the target GPU. | Revisit vLLM context and memory settings separately. |

## Price for the same workload

**One operator, 30 days, 10 GPU hours and 1,000 short chats.** At an assumed $2 per GPU hour, budget **$20 each** if both fit the same host and hours. This excludes storage, cold start differences and support.

## What switching involves

Keep the checkpoint revision, chat fixtures and client adapter. Rebuild the server environment and GPU flags. Reconnect health checks, auth and metrics. Test prompts, streaming and concurrent requests before routing production traffic. Keep the old deployment available.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Retest the fixture after changing the deployment, model or package versions.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Model listing and chat | [LMDeploy API](https://lmdeploy.readthedocs.io/en/latest/llm/api_server.html) | TurboMind | 2026-12-18 | Documented only |
| Chat request shape | [vLLM server](https://docs.vllm.ai/en/latest/serving/openai_compatible_server/) | OpenAI-compatible API | 2026-12-18 | Documented only |
| Release history | [LMDeploy](https://github.com/InternLM/lmdeploy/releases), [vLLM](https://github.com/vllm-project/vllm/releases) | Upstream | 2026-12-18 | Documented only |

{{faq}}
