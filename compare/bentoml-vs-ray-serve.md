---
slug: bentoml-vs-ray-serve
type: comparison
group: concepts
title: "BentoML vs Ray Serve for Python Model APIs"
description: "Compare an HTTP prediction service packaged with BentoML against a Ray Serve deployment."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/01-managed-llm-platforms
  - phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
sources:
  - https://github.com/bentoml/BentoML/blob/main/docs/source/build-with-bentoml/services.rst
  - https://docs.ray.io/en/latest/serve/http-guide.html
  - https://docs.ray.io/en/latest/serve/autoscaling-guide.html
  - https://github.com/bentoml/BentoML/blob/main/docs/source/get-started/hello-world.rst
  - https://github.com/bentoml/BentoML/releases
  - https://github.com/ray-project/ray/releases
faq:
  - q: "Can I keep the prediction function if I switch?"
    a: "Usually. Keep its types and tests, then replace the wrapper and deployment settings."
---

Choose BentoML if your team wants to package a Python HTTP service as a Bento. Choose Ray Serve if the application should run as deployments on a Ray cluster you already operate. Switching probably is not worth it if the current service meets deployment, scaling and rollback targets.

## Do the same job: accept JSON and run a deterministic prediction

Use `{"x":[-2,0,3]}` as the request and expect `[0,0,3]`. The fixture tests request handling, not hardware acceleration. Run from separate working directories.

**BentoML:** Install `bentoml`, save `pilot.py`, and run `bentoml serve pilot:Predictor`. Send the request to `http://127.0.0.1:3000/predict`.

```python
import bentoml

@bentoml.service
class Predictor:
    @bentoml.api
    def predict(self, x: list[int]) -> list[int]:
        return [max(0, value) for value in x]
```

**Ray Serve:** Install `ray[serve]`, save `pilot.py`, and run `serve run --route-prefix /predict pilot:app`. Send the same request to `http://127.0.0.1:8000/predict`.

```python
from ray import serve
from starlette.requests import Request

@serve.deployment
class Predictor:
    async def __call__(self, request: Request) -> list[int]:
        body = await request.json()
        return [max(0, value) for value in body["x"]]

app = Predictor.bind()
```

Send the request to each server. Set `PORT=3000` for BentoML and `PORT=8000` for Ray Serve.

```bash
curl -fsS "http://127.0.0.1:$PORT/predict" \
  -H 'Content-Type: application/json' -d '{"x":[-2,0,3]}'
```

These walkthroughs are documented only. The example does not compare error behavior or throughput.

## What changes the decision?

| Decision | BentoML | Ray Serve |
| --- | --- | --- |
| API wrapper | [Decorated methods](https://github.com/bentoml/BentoML/blob/main/docs/source/build-with-bentoml/services.rst) can infer input and output types. | [Serve HTTP](https://docs.ray.io/en/latest/serve/http-guide.html) passes a request object or uses a FastAPI ingress. |
| Deployment unit | Package a service and its dependencies as a Bento. | Deploy one or more callable deployments as a Serve application. |
| Scaling control | Configure service workers and resources. Managed BentoCloud is separate. | Set deployment replica and [autoscaling options](https://docs.ray.io/en/latest/serve/autoscaling-guide.html) on a Ray cluster. |

## Price for the same workload

**30 days, one operator, 10,000 requests on a single CPU node.** Assume one $30 VM and $5 storage for each self-hosted service. Budget **$35 each**, with no paid platform, support, egress or replica. Price cluster headroom separately for distributed serving.

## What switching involves

Retain the model files and prediction function. Rebuild the Python environment, API wrapper and deployment artifact. Reconnect ingress, health probes and metrics. Test validation failures, output schemas, replica startup and rollback with captured traffic before changing the route.

## Research and verification

Prepared by the AI Engineering from Scratch team. Facts checked December 18, 2026. Review linked releases and repeat the fixture after runtime or plan changes.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Typed service APIs | [BentoML](https://github.com/bentoml/BentoML/blob/main/docs/source/build-with-bentoml/services.rst) | Self-hosted | 2026-12-18 | Documented only |
| HTTP ingress and routing | [Ray Serve](https://docs.ray.io/en/latest/serve/http-guide.html) | Self-hosted | 2026-12-18 | Documented only |

{{faq}}
