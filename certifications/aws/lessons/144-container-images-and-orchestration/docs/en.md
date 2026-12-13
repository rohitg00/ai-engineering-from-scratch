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

A service pulls `orders:latest`. On Monday that tag pointed at the build QA tested. On Tuesday someone pushed again, and production restarted tasks with code nobody tested. Container releases need an image reference that cannot change underneath you.

### Images in Amazon ECR

Build from a Dockerfile with a pinned base image, then push to an Amazon ECR repository. Tag each image with something unique, such as the commit SHA, and turn on tag immutability so a tag cannot be overwritten. Deploy by digest (`orders@sha256:...`) or by an immutable tag. ECR lifecycle policies expire images by rule, for example untagged images after 14 days or all but the last 30 tagged releases, which controls storage cost without deleting what is running. Image scanning reports known vulnerabilities in OS packages.

### ECS task definitions

A task definition describes containers, their image, CPU and memory, ports, environment, secrets, and logging. Two roles are easy to confuse:

| Role | Used by | For |
|---|---|---|
| Task execution role | The ECS agent | Pulling the image from ECR, writing logs to CloudWatch Logs, fetching secrets referenced in the task definition |
| Task role | Your application code | Calls the application makes, such as DynamoDB or Bedrock |

For the AWS Fargate launch type, a task definition uses the `awsvpc` network mode and sets task-level CPU and memory from the supported combinations. See [ECS task definitions](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definitions.html).

### Rolling updates

The ECS rolling update deployment type uses `minimumHealthyPercent` and `maximumPercent`. With 4 desired tasks, a minimum of 50% and a maximum of 200%, ECS may run as few as 2 and as many as 8 tasks during the update. A minimum of 100% forbids dropping below 4 running tasks, so the update depends on spare capacity above desired count. A circuit breaker can stop a failing deployment and roll back. Lesson 146 covers blue/green traffic shifting with CodeDeploy.

### EKS manifests

On Amazon EKS, a Kubernetes Deployment expresses the same ideas: `image` with a digest or immutable tag, `resources` for CPU and memory, a service account mapped to an IAM role for AWS calls, and `strategy.rollingUpdate` with `maxUnavailable` and `maxSurge`. Readiness probes keep a pod out of service until it can handle traffic, which lesson 148 revisits.

### Limits of the model

The validator checks a dictionary shaped like a task definition, not the full ECS schema, and the rolling calculator ignores health check timing. Use them to reason about the settings before you call the real API.

## Interactive Lab

```figure
aws-144-container-images-and-orchestration
```

For each setting, predict the problem or range before you read it. For the rolling update, change the minimum to 100% and say what capacity the cluster must have.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo validates a flawed Fargate task definition, fixes it, computes rolling bounds for two settings, and applies a lifecycle rule to six images. Remove the task role from the fixed definition and confirm the validator reports it again.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [container release checklist template](../outputs/container-release-checklist.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Repository, immutable tag, and digest deployed
- Lifecycle policy rules and the images they keep
- Task execution role and task role, each with its purpose
- Rolling update percentages and the task range they allow

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run reports the mutable tag, the missing task role, and the wrong network mode, then returns no findings for the fixed definition. Rolling bounds print (2, 8) and (4, 6), and the lifecycle rule keeps the three newest tagged images. The tests cover each rule.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

If the capstone runs as a container, record the digest, both roles, and the rollout range. If it runs on Lambda as an image, record the digest and the lifecycle rule for old images.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 3.1.2: build and manage container images with Amazon ECR, Dockerfiles, tagging, and lifecycle policies
- Skill 3.3.2: deploy containers with ECS task definitions, EKS manifests, Fargate, and rolling updates

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
