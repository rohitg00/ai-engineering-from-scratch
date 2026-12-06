# SGLang 101 capture kit

This kit starts the real SGLang server on Apple silicon through its MLX backend, sends requests to it, runs the official benchmark, and writes what it sees to `out/`. Every listing and every measured number in the manual comes from these files.

The kit targets SGLang 1.0.0. The L4 profile was recorded again on SGLang 1.0.0 on 2026-12-05 and 2026-12-06: `gpu/summary/l4.json`, every file in `gpu/out-l4/` that `gpu/run.py` names, including the `bench-random-c1`, `c8`, `c32`, and `c64` `.jsonl` records and their `.txt` reports, the sweep cuts listed below, and `gpu/out-l4/smoke-1.0/`. Every file in `out/` and `gpu/out-gb10/`, `gpu/summary/gb10.json`, `gpu/summary/l4-throttled.json`, `gpu/summary/miles-gb10.json`, `gpu/incidents/`, and `gpu/summary/v0.5.22/l4.json` (the frozen 0.5.22 L4 summary that the vLLM, throttle and shared-card figures read) stay SGLang 0.5.22 records.

### The 1.0 L4 rerun

- Host: two NVIDIA L4, driver 615.71.09, no CUDA toolkit. `sglang==1.0.0`, `sgl-router==0.1.0`, `flashinfer-jit-cache==0.7.4+cu130` with `flashinfer-jit-cache-sm89`, from `https://flashinfer.ai/whl/cu130`, and `mooncake-transfer-engine-cuda13==0.3.14` for the `pd` configs, with `LD_LIBRARY_PATH` set to the `lib64` folder of `CUDA_HOME`.
- Toolchain: `C_INCLUDE_PATH` at the headers of a `uv` Python 3.12 build, `CUDA_HOME` at a folder with `bin`, `include` and `nvvm` linked from `nvidia/cu13` in site-packages and a `lib64` folder with `libcudart.so`. `HF_HUB_OFFLINE=1` and `SGLANG_KIT_DATASET` pointed at the local ShareGPT file.
- Sweeps used `--cool 72`, as the 0.5.22 runs did. One-card configurations ran on both cards at once, on ports 30000 and 31000. The two-card configurations ran alone afterwards.
- `gpu/run.py` on the `l4` profile records `server-eagle3-no-env.log` as a normal start, because the L4 draft declares the same context as its target.
- `pd` ran three seeds per point. `pd-swap` ran one seed per point, seed 1, at all seven concurrencies, and the sections say "one run per point on 1.0" next to its numbers. `tp2` started but hung in NCCL initialization on both free cards, so it has no runs. `gpu/incidents/l4-tp2-nccl-init-hang-1.0.txt` records it.
- The `vllm` configurations were not part of this rerun. Their 0.5.22 numbers stay in `gpu/summary/v0.5.22/l4.json`.
- Sweep cuts in `gpu/out-l4/` recut from the 1.0 runs: `server-load-default.log`, `server-load-fp8.log`, `server-load-eagle3.log`, `server-load-triton.log`, `server-load-graphs-on-off.log`, `server-load-c64-scheduler.log`, `server-prefix-default.log`, `server-prefix-no-radix-cache.log`, `server-small-pool-bf16-fp8.log`, `server-waves-default.log`, `server-working-set-default.log`, `server-working-set-hicache.log`. The other cuts in that folder stay 0.5.22 records.

## Requirements

- An Apple silicon Mac with macOS 14 or newer.
- SGLang 1.0.0 installed from the `v1.0.0` tag with `python/pyproject_other.toml` and the `srt_mps` extra, as the checklist below shows.
- The `sglang` command on `PATH`, and network access the first time, to download `mlx-community/Qwen3-0.6B-4bit` into the Hugging Face cache.

## Run

```bash
python3 capture/run.py           # record everything into capture/out/
python3 capture/run.py --check   # record into a temporary directory and compare
python3 capture/run.py --only small-pool   # record one server configuration
```

Run the commands with the Python of the SGLang environment. A full run starts four servers and takes 20 to 25 minutes on the recording Mac. `--check` takes the same time. Without SGLang 1.0.0 and MLX on Apple silicon, `--check` prints `skipped` with the reason and exits 0.

## What it records

| Server | Flags added to the common flags | Files |
|---|---|---|
| default | none | `generate.txt`, `cache-experiment.txt`, `bench-random-c1.txt`, `bench-random-c8.txt`, `bench-random-c32.txt`, `bench-shared-prefix.txt`, `metrics.txt` |
| no-radix-cache | `--disable-radix-cache` | `no-radix-cache-bench-shared-prefix.txt`, `no-radix-cache-metrics.txt` |
| no-overlap | `--disable-overlap-schedule` | `no-overlap-bench-random-c8.txt` (the server crashes, see the log) |
| small-pool | `--max-total-tokens 4096` | `small-pool-bench-long-output-c16.txt`, `small-pool-metrics.txt` |

The common flags are `--model-path mlx-community/Qwen3-0.6B-4bit --disable-decode-cuda-graph --disable-prefill-cuda-graph --enable-cache-report --enable-metrics --mem-fraction-static 0.4`, with `SGLANG_USE_MLX=1`. The 0.5.22 records in `out/` show `--disable-cuda-graph`, which SGLang 1.0 removes. Each server writes `server-<name>.log`, and `server-<name>.command.txt` holds its exact command. `serve-help.txt` is the output of `sglang serve --help`, and `environment.json` records the versions. The benchmark JSONL files beside each `.txt` hold the per-run records the benchmark writes.

`one_request.py` sends one native `/generate` request and one OpenAI chat request. `cache_experiment.py` sends the same 3,000-token system prompt five times in three forms: unchanged, with a random request id at the start, and with the same id at the end.

## What `--check` compares

Timings change on every run, so the check compares the facts that must stay the same:

- the generated text and the token counts at temperature 0;
- the median cached tokens of each cache case, and whether the two id cases stay under 50 and over 2,900;
- the successful requests and the input and output token totals of each benchmark;
- `bytes_per_slot`, the tree cache line, and any `RuntimeError` line in each server log;
- the set of metric names and the set of `sglang serve` options;
- the server commands.

Absolute home paths in benchmark output are replaced with `~`.

`oom-exploratory.log` was not recorded by this kit. It comes from an exploratory run before the kit existed, with the default memory fraction, and section 3.2 says so.

## The GPU kit

`gpu/` holds a second kit for one NVIDIA GPU. It needs Linux, an NVIDIA driver, `sglang==1.0.0` from PyPI, and the `sglang` command on `PATH`. The `pd` and `pd-swap` configs also need `sgl-router==0.1.0` from PyPI and the `sgl-router` command on `PATH`. We recorded it on our own machines, not in CI. Before the first server starts, `run.py` and `sweep.py` download the models and the ShareGPT file that the `random` dataset of `sglang.benchmark.serving` reads, and pass that file with `--dataset-path`. They then set `HF_HUB_OFFLINE=1` for every server and benchmark, so no capture contacts the Hub. After one run, or with the models already in your Hugging Face cache, the kit works with no network if you set `HF_HUB_OFFLINE=1` yourself. Set `SGLANG_KIT_DATASET` to a local copy of `ShareGPT_V3_unfiltered_cleaned_split.json` to skip that download. Choose the hardware profile with `SGLANG_KIT_PROFILE`:

| Profile | Models | Memory fraction | Output |
|---|---|---|---|
| `gb10` | `Qwen/Qwen3-30B-A3B-Instruct-2507`, its FP8 checkpoint, and the EAGLE-3 draft `lmsys/SGLang-EAGLE3-Qwen3-30B-A3B-Instruct-2507-SpecForge-Nex` | 0.7 | `gpu/out-gb10/`, `gpu/summary/gb10.json` |
| `l4` | `Qwen/Qwen3-8B`, `Qwen/Qwen3-8B-FP8`, and the EAGLE-3 draft `Tengyunw/qwen3_8b_eagle3` | 0.85 | `gpu/out-l4/`, `gpu/summary/l4.json` |

```bash
SGLANG_KIT_PROFILE=gb10 python3 capture/gpu/run.py
SGLANG_KIT_PROFILE=gb10 python3 capture/gpu/run.py --check
python3 capture/gpu/sweep.py --profile gb10 --sweep load --configs default fp8 eagle3 no-cuda-graph
python3 capture/gpu/summarize.py gb10
```

| File | What it does |
|---|---|
| `gpu/run.py` | starts eight servers: default, no CUDA graph, no radix cache, no overlap, a 4,096-token pool, FP8 weights with an FP8 KV cache, EAGLE-3, and deterministic inference. `eagle3-no-env` checks the EAGLE-3 context length refusal on the `gb10` profile and records the start on `l4`, whose draft declares the same context as its target, and `--only idle-probe` runs `ttft_idle_probe.py` |
| `gpu/offline.py` | downloads the models and the ShareGPT file once, then sets `HF_HUB_OFFLINE=1` and adds `--dataset-path` to every `random` benchmark |
| `gpu/sweep.py` | runs the `load`, `rate`, `prefix`, `waves`, `working-set`, and `mixed` sweeps with seeds 1, 2, and 3 and `--output-details`, into `gpu/runs/<profile>/<sweep>/<config>/`. The `dp2`, `dp2-tokens`, `tp2`, `moe-tp2`, `pd`, and `pd-swap` configs need two GPUs in `CUDA_VISIBLE_DEVICES`, and `vllm` starts vLLM with the same KV pool as SGLang on that card. `pd` and `pd-swap` start `sgl-router --model-id <model> --worker-urls <prefill> <decode>` and wait for its `/readyz` |
| `gpu/miles_grpo.py` | runs a short GRPO job with Miles inside the `radixark/miles` image, plain or with `MILES_TRUE_ON_POLICY=1`, for `MILES_NUM_ROLLOUT` steps (12 by default), with an optional `MILES_SEED` for the train and rollout seeds |
| `gpu/miles_summary.py` | reduces Miles logs to `gpu/summary/miles-gb10.json`: per-step reward, response length, rollout time, the rollout and training log-probability gap, and the phase timers |
| `gpu/summarize.py` | reduces the runs to `gpu/summary/<profile>.json`: the median, lowest, and highest value of each point, goodput, and TTFT and TPOT quantiles |
| `gpu/determinism_probe.py` | sends one prompt at temperature 0 alone five times, then five times inside a batch of 16, and counts the different answers |
| `gpu/structured_probe.py` | sends one question without a schema, then with a new JSON schema, the same schema twice more, and a second new schema |
| `gpu/incidents/` | the evidence of the incidents the manual tells: the toolchain failures on the L4, the thermal throttle, the memory guard on the GB10, and the driver memory messages |

Before each sweep run, `gpu/sweep.py` waits up to 900 s for the GPU to cool to 65 C. During the run it samples `nvidia-smi` once a second into a `.gpu.csv` file beside the run. `gpu/summarize.py` adds the median SM clock, the highest temperature, and the share of samples with a thermal slowdown bit to each point. Goodput counts the requests with a first token under 1 s and a mean time per token under 100 ms.

The `vllm` config needs vLLM in its own environment, named by `VLLM_BIN`. It pins `--num-gpu-blocks-override` to the pool that SGLang got on the same card, 1,506 blocks of 16 tokens on a clean L4, and caps `--max-model-len` at 8,192, because vLLM refuses to start when its pool cannot hold one request at the full context. It also sets `VLLM_USE_FLASHINFER_SAMPLER=0`. On our L4 the FlashInfer 0.7.0.post1 sampler that `pip install vllm` brought did not compile with the CUDA 13.4 compiler of the same install, and the benchmark samples greedily.

The EAGLE-3 server of the `gb10` profile needs `SGLANG_ALLOW_OVERWRITE_LONGER_CONTEXT_LEN=1`, because the draft declares a 2,048-token context and the target declares 262,144. The kit sets it and writes it into `server-eagle3.command.txt`.

`--check` of the GPU kit compares the token and request counts of each benchmark, the generated token counts, whether each structured answer is valid, the number of different answers alone at temperature 0, the metric names, the server commands, and the `max_running_requests` line of each server log. Without Linux, CUDA, and enough GPU memory for the profile, it prints `skipped` with the reason and exits 0.

## Rerun checklist for SGLang 1.0

The manual documents SGLang 1.0.0, and its measurements still come from 0.5.22. This rerun replaces them. Use record runs, never `--check`. A check compares against the 0.5.22 files, so it reports drift by design.

### Mac, Apple silicon

```bash
git clone --branch v1.0.0 --depth 1 https://github.com/sgl-project/sglang.git
cd sglang
uv venv -p 3.12 .venv && source .venv/bin/activate
cp python/pyproject_other.toml python/pyproject.toml
uv pip install -e "python[srt_mps]"
cd <this repository>/manuals/sglang-101
python3 capture/run.py
python3 capture/shutdown_probe.py capture/out/shutdown-exploratory.log > capture/out/shutdown-exploratory.txt
```

`capture/run.py` rewrites every file in `out/` except `oom-exploratory.log` and the two shutdown files, including `serve-help.txt`, `environment.json`, and every `server-*.command.txt`. Expect `serve-help.txt` to change, because 1.0 removes and adds options. `shutdown_probe.py` writes the server log to its argument and prints what the client saw, which the redirect saves.

### GPU profiles, l4 and gb10

Install `sglang==1.0.0` and `sgl-router==0.1.0` in one environment on each machine. Start from a kit with no 0.5.22 results in `gpu/runs/<profile>/`. `sweep.py` skips every point whose `.jsonl` exists, and `summarize.py` reads every folder under that directory, so old runs would mix with new ones. For the L4 rerun we copied the kit from this branch into a new folder on the node, which had no `gpu/runs/`, and kept the 0.5.22 runs in the old copy. Moving `gpu/runs/<profile>/` to a folder outside `gpu/runs/` does the same. Runs of the current session stay in place, so an interrupted sweep resumes. Then run, from `manuals/sglang-101`, with `SGLANG_KIT_PROFILE` and `--profile` set to `l4` or `gb10`:

```bash
SGLANG_KIT_PROFILE=l4 python3 capture/gpu/run.py
python3 capture/gpu/sweep.py --profile l4 --sweep load --configs default fp8 eagle3 no-cuda-graph triton graphs-on-b graphs-off-b sglang-h2h vllm dp2 dp2-tokens
python3 capture/gpu/sweep.py --profile l4 --sweep rate --configs default fp8 sglang-h2h vllm dp2
python3 capture/gpu/sweep.py --profile l4 --sweep prefix --configs default no-radix-cache small-pool fp8-small-pool sglang-h2h vllm vllm-no-prefix-cache
python3 capture/gpu/sweep.py --profile l4 --sweep waves --configs default fp8 mixed-chunk sglang-h2h vllm
python3 capture/gpu/sweep.py --profile l4 --sweep working-set --configs default hicache
python3 capture/gpu/sweep.py --profile l4 --sweep mixed --configs default chunk-1024 mixed-chunk
python3 capture/gpu/sweep.py --profile l4 --sweep load --configs pd pd-swap tp2
python3 capture/gpu/summarize.py l4
```

```bash
SGLANG_KIT_PROFILE=gb10 python3 capture/gpu/run.py
python3 capture/gpu/sweep.py --profile gb10 --sweep load --configs default fp8 eagle3 no-cuda-graph default-kv-max fp8-kv-max graphs-on-b graphs-off-b
python3 capture/gpu/sweep.py --profile gb10 --sweep rate --configs default fp8 default-kv-max fp8-kv-max
python3 capture/gpu/sweep.py --profile gb10 --sweep prefix --configs default no-radix-cache
python3 capture/gpu/sweep.py --profile gb10 --sweep waves --configs default fp8 graphs-on-b mixed-chunk
python3 capture/gpu/sweep.py --profile gb10 --sweep working-set --configs default
python3 capture/gpu/sweep.py --profile gb10 --sweep mixed --configs default chunk-1024 chunk-8192 graphs-on-b mixed-chunk
python3 capture/gpu/summarize.py gb10
```

These config lists are the ones that `gpu/summary/l4.json` and `gpu/summary/gb10.json` hold today. The `mixed` sweep of the L4 summary also has `default-second`, a second `default` run kept under its own name. Repeat it by moving the first `default` folder aside and running `default` again.

What each run needs:

- `dp2`, `dp2-tokens`, `tp2`, `moe-tp2`, `pd`, and `pd-swap` need two GPUs in `CUDA_VISIBLE_DEVICES`. On our L4 node the second GPU was shared during the 0.5.22 runs and free during the 1.0 runs, so book it first.
- Every `vllm` config needs vLLM in its own environment, named by `VLLM_BIN`. The `vllm-lock-*` configs also need `SWEEP_LOCK_CLOCK`.
- The `pd` configs need Mooncake in the same environment: `mooncake-transfer-engine-cuda13`, 0.3.14 in our 1.0 runs, and `libcudart.so.13` on `LD_LIBRARY_PATH`. On our L4 host that was the `lib64` folder of the `CUDA_HOME` above.
- The `pd` configs need the `sgl-router` command. They route with its default policy, so the servers start without `--kv-events-config`. A router with `--policy cache_aware` needs that flag on every server, or it logs `kv-events: worker is not publishing; cache-aware routing disabled for this worker` and routes by load.
- `sgl-router` keeps its port and answers for 30 s after SIGTERM, its default `--shutdown-drain-secs`. A new router on that port fails with `Address already in use` in that time. So `sweep.py` waits up to 90 s for each port to be free before it starts a server or a router.

### Rebuild and check

```bash
cd ../..
node manuals/_shared/figkit.js build manuals/sglang-101
node scripts/audit_manuals.js --manual sglang-101
```

The two commands run from the repository root, two levels above `manuals/sglang-101`.

These files regenerate:

- `out/*` on the Mac, and `gpu/out-l4/*` and `gpu/out-gb10/*` from `gpu/run.py`.
- `gpu/summary/l4.json` and `gpu/summary/gb10.json` from `gpu/summarize.py`.
- The 13 chart figures that read those two summaries: fig-3-2c, fig-3-3c, fig-3-5c, fig-4-3b, fig-4-3c, fig-4-4b, fig-4-4c, fig-5-1c, fig-5-1d, fig-5-1e, fig-5-1g, fig-5-1h, and fig-6-2c.
- Five chart figures read the frozen `gpu/summary/v0.5.22/l4.json` instead, and do not change with a rerun: fig-5-1f with `gpu/summary/l4-throttled.json`, fig-5-3c, fig-5-3d, and fig-5-3e for the vLLM comparison, and fig-6-1c for the shared-card incident. Point a figure at `gpu/summary/l4.json` only when its section moves to the new runs.

The kit does not write these, so they stay 0.5.22 records until someone repeats them by hand:

- `gpu/incidents/`, `out/oom-exploratory.log`, `gpu/summary/l4-throttled.json`, and `gpu/out-miles/` with `gpu/summary/miles-gb10.json`.
- Files in `gpu/out-l4/` and `gpu/out-gb10/` that `gpu/run.py` does not name, such as `bench-pd-swap.txt`. Each one is a cut from a sweep run. Cut it again from the new run in `gpu/runs/`.

After the rerun, change the pin in `manual.json` to the date you ran. Then change the label at the top of each section to name the version of each machine's numbers, keep the 0.5.22 label on the Mac, GB10, vLLM and incident records, and read every listing against its new source file.
