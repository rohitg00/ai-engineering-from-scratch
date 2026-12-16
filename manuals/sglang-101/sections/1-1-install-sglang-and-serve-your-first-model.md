# Install SGLang and serve your first model

> In about ten minutes, we install SGLang, start a server on one GPU, and get the same answers from it that our recorded run got.

We start from a Linux machine with one NVIDIA GPU and its driver. We end with a server on port 30000 that answers `curl` and the OpenAI Python client.

When you finish this section, you can install SGLang with uv or Docker and start a server. You can also compare its first answers with ours and fix the common start errors.

## What you need

- Linux with one NVIDIA GPU and a driver for CUDA 13. SGLang 1.0.0 publishes CUDA 13 wheels and images only {{docs}}.
- 24 GB of GPU memory for the model in this section, `Qwen/Qwen3-8B`. With less memory, use `Qwen/Qwen3-0.6B`. The steps stay the same, and the numbers in the output change.
- About 16 GB of free disk for the weights of `Qwen/Qwen3-8B`.
- Docker with the NVIDIA Container Toolkit, or Python 3.11 or newer with `uv`.

**Measured on SGLang 1.0.0 and 0.5.22.** We recorded every L4 output in this section on an NVIDIA L4 with 24 GB, with SGLang 1.0.0. The Mac results at the end come from SGLang 0.5.22. Compare your run with ours line by line, and expect small differences in the timing lines.

## Check the GPU

First, check that the driver can see the GPU:

```bash
nvidia-smi
```

The table names your GPU and the driver version. If the command is not found, install the NVIDIA driver before you go on. SGLang cannot start without it.

## Install SGLang

Choose one path. Use Docker on a machine that has only the GPU driver. Use uv on a machine that already has the full CUDA toolkit, including `nvcc`.

On an L4 host with only a driver, `pip install sglang==0.5.22` finished with no error. Then the first four starts of the server failed, each on a different missing part of the toolkit. The same host needed the same repairs for `sglang==1.0.0`. [Section 7.1](#s-operating-sglang) lists the four errors and the repairs. The 1.0.0 release notes agree. The PyPI package needs a CUDA toolkit 13.0 or newer on the system, and the image needs only the driver.

### With Docker

Pull the image for the version this manual tests:

```bash
docker pull lmsysorg/sglang:v1.0.0
```

We pin the tag. The `latest` tag moves to each new release, and the releases change defaults. On 2026-12-05, `latest` and `v1.0.0` were the same image.

### With uv

Create an environment and install SGLang with the version pinned:

```bash
uv venv --python 3.12
source .venv/bin/activate
uv pip install --prerelease=allow "sglang==1.0.0"
```

Keep `--prerelease=allow`, and keep the exact pin `sglang==1.0.0`. Some dependencies of SGLang need prereleases. A uv older than 0.12.0 does not pick a prerelease that a dependency asks for, so without the flag the pinned install fails to resolve. Without the pin, that uv installs SGLang 0.5.9 with no warning {{docs}}. Since 0.12.0, uv picks a prerelease when no stable release fits.

Now check the version:

```bash
sglang version
```

```listing
title: the installed version
source: capture/gpu/out-l4/sglang-version.txt
lang: text
---
$ sglang version
sglang version: 1.0.0
git revision: N/A
```

If you see another version, the install picked another release. Run the install command again with the version pinned.

## Start the server

Start the server in the environment where you installed SGLang. This is the command of our recorded L4 run:

```bash
sglang serve --model-path Qwen/Qwen3-8B --host 127.0.0.1 --port 30000 \
  --enable-cache-report --enable-metrics --mem-fraction-static 0.85
```

With Docker, run the same server inside the container. Mount your Hugging Face cache, so the weights download once:

```bash
docker run --rm --gpus all --ipc=host --shm-size 32g -p 127.0.0.1:30000:30000 \
  -v "$HOME/.cache/huggingface:/root/.cache/huggingface" \
  lmsysorg/sglang:v1.0.0 \
  sglang serve --model-path Qwen/Qwen3-8B --host 0.0.0.0 --port 30000 \
  --enable-cache-report --enable-metrics --mem-fraction-static 0.85
```

We ran the uv path, with SGLang 1.0.0. The Docker command follows the SGLang install page {{docs}}. It uses `--host 0.0.0.0` because the port must be open outside the container. The `127.0.0.1:` prefix on `-p` keeps that port on your own machine. The server has no API key, so do not publish it on a network interface.

Three flags in the command are our choice:

- `--enable-cache-report` puts `cached_tokens` in every response. Without it, a client cannot see the cache hits of its own request.
- `--enable-metrics` turns on the `/metrics` endpoint, which [section 1.2](#s-check-that-the-server-is-healthy) reads.
- `--mem-fraction-static 0.85` sets how much GPU memory SGLang takes. [Section 3.2](#s-mem-fraction-static-and-startup-sizing) shows how to choose the value.

The first start downloads the weights. Then the server sizes its memory and prepares its kernels. Wait for the last line of this listing:

```listing
title: the startup lines of our L4 server
source: capture/gpu/out-l4/server-default.log
lang: text
note: Five lines from the startup log. The import, download, and warning lines between them are cut.
---
[2026-12-05 15:30:40 PID2560356] KV Cache is allocated. dtype: torch.bfloat16, #tokens: 22939, K size: 1.58 GB, V size: 1.58 GB
…
[2026-12-05 15:31:12 PID2560356] max_total_num_tokens=22939, chunked_prefill_size=4096, max_prefill_tokens=16384, max_running_requests=2048, context_len=40960, available_gpu_mem=1.39 GB
…
[2026-12-05 15:31:12 PID2560356] Tree cache initialized: source=default impl=UnifiedRadixCache hybrid_swa=False hybrid_ssm=False hicache_attached=False
[2026-12-05 15:31:12] Engine startup timings (s): load_weight=3.64, kv_cache_allocation=0.45, scheduler_e2e=40.48, cuda_graph={prefill=29.33, decode=2.13, target_verify=0.00, draft_prefill=0.00, draft_decode=0.00, draft_extend=0.00}, tokenizer_e2e=51.63
…
[2026-12-05 15:31:14] The server is fired up and ready to roll!
```

Our weights were already on disk, so loading them took 3.64 s. The start still took about 52 s. More than half of it, 29.33 s, went to the capture of CUDA graphs for prefill. On 0.5.22 the same start on the same card took 69 s, with 48.33 s of prefill graph capture. A later start on the same machine can reuse the compiled kernels from `~/.cache/sglang`.

### If the server does not start

Read the last error line in the log, then find it here:

- **The log names `Python.h`, `nvcc`, or `-lcudart`.** The host has no full CUDA toolkit. Use the Docker path, or apply the four repairs in [section 7.1](#s-operating-sglang).
- **The log says the GPU is out of memory.** The model and its cache do not fit. Lower `--mem-fraction-static`, or use a smaller model. [Section 3.2](#s-mem-fraction-static-and-startup-sizing) shows the crash and the fix.
- **The download fails.** Check the network and the model name. With `HF_HUB_OFFLINE=1`, the model must already be in the cache.
- **Another program uses port 30000.** Start the server with `--port 30001`, and use that port in every request below.

## Send a request with curl

Open a second terminal. Send a request to the native API of SGLang:

```bash
curl -s http://127.0.0.1:30000/generate \
  -H 'Content-Type: application/json' \
  -d '{"text": "The capital of France is", "sampling_params": {"max_new_tokens": 12, "temperature": 0}}'
```

Our L4 server answered like this:

```listing
title: the answer from the native API
source: capture/gpu/out-l4/generate.txt
lang: json
note: Cut from the /generate response. The token ids, the request id, and the timing fields other than e2e_latency are cut.
---
  "text": " Paris. The capital of Italy is Rome. The capital of",
…
  "meta_info": {
…
    "finish_reason": {
      "type": "length",
      "length": 12
…
    "prompt_tokens": 5,
…
    "completion_tokens": 12,
    "cached_tokens": 2,
…
    "e2e_latency": 0.7250392073765397,
```

At temperature 0, your text with `Qwen/Qwen3-8B` can match ours word for word. The answer stopped after 12 tokens because we asked for 12, and `finish_reason` says `length`.

Two of the five prompt tokens were already in the cache. At startup, the server sent itself the prompt "The capital city of France is". Our prompt shares its first two tokens with that warm-up prompt, so the prefix cache skipped them.

## Send the same question through the OpenAI API

Most clients use the OpenAI chat API, and SGLang serves it on the same port. First, send a chat request with curl:

```bash
curl -s http://127.0.0.1:30000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model": "default", "messages": [{"role": "user", "content": "Name one planet. Answer in one word."}], "max_tokens": 64, "temperature": 0, "chat_template_kwargs": {"enable_thinking": false}}'
```

```listing
title: the answer from the OpenAI chat API
source: capture/gpu/out-l4/generate.txt
lang: json
note: Cut from the /v1/chat/completions response. The id, the timestamp, and the metadata block are cut.
---
  "model": "default",
…
      "message": {
        "role": "assistant",
        "content": "Earth",
…
      "finish_reason": "stop",
…
  "usage": {
    "prompt_tokens": 21,
    "total_tokens": 23,
    "completion_tokens": 2,
    "prompt_tokens_details": {
      "cached_tokens": 0
    },
    "reasoning_tokens": 0,
    "completion_tokens_details": {
      "reasoning_tokens": 0
    }
  },
```

The question has seven words and became 21 prompt tokens. The chat template adds role markers around the message, so count them when you plan the context length. `"enable_thinking": false` turns off the thinking mode of Qwen3, so the answer is one word, and `reasoning_tokens` is 0. At 1.0.0 the usage block also always has `completion_tokens_details`, which repeats `reasoning_tokens` in the place that OpenAI uses {{code}}.

Now send the same request from Python with the OpenAI client:

```python
from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:30000/v1", api_key="none")
response = client.chat.completions.create(
    model="default",
    messages=[{"role": "user", "content": "Name one planet. Answer in one word."}],
    max_tokens=64,
    temperature=0,
    extra_body={"chat_template_kwargs": {"enable_thinking": False}},
)
print(response.choices[0].message.content)
```

The script prints the `content` field of the response. Our capture sent the same JSON body with the Python standard library and got `Earth`. Without `--api-key` on the server, SGLang does not check the key, so any value works.

## Stop the server

Press **Ctrl+C** in the server terminal to stop the server {{docs}}. In production, send the stop signal to the main process only. [Section 7.1](#s-operating-sglang) explains why.

## On an Apple silicon Mac

SGLang also runs on Apple silicon through its MLX backend. You need macOS 14 or newer and about 8 GB of free disk. Install SGLang 1.0.0 from the tag with the MLX extra:

```bash
git clone --branch v1.0.0 --depth 1 https://github.com/sgl-project/sglang.git
cd sglang
uv venv -p 3.12 .venv && source .venv/bin/activate
cp python/pyproject_other.toml python/pyproject.toml
uv pip install -e "python[srt_mps]"
```

On our Mac, the install of 0.5.22 took 3 minutes and 15 seconds. Start a server with a small 4-bit model:

```bash
SGLANG_USE_MLX=1 sglang serve --model-path mlx-community/Qwen3-0.6B-4bit \
  --disable-decode-cuda-graph --disable-prefill-cuda-graph \
  --enable-cache-report --mem-fraction-static 0.4
```

The two graph flags follow the Apple page of the 1.0.0 docs {{docs}}. Our Mac run used `--disable-cuda-graph`, which 0.5.22 accepts and 1.0.0 rejects at startup. Our Mac results come from that 0.5.22 run.

Then send the same `/generate` request as above. On 0.5.22 our Mac answered " Paris, and the capital of Germany is Berlin. The capital". The smaller model gives other text, and the token counts stay the same. Set `--mem-fraction-static` on a Mac that you also use for other work. [Section 3.2](#s-mem-fraction-static-and-startup-sizing) shows the crash we got without it.

```takeaways
- Pin the SGLang version in the install command and in the image tag.
- Use the Docker image on a host that has only the GPU driver.
- Start the server with --enable-cache-report and --enable-metrics.
- Wait for the ready line before you send the first request.
- Compare your first answers with the recorded ones before you change any setting.
```

Sources: capture/gpu/out-l4/sglang-version.txt, capture/gpu/out-l4/server-default.command.txt, capture/gpu/out-l4/server-default.log, capture/gpu/out-l4/generate.txt, capture/gpu/out-l4/environment.json, capture/one_request.py, capture/gpu/incidents/l4-toolchain-failures.txt, capture/out/generate.txt; docs/docs/get-started/install.mdx and docs/docs/get-started/quickstart.mdx at v1.0.0; docs/docs/hardware-platforms/apple_metal.mdx and python/pyproject_other.toml at v1.0.0; python/sglang/srt/entrypoints/openai/protocol.py (UsageInfo) at v1.0.0; the SGLang v1.0.0 release notes (install); docker hub tags latest and v1.0.0, read 2026-12-05; L4 capture files recorded on SGLang 1.0.0 and Mac capture files recorded on SGLang 0.5.22; where the text names 0.5.22 behaviour, the same files at v0.5.22; the SGLang v1.0.0 release notes.
