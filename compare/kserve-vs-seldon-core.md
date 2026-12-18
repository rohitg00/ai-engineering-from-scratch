---
slug: kserve-vs-seldon-core
type: comparison
group: concepts
title: "KServe vs Seldon Core 2 for Kubernetes Inference"
description: "Compare serving one scikit-learn model through the same inference protocol on a Kubernetes cluster."
updated: 2026-12-18
lessons:
  - phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes
  - phases/17-infrastructure-and-production/28-self-hosted-serving-selection
sources:
  - https://kserve.github.io/website/docs/model-serving/predictive-inference/frameworks/sklearn
  - https://docs.seldon.ai/seldon-core-2/user-guide/examples/k8s-examples
  - https://docs.seldon.ai/seldon-core-2/user-guide/models/storage-secrets
  - https://docs.seldon.ai/mlserver/examples/sklearn
  - https://github.com/kserve/kserve/releases
  - https://github.com/SeldonIO/seldon-core/releases
faq:
  - q: "Can I keep the request payload when switching?"
    a: "Yes for this V2 fixture. Check the model path, ingress headers and response metadata on the new deployment."
---

Choose KServe if your platform team wants to manage predictors as InferenceService resources. Choose Seldon Core 2 if your team already runs its inference mesh and wants to load models into compatible servers. Switching probably is not worth it for a healthy deployment that already meets its scaling and rollout needs.

## Do the same job: serve the same Iris classifier

Train the SVC from the [KServe Iris example](https://kserve.github.io/website/docs/model-serving/predictive-inference/frameworks/sklearn). Use the same `model.joblib` for both paths. Match the scikit-learn version in both runtimes to the training environment.

**KServe:** Upload the artifact to a directory readable from the cluster. Apply the following InferenceService after replacing the storage URI.

```yaml
apiVersion: serving.kserve.io/v1beta1
kind: InferenceService
metadata:
  name: iris
spec:
  predictor:
    model:
      modelFormat:
        name: sklearn
      protocolVersion: v2
      runtime: kserve-sklearnserver
      storageUri: "s3://YOUR_BUCKET/kserve-iris"
```

**Seldon Core 2:** Install a scikit-learn-capable MLServer runtime. Upload the same artifact with this [MLServer configuration](https://docs.seldon.ai/mlserver/examples/sklearn) in `model-settings.json`.

```json
{"name":"iris","implementation":"mlserver_sklearn.SKLearnModel","parameters":{"uri":"./model.joblib"}}
```

Create an [Rclone storage secret](https://docs.seldon.ai/seldon-core-2/user-guide/models/storage-secrets) named `iris-s3` in the Seldon namespace. Configure a remote named `s3` with read access to your bucket. Replace the bucket placeholder and apply this Model in the same namespace.

```yaml
apiVersion: mlops.seldon.io/v1alpha1
kind: Model
metadata:
  name: iris
spec:
  storageUri: "s3://YOUR_BUCKET/seldon-iris"
  secretName: iris-s3
  requirements:
    - sklearn
```

Save this payload as `iris.json`.

```json
{"inputs":[{"name":"input-0","shape":[2,4],"datatype":"FP32","data":[[6.8,2.8,4.8,1.4],[6.0,3.4,4.5,1.6]]}]}
```

Set `KS_URL` to the routed InferenceService URL. Set `SC_URL` and `SC_HOST` to the Seldon ingress URL and host.

```bash
curl -fsS "$KS_URL/v2/models/iris/infer" \
  -H 'Content-Type: application/json' -d @iris.json
curl -fsS "$SC_URL/v2/models/iris/infer" \
  -H "Host: $SC_HOST" -H 'Seldon-Model: iris' \
  -H 'Content-Type: application/json' -d @iris.json
```

Expect predicted classes `[1, 1]` in the output data. These cluster steps are documented only.

## What changes the decision?

| Decision | KServe | Seldon Core 2 |
| --- | --- | --- |
| Deployment object | [InferenceService](https://kserve.github.io/website/docs/model-serving/predictive-inference/frameworks/sklearn) defines a predictor and runtime. | A [Model resource](https://docs.seldon.ai/seldon-core-2/user-guide/examples/k8s-examples) requests an sklearn-capable server. |
| Client contract | The selected sklearn runtime accepts V2 tensor input. | The sklearn server also accepts V2 tensor input. The mesh uses a model routing header. |
| Artifact transfer | Store a compatible joblib model. | Keep the same model and add runtime settings. |

## Price for the same workload

**30 days, one operator, one CPU model and 10,000 requests.**

Assume each self-managed deployment fits the same $60 cluster allocation and $2 object storage budget. Budget **$62 each** with no paid support, egress or additional replicas. Verify that each controller and runtime fits that allocation before buying capacity.

## What switching involves

Copy the serialized model and record the training dependency versions. Rebuild manifests, storage access and ingress routing. Reconnect callers and monitoring. Compare class outputs, request limits and rollout behavior. Keep the previous service live until the new endpoint passes those checks.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Rerun the fixture after changing the runtime image or controller version.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| sklearn artifact and V2 request | [KServe](https://kserve.github.io/website/docs/model-serving/predictive-inference/frameworks/sklearn) | InferenceService v1beta1 | 2026-12-18 | Documented only |
| sklearn model resource and mesh routing | [Seldon](https://docs.seldon.ai/seldon-core-2/user-guide/examples/k8s-examples) | Core 2 | 2026-12-18 | Documented only |
| Release history | [KServe](https://github.com/kserve/kserve/releases), [Seldon](https://github.com/SeldonIO/seldon-core/releases) | Upstream | 2026-12-18 | Documented only |

{{faq}}
