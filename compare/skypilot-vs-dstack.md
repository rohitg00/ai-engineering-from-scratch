---
slug: skypilot-vs-dstack
type: comparison
group: concepts
title: "SkyPilot vs dstack for Scheduled GPU Jobs"
description: "Pick how to submit a short GPU batch job while keeping the accelerator, job command and cloud budget comparable."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/03-gpu-setup-and-cloud
  - phases/17-infrastructure-and-production/03-gpu-autoscaling-kubernetes
sources:
  - https://docs.skypilot.ai/en/stable/reference/yaml-spec.html
  - https://docs.skypilot.ai/en/stable/getting-started/quickstart.html
  - https://dstack.ai/docs/concepts/tasks/
  - https://dstack.ai/docs/concepts/fleets/
  - https://github.com/skypilot-org/skypilot/releases
  - https://github.com/dstackai/dstack/releases
faq:
  - q: "Does changing schedulers guarantee a lower GPU rate?"
    a: "No. The cloud SKU and billed runtime determine the compute charge for this example."
---

Choose SkyPilot if you want a task file and CLI-managed cluster. Choose dstack if your team already groups GPU capacity into dstack fleets and wants to submit tasks against them. Switching probably is not worth it if your current tool provisions the right instance and releases it reliably.

## Do the same job: run one GPU inventory command

Configure credentials for a backend that offers H100 GPUs. Use a Linux environment with an NVIDIA driver and `nvidia-smi`. Expect the log to list one H100. Both paths are documented only.

**SkyPilot:** Save as `sky-pilot.yaml`.

```yaml
resources:
  accelerators: H100:1
run: nvidia-smi -L
```

Run `sky launch -c gpu-pilot sky-pilot.yaml`. Read the job output and run `sky down gpu-pilot` to release the cluster.

**dstack:** Select a project with an H100-capable fleet, or [create one first](https://dstack.ai/docs/concepts/fleets/). Replace `gpu-fleet` with its name. Save as `pilot.dstack.yml`.

```yaml
type: task
name: gpu-pilot
fleets: [gpu-fleet]
resources:
  gpu: H100:1
commands:
  - nvidia-smi -L
```

Run `dstack apply -f pilot.dstack.yml` and check the attached log. If you created a fleet just for this test, run `dstack fleet delete gpu-fleet` with its actual name. This releases its cloud instances. For a shared fleet, confirm its minimum size and idle timeout with the owner instead of deleting it.

## What changes the decision?

| Decision | SkyPilot | dstack |
| --- | --- | --- |
| Resource request | [Task YAML](https://docs.skypilot.ai/en/stable/reference/yaml-spec.html) uses `resources.accelerators`. | [Task YAML](https://dstack.ai/docs/concepts/tasks/) uses `resources.gpu` and can select fleets. |
| Lifecycle | [Launch and down](https://docs.skypilot.ai/en/stable/getting-started/quickstart.html) manage a named cluster. | `dstack apply` can provision instances and run the task. Fleet configuration governs shared capacity. |
| Portable unit | Keep the same command and artifacts. Recreate cluster and backend settings. | Keep the same command and artifacts. Recreate task and fleet settings. |

## Price for the same workload

**One operator, one H100 and 10 billed VM hours in a month.** Assume both self-managed tools select the same $4 per hour VM.

Budget **$40 in GPU compute on either side**. Assume no paid scheduler plan or extra persistent storage. This excludes any separate control-plane host, data transfer and paid support. Meter retained instances before applying this estimate to production.

## What switching involves

Move the command, image and artifacts first. Rewrite resource selectors, credentials and shutdown rules. Reconnect the output location. Compare logs and verify that an interrupted run does not strand an instance. Keep the previous task file until cleanup works on the destination.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Review release notes and repeat a teardown after changing either CLI.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Accelerator request and launch lifecycle | [SkyPilot](https://docs.skypilot.ai/en/stable/reference/yaml-spec.html) | Stable docs | 2026-12-18 | Documented only |
| GPU tasks and fleets | [dstack](https://dstack.ai/docs/concepts/tasks/) | Task YAML | 2026-12-18 | Documented only |
| Release history | [SkyPilot](https://github.com/skypilot-org/skypilot/releases), [dstack](https://github.com/dstackai/dstack/releases) | Upstream | 2026-12-18 | Documented only |

{{faq}}
