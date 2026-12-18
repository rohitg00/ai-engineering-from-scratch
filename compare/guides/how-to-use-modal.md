---
slug: how-to-use-modal
type: guide
group: start
title: "How to Use Modal for Serverless GPU Inference"
description: "Install Modal in Python, define a container image and GPU function with modal.App, run jobs with modal run, and deploy endpoints with modal deploy."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/10-cold-start-mitigation
  - phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes
sources:
  - https://modal.com/docs/guide
  - https://modal.com/docs/guide/gpu
  - https://modal.com/docs/guide/volumes
faq:
  - q: "How does Modal bill for GPU inference?"
    a: "Modal bills per second while containers run, including idle time during the scaledown window and any warm containers kept alive by min_containers. Idle deployments scale down to zero once that window expires when min_containers is 0 (the default)."
  - q: "How do I avoid redownloading model weights on every cold start in Modal?"
    a: "Attach a persistent modal.Volume to your function and cache Hugging Face weights there, or bake weights into the container image layer."
  - q: "What is the difference between modal run and modal deploy?"
    a: "modal run executes an ephemeral job from your terminal and stops when it exits. modal deploy publishes persistent web endpoints and scheduled jobs that stay reachable."
  - q: "When should I use Modal instead of managing Kubernetes GPU nodes?"
    a: "Use Modal when your GPU traffic is bursty, batch-oriented, or early-stage and you want sub-minute serverless scaling without operating cluster infrastructure."
---

Use Modal to run Python code on cloud GPUs with per-second billing and automatic scale-to-zero, without managing Kubernetes clusters. For always-on high-utilization fleets where reserved GPU capacity dominates cost, compare dedicated GPU clusters in the [GPU autoscaling lesson](/learn/infrastructure-and-production/gpu-autoscaling-kubernetes).

## 1. Install Modal and authenticate

Install the `modal` Python package and run `modal setup` (or `python -m modal setup`) once to store your API token locally.

```bash
pip install modal
modal setup
```

`modal setup` opens a browser sign-in flow and writes credentials to `~/.modal.toml` so local commands can launch remote containers.

## 2. Define a GPU function and container image in Python

Save the following script as `gpu_check.py`. Declare Python dependencies directly on `modal.Image.debian_slim()` and request a GPU with `@app.function(gpu=...)`.

```python
import modal

image = modal.Image.debian_slim(python_version="3.11").pip_install("torch")
app = modal.App("example-inference")

@app.function(image=image, gpu="T4", timeout=120)
def check_gpu() -> str:
    import torch

    if not torch.cuda.is_available():
        return "no cuda device"
    return f"device={torch.cuda.get_device_name(0)}"

@app.local_entrypoint()
def main():
    print(check_gpu.remote())
```

Run it from your terminal with `modal run gpu_check.py`. Modal builds the container image on the first run, caches every layer, and runs `check_gpu` on a remote T4 GPU.

```bash
modal run gpu_check.py
```

## 3. Persist model weights and deploy an endpoint

Attach a `modal.Volume` for model checkpoints so new containers mount weights instead of pulling gigabytes over the network on each cold start. Save a persistent endpoint as `serve_app.py` with `@modal.fastapi_endpoint()`.

```python
from pathlib import Path
import modal

image = modal.Image.debian_slim(python_version="3.11").pip_install("fastapi[standard]")
volume = modal.Volume.from_name("model-cache", create_if_missing=True)
app = modal.App("example-endpoint")

@app.function(image=image, volumes={"/cache": volume})
def seed_cache() -> str:
    volume.reload()
    marker = Path("/cache/model.txt")
    if marker.exists():
        return "exists"
    marker.write_text("cached-weights-v1", encoding="utf-8")
    volume.commit()
    return "committed"

@app.function(image=image, volumes={"/cache": volume})
@modal.fastapi_endpoint(method="GET", requires_proxy_auth=True)
def health() -> dict:
    volume.reload()
    marker = Path("/cache/model.txt")
    return {"status": "ok", "cached": marker.read_text(encoding="utf-8") if marker.exists() else None}
```

Create the volume, populate it once with `modal run`, and publish the persistent endpoint with `modal deploy`.

```bash
modal volume create model-cache
modal run serve_app.py::seed_cache
modal deploy serve_app.py
```

`requires_proxy_auth=True` enforces Modal proxy auth headers (`Modal-Key` and `Modal-Secret`) so unauthenticated callers cannot trigger billable compute.

## 4. Control cold starts and GPU costs

| Lever | Setting in Modal | Why it matters |
|---|---|---|
| Weight caching | Mount a `modal.Volume` at `/cache` | Cuts multi-minute weight downloads on cold starts |
| Warm pool | Set `min_containers=1` on latency-sensitive apps | Keeps one warm GPU container ready for traffic |
| Concurrency | Use `@modal.concurrent(max_inputs=...)` | Lets one GPU server batch concurrent requests |
| Timeouts | Set explicit `timeout=` on every function | Stops hung jobs from burning GPU seconds |

Study cold-start tradeoffs in the [cold start mitigation lesson](/learn/infrastructure-and-production/cold-start-mitigation) and the [managed LLM platforms lesson](/learn/infrastructure-and-production/managed-llm-platforms).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install modal`, `modal setup`, `modal.App`, `modal run`, `modal deploy` | Modal Guide | Current docs | 2026-12-18 | Documented only |
| `@app.function(gpu=...)` GPU selection and per-second container execution | Modal GPU docs | Current docs | 2026-12-18 | Documented only |
| `modal.Volume` persistent storage for model caches | Modal Volumes docs | Current docs | 2026-12-18 | Documented only |
| `@app.local_entrypoint()` and `.remote()` invocation pattern | Modal Guide | Current docs | 2026-12-18 | Documented only |

{{faq}}
