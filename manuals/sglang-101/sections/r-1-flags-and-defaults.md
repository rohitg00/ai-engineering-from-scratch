# Flags and defaults

> These are the flags this manual changes or explains, with the default the code sets, the value our Mac resolved, and when to change it.

At 1.0.0, `sglang serve --help` lists 544 options. Our [captured help output](manuals/sglang-101/capture/out/serve-help.txt) is from 0.5.22. The defaults below are those of the 1.0.0 code, and every one of them is the same as at 0.5.22. The "On our Mac" values come from our 0.5.22 runs.

Most of them never matter to you. The table below holds the main ones this manual uses. The sections name a few more flags where they apply.

Many defaults are `None` in the code. A startup hook replaces them with a value that depends on the GPU, the model, and the free memory. The "On our Mac" column shows that resolved value, from the `server_args` line of [the default server log](manuals/sglang-101/capture/out/server-default.log).

## Memory and admission

| Flag | Default in the code | On our Mac | Change it when | Section |
|---|---|---|---|---|
| `--mem-fraction-static` | `None`, derived from GPU size at startup | `0.4`, set by the kit | the machine runs other programs, or the server crashes on large batches | [3.2](#s-mem-fraction-static-and-startup-sizing) |
| `--max-total-tokens` | `None`, derived from the memory budget | 181,574 tokens in the pool | you want a fixed pool size for a test | [2.3](#s-admission-and-retraction) |
| `--max-running-requests` | `None`, derived from the pool and the context length | 4,096 | you know your concurrency limit, or you turn on speculative decoding | [2.3](#s-admission-and-retraction) |
| `--chunked-prefill-size` | `None`, derived from GPU memory | 4,096 | long prompts stall decode, or prefill is too slow | [2.2](#s-the-scheduler-loop-and-schedule-policy) |
| `--max-prefill-tokens` | 16,384 | 16,384 | rarely | [2.2](#s-the-scheduler-loop-and-schedule-policy) |
| `--schedule-conservativeness` | 1.0 | 1.0 | you see retractions in the log, raise it | [2.3](#s-admission-and-retraction) |
| `--page-size` | `None`, derived per attention backend | 1 | the attention backend needs pages | [3.1](#s-kv-bytes-per-token-and-the-kv-pool) |

## Scheduling

| Flag | Default in the code | On our Mac | Change it when | Section |
|---|---|---|---|---|
| `--schedule-policy` | `fcfs` | `fcfs` | many queued requests share long prefixes, try `lpm` | [2.2](#s-the-scheduler-loop-and-schedule-policy) |
| `--disable-overlap-schedule` | `False` | `False` | only to debug, and on MLX only after a test, because it crashed our 0.5.22 server | [2.4](#s-the-overlap-scheduler) |
| `--stream-interval` | 1 | 1 | you stream to many clients and want fewer messages | [2.5](#s-streaming-stop-strings-and-the-openai-api) |

## Cache

| Flag | Default in the code | On our Mac | Change it when | Section |
|---|---|---|---|---|
| `--disable-radix-cache` | `False` | `False` | only to measure the cache, as our kit does | [3.3](#s-radixcache) |
| `--radix-eviction-policy` | `lru` | `lru` | a few prefixes are hot and many are cold | [3.5](#s-eviction-policies-and-hicache) |
| `--enable-hierarchical-cache` | off | off | the working set of prefixes is larger than GPU memory | [3.5](#s-eviction-policies-and-hicache) |
| `--kv-cache-dtype` | `auto` | `auto` | you need more context per GPU and can test the quality | [4.3](#s-quantization) |
| `--enable-cache-report` | `False` | `True`, set by the kit | always, so clients see `cached_tokens` | [3.4](#s-prefix-friendly-prompts) |

## Execution

| Flag | Default in the code | On our Mac | Change it when | Section |
|---|---|---|---|---|
| `--attention-backend` | `None`, chosen per GPU and model | `torch_native`, which MLX does not use | you measured a better backend for your model | [4.2](#s-attention-backend) |
| `--grammar-backend` | `None`, which resolves to `xgrammar` | `xgrammar` | a grammar fails to compile | [4.5](#s-structured-outputs-with-xgrammar) |
| `--disable-decode-cuda-graph`, `--disable-prefill-cuda-graph` | `False` | `True` through the 0.5.22 flag `--disable-cuda-graph` | on Apple silicon, where CUDA graphs do not exist, and to debug a graph fault | [4.1](#s-forwardmode-and-cuda-graphs) |
| `--speculative-algorithm` | `None` | `None` | decode latency at low concurrency matters most | [4.4](#s-speculative-decoding) |
| `--enable-deterministic-inference` | `False` | `False` | you need the same output for the same input in any batch | [4.6](#s-deterministic-inference-and-logprobs) |

SGLang 1.0.0 removed `--disable-cuda-graph`, and a launch that passes it stops at startup {{code}}. Use the two flags in the table, or `--cuda-graph-backend-decode disabled` and `--cuda-graph-backend-prefill disabled`. All four exist at 0.5.22 too.

## Parallelism and operations

| Flag | Default in the code | On our Mac | Change it when | Section |
|---|---|---|---|---|
| `--tp-size` | 1 | 1 | one GPU cannot hold the weights | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| `--dp-size` | 1 | 1 | one copy of the model is saturated and you have GPUs for another | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| `--attn-dp-size` | 1 | 1 | you serve an MLA model such as DeepSeek on many GPUs | [6.1](#s-tp-size-dp-size-and-attn-dp-size) |
| `--ep-size` | 1 | 1 | you serve a large MoE model | [6.2](#s-moe-serving-deepep-and-eplb) |
| `--enable-metrics` | `False` | `True`, set by the kit | always in production | [5.2](#s-the-metrics-endpoint) |
| `--watchdog-timeout` | 300 s | 300 s | a single forward pass can take longer than five minutes | [7.1](#s-operating-sglang) |

Sources: python/sglang/srt/arg_groups/fields/schedule.py, memory.py, exec_.py, model.py, parallel.py, spec.py, serving.py, observability.py, device.py at v1.0.0; capture/out/serve-help.txt, server-default.log, server-small-pool.log; capture files recorded on SGLang 0.5.22; where the text names 0.5.22 behaviour, the same files at v0.5.22; the SGLang v1.0.0 release notes.
