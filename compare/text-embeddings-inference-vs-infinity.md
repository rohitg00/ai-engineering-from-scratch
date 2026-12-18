---
slug: text-embeddings-inference-vs-infinity
type: comparison
group: concepts
title: "TEI vs Infinity for Local Embedding Serving"
description: "Serve the same small embedding model from an x86 CPU host and compare runtime setup and migration."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
sources:
  - https://huggingface.co/docs/text-embeddings-inference/quick_tour
  - https://huggingface.co/docs/text-embeddings-inference/supported_models
  - https://github.com/huggingface/text-embeddings-inference/releases
  - https://github.com/michaelfeil/infinity/blob/main/libs/infinity_emb/README.md
  - https://github.com/michaelfeil/infinity/releases
  - https://huggingface.co/BAAI/bge-small-en-v1.5
faq:
  - q: "Does a shared checkpoint guarantee identical vectors?"
    a: "No. Verify pooling, input preprocessing and normalization before mixing vectors from different runtimes."
---

Choose Text Embeddings Inference if one model per service fits your deployment. Choose Infinity if you want to serve several named models from one process. Switching probably is not worth it if one existing endpoint already meets your resource and client requirements.

## Do the same job: encode two sentences on a CPU

Use Docker on x86-64 and the same BAAI checkpoint. Start each service in its own terminal. Open a third terminal for the requests after the checkpoints load.

```bash
docker run --rm -p 127.0.0.1:8080:80 \
  ghcr.io/huggingface/text-embeddings-inference:cpu-1.10 \
  --model-id BAAI/bge-small-en-v1.5
```

```bash
docker run --rm -p 127.0.0.1:8081:8081 michaelf34/infinity:latest-cpu \
  v2 --model-id BAAI/bge-small-en-v1.5 --port 8081
```

Use `curl` and `jq` with the same payload.

```bash
body='{"model":"BAAI/bge-small-en-v1.5","input":["reset password","update billing details"]}'
for url in http://127.0.0.1:8080/v1/embeddings http://127.0.0.1:8081/embeddings; do
  curl -fsS "$url" -H 'Content-Type: application/json' -d "$body" \
    | jq '[.data[].embedding | length]'
done
```

Expect `[384, 384]` from each service. This fixture is documented only. Equal shape does not show equal values or retrieval quality.

## What changes the decision?

| Decision | TEI | Infinity |
| --- | --- | --- |
| Model routing | [Quick tour](https://huggingface.co/docs/text-embeddings-inference/quick_tour) starts one model. | [Infinity CLI](https://github.com/michaelfeil/infinity/blob/main/libs/infinity_emb/README.md) accepts multiple model IDs and routes requests by name. |
| HTTP path | `/v1/embeddings` returns an embedding response in OpenAI format. | `/embeddings` returns an embedding response in OpenAI format. |
| CPU image | [Supported platforms](https://huggingface.co/docs/text-embeddings-inference/supported_models) list an x86-64 image. | The project documents its `latest-cpu` image. Pin a tested digest for deployment. |

## Price for the same workload

**30 days, one operator, one model and 50,000 short two-text requests.** Assume one $24 CPU VM and $2 for its disk. Budget **$26 each** without paid support, egress or a second replica. This is a hardware assumption, not a throughput claim.

## What switching involves

Pin the model revision and carry over your client fixtures. Rebuild the service configuration and change the endpoint path. Reconnect health checks and load tests. Compare vector values and retrieval results on a fixed corpus. Rebuild the index if equivalence fails. Keep the prior index and encoder together for rollback.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Repeat the fixture after changing the model revision or runtime.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| CPU image and embeddings endpoint | [TEI](https://huggingface.co/docs/text-embeddings-inference/quick_tour) | 1.10 | 2026-12-18 | Documented only |
| Per-request model routing | [Infinity](https://github.com/michaelfeil/infinity/blob/main/libs/infinity_emb/README.md) | v2 CLI | 2026-12-18 | Documented only |
| Expected dimension | [Checkpoint](https://huggingface.co/BAAI/bge-small-en-v1.5) | BGE small v1.5 | 2026-12-18 | Documented only |

{{faq}}
