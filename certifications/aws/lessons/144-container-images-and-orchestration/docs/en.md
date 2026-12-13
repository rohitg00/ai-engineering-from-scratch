# Build Container Images and Deploy Them to ECS and EKS

> A tag is a name you can move; a digest is the image you actually tested.

**Type:** Build
**Languages:** Python
**Prerequisites:** 142 Package Functions and Keep Configuration per Environment
**Time:** ~45 minutes

## Learning Objectives

- Tag images immutably and expire old ones with ECR lifecycle policies
- Validate an ECS task definition for Fargate, including its two roles
- Compute how a rolling update replaces tasks from its percentage settings
- Map the same decisions to an EKS Deployment manifest

## Build the Decision

A RAG assistant runs its own reranker model in a container: an inference server, the model weights, and CUDA libraries in one multi-gigabyte image. The service pulls `rag-reranker:latest`. On Monday that tag pointed at the build whose ranking quality the team evaluated. On Tuesday someone pushed a new set of weights, and production restarted tasks with a model nobody evaluated. Container releases need an image reference that cannot change underneath you, and model-serving containers add two more constraints: they need GPU capacity, and every GPU-hour costs far more than the CPU tasks around them.

### Images in Amazon ECR

Build from a Dockerfile with a pinned base image, then push to an Amazon ECR repository. Tag each image with something unique, such as the commit SHA, and turn on tag immutability so a tag cannot be overwritten. Deploy by digest (`orders@sha256:...`) or by an immutable tag. ECR lifecycle policies expire images by rule, for example untagged images after 14 days or all but the last 30 tagged releases, which controls storage cost without deleting what is running. Model-serving images are often several gigabytes each, so expiring old builds matters more for them than for a small API image. Image scanning reports known vulnerabilities in OS packages.

### ECS task definitions

A task definition describes containers, their image, CPU and memory, ports, environment, secrets, and logging. Two roles are easy to confuse:

| Role | Used by | For |
|---|---|---|
| Task execution role | The ECS agent | Pulling the image from ECR, writing logs to CloudWatch Logs, fetching secrets referenced in the task definition |
| Task role | Your application code | Calls the application makes, such as reading model weights from S3 or calling Bedrock |

For the AWS Fargate launch type, a task definition uses the `awsvpc` network mode and sets task-level CPU and memory from the supported combinations. See [ECS task definitions](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definitions.html).

### GPU tasks for model serving

A container that needs a GPU declares it with a `GPU` resource requirement in the task definition. Fargate does not support the `gpu` parameter, so GPU tasks run on EC2 container instances with GPU instance types, such as the G and P families, usually from the ECS GPU-optimized AMI. ECS places each task on an instance with enough free GPUs and pins them to the container. See [ECS task definitions for GPU workloads](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs-gpu.html), checked in December 2026. Accelerator capacity is the expensive part of a model-serving service, so rollout settings become cost settings, as the next section shows.

### Rolling updates

The ECS rolling update deployment type uses `minimumHealthyPercent` and `maximumPercent`. With 4 desired tasks, a minimum of 50% and a maximum of 200%, ECS may run as few as 2 and as many as 8 tasks during the update. A minimum of 100% forbids dropping below 4 running tasks, so the update depends on spare capacity above desired count. For a GPU service that matters: with one GPU per task, a maximum of 200% means the service holds 8 GPUs at the peak of the update, 4 more than it uses in steady state, so either you pay for idle GPU instances that wait for deployments, or the update stalls. A maximum of 100% with a minimum of 50% needs no extra GPUs, at the price of serving with half the capacity during the update. A circuit breaker can stop a failing deployment and roll back. Lesson 146 covers blue/green traffic shifting with CodeDeploy.

### EKS manifests

On Amazon EKS, a Kubernetes Deployment expresses the same ideas: `image` with a digest or immutable tag, `resources` for CPU and memory, a service account mapped to an IAM role for AWS calls, and `strategy.rollingUpdate` with `maxUnavailable` and `maxSurge`. Readiness probes keep a pod out of service until it can handle traffic, which lesson 148 revisits.

### Limits of the model

The validator checks a dictionary shaped like a task definition, not the full ECS schema, and the rolling calculator ignores health check timing and model load time, which for a large model can be minutes per task. Use them to reason about the settings before you call the real API.

## Interactive Lab

```figure
aws-144-container-images-and-orchestration
```

For each setting on the reranker service, predict the problem or range before you read it. For the rolling update, change the minimum to 100% and say how many GPUs the cluster must have free.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo validates a flawed GPU model-serving task definition, fixes it by moving to EC2 GPU instances, computes rolling bounds and peak GPU needs for two settings, and applies a lifecycle rule to six images. Remove the task role from the fixed definition and confirm the validator reports it again.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [container release checklist template](../outputs/container-release-checklist.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Repository, immutable tag, and digest deployed
- Lifecycle policy rules and the images they keep
- Task execution role and task role, each with its purpose
- Rolling update percentages, the task range they allow, and the peak GPUs they need

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run reports the mutable tag, the GPU request on Fargate, the wrong network mode, and the missing task role, then returns no findings for the fixed definition. Rolling bounds print (2, 8) and (4, 6), peak GPUs print 8 and 4, and the lifecycle rule keeps the three newest tagged images. The tests cover each rule.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

If the capstone runs its reranker or embedding model as a container, record the digest, both roles, the rollout range, and the peak GPUs it needs. If it runs on Lambda as an image, record the digest and the lifecycle rule for old images.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 3.1.2: build and manage container images with Amazon ECR, Dockerfiles, tagging, and lifecycle policies
- Skill 3.3.2: deploy containers with ECS task definitions, EKS manifests, Fargate, and rolling updates

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
