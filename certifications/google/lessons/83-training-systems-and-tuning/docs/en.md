# Scale Training and Tune Models

> Choose model complexity and hardware from observed bottlenecks.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Prepare ML Data and Track Experiments](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F82-data-features-and-experiments&track=google-pmle)
**Time:** ~55 minutes

## Learning Objectives

- Match model type to the problem and interpretability constraints
- Choose managed or custom training
- Diagnose input, memory, and compute bottlenecks
- Distinguish data and model parallelism

## The Concept

A manufacturer wants to forecast spare-parts demand and detect defects in images. A statistical baseline can be competitive for the first task, especially when seasonality and interpretability matter. Use a model family that matches the data and required response latency; an LLM does not become a forecaster simply because it can describe the trend. For the visual task compare managed AutoML or a pretrained model with custom training when the input layout, augmentations, loss, or constraints require code. Keep tabular snapshots in BigQuery and image objects with versioned manifests in Cloud Storage. Use identical preprocessing specifications across train and inference boundaries.

Agent Platform custom training makes sense when the team needs a custom container or specialized framework. Consider a managed tabular workflow for supported tabular use cases and Kubeflow on GKE when cluster control justifies operating it. Start with one worker and verify a small end-to-end run; read the first error, check input and runtime identity, validate framework and drivers, and establish memory and throughput baselines. CPU can be appropriate for smaller tabular jobs, GPU for compatible parallel kernels, and TPU for compatible workloads and input pipelines. Hardware choice depends on the runtime and topology, not just dataset size.

Data parallel workers hold replicas and process different mini-batches, synchronizing gradients. When the model cannot fit per device, adding replicas does not solve the problem: consider reduced precision with convergence checks, activation checkpointing, or model sharding. Inspect per-step profiles: idle devices with a fully busy reader signal that more accelerators may only increase cost. Distributed execution adds communication and may change effective batch size, so do not assume linear speedup or unchanged generalization. Use a bounded hyperparameter search with validation and an untouched test set. For a foundation model, demonstrate gains over prompting and retrieval on a frozen evaluation suite before fine-tuning; remove leaked test examples from all training inputs.

### Review the decision and its evidence

For a scaling comparison, write down the three costs independently: time to complete a trial, total resource spend, and engineering effort to keep the setup repeatable. A highly parallel job might meet a deadline while consuming more device hours than a slower single-worker run. Keep a fixed quality threshold and compare time and cost to reaching it. If loss curves change when you increase global batch size, you no longer have a pure hardware comparison: document any learning-rate or optimization changes.

The fixture uses measured input and compute rates as a simplified bottleneck model and a flat worker-hour budget. It does not include storage, data transfer, orchestration overhead, or different per-device prices. Add those terms to a separate budget before committing cloud resources. A production cost estimate also needs cancellation or timeout guardrails. Use the script to find the next experiment, not to decide that scaling will pay off by itself.

## Interactive Lab

```figure
google-83-training
```

Use the stage control to walk the review from **Baseline** to **Tune**. At **Profile**, name the input evidence and explain what would keep you from moving forward. Compare that answer with the last stage. A step that only checks inputs cannot by itself authorize a production change.

## Practice Lab

Change the model memory requirement, accelerator memory, and throughput measurements. Use the diagnosis to propose the next experiment and state which metrics can disprove it.

Estimate why doubling accelerator workers does not double end-to-end training throughput when the input pipeline is saturated. Explain what evidence would justify more GPU capacity.

Run the reference scenario first. Save two variants: one that leaves the original decision intact and one that changes it. Before executing each variant, write down the expected result and why. If the output disagrees, inspect which fixture field is driving the decision; don't change the test expectation merely to get it green.

## Shipped Artifact

Use [training.json](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/83-training-systems-and-tuning/outputs/training.json) as a reference, and copy it to a separate file for the exercise. Keep the original unchanged. Store your expected result and the justification beside your own artifact so that a reviewer can distinguish a measured fact from a simplifying assumption.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/83-training-systems-and-tuning/code/main.py
python3 -m unittest discover -s certifications/google/lessons/83-training-systems-and-tuning/code/tests -v
```

To run your own scenario, pass its JSON file as the first argument to the script. The command prints the decision evidence as JSON. It uses local fixtures and the Python standard library: it signs no requests, sends no data, and cannot verify any live Google Cloud service or permission.

## Capstone Connection

Record the selected runtime, pinned data and code, and a compute budget in the model card. [Continue to the release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F87-ml-release-capstone&track=google-pmle).

## Official Sources

- [Google Cloud Professional Machine Learning Engineer exam guide, June 1, 2026](https://services.google.com/fh/files/misc/professional_machine_learning_engineer_exam_guide_english_new.pdf)
- [Google Cloud product or certification documentation](https://cloud.google.com/vertex-ai/docs/training/overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
