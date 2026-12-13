# sgl-router and cache-aware routing

> With several servers, the router decides your cache hit rate, so send each conversation back to the server that already holds its prefix.

You start a second server to double capacity. Throughput rises, but time to first token gets worse for long conversations. Each server has its own KV cache, and turn 5 of a chat goes to the server that never saw turns 1 to 4. That server prefills the whole history again. [Section 3.4](#s-prefix-friendly-prompts) measured what a prefix miss costs on one server. A router that ignores prefixes makes the same miss on purpose.

When you finish this section, you can explain how `sgl-router` picks a server for each request. You can also choose a routing policy for your traffic and check that the router keeps your hit rate.

**Measured on SGLang 1.0.0.** The router observations in this section come from our L4 run with SGLang 1.0.0 and `sgl-router` 0.1.0.

## Two places where requests get routed

SGLang routes requests in two places, with different defaults.

**Inside one server:** with `--dp-size` above 1, a data parallel controller gives requests to the copies. Its default method, `auto`, resolves to `round_robin` outside disaggregation {{code}}. Round robin ignores prefixes, as [figure 6.1b](#fig-6-1b) shows.

**In front of servers:** `sgl-router` is a separate Rust program that routes to many SGLang servers {{code}}. Version 0.1.0 is the router of SGLang 1.0. It is on PyPI as `sgl-router`, and the SGLang 1.0 images include it. It replaces `sgl-model-gateway`, which 1.0 removed from the repository. The 0.5 releases used that gateway, and the last part of this section says what changed.

A field report shows the difference. Jarvislabs found that the default routing sends each request to the next GPU in turn. It does not look at where the cache of a conversation is {{field Jarvislabs 2026-08}}.

On their traffic, 23 percent of input tokens were computed again. One request header that pinned each conversation to one GPU raised their cache hit rate from 64.7 to 92.1 percent and halved median TTFT. Their [post](https://jarvislabs.ai/blog/managed-endpoints) does not name the component that did the round robin. The in-server default matches their description.

## Start the router

The router needs the model name and the server addresses. Start each SGLang server with `--kv-events-config`, so that it publishes the changes to its KV cache. The `cache_aware` policy builds its prefix tree from those events {{code}}.

```bash
CUDA_VISIBLE_DEVICES=0 sglang serve --model-path Qwen/Qwen3-8B --port 31000 \
  --kv-events-config '{"publisher":"zmq","endpoint":"tcp://*:5557","topic":"kv"}'
CUDA_VISIBLE_DEVICES=1 sglang serve --model-path Qwen/Qwen3-8B --port 32000 \
  --kv-events-config '{"publisher":"zmq","endpoint":"tcp://*:5567","topic":"kv"}'
pip install "sgl-router==0.1.0"
sgl-router --model-id Qwen/Qwen3-8B --host 127.0.0.1 --port 30000 \
  --worker-urls http://127.0.0.1:31000 http://127.0.0.1:32000 \
  --chat-routing reorg --policy cache_aware
```

Run the two servers on two GPUs, GPU 0 and GPU 1 in this example, and each command in its own terminal. `--model-id` is required, and it must match the model name that the servers serve. The router loads the tokenizer for that name. Clients send their requests to port 30000, and the router answers `/readyz` with 503 until the servers can serve {{code}}.

We ran `sgl-router` 0.1.0 on our L4 node with SGLang 1.0.0, in front of two Qwen3-0.6B servers, one on each GPU. Without `--model-id`, the router refused to start. The two servers had no `--kv-events-config`. With `--policy cache_aware`, the router logged this line once for each server and then routed by load:

```listing
title: the router log for a server without KV events
source: capture/gpu/out-l4/smoke-1.0/router.txt
lang: text
note: One line from the router log of the cache_aware run, SGLang 1.0.0 and sgl-router 0.1.0. The timestamp is cut.
---
… INFO sgl_router::state::kv_events::index: kv-events: worker is not publishing; cache-aware routing disabled for this worker worker_url=http://127.0.0.1:30011
```

So `--kv-events-config` on every server is a requirement for `cache_aware`. Without it, the router starts and answers, and the only sign is that line at startup.

**Stopping the router.** On SIGTERM, `sgl-router` keeps its port and answers requests for 30 s, the default of `--shutdown-drain-secs`. In our run, a second router on the same port failed with `Address already in use` during that drain. Wait for the old process to exit before you start a new one on the same port, or use another port. Keep the pod grace period above the drain plus your longest request, and give the router that period with `--termination-grace-secs` {{code}}.

## How cache_aware picks a server

The router tokenizes each request. It keeps a radix tree of token prefixes for each server. It builds that tree from the KV events of the server, evictions included {{code}}. So the tree follows what each server holds now, not only where the router sent text.

`cache_aware` prefers the server that holds the longest cached prefix of the prompt. The match must be at least `--cache-affinity-min-matched-tokens` long, 1,024 tokens by default {{code}}. When no server qualifies, or the preferred server fails admission, the policy uses `power_of_two` among the rest. `power_of_two` samples two servers and takes the one with less load.

`--affinity-mode` decides how far affinity can push load. `prefer`, the default, sends the request to the preferred server whenever it passes admission. `balanced` also samples another server and moves the request when the preferred one is much busier {{code}}.

## Settings that matter

| Flag | Default | Effect |
|---|---|---|
| `--model-id` | none, required | the model name that the router serves and tokenizes for |
| `--worker-urls` | none | the server addresses, with roles and ports read from each `/server_info` |
| `--chat-routing` | `legacy` | `reorg` is the routing path that the router docs describe |
| `--policy` | `round_robin` | `power_of_two` under `reorg`, and also `random`, `load_based`, `cache_aware`, `session_aware`, `sticky`, and others |
| `--cache-affinity-min-matched-tokens` | 1024 | the shortest token match that wins affinity |
| `--affinity-mode` | `prefer` | `balanced` weighs load against affinity |
| `--retry-max-attempts` | 1 | dispatch attempts for each request, so no retry by default |
| `--request-timeout-secs` | 300 | the upstream timeout, which bounds time to first token for streaming chat |
| `--cb-threshold` | 3 | failures in a row that open a server's circuit breaker |
| `--port` | 30000 | the router port, which also serves `/metrics` |
| `--shutdown-drain-secs` | 30 | how long the router keeps serving after SIGTERM, with `/readyz` at 503 |

All defaults come from the `sgl-router` source at SGLang 1.0.0, version 0.1.0 {{code}}. The router port defaults to 30000, the same default as an SGLang server, so give the servers other ports.

## Our position

Use `cache_aware` for chat and agent traffic, where turns share long prefixes. Start the servers with `--kv-events-config`. Without it, the policy has no tree to match against and routes by load. Use `power_of_two` or `round_robin` for batch traffic with unique prompts, because a prompt that shares fewer than 1,024 tokens gets no affinity anyway. Do not put multi-turn traffic behind in-server `--dp-size` with its round robin default. Run separate servers behind the router, or set a different `--load-balance-method`.

The SGLang team introduced the cache-aware router in v0.4 {{team 2024-12}}. They reported up to 1.9 times more throughput and a 3.8 times better hit rate. Those are their numbers on their workload, with the router of that time. Measure your own hit rate before and after.

## Pin the router with the engine

A user reported a two times throughput regression in SGLang on GB200 NVL72 with DeepSeek-R1 ([issue #22095](https://github.com/sgl-project/sglang/issues/22095)). The regression was in the router outside SGLang. With the same SGLang build, Dynamo router 0.8.1 gave 132,140 tokens per second and Dynamo router 1.0.0 gave 69,767. Benchmark the router and the engine as one system, and pin both versions.

A second incident shows that routing and service discovery interact. With disaggregation and Kubernetes service discovery, `cache_aware` failed with "Failed to select prefill/decode worker", and users switched to round robin ([issue #10608](https://github.com/sgl-project/sglang/issues/10608)). That report predates `sgl-router` 0.1.0. Test your exact deployment mode before you depend on a policy.

## What changed from the 0.5 gateway

Up to 0.5.22, the router was `sgl-model-gateway`, started with `python -m sglang_router.launch_router`. Its `cache_aware` policy kept a tree of request characters, not tokens. It recorded where it had sent text and never asked a server what it still held. So a server could evict a prefix, and the gateway still sent the next turn there. In that version the tree was a guess. Figure 6.4 shows how the gateway picked a server.

```figure
id: fig-6-4
kind: decision
title: how the 0.5.22 gateway picked a server
claim: The 0.5.22 gateway checked load balance first, then sent a request to the server with the longest match only when more than 30 percent of its text matched.
caption: Read top to bottom. Amber boxes are tests, blue boxes are outcomes, and both outcomes insert the request text into the tree. Defaults from the gateway command line at v0.5.22. sgl-router at SGLang 1.0 does not work this way.
```

`sgl-router` rejects the gateway flags at startup. These include `--cache-threshold`, `--balance-abs-threshold`, `--balance-rel-threshold`, `--eviction-interval`, `--max-tree-size`, and `--prometheus-port` {{code}}.

It also rejects `--pd-disaggregation`, `--prefill`, and `--decode`, because it reads the role of each server from `/server_info`. The router in the SGLang 1.0 images names the replacement in its error. The 0.1.0 package on PyPI does not. On our node it stopped with `unexpected argument '--cache-threshold' found` and suggested `--cb-threshold`, a circuit breaker flag with another meaning. The release notes also say that some gateway features are not yet in `sgl-router`.

## What to measure

Compare `sglang:cache_hit_rate` on every server before and after you change the policy, with the metric from [section 5.2](#s-the-metrics-endpoint). Watch the router's `/metrics` on its own port for retries and open circuits. A rising TTFT with a falling hit rate means that requests no longer reach the server that holds their prefix. The KV events can arrive late, so a burst that shares a new prefix can spread over several servers. For a broader view of gateways in production, see the lesson on [AI gateways](phases/17-infrastructure-and-production/19-ai-gateways).

```takeaways
- Put several SGLang servers behind sgl-router with the cache_aware policy for chat traffic.
- Start every server with --kv-events-config when the router uses cache_aware.
- Avoid in-server round robin data parallelism for multi-turn conversations.
- Use power_of_two or round_robin when prompts share no long prefix.
- Check sglang:cache_hit_rate on the servers, not only the routing decisions.
- Benchmark and pin the router and the engine together.
```

Sources: capture/gpu/out-l4/smoke-1.0/router.txt, sgl-router/src/config/cli.rs, sgl-router/src/config/types.rs, sgl-router/src/config/gateway_flags.rs, sgl-router/src/discovery/static_urls.rs, sgl-router/Cargo.toml, sgl-router/README.md and sgl-router/EXAMPLES.md, python/sglang/srt/arg_groups/fields/observability.py (kv_events_config), python/sglang/srt/arg_groups/serving_hook.py (handle_load_balance_method), and python/sglang/srt/managers/data_parallel_controller.py, all at v1.0.0; the SGLang v1.0.0 release notes (sgl-router replaces sgl-model-gateway); sgl-model-gateway/src/main.rs and sgl-model-gateway/src/policies/cache_aware.rs at v0.5.22 for the gateway and figure 6.4. Pull request #14312, issues #22095 and #10608. Jarvislabs, "Managed Endpoints", 2026-08-26. LMSYS, "SGLang v0.4", 2024-12-04.
