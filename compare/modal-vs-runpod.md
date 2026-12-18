---
slug: modal-vs-runpod
type: comparison
group: concepts
title: "Modal vs Runpod for Burst GPU Serving"
description: "Compare a Python GPU web function with a queued GPU endpoint for the same inference job and billable time."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/02-inference-platform-economics
  - phases/17-infrastructure-and-production/10-cold-start-mitigation
sources:
  - https://modal.com/pricing
  - https://modal.com/docs/guide/webhooks
  - https://modal.com/docs/guide/gpu
  - https://modal.com/docs/reference/changelog
  - https://docs.runpod.io/serverless/endpoints/endpoint-configurations
  - https://docs.runpod.io/serverless/pricing
  - https://www.runpod.io/pricing
  - https://docs.runpod.io/serverless/workers/handlers/overview
  - https://docs.runpod.io/serverless/endpoints/send-requests
  - https://docs.runpod.io/serverless/endpoints/operation-reference
  - https://docs.runpod.io/changelog
faq:
  - q: "Does one GPU-hour imply the same number of requests?"
    a: "No. Measure initialization, waiting and execution time on the actual deployment before comparing cost per completed request."
---

Choose Modal if a Python-defined web endpoint fits your app and you want to configure resources with code. Choose Runpod if you prefer deploying a worker image and submitting jobs through a managed queue. Switching probably is not worth it if the existing service meets latency and cost targets.

## Do the same job: run a small prediction on a GPU

Send `{"x":[-2,0,3]}` and expect `{"y":[0,0,3]}` after a CUDA ReLU. This fixture checks that the handler uses the GPU. It does not measure serving performance.

**Modal:** Install and authenticate the Modal CLI. Save `pilot.py` and run `modal deploy pilot.py`. POST the input to the printed web endpoint URL.

```python
import modal

app = modal.App("relu-pilot")
image = modal.Image.debian_slim().pip_install("fastapi", "torch")

@app.function(image=image, gpu="L4", cpu=1, memory=1024)
@modal.fastapi_endpoint(method="POST", requires_proxy_auth=True)
def predict(body: dict) -> dict:
    import torch
    return {"y": torch.tensor(body["x"], device="cuda").relu().tolist()}
```

Pass your Modal proxy credentials in `Modal-Key` and `Modal-Secret` headers.

**Runpod:** Build a worker image from a CUDA-compatible PyTorch base with `runpod` installed. Start this file as the image command. Create a queue-based endpoint with a 24 GB Flex worker and zero minimum workers.

```python
import runpod
import torch

def handler(event):
    return {"y": torch.tensor(event["input"]["x"], device="cuda").relu().tolist()}

runpod.serverless.start({"handler": handler})
```

Send the same values to `/runsync` with the required `input` wrapper. Set `RUNPOD_ENDPOINT_ID` and `RUNPOD_API_KEY`, and install `jq` to read the response. If the job is still pending, [check its status](https://docs.runpod.io/serverless/endpoints/operation-reference) without submitting another job.

```bash
(
  set -e
  url="https://api.runpod.ai/v2/$RUNPOD_ENDPOINT_ID"
  auth="Authorization: Bearer $RUNPOD_API_KEY"
  result=$(curl -fsS "$url/runsync" -H "$auth" \
    -H 'Content-Type: application/json' -d '{"input":{"x":[-2,0,3]}}')

  for delay in 2 4 8 16 20 20; do
    case $(jq -er '.status' <<<"$result") in
      IN_QUEUE|IN_PROGRESS)
        job_id=$(jq -er '.id' <<<"$result")
        sleep "$delay"
        if ! result=$(curl -fsS "$url/status/$job_id" -H "$auth"); then
          printf 'Status request failed. Check /status/%s again.\n' "$job_id" >&2
          exit 1
        fi
        ;;
      *) break ;;
    esac
  done

  if [[ $(jq -er '.status' <<<"$result") == COMPLETED ]]; then
    jq -e '.output' <<<"$result"
  else
    printf '%s\n' "$result" >&2
    exit 1
  fi
)
```

The script prints Runpod's `output` on completion. If it stops while the job is still pending, keep checking `/status/{job_id}` with the returned ID. If a status request fails, use the printed ID to check again. A failed job prints its response to standard error. On Modal the prediction is the response body. These are documented examples. Neither billed runtime was measured.

## What changes the decision?

| Decision | Modal | Runpod |
| --- | --- | --- |
| Request interface | [FastAPI endpoint](https://modal.com/docs/guide/webhooks) receives JSON directly. | [Queue handler](https://docs.runpod.io/serverless/workers/handlers/overview) receives a job with `input` and returns a result. |
| Release artifact | Python app and image definition. | Worker container image and endpoint configuration. |
| Budget variables | [GPU, CPU and memory](https://modal.com/pricing) have separate rates. | [Flex worker](https://docs.runpod.io/serverless/pricing) bills startup, processing and idle timeout. Optional volumes cost extra. |

## Price for the same workload

**30 days, one operator, 10,000 requests and 100,000 billable worker seconds.**

Assume one L4-class GPU, 1 CPU core and 1 GiB where billed separately. Exclude persistent storage, egress and paid support.

**Modal:** At [published rates](https://modal.com/pricing), budget **$22.13** before credits (GPU $20.60, CPU $1.31, RAM $0.22). Starter's $30 monthly credit makes it **$0** if unused elsewhere and the workload fits Starter.

**Runpod:** The [Serverless price list](https://www.runpod.io/pricing) shows $0.75 per hour for a 24 GB Flex worker. That gives $20.83 for compute. Assume 10 GB of [worker disk](https://docs.runpod.io/serverless/pricing) for 334 billed five-minute intervals. At about $0.10 per GB per month, that adds about $0.04 on a 30-day basis, for **$20.87** before credits. Actual compute time and billed disk intervals depend on worker lifetimes. The endpoint settings docs list a different rate, so confirm the current rate in your account before budgeting.

## What switching involves

Keep model artifacts, dependency pins and request fixtures. Repackage the worker and move credentials into the destination secret store. Reconnect callers to the new request and retry contract. Test pending jobs, timeouts, cold starts and replay cost before moving traffic.

## Research and verification

Prepared by the AI Engineering from Scratch team. Facts checked December 18, 2026. Review linked releases and repeat the fixture after runtime or plan changes.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Web endpoint and GPU configuration | [Modal](https://modal.com/docs/guide/webhooks) | Starter | 2026-12-18 | Documented only |
| Queue handler and Flex billing | [Runpod handler](https://docs.runpod.io/serverless/workers/handlers/overview), [Runpod pricing](https://docs.runpod.io/serverless/pricing) | Serverless Flex | 2026-12-18 | Documented only |
| GPU, CPU and RAM prices | [Modal](https://modal.com/pricing), [Runpod](https://www.runpod.io/pricing) | Starter, 24 GB Flex | 2026-12-18 | Documented only |

{{faq}}
