---
id: router-decides-hit-rate
title: A second replica that undoes the prefix cache
card: cost-capacity
kind: design
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [system-design, ml-depth]
tags: [routing, prefix-cache, replicas, session-affinity]
minutes: 15
lessons: [phases/17-infrastructure-and-production/19-ai-gateways]
manuals: [sglang-101#s-sgl-model-gateway, vllm-101#s-run-vllm-on-kubernetes]
practice: []
cheatsheet: [sglang-serving, llm-routing-gateways, gpu-kubernetes]
related: [cost-capacity/hit-rate-gauge-lies, inference-serving/prefix-cache-order]
updated: 2026-12-05
---

You add a second serving replica to double capacity. Throughput rises, but the first-token time of long chat sessions gets worse, and the cache hit rate on both servers falls. Explain the cause, and design the routing so that the second replica stops undoing the cache.

## Short answer

Each replica has its own KV cache, and a router that spreads requests at random or in turn sends turn five of a chat to the replica that never saw turns one to four. That replica prefills the whole history again. Route each conversation back to the replica that holds its prefix with a cache-aware policy, such as `--policy cache_aware` in the SGLang 1.0 `sgl-router`, whose engines must publish KV events. Then read the hit rate on the servers themselves, because the router's view can lag or miss an event.

## Full answer

### The mechanism

A plain Kubernetes Service spreads requests at random. The in-server data parallel controller of SGLang defaults to round robin, which ignores prefixes. Either way, a conversation's turns land on different replicas, and each replica computes the history that the other one already holds. A field report in the SGLang manual measured the damage: with turn-by-turn routing, 23 percent of input tokens were computed again. One request header that pinned each conversation to one GPU raised the cache hit rate from 64.7 to 92.1 percent and halved the median time to first token.

### How a cache-aware router picks a server

SGLang 1.0 routes across servers with `sgl-router` 0.1.0, a Rust router that replaced the `sgl-model-gateway` of the 0.5 releases. It needs `--model-id`, and its default policy is `round_robin`, so a router started without `--policy cache_aware` ignores prefixes. The documented launch adds `--chat-routing reorg --policy cache_aware`.

`cache_aware` tokenizes the request and prefers the server that holds the longest cached prefix, above a minimum match that a router flag sets. It builds its prefix tree from the KV events that each server publishes, evictions included. A server publishes them only when it starts with `--kv-events-config`. Without that flag the router has no tree to match.

The load check sits around the match. A server at an admission cap is skipped. With no preferred server, the router picks the less loaded of two sampled servers. With `--affinity-mode balanced`, it also leaves the preferred server when that server carries much more load than an alternative. A prefix-first policy with no load check would pile every long conversation onto one hot server.

### The tree follows the servers, with a lag

The 0.5 gateway recorded where it sent text and never asked a server what it still held. The 1.0 router reads what each server stored and evicted. Two gaps remain. A burst that shares a cold prefix can spread before the first event arrives. ZMQ also drops events at the publisher's high-water mark, and a lost removal leaves the router crediting a server with blocks it no longer holds. Add a `replay_endpoint` to `--kv-events-config` so the router can fetch dropped events again. Check the hit rate on the servers themselves, from their counters over a window, and not only the routing decisions.

### Pick the policy by traffic

Cache-aware routing for chat and agent traffic, where turns share long prefixes. A power-of-two or round-robin policy for batch traffic with unique prompts, because a prompt with no cached prefix above the minimum match gets no affinity anyway. Do not put multi-turn traffic behind in-server data parallelism with its round-robin default.

### The same idea in the vLLM layers

The vLLM manual lists routers that read the engine's metrics to pick a replica, and one that also reads the KV cache events the engine publishes with `--kv-events-config`, so that a request goes to the replica that holds its prefix. The production stack's router keeps a session on one replica. In the gateway lesson's vocabulary, this is provider routing one level down: the AI gateway routes across providers, and the engine router routes across replicas.

### Pin the router with the engine

The SGLang manual records an incident where the same engine build gave 132,140 tokens per second with one router version and 69,767 with the next. Benchmark the router and the engine as one system, and pin both versions.

## Follow-ups

- **Level 3:** Why does the router check load balance before the prefix match? Expected: a prefix-first policy would send every long conversation to one hot server. Admission caps skip a full server, and balanced affinity leaves a preferred server that carries much more load.
- **Level 3:** Which traffic should not use the cache-aware policy? Expected: batch traffic with unique prompts. No prompt reaches the minimum match, so a load-based policy does the same work with less state.
- **Level 4:** One server's hit rate stays low although the router sends its conversations there. Why? Expected: the router's tree comes from KV events, and ZMQ drops events at the high-water mark. A lost removal credits the server with evicted blocks, so requests arrive and prefill. Add a replay endpoint and read the server's own counters.
- **Level 4:** You upgrade the router without touching the engine. What do you measure? Expected: throughput and hit rate of the router and the engine as one system, because a router change alone halved throughput in a reported incident.

## Wrong answers

- "Add a replica and each server's hit rate stays the same." Each replica has its own cache, and random routing splits every conversation across both.
- "Hash the user id to a server and be done." It keeps a user on one server and ignores load. A cache-aware router with admission caps moves load off a hot server, so one heavy user cannot saturate one replica with no relief.
- "Turn on in-server data parallelism instead of a router." Its default method is round robin, which ignores prefixes, which is the problem you are solving.

## Taught in

The [model gateway section of SGLang 101](../../../manuals/sglang-101/sections/6-4-sgl-model-gateway.md) explains cache-aware routing with `sgl-router` and the field report, the [Kubernetes section of vLLM 101](../../../manuals/vllm-101/sections/6-4-run-vllm-on-kubernetes.md) names the routers that read engine metrics and cache events, and the [AI gateways lesson](../../../phases/17-infrastructure-and-production/19-ai-gateways/) places routing among the gateway features.
