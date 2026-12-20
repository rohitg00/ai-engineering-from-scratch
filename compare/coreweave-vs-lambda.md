---
slug: coreweave-vs-lambda
type: comparison
group: concepts
title: "CoreWeave vs Lambda for an Eight-GPU Pilot"
description: "Choose between a Kubernetes GPU node and an on-demand VM for a five-hour, eight-H100 inference pilot."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/03-gpu-setup-and-cloud
  - phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes
sources:
  - https://docs.coreweave.com/products/cks/deploy-model
  - https://www.coreweave.com/pricing
  - https://docs.coreweave.com/release-notes/changelog
  - https://docs.lambda.com/public-cloud/on-demand/connecting-instance/
  - https://lambda.com/pricing
faq:
  - q: "Do both quotes cover eight GPUs?"
    a: "The CoreWeave example uses a node rate. Multiply the Lambda rate per GPU by eight."
---

Choose CoreWeave if you already deploy GPU jobs through Kubernetes and want the pilot to use that workflow. Choose Lambda On-Demand Cloud if one VM and SSH suit the team. Switching probably is not worth it if your current account has capacity and meets your budget.

## Do the same job: verify eight H100 GPUs

Provision one eight-H100 node or VM. Run `nvidia-smi -L` and expect eight lines identifying H100 GPUs. This is a documented-only capacity check, not a throughput test.

**CoreWeave:** Provision the H100 node pool in CoreWeave Kubernetes Service. Save this as `gpu-check.yaml` and apply it using `kubectl apply -f gpu-check.yaml`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: gpu-check
spec:
  restartPolicy: Never
  nodeSelector:
    node.coreweave.cloud/type: gd-8xh100ib-i128
  containers:
    - name: cuda
      image: nvidia/cuda:12.4.1-base-ubuntu22.04
      command: ["nvidia-smi", "-L"]
      resources:
        limits:
          nvidia.com/gpu: 8
```

Run `kubectl logs gpu-check` after the pod completes. Delete the pod and release the node when done.

**Lambda:** Add an SSH key and launch an eight-GPU HGX H100 VM. Set `LAMBDA_IP` to its address.

```bash
ssh "ubuntu@$LAMBDA_IP" 'nvidia-smi -L'
```

Terminate the instance when done. Check persistent storage charges separately.

## What changes the decision?

| Decision | CoreWeave | Lambda |
| --- | --- | --- |
| Job interface | [CKS](https://docs.coreweave.com/products/cks/deploy-model) runs a pod requesting GPU resources. | [On-Demand Cloud](https://docs.lambda.com/public-cloud/on-demand/connecting-instance/) gives you SSH access to a VM. |
| Capacity check | A node of the selected type must have eight GPUs available to the pod. | On-demand capacity is first come, first served. Confirm an eight-GPU instance is available. |
| Quote unit | [HGX node price](https://www.coreweave.com/pricing) covers eight GPUs. | [On-demand price](https://lambda.com/pricing) is per GPU-hour. |

## Price for the same workload

**One operator, one eight-H100 node and five billable hours in one month.** Compute only. Exclude extra storage, network charges, discounts and taxes.

The [CoreWeave on-demand node](https://www.coreweave.com/pricing) at $64.56 per hour costs **$322.80**.

[Lambda On-Demand](https://lambda.com/pricing) at $4.59 per GPU-hour costs **$183.60** for 40 GPU-hours. These are list-price estimates, not capacity or performance guarantees.

## What switching involves

Copy model files and container images. Replace pod scheduling and service discovery with VM startup and networking, or reverse that mapping. Reconnect secrets and artifact storage. Verify driver compatibility, all eight GPU devices and one real inference request. Keep the previous deployment until the destination passes.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Recheck node availability and rates before provisioning.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| GPU pod and node selector | [CoreWeave](https://docs.coreweave.com/products/cks/deploy-model) | CKS H100 pool | 2026-12-18 | Documented only |
| VM login | [Lambda](https://docs.lambda.com/public-cloud/on-demand/connecting-instance/) | On-Demand Cloud | 2026-12-18 | Documented only |
| Eight-H100 list rates | [CoreWeave](https://www.coreweave.com/pricing), [Lambda](https://lambda.com/pricing) | On demand | 2026-12-18 | Documented only |

{{faq}}
