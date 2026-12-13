# Evidence: cheatsheets/sglang-serving.md

Abbreviations: S = manuals/sglang-101/sections, R = manuals/sglang-101, C = manuals/sglang-101/capture, O = manuals/sglang-101/capture/gpu/out-l4.

## Start a server (annotated-code, 3 lines)
- HF_HUB_OFFLINE=1 for offline runs: C/README.md:52
- sglang serve flags --model-path, --host, --port: O/server-default.command.txt:1
- --enable-cache-report, --enable-metrics, --mem-fraction-static 0.85: O/server-default.command.txt:1
- /ready returns 200 when ready: S/7-1-operating-sglang.md:16

## Three processes (architecture, 6 nodes)
- Client sends POST /generate: S/1-1-install-sglang-and-serve-your-first-model.md:135
- TokenizerManager converts text to token ids: S/2-1-sglang-serve-and-the-three-processes.md:20
- Scheduler runs batches over the KV pool: S/2-1-sglang-serve-and-the-three-processes.md:24
- Detokenizer turns ids back to text: S/2-1-sglang-serve-and-the-three-processes.md:26
- Model on GPU runs the forward pass: S/2-1-sglang-serve-and-the-three-processes.md:28
- KV pool stores slots per token: S/3-1-kv-bytes-per-token-and-the-kv-pool.md:32

## Requests and checks (task-table, 8 rows)
- POST /generate native request: S/1-1-install-sglang-and-serve-your-first-model.md:135
- POST /v1/chat/completions OpenAI format: S/2-5-streaming-stop-strings-and-the-openai-api.md:22
- meta_info field cached_tokens: S/2-5-streaming-stop-strings-and-the-openai-api.md:32
- /ready readiness probe: S/7-1-operating-sglang.md:16
- --random-range-ratio 1.0: S/5-1-sglang-benchmark-serving.md:44
- --max-concurrency 8: S/5-1-sglang-benchmark-serving.md:48
- --request-rate for fixed arrivals: S/5-1-sglang-benchmark-serving.md:74
- test_deterministic with --n-trials and --test-mode: S/4-6-deterministic-inference-and-logprobs.md:52

## Benchmark your server (command-table, 4 rows)
- python -m sglang.benchmark.serving --backend sglang --port 30000 --dataset-name random --num-prompts 32 --max-concurrency 8 --seed 7: S/5-1-sglang-benchmark-serving.md:29-31
- --random-input-len 512 --random-output-len 128: S/5-1-sglang-benchmark-serving.md:30
- --random-range-ratio default 0.0 halves the average prompt: S/5-1-sglang-benchmark-serving.md:44,49
- --request-rate sends on a schedule, a cap is a closed loop: S/5-1-sglang-benchmark-serving.md:46,308

## Defaults that matter (defaults, 7 rows)
- --schedule-policy fcfs: S/2-2-the-scheduler-loop-and-schedule-policy.md:68
- --schedule-conservativeness 1.0: S/2-3-admission-and-retraction.md:24
- --radix-eviction-policy lru: S/3-5-eviction-policies-and-hicache.md:20
- --kv-cache-dtype auto: S/3-1-kv-bytes-per-token-and-the-kv-pool.md:72
- --stream-interval 1: S/2-5-streaming-stop-strings-and-the-openai-api.md:62
- --tp-size 1: S/6-1-tp-size-dp-size-and-attn-dp-size.md:22
- sgl-router --policy round_robin default, cache_aware for chat with --kv-events-config: S/6-4-sgl-model-gateway.md:70,83

## Fix these errors (troubleshooting, 7 rows)
- [METAL] Command buffer execution failed, 87 percent pool, 0.4 fix: S/3-2-mem-fraction-static-and-startup-sizing.md:22, 60
- Median TTFT near 28 s, admission queue: S/2-3-admission-and-retraction.md:72
- KV cache pool is full. Retract requests. with max_new_tokens: S/2-3-admission-and-retraction.md:97
- The memory capacity is unbalanced, no flag disables it: S/6-1-tp-size-dp-size-and-attn-dp-size.md:115
- cuda graph: False under load, --cuda-graph-max-bs-decode: S/4-1-forwardmode-and-cuda-graphs.md:72
- ambiguous option --cuda-graph-max-bs, split flags: S/4-1-forwardmode-and-cuda-graphs.md:162
- #cached-token: 0 with random ID at start: S/3-4-prefix-friendly-prompts.md:12

## Tune in this order (flow, 6 steps)
- Measure at three caps with --random-range-ratio 1.0: S/7-1-operating-sglang.md:88, S/5-1-sglang-benchmark-serving.md:44
- Set --mem-fraction-static on shared machines: S/7-1-operating-sglang.md:90
- Shared text first, no request ID at start: S/7-1-operating-sglang.md:92
- Cap --max-running-requests at the knee: S/7-1-operating-sglang.md:94
- Change kernels one at a time, graph and attention: S/7-1-operating-sglang.md:96
- Add --tp-size or --dp-size when one replica saturates: S/6-1-tp-size-dp-size-and-attn-dp-size.md:22

## Numbers to watch (concepts, 5 bullets)
- sglang:token_usage near 1.0: S/5-2-the-metrics-endpoint.md:42
- sglang:num_queue_reqs above 0 for minutes: S/5-2-the-metrics-endpoint.md:62
- sglang:cache_hit_rate and sglang:prefill_effective_tokens_total: S/5-2-the-metrics-endpoint.md:32, 50
- cached_tokens reused prompt tokens: S/2-5-streaming-stop-strings-and-the-openai-api.md:32
- Goodput meets TTFT and TPOT together: S/1-3-what-the-server-does-with-your-request.md:50

## Incidents on record (concepts, 4 bullets)
- Issue #36889 Mamba cap to 2: S/2-2-the-scheduler-loop-and-schedule-policy.md:156
- Issue #17411 FlashInfer Hopper seven times slower: S/4-2-attention-backend.md:12
- Issue #5274 EAGLE-3 concurrency 20: S/4-4-speculative-decoding.md:12
- Issue #35129 hash removal 66.8 to 94.4 percent: S/3-4-prefix-friendly-prompts.md:62

## Glossary (glossary, 5 bullets)
- ITL inter-token latency: S/1-3-what-the-server-does-with-your-request.md:48
- MLA multi-head latent attention: S/3-1-kv-bytes-per-token-and-the-kv-pool.md:52
- MoE mixture of experts: S/6-2-moe-serving-deepep-and-eplb.md:12
- EPLB expert placement load balancing: S/6-2-moe-serving-deepep-and-eplb.md:62
- PD prefill-decode disaggregation: S/6-3-prefill-decode-disaggregation.md:12

## Questions (qa, 3 bullets)
- Tokenizer process first when idle GPU: S/2-1-sglang-serve-and-the-three-processes.md:78
- Pool never full at 64 users: S/3-2-mem-fraction-static-and-startup-sizing.md:182
- Pin a tag such as v0.5.22, not latest: S/7-1-operating-sglang.md:12

## Tips (tips, 4 bullets)
- --enable-cache-report and --enable-metrics at start: S/2-5-streaming-stop-strings-and-the-openai-api.md:32, S/5-2-the-metrics-endpoint.md:12
- Pool size in the startup log: S/2-1-sglang-serve-and-the-three-processes.md:42
- SIGTERM to the main process only: S/7-1-operating-sglang.md:104,250
- SGLANG_ENABLE_HEALTH_ENDPOINT_GENERATION=false: S/7-1-operating-sglang.md:18
