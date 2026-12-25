---
slug: ray-serve-vs-triton
type: comparison
group: concepts
title: "Ray Serve vs Triton for a Small Inference Endpoint"
description: "Compare a Python HTTP deployment and a Triton model repository with the same deterministic inference request and migration checks."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
  - phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes
  - phases/17-infrastructure-and-production/22-load-testing-llm-apis
sources:
  - https://docs.ray.io/en/latest/serve/getting_started.html
  - https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/model_repository.html
  - https://github.com/triton-inference-server/python_backend
  - https://github.com/ray-project/ray/releases
  - https://github.com/triton-inference-server/server/releases
  - https://docs.ray.io/en/latest/serve/advanced-guides/dyn-req-batch.html
  - https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/batcher.html
faq:
  - q: "Is dynamic batching required to run the example?"
    a: "No. It is a single-request CPU smoke test; batching is a separate configuration and load test."
---

Choose Ray Serve if your inference endpoint is a Python service that will compose multiple steps or deployments. Choose NVIDIA Triton if your models already fit a model repository and clients want a standard tensor inference API. Switching probably isn’t worth it if your current service already meets its latency SLO and you do not need a different deployment contract.

## Do the same job: serve the same tensor transformation

Send the two FP32 values `[-1.0, 2.0]` and apply ReLU. Both implementations should return `[0.0, 2.0]`. Run on CPU: this checks client and repository setup, not GPU performance.

**Ray Serve:** Install `ray[serve]` in a virtual environment. Save as `pilot.py`, run `serve run pilot:app`, and send `curl -fsS http://127.0.0.1:8000/ -H 'Content-Type: application/json' -d '{"x":[-1.0,2.0]}'`.

```python
from ray import serve

@serve.deployment
class Relu:
    async def __call__(self, request):
        data = await request.json()
        return {"y": [max(0.0, x) for x in data["x"]]}

app = Relu.bind()
```

**Triton:** Save the next two files as `models/relu/config.pbtxt` and `models/relu/1/model.py`. Use the CPU instance in the configuration and an official, pinned [Triton container with Python backend](https://github.com/triton-inference-server/python_backend); run `tritonserver --model-repository=/models` inside it, mounting the local `models` directory at `/models` and publishing only port 8000 on loopback. Stop Ray first.

```text
name: "relu"
backend: "python"
max_batch_size: 0
input [{ name: "x" data_type: TYPE_FP32 dims: [2] }]
output [{ name: "y" data_type: TYPE_FP32 dims: [2] }]
instance_group [{ kind: KIND_CPU }]
```

```python
import numpy as np
import triton_python_backend_utils as pb

class TritonPythonModel:
    def execute(self, requests):
        responses = []
        for request in requests:
            x = pb.get_input_tensor_by_name(request, "x").as_numpy()
            y = np.maximum(x, np.float32(0))
            responses.append(pb.InferenceResponse(output_tensors=[pb.Tensor("y", y)]))
        return responses
```

```bash
curl -fsS http://127.0.0.1:8000/v2/models/relu/infer \
  -H 'Content-Type: application/json' \
  -d '{"inputs":[{"name":"x","shape":[2],"datatype":"FP32","data":[-1.0,2.0]}]}'
```

Inspect `outputs[0].data` in Triton, versus `y` in Ray Serve.

The walkthroughs are documented adaptations and the output is expected, not a firsthand serving run.

## What changes the decision?

| Decision | Ray Serve | Triton |
| --- | --- | --- |
| Release unit | [Python deployment bound to an application](https://docs.ray.io/en/latest/serve/getting_started.html). | [Versioned model directory and configuration](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/model_repository.html). |
| Client signature | Default HTTP handler receives request JSON; your code defines the response. | Tensor names, shapes and data types are part of model configuration and request. |
| Batching | [Opt-in decorator and async batch function](https://docs.ray.io/en/latest/serve/advanced-guides/dyn-req-batch.html). | [Opt-in dynamic batcher](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/batcher.html) for compatible models, configured per model. |

## Price for the same workload

**30 days, one operator and 10,000 calls to that CPU endpoint:** assume $20 for one Linux VM and $2 for retained logs. Ray Serve OSS = **$22** and Triton OSS = **$22** ($0 runtime fees on both). No GPU, managed minimum, paid support or egress in either total. The illustrative VM cost is not a claim about production capacity.

## What switching involves

Keep weights, transformation fixtures and dtype/shape contracts. Rebuild packaging (deployment or model repository), reconnect gateway, auth and telemetry, and update health checks and client payloads. Test batch and error handling under replay, move traffic gradually and retain the old deployment.

## Research and verification

Prepared by the AI Engineering from Scratch site team. Facts checked December 18, 2026. Review release notes and rerun the smoke test when runtime, model or platform support changes.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Deployment contract | [Official source](https://docs.ray.io/en/latest/serve/getting_started.html) | Ray Serve OSS | 2026-12-18 | Documented only |
| Versioned model repository | [Official source](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/model_repository.html) | Triton local | 2026-12-18 | Documented only |
| Python backend packaging | [Official source](https://github.com/triton-inference-server/python_backend) | Triton local | 2026-12-18 | Documented only |
| Request batching | [Official source](https://docs.ray.io/en/latest/serve/advanced-guides/dyn-req-batch.html) | Ray Serve OSS | 2026-12-18 | Documented only |
| Dynamic batcher | [Official source](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/batcher.html) | Triton OSS | 2026-12-18 | Documented only |

{{faq}}
