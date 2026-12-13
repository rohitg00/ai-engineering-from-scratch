# Manage the Lifecycle of a Customized Model

> Customize a model only when prompts and retrieval cannot close the gap, and plan its rollback and retirement on day one.

**Type:** Build
**Languages:** Python
**Prerequisites:** [07](../../07-model-selection/docs/en.md), [12](../../12-dynamic-model-routing-and-switching/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Decide when fine-tuning is justified over prompting and retrieval
- Explain why LoRA and adapters reduce the cost of serving domain variants
- Version customized models and their lineage in SageMaker Model Registry
- Design an automated deployment pipeline with an evaluation gate and rollback
- Plan retirement and replacement before a base model reaches end of life

## The Concept

Skill 1.2.4 covers customization deployment and lifecycle management: SageMaker AI endpoints for domain-specific fine-tuned models, parameter-efficient techniques such as low-rank adaptation (LoRA) and adapters, SageMaker Model Registry for versioning, automated pipelines, rollback, and retirement. The guide places model training itself out of scope, so the exam asks about the decisions around a customized model rather than the training math.

## Justify customization first

Customization adds a training dataset to govern, an artifact to secure, an endpoint or provisioned capacity to pay for, and a lifecycle to run. Before you choose it, show that cheaper levers failed on a fixed evaluation set: a better prompt with examples, retrieval that supplies the missing facts, or a larger general model. Fine-tuning helps most with consistent style, format, or domain vocabulary that prompting cannot hold. It does not keep facts current; retrieval does that.

On Amazon Bedrock you can customize supported models through fine-tuning, continued pre-training, or distillation, or import weights you trained elsewhere. A customized Bedrock model is served through Provisioned Throughput or, for supported models, an on-demand custom model deployment. On SageMaker AI you host the model on an endpoint you size and scale yourself, which gives the most control and the most operations work.

### Parameter-efficient adaptation

LoRA freezes the base weights and trains small low-rank matrices for selected layers. The adapter is a small file, often a few megabytes to a few hundred megabytes, so you can keep one base model in memory and attach different adapters per domain or tenant. SageMaker AI inference components and multi-adapter serving let one endpoint host many adapters, which cuts the cost of running ten domain variants compared with ten fully fine-tuned copies.

### Version with lineage

Register each candidate in SageMaker Model Registry as a model package version in a model package group. Record lineage: base model and version, adapter artifact location in Amazon S3 with its hash, training dataset version and its approval, hyperparameters, and the evaluation report. Set the approval status to `PendingManualApproval` until the evaluation gate passes and an owner approves. An unregistered model in a bucket is not deployable evidence.

## Automate deployment and rollback

A deployment pipeline, for example SageMaker Pipelines or CodePipeline, should do the same steps every time: pull the approved version, deploy it to a staging endpoint, run the regression evaluation set, compare against the current production version, and promote only if quality does not regress beyond a set tolerance and latency stays inside the budget. Production rollout should shift traffic gradually (canary or linear) with CloudWatch alarms on error rate, latency, and an online quality signal. If an alarm fires, traffic returns to the previous version automatically. That requires keeping the previous version deployable; deleting it at promotion time removes your rollback.

### Retire and replace

Base models have published lifecycles. When a base model is marked legacy, every adapter built on it needs a replacement plan: retrain on the successor, rerun the evaluation, and migrate before the end-of-life date. Track the retirement date in the registry metadata and alert well before it. Also retire adapters nobody calls; they still carry data governance obligations.

## Common traps

- Fine-tuning to inject facts that change weekly, which retrieval handles better and more cheaply.
- Promoting a model whose training dataset was never reviewed for personal data.
- Running a deployment pipeline without a baseline comparison, so a regression ships with a green build.

## Interactive Lab

```figure
aws-14-custom-model-lifecycle
```

The Customization choice figure is a scenario selector. Pick each need option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Add a second adapter for a new legal domain to the reference record, with its own dataset version and evaluation. Then set its evaluation score below the production baseline and confirm the checker blocks promotion. Finally, set the base model retirement date to next month and decide what your migration plan must include.

## Shipped Artifact

Start from [`outputs/model-lifecycle.json`](../outputs/model-lifecycle.json). It records the customization justification, registry lineage, the evaluation gate, the rollout, and the retirement plan. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/14-custom-model-lifecycle
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker enforces the justification, lineage, gate, rollback, and retirement fields. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) uses a base model through Bedrock. If you choose to add an adapter, its record must pass this checker before it enters the evidence packet.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [SageMaker Model Registry](https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html)
- [Customize your model in Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/custom-models.html)
- [Amazon Bedrock model lifecycle](https://docs.aws.amazon.com/bedrock/latest/userguide/model-lifecycle.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
